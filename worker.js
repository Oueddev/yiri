// Yiri MVP â Cloudflare Worker
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
const DAILY_LIMIT = 20;
const APP_ORIGIN = "https://yiri-web.pages.dev";
const API_ORIGIN = "https://yiri-api.ous-ouedraogo2.workers.dev";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
function err(message, status = 400) { return json({ ok: false, error: message }, status); }
function now() { return new Date().toISOString(); }
function slugify(s) {
  return (s || "site")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "site";
}
function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }

// 24 palettes â l'empreinte visuelle du site gÃ©nÃ©rÃ©
const PALETTES = [
  ["Terracotta Ã©ditorial", "#F7EFE5", "#FFF9F1", "#2A1B14", "#7B5A48", "#C25A36", "#65764A"],
  ["Encre et or", "#F6EFDF", "#FFF9EA", "#1E2436", "#6E7184", "#B7791F", "#4F5BD5"],
  ["ForÃªt profonde", "#E9F6EF", "#F5FCF8", "#0F2E24", "#58796D", "#047857", "#B45309"],
  ["Sable et indigo", "#F5F1E8", "#FFFDF7", "#1A1C3A", "#6B6A88", "#4338CA", "#D97706"],
  ["Rose poudrÃ©", "#FFF1F2", "#FFFAFA", "#3B1326", "#8B5A70", "#DB2777", "#7C3AED"],
  ["Bleu nuit et menthe", "#EAF4FB", "#F7FCFF", "#0B2A45", "#5C7B94", "#0F766E", "#2563EB"],
  ["Citron et charbon", "#FBF9E8", "#FFFFF4", "#22241A", "#6E725F", "#4D7C0F", "#CA8A04"],
  ["Lavande douce", "#F5F1FF", "#FCFAFF", "#241B3A", "#74658F", "#7C3AED", "#EC4899"],
  ["Cuivre et craie", "#FAF4EC", "#FFFBF4", "#26201B", "#8A7766", "#B45309", "#0F766E"],
  ["OcÃ©an profond", "#E6F5F9", "#F4FDFF", "#083344", "#4D7C8A", "#0E7490", "#C2410C"],
  ["Olive et crÃ¨me", "#F3F0E2", "#FAF8EE", "#26301D", "#6E7A5A", "#4D7C0F", "#B45309"],
  ["Aubergine et or rose", "#F9ECF5", "#FFF7FC", "#351A3B", "#7C5B82", "#BE185D", "#B45309"],
  ["Ardoise et corail", "#EEF2F6", "#F8FAFC", "#172033", "#64748B", "#E11D48", "#0369A1"],
  ["Matcha et riz", "#F4F7EC", "#FBFDF7", "#1E2A1B", "#6D7D63", "#65A30D", "#D97706"],
  ["Minuit et nÃ©on", "#F1ECFF", "#FAF7FF", "#261B4D", "#6B5B95", "#7C3AED", "#0891B2"],
  ["Papier et bordeaux", "#FBF7F0", "#FFFFFF", "#2A1518", "#8C6568", "#9F1239", "#B7791F"],
  ["Sauge et cuivre", "#EDF2EE", "#F8FBF8", "#20302A", "#6D8076", "#D97757", "#2F6F64"],
  ["Nuit Ã©toilÃ©e et ambre", "#EEF3FB", "#F8FBFF", "#15213B", "#5F6F8C", "#B45309", "#0369A1"],
  ["Coquelicot et crÃ¨me", "#FFF7ED", "#FFFCF6", "#3B1510", "#9A6F65", "#DC2626", "#0D9488"],
  ["Glacier", "#F0F9FF", "#FFFFFF", "#0C4A6E", "#5B8DA8", "#0284C7", "#06B6D4"],
  ["Graphite et lime", "#EEF5E8", "#F8FCF4", "#1F2A18", "#617054", "#4D7C0F", "#A16207"],
  ["Chocolat et caramel", "#F7EDE3", "#FFF8F1", "#332015", "#755B47", "#B45309", "#92400E"],
  ["Lilas et pÃ©trole", "#F7F4FB", "#FFFFFF", "#231B33", "#7D7192", "#6D28D9", "#0F766E"],
  ["Aurore borÃ©ale", "#E9FAF3", "#F6FFFB", "#12352F", "#517873", "#047857", "#7C3AED"]
];
const FONTS = [
  ["'Playfair Display', Georgia, serif", "'DM Sans', system-ui, sans-serif", "Ã©lÃ©gant Ã©ditorial"],
  ["'Space Grotesk', system-ui, sans-serif", "'Inter', system-ui, sans-serif", "moderne technologique"],
  ["'Fraunces', Georgia, serif", "'Manrope', system-ui, sans-serif", "chaleureux haut de gamme"],
  ["'Bricolage Grotesque', system-ui, sans-serif", "'Outfit', system-ui, sans-serif", "crÃ©atif expressif"],
  ["'Cormorant Garamond', Georgia, serif", "'Montserrat', system-ui, sans-serif", "luxe sobre"],
  ["'Sora', system-ui, sans-serif", "'Inter', system-ui, sans-serif", "premium lisible"],
  ["'Libre Baskerville', Georgia, serif", "'Work Sans', system-ui, sans-serif", "Ã©ditorial classique"],
  ["'Syne', system-ui, sans-serif", "'Plus Jakarta Sans', system-ui, sans-serif", "audacieux contemporain"],
  ["'Lora', Georgia, serif", "'Nunito Sans', system-ui, sans-serif", "doux humain"],
  ["'Outfit', system-ui, sans-serif", "'DM Sans', system-ui, sans-serif", "net convivial"],
  ["'Instrument Serif', Georgia, serif", "'Inter', system-ui, sans-serif", "magazine contemporain"],
  ["'Urbanist', system-ui, sans-serif", "'IBM Plex Sans', system-ui, sans-serif", "institutionnel moderne"]
];
const LAYOUTS = [
  ["split Ã©ditorial", "hero en deux colonnes, grand titre Ã  gauche, composition graphique Ã  droite"],
  ["manifeste centrÃ©", "trÃ¨s grand titre centrÃ©, filets fins, beaucoup de respiration"],
  ["immersion plein Ã©cran", "hero sombre avec dÃ©gradÃ© et carte flottante en verre"],
  ["grille suisse", "grille asymÃ©trique, grands numÃ©ros, blocs alignÃ©s"],
  ["carte postale", "formes arrondies qui se chevauchent, composition chaleureuse"],
  ["magazine", "grand titre serif, colonne de mÃ©tadonnÃ©es latÃ©rale"],
  ["produit", "hero orientÃ© bÃ©nÃ©fice avec carte de fonctionnalitÃ©s"],
  ["portrait typographique", "monogramme monumental, mise en page trÃ¨s sobre"],
  ["vitrine chaleureuse", "texte Ã  gauche, collage de formes Ã  droite"],
  ["galerie cinÃ©tique", "grandes formes diagonales, animation douce au dÃ©filement"]
];
const ICONS = ["trait arrondi", "pleins doux", "duotone", "gÃ©omÃ©trique", "fine ligne", "badges ronds", "carrÃ©s arrondis", "Ã©tincelles"];

const COLOR_STYLES = [
  { key: "chocolat", label: "chocolat", re: /chocolat|marron|cacao|caf[eÃ©]|moka|noisette|brun|brune|caramel|brown/i, palette: ["Chocolat intense", "#F8F1E6", "#FFFBF5", "#2A1810", "#7B5845", "#5B3423", "#C28A5A"] },
  { key: "bordeaux", label: "bordeaux", re: /bordeaux|lie-de-vin|grenat|burgundy/i, palette: ["Bordeaux profond", "#F8EEF0", "#FFF8F9", "#2D141B", "#7C5660", "#7F1D3A", "#C28A5A"] },
  { key: "rose", label: "rose", re: /rose|fuchsia|magenta|corail|pink/i, palette: ["Rose poudrÃ©", "#FFF1F2", "#FFFAFA", "#3B1326", "#8B5A70", "#DB2777", "#7C3AED"] },
  { key: "bleu", label: "bleu", re: /bleu|navy|marine|indigo/i, palette: ["Bleu profond", "#EEF4FB", "#F8FBFF", "#14213D", "#61738C", "#1D4ED8", "#0F766E"] },
  { key: "vert", label: "vert", re: /vert|Ã©meraude|emeraude|olive|sauge|for[eÃª]t/i, palette: ["Vert profond", "#EEF7F1", "#F8FFF9", "#102B20", "#5C7A6B", "#047857", "#B45309"] },
  { key: "dore", label: "dorÃ©", re: /dor[eÃ©]|or\b|gold|jaune/i, palette: ["Or et craie", "#F8F2E4", "#FFFBF0", "#2B2115", "#806C4A", "#A16207", "#4F5BD5"] },
  { key: "violet", label: "violet", re: /violet|lavande|mauve|pourpre/i, palette: ["Violet profond", "#F5F1FF", "#FCFAFF", "#251A3D", "#74658F", "#6D28D9", "#DB2777"] }
];
function requestedColor(prompt) {
  const t = String(prompt || "");
  const mh = t.match(/(?:couleur[^#]{0,40})?(#[0-9a-fA-F]{6})/i);
  if (mh) { const hex = mh[1].toUpperCase(); return { key: "hex", label: hex, palette: ["Couleur " + hex, "#F7F2EC", "#FFFBF7", "#221A17", "#75675F", hex, "#C28A5A"] }; }
  for (let i = 0; i < COLOR_STYLES.length; i++) { if (COLOR_STYLES[i].re.test(t)) return COLOR_STYLES[i]; }
  return null;
}
function auditGeneratedSite(html, kit, colorChoice, theme) {
  const issues = [];
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) issues.push("viewport manquant");
  const ids = []; const re = /images\.unsplash\.com\/(photo-[A-Za-z0-9_-]+)/g; let m;
  while ((m = re.exec(html))) { if (ids.indexOf(m[1]) < 0) ids.push(m[1]); }
  const allowed = new Set((kit && kit.images) || []);
  const foreign = ids.filter(function (id) { return !allowed.has(id); });
  if (foreign.length) issues.push("visuels hors mÃ©tier : " + foreign.slice(0, 2).join(", "));
  if (colorChoice && theme && theme.accent) { const want = String(theme.accent).toLowerCase(); if (!String(html).toLowerCase().includes(want)) issues.push("couleur demandÃ©e non appliquÃ©e"); }
  return { ok: issues.length === 0, issues: issues, unsplashCount: ids.length, kitLabel: (kit && kit.eyebrow) ? kit.eyebrow : "gÃ©nÃ©ral" };
}

function themeFor(seed) {
  const h = hashStr(seed);
  const p = PALETTES[h % PALETTES.length];
  const f = FONTS[(h >> 3) % FONTS.length];
  const l = LAYOUTS[(h >> 6) % LAYOUTS.length];
  const i = ICONS[(h >> 9) % ICONS.length];
  return { palette: p, fonts: f, layout: l, iconFamily: i };
}
function themeMeta(t) { return { paletteName: t.palette[0], bg: t.palette[1], surface: t.palette[2], ink: t.palette[3], muted: t.palette[4], accent: t.palette[5], accent2: t.palette[6], display: t.fonts[0], body: t.fonts[1], layout: t.layout[0], iconFamily: t.iconFamily }; }

function inferName(prompt) {
  const p = String(prompt || "").replace(/\s+/g, " ").trim();
  const candidates = [];
  let m = p.match(/\bNom\s*(?:du projet|du site|de l['â]entreprise|de la boutique|commercial)?\s*[:ââ-]\s*([^\n.,;!?]{3,80})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\b(?:s['â]appelle|nomm[Ã©e]e?|appel[Ã©e]e?)\s+([^.,;:!?]{3,80})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\b(?:pour|de)\s+(?:mon|ma|mes|notre|nos|un|une|le|la|les|l['â])?\s*([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\b(?:crÃ©e|crÃ©er|fais|faire|construis|construire|veux|souhaite)\s+(?:un|une)?\s*(?:site(?: web| vitrine)?(?: [a-zÃ -Ã¿]+){0,3}\s+)?([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  const stop = /\s+(?:Ã |au|aux|avec|qui|oÃ¹|pour|et|dans|sur|prÃ¨s|en ligne|de style|spÃ©cialisÃ©|spÃ©cialisÃ©e)(?=\s|$).*$/i;
  const generic = /^(?:site|site web|site vitrine|application|app|plateforme|projet|nouveau projet|gamme|haut de gamme|qualitÃ©|style|confiance)$/i;
  for (let raw of candidates) {
    let n = raw.replace(/^(?:mon|ma|mes|notre|nos|un|une|le|la|les)\s+/i, "").replace(stop, "").replace(/[\s:ââ-]+$/, "").trim();
    if (generic.test(n) || n.length < 3) continue;
    const small = new Set(["de","du","des","la","le","les","Ã ","au","aux","en","et","sur","pour"]);
    n = n.split(/\s+/).slice(0, 6).map((word, i) => (i === 0 || !small.has(word.toLowerCase())) ? word.charAt(0).toUpperCase() + word.slice(1) : word.toLowerCase()).join(" ");
    return n;
  }
  return "Nouveau projet";
}
function cleanModelText(out) {
  if (!out) return "";
  if (typeof out === "string") return out;
  if (typeof out.response === "string") return out.response;
  if (out.choices && out.choices[0] && out.choices[0].message) return out.choices[0].message.content || "";
  if (out.result && typeof out.result.response === "string") return out.result.response;
  return "";
}
function extractHtml(text) {
  if (!text) return "";
  let t = String(text).replace(/^\s*```(?:html)?/i, "").replace(/```\s*$/i, "").trim();
  const s = t.search(/<!DOCTYPE html/i);
  const s2 = s >= 0 ? s : t.search(/<html[\s>]/i);
  if (s2 > 0) t = t.slice(s2);
  const e = t.search(/<\/html>/i);
  if (e >= 0) t = t.slice(0, e + 7);
  return t.trim();
}
function validateHtml(html) {
  const issues = [];
  if (html.length < 700) issues.push("fichier trop court");
  if (!/<html[\s>]/i.test(html)) issues.push("balise html absente");
  if (!/<body[\s>]/i.test(html)) issues.push("balise body absente");
  if (!/viewport/i.test(html)) issues.push("viewport mobile absent");
  if (!/<\/html>/i.test(html)) issues.push("fichier incomplet");
  return issues;
}
function scanSafety(html) {
  const bad = [];
  if (/document\.cookie/i.test(html)) bad.push("accÃ¨s aux cookies");
  if (/localStorage|sessionStorage/i.test(html)) bad.push("stockage navigateur interdit");
  if (/<script[^>]+src\s*=\s*["']https?:/i.test(html)) bad.push("script externe non autorisÃ©");
  if (/eval\s*\(/i.test(html)) bad.push("eval interdit");
  return bad;
}

async function getModelFor(env, client) {
  const rec = await env.YIRI_KV.get("cred:" + client + ":openrouter", "json");
  if (rec) { try { const key = await decryptSecret(rec, env); if (key) return { type: "openrouter", key: key, label: "OpenRouter" }; } catch (e) {} }
  if (env.AI) return { type: "workers-ai", label: "Workers AI (gratuit)" };
  return null;
}
async function getOpenAIKey(env, client) {
  const rec = await env.YIRI_KV.get("cred:" + client + ":openai", "json");
  if (!rec) return null;
  try { return await decryptSecret(rec, env); } catch (e) { return null; }
}

async function streamModelText(model, env, messages, opts, onDelta) {
  const maxTokens = (opts && opts.max_tokens) || 4096;
  const temp = (opts && typeof opts.temperature === "number") ? opts.temperature : 0.7;
  const minLength = (opts && typeof opts.minLength === "number") ? opts.minLength : 200;
  if (model.type === "openrouter") {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": "Bearer " + model.key, "HTTP-Referer": APP_ORIGIN, "X-Title": "Yiri" },
      body: JSON.stringify({ model: (opts && opts.model) || "openrouter/free", messages: messages, temperature: temp, max_tokens: maxTokens, stream: true })
    });
    if (!r.ok) { const t = await r.text().catch(() => ""); let msg = t; try { const j = JSON.parse(t); if (j.error && j.error.message) msg = j.error.message; } catch (e) {} throw new Error("OpenRouter: " + String(msg).slice(0, 220)); }
    if (!r.body) throw new Error("OpenRouter: flux indisponible");
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ""; let text = "";
    while (true) {
      const step = await reader.read(); if (step.done) break;
      buf += dec.decode(step.value, { stream: true });
      let idx;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
        if (!line || line.indexOf("data:") !== 0) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const j = JSON.parse(payload);
          const ch = j.choices && j.choices[0];
          const piece = ch && ch.delta && ch.delta.content ? ch.delta.content : "";
          if (piece) { text += piece; if (onDelta) onDelta(text.length); }
        } catch (e) {}
      }
    }
    return text;
  }
  const models = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct"];
  let lastErr = "";
  for (let mi = 0; mi < models.length; mi++) {
    try {
      const out = await env.AI.run(models[mi], { messages: messages, max_tokens: maxTokens, temperature: temp, stream: true });
      if (out && typeof out.getReader === "function") {
        const reader = out.getReader(); const dec = new TextDecoder(); let buf = ""; let text = "";
        while (true) {
          const step = await reader.read(); if (step.done) break;
          buf += dec.decode(step.value, { stream: true });
          let idx;
          while ((idx = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
            if (!line) continue;
            const payload = line.indexOf("data:") === 0 ? line.slice(5).trim() : line;
            if (!payload || payload === "[DONE]") continue;
            try {
              const j = JSON.parse(payload);
              let piece = typeof j.response === "string" ? j.response : "";
              if (!piece && j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) piece = j.choices[0].delta.content;
              if (piece) { text += piece; if (onDelta) onDelta(text.length); }
            } catch (e) {}
          }
        }
        if (text && text.length >= minLength) return text;
        lastErr = "rÃ©ponse vide";
      } else {
        const t = cleanModelText(out);
        if (t && t.length >= minLength) return t;
        lastErr = "rÃ©ponse vide";
      }
    } catch (e) { lastErr = e && e.message ? e.message : String(e); }
  }
  throw new Error("Workers AI: " + lastErr);
}

function siteSystemPrompt(theme, prompt, kit, research, imgMode, photoCount) {
  const m = themeMeta(theme);
  let imgs = "";
  if (imgMode === "ai") imgs += "- Photo principale du hero : utilise exactement src=\"__YIRI_MAIN__\" (une image unique gÃ©nÃ©rÃ©e pour ce site sera insÃ©rÃ©e Ã  la place).\n";
  if (imgMode === "photos" && photoCount > 0) {
    imgs += "- Photos du client : utilise exactement __YIRI_PHOTO_1__";
    for (let i = 2; i <= photoCount; i++) imgs += ", __YIRI_PHOTO_" + i + "__";
    imgs += " comme src d'images (elles seront remplacÃ©es par les vraies photos).\n";
  }
  imgs += "- Autres visuels : utilise uniquement ces jetons comme src d'image :";
  for (let i = 1; i <= 4; i++) imgs += " __YIRI_IMG_" + i + "__";
  imgs += " (photos rÃ©elles libres de droits, remplacÃ©es automatiquement).\n";
  let rs = "";
  if (research && research.summary) rs = "\nÃLÃMENTS DE RECHERCHE (fiables, Ã  rÃ©utiliser sans inventer davantage) :\n" + String(research.summary).slice(0, 500) + "\n";
  return "Tu es Yiri, un studio de crÃ©ation de sites web professionnel. Tu Ã©cris le code complet d'un site vitrine, en franÃ§ais, pour la demande ci-dessous.\n\n" +
    "DIRECTION VISUELLE IMPOSÃE (Ã  respecter strictement) :\n" +
    "- Palette Â« " + m.paletteName + " Â» : fond " + m.bg + ", cartes " + m.surface + ", texte " + m.ink + ", texte secondaire " + m.muted + ", accent " + m.accent + ", accent secondaire " + m.accent2 + ".\n" +
    "- Titres : " + m.display + " ; texte courant : " + m.body + ". Charge ces deux polices avec un lien Google Fonts.\n" +
    "- Structure d'accueil : " + theme.layout[0] + " â " + theme.layout[1] + ".\n" +
    "- IcÃ´nes : " + m.iconFamily + ", en SVG inline uniquement, traits arrondis, courbures douces (squircle).\n\n" +
    "CONTRAINTES TECHNIQUES :\n" +
    "- RÃ©ponds UNIQUEMENT par le code : <!DOCTYPE html> ... </html>, sans markdown, sans texte avant ni aprÃ¨s.\n" +
    "- Un seul fichier : tout le CSS dans <style>, tout le JS dans <script>. Pas de framework, pas de script externe, pas d'emoji.\n" +
    "- Responsive mobile et bureau. N'utilise ni localStorage, ni cookie, ni eval.\n" +
    "- Design soignÃ© et vivant : grands titres, beaucoup d'espace, cartes arrondies, animations discrÃ¨tes, touches de couleur cohÃ©rentes.\n" +
    "- Contenu concret adaptÃ© Ã  la demande, sans inventer de numÃ©ro de tÃ©lÃ©phone, d'adresse prÃ©cise ni de prix.\n" +
    "- Sections : navigation avec nom du site, hero (titre + phrase + bouton), 3 ou 4 cartes de services, section histoire ou mÃ©thode, galerie, formulaire de contact avec validation JS et message de confirmation, footer avec l'annÃ©e.\n" +
    "- Sois concis : environ 6000 Ã  9000 caractÃ¨res de code, propre et sans erreur JavaScript.\n\n" +
    "IMAGES :\n" + imgs + rs + "\nDEMANDE DE L'UTILISATEUR :\n" + prompt;
}

function applyVisualTokens(html, aiPhoto, ownPhotos, kit) {
  let out = String(html || "");
  const fallbackImg = function (i) { return "https://images.unsplash.com/" + kit.images[((i % kit.images.length) + kit.images.length) % kit.images.length] + "?auto=format&fit=crop&w=1400&q=80"; };
  if (aiPhoto) out = out.split("__YIRI_MAIN__").join(aiPhoto);
  for (let i = 1; i <= 8; i++) {
    const v = ownPhotos && ownPhotos[i - 1] ? ownPhotos[i - 1] : fallbackImg(i);
    out = out.split("__YIRI_PHOTO_" + i + "__").join(v);
  }
  for (let i = 1; i <= 4; i++) out = out.split("__YIRI_IMG_" + i + "__").join(fallbackImg(i + 1));
  out = out.split("__YIRI_MAIN__").join(fallbackImg(0));
  return out;
}


const SITE_KITS = {
  hotel: {
    eyebrow: "HÃ´tellerie & sÃ©jours",
    lead: "Des espaces pensÃ©s pour ralentir, se retrouver et profiter pleinement de chaque moment.",
    cta: "PrÃ©parer mon sÃ©jour",
    services: [["Chambres & suites","Des espaces lumineux, calmes et confortables pour bien rÃ©cupÃ©rer."],["Table & dÃ©tente","Une cuisine gÃ©nÃ©reuse et des espaces oÃ¹ lâon aime rester."],["ÃvÃ©nements","Un cadre soignÃ© pour vos rÃ©unions, fÃªtes et moments importants."],["Visite sur mesure","Dites-nous ce que vous cherchez, nous vous guidons simplement."]],
    about: "LâhospitalitÃ© se joue dans les dÃ©tails : un accueil attentif, une chambre agrÃ©able, un bon repas et lâenvie de revenir. DÃ©couvrez un lieu pensÃ© pour votre confort.",
    values: ["Accueil attentionnÃ©","Confort rÃ©el","RÃ©servation simple"],
    images: ["photo-1566073771259-6a8506099945","photo-1542314831-068cd1dbfeeb","photo-1520250497591-112f2f40a3f4","photo-1551882547-ff40c63fe5fa","photo-1571896349842-33c89424de2d","photo-1590490360182-c33d57733427"],
    captions: ["LâarrivÃ©e","La chambre","Le moment du repos","Les espaces communs"]
  },
  restaurant: {
    eyebrow: "Cuisine & convivialitÃ©",
    lead: "Des saveurs gÃ©nÃ©reuses, un accueil chaleureux et lâenvie de partager un bon moment autour de la table.",
    cta: "RÃ©server une table",
    services: [["La carte","Des plats prÃ©parÃ©s avec soin, entre classiques aimÃ©s et crÃ©ations de saison."],["Sur place","Un cadre chaleureux pour dÃ©jeuner, dÃ®ner ou simplement prendre un verre."],["Ã emporter","Vos plats favoris prÃ©parÃ©s pour Ãªtre savourÃ©s oÃ¹ vous voulez."],["Groupes & Ã©vÃ©nements","Une formule adaptÃ©e Ã  votre tablÃ©e, votre fÃªte ou votre entreprise."]],
    about: "Bien manger, câest simple : de vrais produits, une prÃ©paration soignÃ©e et une Ã©quipe qui aime recevoir. Installez-vous, on sâoccupe du reste.",
    values: ["Produits choisis","Service chaleureux","Plaisir partagÃ©"],
    images: ["photo-1517248135467-4c7edcad34c4","photo-1414235077428-338989a2e8c0","photo-1504674900247-0877df9cc836","photo-1552566626-52f8b828add9","photo-1555396273-367ea4eb4db5","photo-1544148103-0773bf10d330"],
    captions: ["La salle","Le plat signature","La table","Lâambiance"]
  },
  couture: {
    eyebrow: "Mode & sur-mesure",
    lead: "Des piÃ¨ces dessinÃ©es pour vous, coupÃ©es avec prÃ©cision et faites pour vous ressembler.",
    cta: "Parler de mon projet",
    services: [["CrÃ©ation sur mesure","Une piÃ¨ce unique pensÃ©e selon votre style, votre morphologie et lâoccasion."],["Retouches & transformations","Un vÃªtement retrouve sa juste forme et devient vraiment le vÃ´tre."],["Collections","Des lignes actuelles, des matiÃ¨res choisies et une finition soignÃ©e."],["Conseil style","Un accompagnement simple pour trouver les coupes et couleurs qui vous mettent en valeur."]],
    about: "Chaque vÃªtement raconte quelque chose de celui ou celle qui le porte. Ici, le temps est pris pour Ã©couter, dessiner, ajuster et livrer une piÃ¨ce qui vous plaÃ®t vraiment.",
    values: ["Finition soignÃ©e","Coupe personnelle","Ãcoute rÃ©elle"],
    images: ["photo-1445205170230-053b83016050","photo-1483985988355-763728e1935b","photo-1521572163474-6864f9cf17ab","photo-1537832816519-689ad163238b","photo-1558769132-cb1aea458c5e","photo-1509631179647-0177331693ae"],
    captions: ["Les matiÃ¨res","Les silhouettes","Le dÃ©tail","Lâatelier"]
  },
  ecole: {
    eyebrow: "Ãducation & transmission",
    lead: "Un lieu oÃ¹ apprendre prend du sens, oÃ¹ chacun est accompagnÃ© et oÃ¹ les idÃ©es grandissent.",
    cta: "Nous contacter",
    services: [["Formation","Des enseignements structurÃ©s et des mÃ©thodes claires pour progresser."],["Accompagnement","Une Ã©quipe disponible pour Ã©couter, guider et encourager chaque apprenant."],["Vie scolaire","Des espaces et des temps forts qui font aussi grandir autrement."],["Orientation","Des rÃ©ponses concrÃ¨tes pour choisir sereinement son parcours."]],
    about: "Apprendre demande un cadre solide et une attention sincÃ¨re. Nous crÃ©ons les conditions pour que chaque Ã©lÃ¨ve avance avec confiance et ouvre de nouveaux choix.",
    values: ["Exigence bienveillante","Suivi individuel","Ouverture"],
    images: ["photo-1509062522246-3755977927d7","photo-1523050854058-8df90110c9f1","photo-1503676260728-1c00da094a0b","photo-1497486751825-1233686d5d80","photo-1523240795612-9a054b0db644","photo-1580582932707-520aed937b7b"],
    captions: ["Apprendre","Grandir","Se dÃ©passer","La communautÃ©"]
  },
  sante: {
    eyebrow: "SantÃ© & bien-Ãªtre",
    lead: "Une prise en charge claire, humaine et attentive, pour prendre soin de vous avec confiance.",
    cta: "Prendre contact",
    services: [["Consultation","Une Ã©coute sÃ©rieuse et des explications simples pour comprendre et agir."],["Suivi personnalisÃ©","Un accompagnement dans le temps, adaptÃ© Ã  chaque situation."],["PrÃ©vention","Des conseils pratiques pour prÃ©server votre santÃ© au quotidien."],["Patients & familles","Des rÃ©ponses claires et un accueil rassurant Ã  chaque Ã©tape."]],
    about: "La santÃ© mÃ©rite des explications claires, un temps dâÃ©coute rÃ©el et une relation de confiance. Nous privilÃ©gions une approche humaine Ã  chaque rendez-vous.",
    values: ["Ãcoute","ClartÃ©","ContinuitÃ©"],
    images: ["photo-1576091160399-112ba8d25d1d","photo-1519494026892-80bbd2d6fd0d","photo-1544367567-0f2fcb009e0b","photo-1579684385127-1ef15d508118","photo-1505751172876-fa1923c5c528","photo-1532938911079-1b06ac7ceec7"],
    captions: ["Lâaccueil","Le soin","Le bien-Ãªtre","Le suivi"]
  },
  beaute: {
    eyebrow: "BeautÃ© & maquillage",
    lead: "Des prestations pensÃ©es pour rÃ©vÃ©ler votre Ã©clat, avec des couleurs justes et un accompagnement attentionnÃ©.",
    cta: "RÃ©server mon moment beautÃ©",
    services: [["Maquillage sur mesure", "Un maquillage pensÃ© selon votre peau, votre style et l'occasion, pour un rÃ©sultat qui vous ressemble."], ["Mise en beautÃ© Ã©vÃ©nementielle", "Mariage, cÃ©rÃ©monie, soirÃ©e ou sÃ©ance photo : une tenue impeccable et des couleurs harmonieuses."], ["Cours & conseils ", "Apprenez les gestes essentiels et les teintes qui mettent vraiment votre visage en valeur."], ["PrÃ©paration & soins", "Une peau prÃ©parÃ©e et lumineuse avant le maquillage, dans le respect de votre sensibilitÃ©."]],
    about: "Chaque visage a sa propre lumiÃ¨re. Ici, on prend le temps d'Ã©couter vos envies et de choisir les nuances qui vous subliment, sans jamais forcer le trait.",
    values: ["Ãcoute attentive", "HygiÃ¨ne irrÃ©prochable", "RÃ©sultat naturel"],
    images: ["photo-1487412912498-0447578fcca8", "photo-1522335789203-aabd1fc54bc9", "photo-1596462502278-27bfdc403348", "photo-1512496015851-a90fb38ba796", "photo-1560066984-138dadb4c035", "photo-1526045478516-99145907023c"],
    captions: ["La palette", "Le rituel beautÃ©", "Les produits", "Le studio", "Les pinceaux", "Votre moment"]
  },
  commerce: {
    eyebrow: "Boutique & produits",
    lead: "Des produits choisis avec soin, une expÃ©rience simple et un service qui prend le temps de vous conseiller.",
    cta: "DÃ©couvrir la boutique",
    services: [["SÃ©lection","Des produits utiles et qualitatifs, rÃ©unis au mÃªme endroit."],["Conseil","Une Ã©quipe qui vous aide Ã  choisir ce qui correspond rÃ©ellement Ã  votre besoin."],["Commande","Un parcours simple, clair et rassurant du premier clic Ã  la rÃ©ception."],["Service aprÃ¨s-vente","Disponible et attentif avant, pendant et aprÃ¨s votre achat."]],
    about: "Acheter ne devrait jamais Ãªtre compliquÃ©. Nous rÃ©unissons de beaux produits, des explications honnÃªtes et un accompagnement humain.",
    values: ["QualitÃ© choisie","Prix justes","Service rÃ©actif"],
    images: ["photo-1441986300917-64674bd600d8","photo-1523275335684-37898b6baf30","photo-1542291026-7eec264c27ff","photo-1542838132-92c53300491e","photo-1526170375885-4d8ecf77b99f","photo-1556742049-0cfed4f6a45d"],
    captions: ["La sÃ©lection","Les essentiels","Le dÃ©tail","La boutique"]
  },
  association: {
    eyebrow: "Engagement & communautÃ©",
    lead: "Une initiative utile, portÃ©e par des personnes engagÃ©es et ouverte Ã  tous ceux qui veulent agir.",
    cta: "Nous rejoindre",
    services: [["Notre mission","Des actions concrÃ¨tes pour rÃ©pondre Ã  un besoin rÃ©el."],["Nos actions","Des projets menÃ©s sur le terrain avec et pour les communautÃ©s."],["Vous impliquer","Donnez du temps, partagez une idÃ©e ou soutenez une initiative."],["Ensemble","Des partenariats qui renforcent lâimpact et font grandir le projet."]],
    about: "Changer les choses commence par regarder ensemble ce qui compte. Chaque geste utile rapproche dâun rÃ©sultat concret.",
    values: ["Action concrÃ¨te","Transparence","SolidaritÃ©"],
    images: ["photo-1469571486292-0ba58a3f068b","photo-1488521787991-ed7bbaae773c","photo-1509099836639-18ba1795216d","photo-1529156069898-49953e39b3ac","photo-1559027615-cd4628902d4a","photo-1542601906990-b4d3fb778b09"],
    captions: ["Agir","Partager","Soutenir","Ensemble"]
  },
  portfolio: {
    eyebrow: "CrÃ©ation & savoir-faire",
    lead: "Des idÃ©es claires, un travail soignÃ© et des rÃ©alisations qui parlent dâelles-mÃªmes.",
    cta: "Me contacter",
    services: [["Direction crÃ©ative","Comprendre lâessentiel et proposer une direction juste et personnelle."],["Conception","Transformer une idÃ©e en rÃ©sultat concret, lisible et bien fini."],["Accompagnement","Avancer Ã©tape par Ã©tape avec des retours clairs et utiles."],["Livraison","Un rendu propre, prÃªt Ã  Ãªtre partagÃ© et utilisÃ©."]],
    about: "Chaque projet mÃ©rite mieux quâun modÃ¨le gÃ©nÃ©rique. On commence par Ã©couter, puis on construit ensemble quelque chose de juste, de simple et dâabouti.",
    values: ["Ãcoute","PrÃ©cision","Style"],
    images: ["photo-1497366754035-f200968a6e72","photo-1517245386807-bb43f82c33c4","photo-1522202176988-66273c2fd55f","photo-1521737604893-d14cc237f11d","photo-1486406146926-c627a92ad1ab","photo-1503387762-592deb58ef4e"],
    captions: ["Le processus","Lâatelier","Les idÃ©es","Le rÃ©sultat"]
  },
  default: {
    eyebrow: "Une adresse Ã  dÃ©couvrir",
    lead: "Un projet clair, un accueil sincÃ¨re et un savoir-faire qui met vraiment votre besoin au centre.",
    cta: "Ãchanger avec nous",
    services: [["Votre besoin dâabord","Nous prenons le temps de comprendre ce que vous cherchez."],["Une rÃ©ponse claire","Des solutions concises et honnÃªtes, sans dÃ©tour inutile."],["Un travail soignÃ©","Chaque dÃ©tail est pensÃ© pour un rÃ©sultat agrÃ©able et durable."],["Un suivi attentif","Nous restons disponibles pour vous accompagner dans la durÃ©e."]],
    about: "Les meilleures expÃ©riences naissent dâune attention sincÃ¨re. DÃ©couvrez notre univers et Ã©crivez-nous pour commencer simplement.",
    values: ["Ãcoute","Soin","FiabilitÃ©"],
    images: ["photo-1497366754035-f200968a6e72","photo-1521737604893-d14cc237f11d","photo-1486406146926-c627a92ad1ab","photo-1522202176988-66273c2fd55f","photo-1503387762-592deb58ef4e","photo-1517245386807-bb43f82c33c4"],
    captions: ["DÃ©couvrir","Le savoir-faire","Les dÃ©tails","Le rÃ©sultat"]
  }
};
function pickSiteKit(prompt){
  const t = (prompt || "").toLowerCase();
  if (/h[oÃ´]tel|r[eÃ©]sidence|h[eÃ©]bergement|auberge|villa|lodge|resort/.test(t)) return SITE_KITS.hotel;
  if (/restaurant|maquis|cuisine|traiteur|p[aÃ¢]tisserie|boulangerie|caf[eÃ©]|bar\b/.test(t)) return SITE_KITS.restaurant;
  if (/couture|mode\b|v[eÃª]tement|styliste|tailleur|fashion|linge|tissu/.test(t)) return SITE_KITS.couture;
  if (/maquill|beaut[eÃ©]|cosm[eÃ©]tique|maquilleuse|maquilleur|coiffure|coiffeur|coiffeuse|onglerie|ongles|est[hÃ©]ticienne|[eÃ©]pilation|soins? du visage/.test(t)) return SITE_KITS.beaute;
  if (/[eÃ©]cole|lyc[eÃ©]e|coll[eÃ¨]ge|universit[eÃ©]|formation|cours\b|institut|[eÃ©]tudiant/.test(t)) return SITE_KITS.ecole;
  if (/clinique|cabinet|dentiste|m[eÃ©]decin|pharmacie|sant[eÃ©]|spa\b|bien-[eÃª]tre|th[eÃ©]rapeute/.test(t)) return SITE_KITS.sante;
  if (/association|ong\b|humanitaire|communaut[eÃ©]|solidarit[eÃ©]|b[eÃ©]n[eÃ©]vole/.test(t)) return SITE_KITS.association;
  if (/portfolio|d[eÃ©]veloppeur|graphiste|photographe|artiste|musicien|freelance|cr[eÃ©]atif/.test(t)) return SITE_KITS.portfolio;
  if (/boutique|magasin|vente|produit|cosm[eÃ©]tique|accessoire|t[eÃ©]l[eÃ©]phone|commerce/.test(t)) return SITE_KITS.commerce;
  return SITE_KITS.default;
}
function studioHtml(theme, prompt, name, photos = []){
  const m = theme && theme.paletteName ? theme : themeMeta(theme);
  const own = Array.isArray(photos) ? photos.filter(x => typeof x === "string" && /^(data:image\/(jpeg|jpg|png|webp);base64,|https:\/\/)/i.test(x)) : [];
  const kit = pickSiteKit(prompt);
  const dark = isDark(m.bg);
  const soft = dark ? "rgba(255,255,255,.11)" : "rgba(20,20,35,.09)";
  const onAccent = isDark(m.accent) ? "#FFFFFF" : "#101018";
  const seed = hashStr(prompt + "|" + name);
  const slug = slugify(name);
  const LAYOUT_VARIANTS = { "split Ã©ditorial": 0, "manifeste centrÃ©": 4, "immersion plein Ã©cran": 2, "grille suisse": 5, "carte postale": 3, "magazine": 1, "produit": 0, "portrait typographique": 4, "vitrine chaleureuse": 3, "galerie cinÃ©tique": 2 };
  let variant = Object.prototype.hasOwnProperty.call(LAYOUT_VARIANTS, m.layout) ? LAYOUT_VARIANTS[m.layout] : (seed % 6);
  variant = (variant + (seed % 2)) % 6;
  const pic = (i) => own[i] || `https://images.unsplash.com/${kit.images[i % kit.images.length]}?auto=format&fit=crop&w=1500&q=82`;
  const alt = (i) => `${kit.captions[i % kit.captions.length]} â ${name}`;
  const fallback = (i) => `this.onerror=null;this.src='https://picsum.photos/seed/${slug}-${variant}-${i}/1200/900'`;
  const serviceCards = kit.services.map((s,i)=>`<article class="svc-card"><span class="svc-num">0${i+1}</span><h3>${esc(s[0])}</h3><p>${esc(s[1])}</p></article>`).join("");
  const valueRows = kit.values.map(v=>`<li><span>â</span>${esc(v)}</li>`).join("");
  const galleryCards = kit.captions.slice(0,4).map((c,i)=>`<figure class="g-item g${i+1}"><img src="${pic(i+3)}" alt="${esc(alt(i+1))}" loading="lazy" onerror="${fallback(i+3)}"><figcaption>${esc(c)}</figcaption></figure>`).join("");
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)}</title>
<meta name="description" content="${esc(kit.lead)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&family=Space+Grotesk:wght@500;600;700&family=Sora:wght@500;600;700&family=Fraunces:wght@600;700&family=Bricolage+Grotesque:wght@600;700&family=Cormorant+Garamond:wght@600;700&family=Libre+Baskerville:wght@400;700&family=Syne:wght@600;700&family=Lora:wght@600;700&family=Outfit:wght@500;600;700&family=Instrument+Serif&family=Urbanist:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Montserrat:wght@500;600;700&family=Work+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&family=Nunito+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:${m.bg};--surface:${m.surface};--ink:${m.ink};--muted:${m.muted};--accent:${m.accent};--accent2:${m.accent2};--display:${m.display};--body:${m.body};--soft:${soft};--on:${onAccent}}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--body);line-height:1.62;font-size:17px;overflow-x:hidden}
a{color:inherit}.wrap{width:min(1180px,92vw);margin:auto}.nav{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:26px 0}.brand{display:flex;align-items:center;gap:11px;font-family:var(--display);font-weight:700;font-size:1.42rem;letter-spacing:-.03em;text-decoration:none}.brand i{width:32px;height:32px;border-radius:11px;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--accent2));color:var(--on);font-style:normal;font-family:var(--display);font-weight:800}.links{display:flex;gap:30px;color:var(--muted);font-size:.95rem}.links a{text-decoration:none}.links a:hover{color:var(--ink)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:15px 24px;border-radius:999px;text-decoration:none;font-weight:700;border:1px solid transparent;cursor:pointer;font:inherit;transition:transform .2s ease,box-shadow .2s ease}.btn:hover{transform:translateY(-2px)}.btn.primary{background:linear-gradient(120deg,var(--accent),var(--accent2));color:var(--on);box-shadow:0 18px 36px -18px var(--accent)}.btn.ghost{border-color:var(--soft);color:var(--ink);background:transparent}
.hero{display:grid;grid-template-columns:1.02fr .98fr;gap:clamp(36px,6vw,84px);align-items:center;padding:clamp(46px,7vw,94px) 0 clamp(62px,8vw,112px)}.pill{display:inline-flex;align-items:center;gap:9px;padding:8px 14px;border-radius:999px;border:1px solid var(--soft);color:var(--accent);font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;font-weight:700}.pill i{width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 12px var(--accent)}
h1{font-family:var(--display);font-size:clamp(3.2rem,7.4vw,6.7rem);line-height:.94;letter-spacing:-.055em;margin:22px 0 24px;font-weight:700}h1 span{color:var(--accent)}.lead{font-size:clamp(1.08rem,1.6vw,1.27rem);color:var(--muted);max-width:580px;margin:0}.actions{display:flex;gap:14px;flex-wrap:wrap;margin-top:34px}.mini-proof{display:flex;gap:28px;flex-wrap:wrap;margin-top:42px}.mini-proof div{display:grid}.mini-proof strong{font-family:var(--display);font-size:1rem}.mini-proof span{font-size:.78rem;color:var(--muted)}
.visual{position:relative;min-height:560px}.ph{margin:0;overflow:hidden;border-radius:44px;background:var(--surface);box-shadow:0 35px 80px -35px rgba(0,0,0,.55)}.ph img{width:100%;height:100%;object-fit:cover;display:block}.ph.main{position:absolute;right:0;top:0;width:77%;height:82%;border:1px solid rgba(255,255,255,.14)}.ph.a{position:absolute;left:0;bottom:0;width:43%;height:39%;border:5px solid var(--bg);border-radius:34px}.ph.b{position:absolute;right:5%;bottom:4%;width:31%;height:27%;border:5px solid var(--bg);border-radius:30px}.seal{position:absolute;left:5%;top:9%;width:112px;height:112px;border-radius:50%;background:linear-gradient(145deg,var(--accent),var(--accent2));color:var(--on);display:grid;place-items:center;text-align:center;font-family:var(--display);font-weight:700;font-size:.82rem;line-height:1.15;transform:rotate(-8deg);box-shadow:0 20px 45px -16px var(--accent)}
.variant-1 .hero{grid-template-columns:.94fr 1.06fr}.variant-1 .ph.main{right:auto;left:0}.variant-1 .ph.a{left:auto;right:0}.variant-1 .seal{left:auto;right:5%;transform:rotate(8deg)}.variant-2 .hero{grid-template-columns:1fr 1fr}.variant-2 .visual{min-height:520px}.variant-2 h1{font-size:clamp(3rem,6.3vw,5.8rem)}
.marquee{border-top:1px solid var(--soft);border-bottom:1px solid var(--soft);overflow:hidden;padding:18px 0;color:var(--muted);font-family:var(--display);font-weight:600;letter-spacing:.02em;white-space:nowrap}.marquee div{display:inline-block;animation:slide 26s linear infinite;padding-left:100%}.marquee b{color:var(--accent);padding:0 26px}.sec{padding:clamp(70px,9vw,120px) 0}.kicker{color:var(--accent);text-transform:uppercase;letter-spacing:.16em;font-size:.78rem;font-weight:800}.sec-head{display:grid;grid-template-columns:1fr .65fr;gap:40px;align-items:end}.h2{font-family:var(--display);font-size:clamp(2.25rem,4.8vw,4.25rem);line-height:1;letter-spacing:-.045em;margin:13px 0 0}.sec-head p{color:var(--muted);margin:0}
.services{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:44px}.svc-card{background:var(--surface);border:1px solid var(--soft);border-radius:30px;padding:27px 24px 30px;min-height:250px;position:relative;overflow:hidden}.svc-card:after{content:"";position:absolute;width:110px;height:110px;border-radius:50%;right:-42px;top:-42px;background:linear-gradient(135deg,var(--accent),var(--accent2));opacity:.15}.svc-num{display:inline-grid;place-items:center;width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:var(--on);font-weight:800;font-size:.8rem}.svc-card h3{font-family:var(--display);font-size:1.35rem;margin:28px 0 8px;letter-spacing:-.02em}.svc-card p{color:var(--muted);margin:0;font-size:.96rem}
.gallery-grid{display:grid;grid-template-columns:1.15fr .85fr 1fr;grid-template-rows:270px 230px;gap:14px;margin-top:40px}.g-item{position:relative;margin:0;border-radius:32px;overflow:hidden;background:var(--surface)}.g-item img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .7s ease}.g-item:hover img{transform:scale(1.04)}.g-item figcaption{position:absolute;left:16px;bottom:16px;padding:8px 13px;border-radius:999px;background:rgba(8,10,20,.68);backdrop-filter:blur(10px);color:#fff;font-size:.8rem;font-weight:600}.g1{grid-row:1/3}.g2{grid-column:2/4}.g4{grid-column:3}
.story{display:grid;grid-template-columns:1fr 1fr;gap:clamp(36px,6vw,82px);align-items:center}.story-img{border-radius:48px;overflow:hidden;min-height:500px;position:relative}.story-img img{width:100%;height:100%;min-height:500px;object-fit:cover;display:block}.story-copy p{color:var(--muted);font-size:1.08rem}.values{list-style:none;padding:0;margin:30px 0 0;display:grid;gap:12px}.values li{display:flex;align-items:center;gap:12px;font-weight:600}.values span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--on);font-size:.8rem}
.cta-panel{border-radius:52px;padding:clamp(34px,6vw,74px);background:linear-gradient(130deg,var(--accent),var(--accent2));color:var(--on);display:grid;grid-template-columns:.9fr 1.1fr;gap:48px;align-items:center;box-shadow:0 45px 100px -46px var(--accent)}.cta-panel .kicker{color:inherit;opacity:.75}.cta-panel .h2{color:inherit}.cta-panel p{opacity:.82}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.form-grid input,.form-grid textarea{width:100%;padding:14px 16px;border-radius:17px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.14);color:inherit;font:inherit;outline:none}.form-grid textarea{grid-column:1/-1;min-height:112px;resize:vertical}.form-grid input::placeholder,.form-grid textarea::placeholder{color:inherit;opacity:.65}.form-grid .btn{grid-column:1/-1;background:var(--bg);color:var(--ink);box-shadow:none}.ok{display:none;margin-top:10px;font-weight:700}.ok.show{display:block}
footer{padding:46px 0;color:var(--muted);font-size:.86rem;display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}footer b{color:var(--ink)}
@keyframes slide{to{transform:translateX(-100%)}}
@media(max-width:920px){.links{display:none}.hero,.story,.cta-panel,.sec-head{grid-template-columns:1fr}.visual{min-height:500px}.services{grid-template-columns:1fr 1fr}.gallery-grid{grid-template-columns:1fr 1fr;grid-template-rows:240px 220px 240px}.g1{grid-row:auto}.g2{grid-column:auto}.g4{grid-column:auto}.sec-head{gap:14px}}
@media(max-width:620px){h1{font-size:clamp(2.9rem,15vw,4.6rem)}.visual{min-height:420px}.ph.main{width:84%;height:80%}.ph.a{width:47%;height:36%}.ph.b{width:34%;height:24%}.seal{width:92px;height:92px;font-size:.7rem}.services{grid-template-columns:1fr}.gallery-grid{grid-template-columns:1fr;grid-template-rows:auto}.g-item{height:240px}.story-img,.story-img img{min-height:340px}.form-grid{grid-template-columns:1fr}.nav .btn{padding:12px 16px}.sec{padding:60px 0}}
@media print{.amb{display:none!important}[data-reveal]{animation:none!important;opacity:1!important;transform:none!important}body{background-attachment:scroll!important}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
</style></head><body class="variant-${variant}">
<header class="wrap"><nav class="nav"><a class="brand" href="#"><i>${esc((name||"Y").charAt(0).toUpperCase())}</i>${esc(name)}</a><div class="links"><a href="#services">DÃ©couvrir</a><a href="#galerie">Galerie</a><a href="#histoire">Notre approche</a><a href="#contact">Contact</a></div><a class="btn primary" href="#contact">${esc(kit.cta)}</a></nav></header>
<main>
<section class="wrap hero">
 <div class="hero-copy"><span class="pill"><i></i>${esc(kit.eyebrow)}</span><h1>${esc(name)}<span>.</span></h1><p class="lead">${esc(kit.lead)}</p><div class="actions"><a class="btn primary" href="#contact">${esc(kit.cta)} â</a><a class="btn ghost" href="#services">Voir lâessentiel</a></div><div class="mini-proof"><div><strong>Accueil humain</strong><span>On vous Ã©coute vraiment</span></div><div><strong>Sur mesure</strong><span>Chaque dÃ©tail compte</span></div><div><strong>RÃ©ponse simple</strong><span>Sans dÃ©tour inutile</span></div></div></div>
 <div class="visual"><figure class="ph main"><img src="${pic(0)}" alt="${esc(alt(0))}" onerror="${fallback(0)}"></figure><figure class="ph a"><img src="${pic(1)}" alt="${esc(alt(1))}" loading="lazy" onerror="${fallback(1)}"></figure><figure class="ph b"><img src="${pic(2)}" alt="${esc(alt(2))}" loading="lazy" onerror="${fallback(2)}"></figure><div class="seal">YIRI<br>CRÃATION</div></div>
</section>
<div class="marquee"><div>${kit.values.map(v=>`<b>â¦</b>${esc(v)}`).join(" ")}<b>â¦</b>${esc(name)}</div></div>
<section class="wrap sec" id="services"><div class="sec-head"><div><span class="kicker">Ce que nous faisons</span><h2 class="h2">Lâessentiel,<br>bien fait.</h2></div><p>Une expÃ©rience pensÃ©e pour aller Ã  lâessentiel sans sacrifier la qualitÃ©, avec une attention sincÃ¨re portÃ©e Ã  chaque Ã©tape.</p></div><div class="services">${serviceCards}</div></section>
<section class="wrap sec" id="galerie"><div class="sec-head"><div><span class="kicker">En images</span><h2 class="h2">LâatmosphÃ¨re.</h2></div><p>Quelques aperÃ§us de lâunivers et du soin apportÃ© au cadre.</p></div><div class="gallery-grid">${galleryCards}</div></section>
<section class="wrap sec story" id="histoire"><div class="story-img"><img src="${pic(7)}" alt="${esc(alt(3))}" loading="lazy" onerror="${fallback(7)}"></div><div class="story-copy"><span class="kicker">Notre approche</span><h2 class="h2">Simple, juste,<br>humain.</h2><p>${esc(kit.about)}</p><ul class="values">${valueRows}</ul></div></section>
<section class="wrap sec" id="contact"><div class="cta-panel"><div><span class="kicker">Contact</span><h2 class="h2">Parlons de votre projet.</h2><p>Laissez-nous un message. Nous vous rÃ©pondrons avec attention.</p></div><form id="contactForm"><div class="form-grid"><input aria-label="Votre nom" placeholder="Votre nom" required><input aria-label="Votre e-mail" type="email" placeholder="Votre e-mail" required><textarea aria-label="Votre message" placeholder="Dites-nous ce que vous souhaitezâ¦" required></textarea><button class="btn" type="submit">Envoyer le message</button></div><div class="ok" id="ok">Merci ! Votre message a bien Ã©tÃ© enregistrÃ©. Nous revenons vers vous rapidement.</div></form></div></section>
</main>
<footer class="wrap"><span>Â© ${new Date().getFullYear()} <b>${esc(name)}</b>. Tous droits rÃ©servÃ©s.</span><span>Site crÃ©Ã© avec Yiri Â· Visuels dâillustration Ã  personnaliser</span></footer>
<script>document.getElementById('contactForm').addEventListener('submit',function(e){e.preventDefault();if(!this.reportValidity())return;document.getElementById('ok').classList.add('show');this.reset();});</script>
</body></html>`;
}


function isDark(hex) {
  const h = hex.replace('#',''); const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
  return (0.299*r + 0.587*g + 0.114*b) < 128;
}

// --- KV helpers ---
async function getIndex(env, client) { return (await env.YIRI_KV.get("projects:" + client, "json")) || []; }
async function putIndex(env, client, arr) { await env.YIRI_KV.put("projects:" + client, JSON.stringify(arr.slice(0, 80))); }
function metaOf(p) { return { id:p.id, name:p.name, slug:p.slug, themeName:p.theme?.paletteName, accent:p.theme?.accent, bg:p.theme?.bg, ink:p.theme?.ink, display:p.theme?.display, createdAt:p.createdAt, updatedAt:p.updatedAt, published:p.published, preview:!!p.preview, previewUrl:p.previewUrl||null, url:p.url, engine:p.engine, excerpt:p.excerpt, layout:p.theme&&p.theme.layout ? p.theme.layout : "" }; }
async function quotaInfo(env, client) {
  const key = "quota:" + client + ":" + new Date().toISOString().slice(0,10);
  const used = Number((await env.YIRI_KV.get(key)) || 0);
  return { planMode: "free_period", dailyLimit: DAILY_LIMIT, used, remaining: Math.max(0, DAILY_LIMIT - used), banner: "Yiri est gratuit pendant une pÃ©riode limitÃ©e." };
}
async function bumpQuota(env, client) {
  const key = "quota:" + client + ":" + new Date().toISOString().slice(0,10);
  const used = Number((await env.YIRI_KV.get(key)) || 0) + 1;
  await env.YIRI_KV.put(key, String(used), { expirationTtl: 172800 });
  return used;
}

// --- chiffrement des clÃ©s utilisateur ---
function b64(bytes) { let s = ""; const a = new Uint8Array(bytes); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
function unb64(s) { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
async function aesKey(env) {
  const raw = new TextEncoder().encode(env.YIRI_ENC_KEY || "yiri-mvp-dev-secret-change-me");
  const digest = await crypto.subtle.digest("SHA-256", raw);
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function encryptSecret(text, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await aesKey(env);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return { iv: b64(iv), ct: b64(ct) };
}
async function decryptSecret(rec, env) {
  const key = await aesKey(env);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(rec.iv) }, key, unb64(rec.ct));
  return new TextDecoder().decode(pt);
}
const PROVIDERS = ["openrouter", "openai", "cloudflare", "github"];
async function keyMeta(env, client, provider) {
  const rec = await env.YIRI_KV.get("cred:" + client + ":" + provider, "json");
  if (!rec) return { provider, connected: false };
  return { provider, connected: true, label: rec.label, last4: rec.last4, createdAt: rec.createdAt };
}

function sseHeaders() {
  return { ...CORS, "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", "connection": "keep-alive", "x-accel-buffering": "no" };
}
function sseResponse(run) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = function (ev) { if (closed) return; try { controller.enqueue(encoder.encode("data: " + JSON.stringify(ev) + "\n\n")); } catch (e) {} };
      try { const result = await run(send); send(Object.assign({ type: "result" }, result)); }
      catch (e) { send({ type: "error", message: (e && e.message) ? e.message : String(e) }); }
      finally { closed = true; try { controller.close(); } catch (e) {} }
    }
  });
  return new Response(stream, { headers: sseHeaders() });
}
function b64Utf8(str) {
  const bytes = new TextEncoder().encode(String(str));
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin);
}

async function persistImages(env, html, photos) {
  let out = String(html || "");
  const list = (Array.isArray(photos) ? photos : []).filter(function (ph) { return typeof ph === "string"; });
  const pairs = await Promise.all(list.map(async function (ph) {
    if (ph.indexOf("data:image/") === 0) {
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      await env.YIRI_KV.put("img:" + id, ph);
      return { ph: ph, url: API_ORIGIN + "/i/" + id };
    }
    return { ph: ph, url: ph };
  }));
  for (const pair of pairs) { if (pair.ph.indexOf("data:image/") === 0) out = out.split(pair.ph).join(pair.url); }
  return { html: out, photos: pairs.map(function (pair) { return pair.url; }) };
}

function fallbackBrief(prompt) {
  const low = String(prompt || "").toLowerCase();
  const qs = [];
  qs.push("Quel est le nom exact du projet ou de l'entreprise ?");
  if (/restaurant|maquis|bar|cafÃ©|cafe|cuisine|pÃ¢tisserie|patisserie/.test(low)) qs.push("Quels plats ou spÃ©cialitÃ©s veux-tu mettre en avant, et quels sont tes horaires ?");
  else if (/Ã©cole|ecole|Ã©cole|formation|cours|universitÃ©|universite/.test(low)) qs.push("Quelles classes, formations ou valeurs veux-tu prÃ©senter en prioritÃ© ?");
  else if (/portfolio|photographe|artiste|crÃ©atif|creatif|designer/.test(low)) qs.push("Quels sont tes meilleurs projets ou rÃ©alisations Ã  montrer, et comment te prÃ©sentes-tu en une phrase ?");
  else if (/boutique|magasin|vente|commerce|salon|coiffure|mode|couture/.test(low)) qs.push("Quels produits ou services veux-tu prÃ©senter, avec quels tarifs indicatifs ?");
  else qs.push("Quelles informations essentielles veux-tu prÃ©senter (services, histoire, horaires, tarifs, galerie) ?");
  qs.push("Quel style prÃ©fÃ¨res-tu (sobre et Ã©lÃ©gant, chaleureux et colorÃ©, moderne) et as-tu des couleurs Ã  imposer ?");
  qs.push("Quel moyen de contact afficher (tÃ©lÃ©phone, WhatsApp, e-mail, adresse) et dans quelle ville es-tu situÃ© ?");
  return { intro: "Pour que le site te ressemble vraiment, rÃ©ponds Ã  ces quelques questions :", questions: qs.slice(0, 5) };
}
function parseBrief(raw, prompt) {
  const t = String(raw || "").replace(/```json|```/gi, "").trim();
  let obj = null; const a = t.indexOf("{"); const b = t.lastIndexOf("}");
  if (a >= 0 && b > a) { try { obj = JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  let qs = [];
  if (obj && Array.isArray(obj.questions)) qs = obj.questions.map(function (x) { return typeof x === "string" ? x : (x && x.q ? x.q : (x && x.question ? x.question : "")); }).filter(Boolean);
  if (qs.length < 2) {
    const hits = t.match(/[^?{}\[\]"]+\?/g) || [];
    qs = hits.map(function (x) { return x.replace(/^[\s,;:"'Â«Â»\-\d\.\)]+/, "").replace(/^intro\s*:\s*/i, "").replace(/\s+/g, " ").trim(); }).filter(function (q) { return q.length >= 8 && !/^intro/i.test(q); });
  }
  if (qs.length < 2) {
    const m = t.match(/"?questions"?\s*:\s*\[([\s\S]*?)\]/i);
    if (m) qs = m[1].split(/,\s*(?=["A-ZÃÃÃÃÃÃÃÃÃÃÃÃÃÃÃ])|",\s*"/).map(function (x) { return x.replace(/^[\s,"']+|[\s,"']+$/g, "").trim(); });
  }
  qs = qs.map(function (q) { return String(q).replace(/^["'Â«\s]+|["'Â»\s]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 220); }).filter(function (q) { return q.length >= 5; }).slice(0, 5);
  if (qs.length < 2) return fallbackBrief(prompt);
  let intro = "";
  if (obj && typeof obj.intro === "string") intro = obj.intro.trim();
  if (!intro) { const mi = t.match(/intro["']?\s*:\s*["']?([^",\n{}\[\]]+)/i); if (mi) intro = mi[1].trim(); }
  if (!intro) intro = "Pour que le site te ressemble vraiment, rÃ©ponds Ã  ces quelques questions :";
  return { intro: intro.slice(0, 220), questions: qs };
}
async function buildBrief(env, client, prompt) {
  const model = await getModelFor(env, client);
  if (!model) { const fb = fallbackBrief(prompt); fb.model = "Questions standard"; return fb; }
  const sys = "Tu es Naya, stratÃ¨ge de Yiri, un studio de crÃ©ation de sites web. On te donne l'idÃ©e d'un site. Pose entre 3 et 5 questions COURTES, concrÃ¨tes et personnalisÃ©es pour obtenir les informations qui manquent vraiment avant de gÃ©nÃ©rer le site : nom exact, activitÃ©, informations clÃ©s Ã  afficher, style ou couleurs, contact, photos, ton. N'inclus aucune question Ã  laquelle la demande rÃ©pond dÃ©jÃ . Chaque question doit tenir en une seule phrase de moins de 140 caractÃ¨res, en franÃ§ais, tutoiement. RÃ©ponds UNIQUEMENT par un objet JSON valide, sans texte autour : {\"intro\":\"une phrase courte\",\"questions\":[\"question 1\",\"question 2\",\"question 3\"]}";
  const messages = [ { role: "system", content: sys }, { role: "user", content: "IdÃ©e du site :\n" + prompt } ];
  try { const raw = await streamModelText(model, env, messages, { max_tokens: 520, temperature: 0.5, minLength: 1 }, null); const br = parseBrief(raw, prompt); br.model = model.label; return br; }
  catch (e) { const fb = fallbackBrief(prompt); fb.model = "Questions standard"; return fb; }
}
async function handleBrief(request, env) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("DÃ©cris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caractÃ¨res max).");
  const brief = await buildBrief(env, client, prompt);
  return json({ ok: true, intro: brief.intro, questions: brief.questions, model: brief.model || "" });
}

function sigClean(s){
  return String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#0*39;|&rsquo;|&apos;/gi, "'").replace(/&eacute;/gi, "Ã©").replace(/&egrave;/gi, "Ã¨").replace(/&agrave;/gi, "Ã ").replace(/&ccedil;/gi, "Ã§").replace(/&ocirc;/gi, "Ã´").replace(/&icirc;/gi, "Ã®").replace(/&ecirc;/gi, "Ãª").replace(/&u([0-9a-f]{4})/gi, function(_,h){ try{return String.fromCharCode(parseInt(h,16));}catch(e){return "";} }).replace(/\s+/g, " ").trim();
}
function sigExtract(sourceHtml, prompt, kit, nameHint){
  const src = String(sourceHtml || "");
  const body = src.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ");
  const tm = src.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = tm ? sigClean(tm[1]) : "";
  const tokens = []; const re = /<(h[1-4]|p|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi; let mm;
  while ((mm = re.exec(body))) { const txt = sigClean(mm[2]); if (txt && txt.length >= 3) tokens.push({ tag: mm[1].toLowerCase(), text: txt }); }
  const generic = /^(accueil|services?|nos services|notre histoire|histoire|galerie|contact|menu|envoyer|dÃ©couvrir|voir|en savoir plus|bienvenue.*|retour|haut|nous contacter|contactez-nous|rÃ©servez.*|rÃ©server.*|commencez.*|prÃªt.*|appelez.*|demandez.*|devis.*)$/i;
  const seen = {}; const features = []; let pending = "";
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.tag === "h2" || tk.tag === "h3" || tk.tag === "h4") pending = tk.text;
    else if ((tk.tag === "p" || tk.tag === "blockquote") && pending) {
      const t = pending; pending = "";
      const k = t.toLowerCase();
      if (!generic.test(t) && t.length <= 95 && tk.text.length >= 18 && tk.text.length <= 300 && !seen[k]) { seen[k] = 1; features.push([t, tk.text]); }
    }
  }
  const cleanFeatures = features.filter(function(f){ return f[0].length >= 4 && f[1].length >= 18; }).slice(0, 4);
  const paras = tokens.filter(function(t){ return t.tag === "p" && t.text.length >= 28 && t.text.length <= 460; }).map(function(t){ return t.text; });
  const tagline = paras.find(function(p){ return !cleanFeatures.some(function(f){ return f[1] === p; }) && p.length >= 24 && p.length <= 170; }) || kit.lead;
  const about = paras.filter(function(p){ return p.length >= 80 && p !== tagline; }).sort(function(a,b){ return b.length - a.length; })[0] || kit.about;
  const ptxt = String(prompt || "");
  let phone = "";
  const pm = ptxt.match(/(?:TÃ©lÃ©phone|Telephone|TÃ©l|Tel|WhatsApp|Contact|Appel)\s*:\s*([+0-9][0-9\s.\-()]{6,22})/i) || ptxt.match(/(?:\+226)[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}/);
  if (pm) phone = String(pm[1] || pm[0]).trim();
  let address = ""; const am = ptxt.match(/Adresse\s*:\s*([^\n.<]{4,120})/i); if (am) address = am[1].trim();
  let hours = ""; const hm = ptxt.match(/(?:heures|horaires)[^:\n]*:\s*([^\n.<]{4,140})/i); if (hm) hours = hm[1].trim();
  return { title: title, features: cleanFeatures, tagline: tagline, about: about, phone: phone, address: address, hours: hours };
}
function signatureHtml(theme, prompt, nameHint, photos, sourceHtml, aiLabel, override){
  const m = (theme && theme.paletteName) ? theme : themeMeta(theme);
  let kit = Object.assign({}, pickSiteKit(prompt));
  const lowP = String(prompt || "").toLowerCase();
  if (/boulangerie|p[aÃ¢]tisserie/.test(lowP)) {
    kit = Object.assign(kit, { eyebrow: "Boulangerie artisanale", cta: "Commander", about: kit.about, values: ["PÃ¢te au levain", "Cuit chaque matin", "IngrÃ©dients choisis"], services: [["Pain au levain", "Un pain gÃ©nÃ©reux, prÃ©parÃ© avec patience et cuit chaque matin."], ["Baguette traditionnelle", "Une croÃ»te dorÃ©e et une mie alvÃ©olÃ©e, dans les rÃ¨gles de lâart."], ["Viennoiseries pur beurre", "Des feuilletÃ©s gÃ©nÃ©reux, laminÃ©s avec soin."], ["Commandes & Ã©vÃ©nements", "Des attentions gourmandes pour vos moments Ã  partager."]], captions: ["Le pain au levain", "La vitrine du matin", "Dans le fournil", "Les viennoiseries", "Une adresse gourmande"] });
  } else if (/dentiste|cabinet dentaire|orthodont/.test(lowP)) {
    kit = Object.assign(kit, { eyebrow: "SantÃ© & sourire", cta: "Prendre rendez-vous" });
  }
  const C = sigExtract(sourceHtml, prompt, kit, nameHint);
  if (!C.footer && sourceHtml) { const mf = String(sourceHtml).match(/<footer class="wrap">[\s\S]*<span>([^<]*)<\/span><\/footer>/); if (mf) C.footer = mf[1].trim(); }
  const O = (override && typeof override === "object") ? override : null;
  if (O) {
    if (Array.isArray(O.features) && O.features.length) C.features = O.features.filter(function(f){ return Array.isArray(f) && f[0] && f[1]; }).slice(0, 4);
    if (typeof O.tagline === "string" && O.tagline.trim()) C.tagline = O.tagline.trim();
    if (typeof O.about === "string" && O.about.trim()) C.about = O.about.trim();
    if (typeof O.phone === "string") C.phone = O.phone.trim();
    if (typeof O.address === "string") C.address = O.address.trim();
    if (typeof O.hours === "string") C.hours = O.hours.trim();
    if (typeof O.footer === "string" && O.footer.trim()) C.footer = O.footer.trim();
    if (Array.isArray(O.values) && O.values.length) kit = Object.assign({}, kit, { values: O.values.map(String).map(function(x){return x.trim();}).filter(Boolean).slice(0, 4) });
    if (typeof O.cta === "string" && O.cta.trim()) kit = Object.assign({}, kit, { cta: O.cta.trim() });
    if (typeof O.eyebrow === "string" && O.eyebrow.trim()) kit = Object.assign({}, kit, { eyebrow: O.eyebrow.trim() });
  }
  let name = String((O && O.name) || nameHint || C.title || inferName(prompt) || "Nouveau projet").replace(/[<>]/g, "").trim();
  if (!name || name.toLowerCase() === "document") name = "Nouveau projet";
  const seed = hashStr(prompt + "|" + name);
  const LAYOUT_VARIANTS = { "split Ã©ditorial": 0, "manifeste centrÃ©": 4, "immersion plein Ã©cran": 2, "grille suisse": 5, "carte postale": 3, "magazine": 1, "produit": 0, "portrait typographique": 4, "vitrine chaleureuse": 3, "galerie cinÃ©tique": 2 };
  let variant = Object.prototype.hasOwnProperty.call(LAYOUT_VARIANTS, m.layout) ? LAYOUT_VARIANTS[m.layout] : (seed % 6);
  variant = (variant + (seed % 2)) % 6;
  const dark = isDark(m.bg);
  const onAccent = isDark(m.accent) ? "#FFFFFF" : "#17101C";
  const slug = slugify(name);
  const soft = dark ? "rgba(255,255,255,.14)" : "rgba(34,20,50,.09)";
  const own = Array.isArray(photos) ? photos.filter(function(x){ return typeof x === "string" && /^(https:\/\/|data:image\/(jpeg|jpg|png|webp);base64,)/i.test(x); }) : [];
  const noPhoto = /(?:sans\s+photos?|pas\s+de\s+photos?|aucune\s+photo|photos?\s*[:\-]?\s*non\b|\bnon\s+(?:pour\s+les\s+)?photos?)/i.test(String(prompt || ""));
  const allowPhotos = !noPhoto;
  const pic = function(i){ return own[i] || ("https://images.unsplash.com/" + kit.images[i % kit.images.length] + "?auto=format&fit=crop&w=1600&q=82"); };
  const alt = function(i){ return (kit.captions[i % kit.captions.length] || name) + " â " + name; };
  const fb = function(i){ return "this.onerror=null;this.src='https://picsum.photos/seed/" + slug + "-sig-" + i + "/1400/1000'"; };
  const features = C.features.slice(0, 4);
  const fallbacks = kit.services || [];
  let fIdx = 0;
  while (features.length < 3 && fallbacks.length) {
    const f = fallbacks[fIdx % fallbacks.length]; fIdx++;
    if (!features.some(function(x){ return x[0].toLowerCase() === String(f[0]).toLowerCase(); })) features.push([f[0], f[1]]);
    if (fIdx > fallbacks.length * 2) break;
  }
  if (!features.length) features.push(["Un accueil sur mesure", "Une expÃ©rience pensÃ©e avec attention pour rÃ©pondre Ã  l'essentiel."]);
  const ICONS = [
    '<path d="M12 2.5l1.9 5.7 6 1L15.1 13l.7 6-3.8-3.1L8.2 19l.7-6-4.8-3.8 6-1z"/>',
    '<path d="M4 19V9m5 10V5m5 14v-7m5 7V8"/>',
    '<path d="M12 21s-7-4.3-7-10a4.5 4.5 0 018-2.8A4.5 4.5 0 0119 11c0 5.7-7 10-7 10z"/>',
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    '<path d="M12 3l7 4v5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V7z"/><path d="M9 12l2 2 4-4"/>',
    '<path d="M12 3c4 0 7 3 7 7 0 5-7 11-7 11S5 15 5 10c0-4 3-7 7-7z"/><circle cx="12" cy="10" r="2.4"/>',
    '<path d="M5 12h14M13 6l6 6-6 6"/>',
    '<path d="M6 3h4l2 5-3 2a13 13 0 006 6l2-3 5 2v4a2 2 0 01-2 2A17 17 0 013 6a2 2 0 012-3z"/>',
    '<path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/>',
    '<path d="M4 20c3-9 8-14 16-16-2 8-7 13-16 16z"/><path d="M4 20l7-7"/>',
    '<path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/>',
    '<path d="M3 12a9 9 0 1018 0 9 9 0 10-18 0"/><path d="M12 8v8m-4-4h8"/>'
  ];
  const svg = function(idx){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[Math.abs(idx) % ICONS.length] + '</svg>'; };
  const nameWords = name.split(/\s+/).filter(Boolean);
  const titleHtml = nameWords.length > 1 ? esc(nameWords.slice(0, -1).join(" ")) + ' <span class="grad">' + esc(nameWords[nameWords.length - 1]) + '</span><span class="dot">.</span>' : '<span class="grad">' + esc(name) + '</span><span class="dot">.</span>';
  const tagline = (C.tagline || kit.lead || "").slice(0, 240);
  const about = (C.about || kit.about || "").slice(0, 620);
  const values = (kit.values || []).slice(0, 4).map(function(v){ return '<li><span class="chk">' + svg(4) + '</span>' + esc(v) + '</li>'; }).join("");
  const proof = (kit.values || []).slice(0, 3).map(function(v){ return '<span class="proof-pill">' + svg(11) + esc(v) + '</span>'; }).join("");
  const featureCards = features.map(function(f, i){
    return '<article class="feat" data-reveal>' +
      '<div class="feat-top"><span class="feat-ico">' + svg(i) + '</span><span class="feat-num">0' + (i + 1) + '</span></div>' +
      '<div><h3>' + esc(f[0]) + '</h3><p>' + esc(f[1]) + '</p></div>' +
      '<a class="feat-link" href="#contact" aria-label="En savoir plus">' + svg(6) + '</a>' +
    '</article>';
  }).join("");
  const quoteTile = '<article class="feat feat-quote' + (features.length >= 4 ? ' wide' : '') + '" data-reveal>' +
    '<div class="stars" aria-hidden="true"><span>â</span><span>â</span><span>â</span><span>â</span><span>â</span></div>' +
    '<p>Â« ' + esc((kit.lead || tagline).slice(0, 150)) + ' Â»</p>' +
    '<div class="quote-by"><span class="q-av">' + esc(name.charAt(0).toUpperCase()) + '</span><span><b>' + esc(name) + '</b><small>LâexpÃ©rience, en confiance</small></span></div>' +
  '</article>';
  const ctaTile = '<article class="feat feat-cta" data-reveal>' +
    '<span class="feat-ico light">' + svg(6) + '</span>' +
    '<div><h3>' + esc(kit.cta || "Parlons de votre projet") + '</h3><p>Un Ã©change simple pour donner vie Ã  votre idÃ©e.</p></div>' +
    '<a class="btn light" href="#contact">Ãcrire maintenant</a>' +
  '</article>';
  const manyGallery = own.length >= 8;
  const galleryImgs = allowPhotos ? (manyGallery ? own.map(function(u, i){ var cap = (kit.captions && kit.captions[i % kit.captions.length]) || ("Photo " + (i + 1)); return '<figure class="g gm' + (i % 8) + '" data-reveal data-lb="' + i + '"><img src="' + u + '" alt="' + esc(cap + " â " + name) + '" loading="lazy" decoding="async" onerror="' + fb(i) + '"><figcaption>' + esc(cap + " Â· " + String(i + 1).padStart(2, "0")) + '</figcaption></figure>'; }).join("") : [1,2,3,4,5].map(function(n, i){ return '<figure class="g g' + (i + 1) + '" data-reveal data-lb="' + i + '"><img src="' + pic(n) + '" alt="' + esc(alt(n)) + '" loading="lazy" onerror="' + fb(n) + '"><figcaption>' + esc(kit.captions[(n + 1) % kit.captions.length]) + '</figcaption></figure>'; }).join("")) : "";
  const heroArt = allowPhotos
    ? '<div class="hero-art" data-reveal>' +
        '<div class="art-main"><img src="' + pic(0) + '" alt="' + esc(alt(0)) + '" fetchpriority="high" decoding="async" onerror="' + fb(0) + '"><span class="art-cap"><span class="live"></span>' + esc(kit.eyebrow || "Lâunivers") + '</span></div>' +
        '<div class="art-secondary"><img src="' + pic(6) + '" alt="' + esc(alt(6)) + '" decoding="async" onerror="' + fb(6) + '"></div>' +
        '<div class="art-badge"><span class="badge-ico">' + svg(10) + '</span><span><b>Fait avec soin</b><small>pour vous</small></span></div>' +
        '<div class="art-rating"><span class="rate-ico">' + svg(0) + '</span><span><b>5,0</b><small>Une expÃ©rience qui inspire confiance</small></span></div>' +
        '<span class="ring r1"></span><span class="ring r2"></span>' +
      '</div>'
    : '<div class="hero-art abstract" data-reveal>' +
        '<div class="abstract-card ac1"><span>' + svg(0) + '</span><b>' + esc(kit.eyebrow || "CrÃ©ation") + '</b><small>Une identitÃ© qui vous ressemble</small></div>' +
        '<div class="abstract-card ac2">' + svg(2) + '<span>' + esc(name) + '</span></div>' +
        '<div class="abstract-orb o1"></div><div class="abstract-orb o2"></div><div class="abstract-orb o3"></div>' +
        '<div class="abstract-ring"></div>' +
      '</div>';
  const storyVisual = allowPhotos
    ? '<div class="story-visual" data-reveal><div class="story-img"><img src="' + pic(7) + '" alt="' + esc(alt(7)) + '" loading="lazy" onerror="' + fb(7) + '"></div><div class="story-badge"><span class="badge-ico">' + svg(4) + '</span><span><b>' + esc(kit.values && kit.values[0] ? kit.values[0] : "QualitÃ©") + '</b><small>au quotidien</small></span></div></div>'
    : '<div class="story-visual abstract-mini" data-reveal><span class="big-ico">' + svg(9) + '</span><b>' + esc(name) + '</b><small>Une approche simple, juste, humaine.</small></div>';
  const contactRows = [];
  if (C.phone) contactRows.push('<a class="contact-row" href="tel:' + esc(C.phone.replace(/[^+0-9]/g, "")) + '"><span>' + svg(7) + '</span><span><small>TÃ©lÃ©phone</small><b>' + esc(C.phone) + '</b></span></a>');
  if (C.address) contactRows.push('<div class="contact-row"><span>' + svg(5) + '</span><span><small>Adresse</small><b>' + esc(C.address) + '</b></span></div>');
  if (C.hours) contactRows.push('<div class="contact-row"><span>' + svg(3) + '</span><span><small>Horaires</small><b>' + esc(C.hours) + '</b></span></div>');
  if (!contactRows.length) contactRows.push('<div class="contact-row"><span>' + svg(8) + '</span><span><small>Ãcrivez-nous</small><b>Le formulaire est Ã  votre Ã©coute</b></span></div>');
  const fontHref = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&family=Space+Grotesk:wght@500;600;700&family=Sora:wght@500;600;700&family=Fraunces:wght@600;700&family=Bricolage+Grotesque:wght@600;700&family=Cormorant+Garamond:wght@600;700&family=Libre+Baskerville:wght@400;700&family=Syne:wght@600;700&family=Lora:wght@600;700&family=Outfit:wght@500;600;700&family=Instrument+Serif&family=Urbanist:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Montserrat:wght@500;600;700&family=Work+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&family=Nunito+Sans:wght@400;600;700&display=swap";
  const H = [];
  H.push('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">');
  H.push('<title>' + esc(name) + '</title><meta name="yiri-engine" content="signature"><meta name="description" content="' + esc(tagline) + '">');
  H.push('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="' + fontHref + '" rel="stylesheet">');
  H.push('<style>');
  H.push(':root{--bg:' + m.bg + ';--surface:' + m.surface + ';--ink:' + m.ink + ';--muted:' + m.muted + ';--accent:' + m.accent + ';--accent2:' + m.accent2 + ';--display:' + m.display + ';--body:' + m.body + ';--on:' + onAccent + ';--soft:' + soft + '}');
  H.push('*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;background:var(--bg);background-image:radial-gradient(circle at 7% 4%,color-mix(in srgb,var(--accent) 20%,transparent),transparent 27%),radial-gradient(circle at 94% 10%,color-mix(in srgb,var(--accent2) 24%,transparent),transparent 31%),radial-gradient(circle at 50% 100%,color-mix(in srgb,var(--accent2) 12%,transparent),transparent 38%);background-attachment:fixed;color:var(--ink);font-family:var(--body);line-height:1.62;font-size:17px;overflow-x:hidden;-webkit-font-smoothing:antialiased}');
  H.push('a{color:inherit;text-decoration:none}img{display:block;max-width:100%}::selection{background:var(--accent);color:var(--on)}.wrap{width:min(1240px,92vw);margin:auto;position:relative;z-index:2}');
  H.push('.amb{position:fixed;pointer-events:none;filter:blur(80px);opacity:.28;z-index:0;border-radius:50%}.amb.a{width:420px;height:420px;left:-160px;top:8%;background:var(--accent);animation:drift 18s ease-in-out infinite alternate}.amb.b{width:380px;height:380px;right:-140px;top:38%;background:var(--accent2);animation:drift 22s ease-in-out infinite alternate-reverse}.amb.c{width:300px;height:300px;left:34%;bottom:-140px;background:color-mix(in srgb,var(--accent) 70%,var(--accent2));animation:drift 26s ease-in-out infinite alternate}');
  H.push('.site-header{position:sticky;top:14px;z-index:30;padding-top:14px}.nav-shell{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:10px 12px 10px 16px;border:1px solid color-mix(in srgb,var(--ink) 9%,transparent);border-radius:999px;background:color-mix(in srgb,var(--surface) 78%,transparent);backdrop-filter:blur(20px);box-shadow:0 18px 50px -30px color-mix(in srgb,var(--ink) 42%,transparent),inset 0 1px 0 rgba(255,255,255,.75)}');
  H.push('.brand{display:flex;align-items:center;gap:11px;font-family:var(--display);font-weight:800;font-size:1.18rem;letter-spacing:-.03em;min-width:0}.brand-mark{width:38px;height:38px;flex:0 0 38px;border-radius:13px;display:grid;place-items:center;color:var(--on);background:linear-gradient(135deg,var(--accent),var(--accent2));box-shadow:0 10px 24px -10px var(--accent);font-family:var(--display);font-weight:800;font-size:1rem}.brand-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:230px}.links{display:flex;align-items:center;gap:4px;font-size:.9rem;color:var(--muted)}.links a{padding:9px 13px;border-radius:999px;transition:.2s ease}.links a:hover{color:var(--ink);background:var(--soft)}');
  H.push('.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;padding:14px 22px;border-radius:999px;font-family:var(--body);font-size:.9rem;font-weight:800;letter-spacing:-.01em;border:1px solid transparent;cursor:pointer;transition:transform .22s ease,box-shadow .22s ease,background .22s ease;white-space:nowrap}.btn:hover{transform:translateY(-2px)}.btn svg{width:17px;height:17px}.btn.primary{background:linear-gradient(120deg,var(--accent),var(--accent2));color:var(--on);box-shadow:0 18px 34px -16px color-mix(in srgb,var(--accent) 80%,transparent)}.btn.primary:hover{box-shadow:0 24px 44px -16px color-mix(in srgb,var(--accent) 90%,transparent)}.btn.ghost{background:color-mix(in srgb,var(--surface) 72%,transparent);border-color:color-mix(in srgb,var(--ink) 12%,transparent);color:var(--ink);backdrop-filter:blur(12px)}.btn.light{background:var(--surface);color:var(--ink);box-shadow:0 16px 30px -18px rgba(0,0,0,.28)}');
  H.push('.hero{display:grid;grid-template-columns:1.03fr .97fr;gap:clamp(34px,6vw,80px);align-items:center;padding:clamp(46px,6vw,86px) 0 clamp(54px,7vw,96px);min-height:76vh}.eyebrow{display:inline-flex;align-items:center;gap:9px;width:fit-content;padding:8px 13px;border-radius:999px;border:1px solid color-mix(in srgb,var(--accent) 25%,transparent);background:color-mix(in srgb,var(--surface) 72%,transparent);color:var(--accent);font-size:.72rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;backdrop-filter:blur(10px)}.eyebrow .live{width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 16%,transparent);animation:pulse 2.4s ease-in-out infinite}');
  H.push('h1{font-family:var(--display);font-size:clamp(3.15rem,7.6vw,7rem);line-height:.9;letter-spacing:-.065em;margin:22px 0 24px;font-weight:800;text-wrap:balance}.grad{background:linear-gradient(100deg,var(--accent),var(--accent2),var(--accent));background-size:220% auto;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:shine 8s linear infinite}.dot{color:var(--accent2)}.lead{font-size:clamp(1.05rem,1.5vw,1.24rem);color:var(--muted);max-width:58ch;margin:0}.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}.proof{display:flex;flex-wrap:wrap;gap:9px;margin-top:36px}.proof-pill{display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border-radius:999px;background:color-mix(in srgb,var(--surface) 65%,transparent);border:1px solid color-mix(in srgb,var(--ink) 8%,transparent);font-size:.78rem;font-weight:700;color:var(--muted);backdrop-filter:blur(8px)}.proof-pill svg{width:14px;height:14px;color:var(--accent)}');
  H.push('.hero-art{position:relative;min-height:590px}.art-main{position:absolute;right:0;top:0;width:84%;height:88%;border-radius:46px;overflow:hidden;background:var(--surface);box-shadow:0 42px 90px -38px color-mix(in srgb,var(--ink) 58%,transparent);border:1px solid rgba(255,255,255,.32)}.art-main img{width:100%;height:100%;object-fit:cover}.art-main:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 45%,rgba(14,10,25,.58))}.art-cap{position:absolute;z-index:2;left:18px;bottom:18px;display:inline-flex;align-items:center;gap:8px;padding:9px 13px;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(14px);color:#fff;font-size:.76rem;font-weight:700}.art-cap .live{width:6px;height:6px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px rgba(255,255,255,.22)}');
  H.push('.art-secondary{position:absolute;left:0;bottom:5%;width:47%;height:38%;border-radius:34px;overflow:hidden;border:6px solid var(--bg);background:var(--surface);box-shadow:0 26px 55px -28px rgba(0,0,0,.42);transform:rotate(-1.4deg)}.art-secondary img{width:100%;height:100%;object-fit:cover}.art-badge{position:absolute;z-index:4;left:2%;top:6%;display:flex;align-items:center;gap:10px;padding:11px 14px;border-radius:22px;background:color-mix(in srgb,var(--surface) 88%,transparent);border:1px solid rgba(255,255,255,.65);backdrop-filter:blur(14px);box-shadow:0 20px 44px -24px rgba(0,0,0,.34);animation:bob 5s ease-in-out infinite}.badge-ico{width:38px;height:38px;flex:0 0 38px;border-radius:13px;display:grid;place-items:center;color:var(--on);background:linear-gradient(135deg,var(--accent),var(--accent2))}.badge-ico svg{width:19px;height:19px}.art-badge b,.art-rating b{display:block;font-family:var(--display);font-size:.86rem;line-height:1.2}.art-badge small,.art-rating small{display:block;font-size:.7rem;color:var(--muted);line-height:1.3}');
  H.push('.art-rating{position:absolute;z-index:4;right:0;bottom:0;display:flex;align-items:center;gap:10px;padding:12px 15px;border-radius:22px;background:color-mix(in srgb,var(--surface) 92%,transparent);border:1px solid rgba(255,255,255,.65);backdrop-filter:blur(14px);box-shadow:0 22px 48px -24px rgba(0,0,0,.34);max-width:230px;animation:bob 6s ease-in-out infinite reverse}.rate-ico{width:36px;height:36px;flex:0 0 36px;border-radius:13px;display:grid;place-items:center;background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent)}.rate-ico svg{width:18px;height:18px}.ring{position:absolute;border-radius:50%;border:1px dashed color-mix(in srgb,var(--accent) 40%,transparent);pointer-events:none}.ring.r1{width:150px;height:150px;right:-36px;top:-24px;animation:spin 34s linear infinite}.ring.r2{width:84px;height:84px;left:-22px;bottom:30%;border-style:solid;border-color:color-mix(in srgb,var(--accent2) 35%,transparent)}');
  H.push('.hero-art.abstract{display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:46px;background:linear-gradient(140deg,color-mix(in srgb,var(--accent) 22%,var(--surface)),color-mix(in srgb,var(--accent2) 26%,var(--surface)));border:1px solid rgba(255,255,255,.55);min-height:540px;box-shadow:0 42px 90px -38px color-mix(in srgb,var(--ink) 42%,transparent)}.abstract-orb{position:absolute;border-radius:50%;filter:blur(4px);opacity:.85}.o1{width:280px;height:280px;right:6%;top:8%;background:linear-gradient(135deg,var(--accent),var(--accent2));animation:drift 12s ease-in-out infinite alternate}.o2{width:180px;height:180px;left:8%;bottom:12%;background:color-mix(in srgb,var(--accent2) 72%,white);animation:drift 15s ease-in-out infinite alternate-reverse}.o3{width:90px;height:90px;left:20%;top:18%;background:var(--accent);opacity:.45}.abstract-ring{position:absolute;width:320px;height:320px;border-radius:50%;border:1px dashed rgba(255,255,255,.5);animation:spin 40s linear infinite}.abstract-card{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:8px;padding:24px 28px;border-radius:30px;background:color-mix(in srgb,var(--surface) 78%,transparent);border:1px solid rgba(255,255,255,.64);backdrop-filter:blur(18px);box-shadow:0 26px 60px -28px rgba(0,0,0,.28);text-align:center}.abstract-card svg{width:36px;height:36px;color:var(--accent)}.abstract-card b{font-family:var(--display);font-size:1.5rem;letter-spacing:-.03em}.abstract-card small{color:var(--muted);font-size:.82rem}.abstract-card.ac2{position:absolute;right:8%;bottom:10%;flex-direction:row;padding:12px 16px;border-radius:999px}.abstract-card.ac2 svg{width:20px;height:20px}.abstract-card.ac2 span{font-weight:800;font-size:.8rem}');
  H.push('.marquee-band{margin:0 0 4px;overflow:hidden;transform:rotate(-1.1deg);background:linear-gradient(90deg,var(--accent),var(--accent2));color:var(--on);box-shadow:0 24px 60px -30px color-mix(in srgb,var(--accent) 82%,transparent);border-top:1px solid rgba(255,255,255,.24);border-bottom:1px solid rgba(255,255,255,.18)}.marquee-track{display:flex;width:max-content;animation:marquee 28s linear infinite;padding:15px 0}.marquee-track span{display:inline-flex;align-items:center;gap:26px;padding-right:26px;font-family:var(--display);font-weight:700;font-size:clamp(.86rem,1.4vw,1.05rem);letter-spacing:.01em;white-space:nowrap}.marquee-track b{opacity:.65;font-size:1.1em}');
  H.push('.sec{padding:clamp(76px,9vw,128px) 0}.sec-head{display:grid;grid-template-columns:1.1fr .65fr;gap:36px;align-items:end;margin-bottom:42px}.kicker{display:inline-flex;align-items:center;gap:9px;color:var(--accent);font-size:.75rem;font-weight:800;letter-spacing:.17em;text-transform:uppercase}.kicker:before{content:"";width:26px;height:2px;border-radius:2px;background:currentColor}.h2{font-family:var(--display);font-size:clamp(2.35rem,4.8vw,4.5rem);line-height:.98;letter-spacing:-.05em;margin:13px 0 0;font-weight:800;text-wrap:balance}.sec-head p{color:var(--muted);margin:0;max-width:44ch}');
  H.push('.bento{display:grid;grid-template-columns:repeat(12,1fr);gap:17px}.feat{position:relative;grid-column:span 4;min-height:272px;display:flex;flex-direction:column;justify-content:space-between;padding:26px 26px 24px;border-radius:32px;background:color-mix(in srgb,var(--surface) 82%,transparent);border:1px solid rgba(255,255,255,.58);box-shadow:0 24px 55px -36px color-mix(in srgb,var(--ink) 45%,transparent),inset 0 1px 0 rgba(255,255,255,.72);backdrop-filter:blur(14px);overflow:hidden;transition:transform .3s ease,box-shadow .3s ease}.feat:before{content:"";position:absolute;width:180px;height:180px;border-radius:50%;right:-75px;top:-80px;background:linear-gradient(135deg,var(--accent),var(--accent2));opacity:.1;pointer-events:none}.feat:hover{transform:translateY(-5px);box-shadow:0 34px 70px -36px color-mix(in srgb,var(--ink) 52%,transparent)}.feat:nth-child(1){grid-column:span 7;background:linear-gradient(140deg,var(--accent),var(--accent2));color:var(--on);border-color:transparent}.feat:nth-child(2){grid-column:span 5}.feat:nth-child(1):before{background:rgba(255,255,255,.16);opacity:1}.feat:nth-child(1) p{color:inherit;opacity:.86}.feat:nth-child(1) .feat-num,.feat:nth-child(1) .feat-link{border-color:rgba(255,255,255,.34);color:inherit}.feat-top{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}.feat-ico{width:48px;height:48px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--accent2));color:var(--on);box-shadow:0 12px 24px -14px color-mix(in srgb,var(--accent) 80%,transparent)}.feat:nth-child(1) .feat-ico{background:rgba(255,255,255,.2);box-shadow:none}.feat-ico svg{width:23px;height:23px}.feat-ico.light{background:rgba(255,255,255,.22)}.feat-num{font-family:var(--display);font-size:.75rem;font-weight:700;padding:6px 9px;border-radius:999px;border:1px solid color-mix(in srgb,var(--ink) 12%,transparent);color:var(--muted)}.feat h3{font-family:var(--display);font-size:clamp(1.25rem,2vw,1.55rem);letter-spacing:-.035em;line-height:1.1;margin:22px 0 9px}.feat p{margin:0;color:var(--muted);font-size:.93rem;line-height:1.55;max-width:48ch}.feat-link{position:absolute;right:20px;bottom:20px;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;border:1px solid color-mix(in srgb,var(--ink) 13%,transparent);color:var(--ink);transition:.22s ease}.feat-link svg{width:16px;height:16px}.feat-link:hover{background:var(--ink);color:var(--surface);transform:translate(2px,-2px)}');
  H.push('.feat-cta{background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 86%,var(--ink)),var(--accent2));color:var(--on);border-color:transparent}.feat-cta p{color:inherit;opacity:.84}.feat-cta .feat-ico{margin-bottom:20px}.feat-cta .btn{margin-top:18px;width:fit-content}.feat-quote{background:color-mix(in srgb,var(--surface) 88%,transparent);justify-content:center;gap:14px}.feat-quote.wide{grid-column:span 12;flex-direction:row;align-items:center;justify-content:space-between;gap:30px;min-height:auto;padding:30px 34px}.feat-quote.wide p{max-width:720px;font-family:var(--display);font-size:clamp(1.15rem,2vw,1.55rem);letter-spacing:-.025em;color:var(--ink)}.stars{display:flex;gap:4px;color:var(--accent);font-size:1.07rem;letter-spacing:1px}.feat-quote p{font-family:var(--display);font-size:1.15rem;line-height:1.35;letter-spacing:-.02em;color:var(--ink);margin:0}.quote-by{display:flex;align-items:center;gap:10px}.q-av{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--accent2));color:var(--on);font-weight:800;font-size:.84rem}.quote-by b{display:block;font-size:.8rem}.quote-by small{display:block;color:var(--muted);font-size:.7rem}');
  H.push('.gallery-grid{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:250px 215px;gap:15px}.g{position:relative;margin:0;border-radius:30px;overflow:hidden;background:var(--surface);min-height:200px}.g img{width:100%;height:100%;object-fit:cover;transition:transform .8s cubic-bezier(.2,.7,.2,1)}.g:hover img{transform:scale(1.07)}.g:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,rgba(12,8,24,.5))}.g figcaption{position:absolute;z-index:2;left:14px;bottom:14px;padding:8px 12px;border-radius:999px;background:rgba(255,255,255,.17);border:1px solid rgba(255,255,255,.3);backdrop-filter:blur(12px);color:#fff;font-size:.76rem;font-weight:700}.g1{grid-column:1/3;grid-row:1/3}.g2{grid-column:3/4;grid-row:1}.g3{grid-column:4/5;grid-row:1}.g4{grid-column:3/4;grid-row:2}.g5{grid-column:4/5;grid-row:2}');
  H.push('.gallery-grid.many{grid-template-columns:repeat(4,1fr);grid-template-rows:none;grid-auto-rows:220px;grid-auto-flow:dense}.gallery-grid.many .g{grid-column:auto!important;grid-row:auto!important;min-height:0;cursor:pointer}.gallery-grid.many .g:nth-child(8n+1){grid-column:span 2!important;grid-row:span 2!important}.gallery-grid.many .g:nth-child(8n+5){grid-column:span 2!important}.lightbox{position:fixed;inset:0;z-index:70;background:rgba(8,8,20,.9);backdrop-filter:blur(14px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;gap:12px}.lightbox[hidden]{display:none}.lightbox img{max-width:min(1100px,92vw);max-height:78vh;border-radius:24px;object-fit:contain;box-shadow:0 30px 80px -30px rgba(0,0,0,.6)}.lb-close{position:absolute;top:20px;right:20px;width:46px;height:46px;border-radius:16px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.12);color:#fff;font-size:24px;cursor:pointer;line-height:1}.lb-cap{color:#fff;font-weight:700;font-size:.86rem;text-align:center;padding:9px 14px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2)}');
  H.push('.story{display:grid;grid-template-columns:.95fr 1.05fr;gap:clamp(36px,6vw,84px);align-items:center}.story-visual{position:relative}.story-img{border-radius:44px;overflow:hidden;min-height:510px;box-shadow:0 36px 80px -42px color-mix(in srgb,var(--ink) 58%,transparent)}.story-img img{width:100%;height:100%;min-height:510px;object-fit:cover}.story-badge{position:absolute;right:-16px;bottom:26px;display:flex;align-items:center;gap:10px;padding:12px 15px;border-radius:22px;background:color-mix(in srgb,var(--surface) 90%,transparent);border:1px solid rgba(255,255,255,.68);backdrop-filter:blur(16px);box-shadow:0 24px 52px -24px rgba(0,0,0,.34);animation:bob 5.5s ease-in-out infinite}.story-badge b{display:block;font-family:var(--display);font-size:.86rem}.story-badge small{display:block;font-size:.7rem;color:var(--muted)}.story-visual.abstract-mini{min-height:440px;border-radius:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;padding:30px;background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 24%,var(--surface)),color-mix(in srgb,var(--accent2) 28%,var(--surface)));border:1px solid rgba(255,255,255,.6);color:var(--ink)}.abstract-mini .big-ico{width:74px;height:74px;border-radius:24px;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--accent2));color:var(--on);margin-bottom:8px}.abstract-mini .big-ico svg{width:36px;height:36px}.abstract-mini b{font-family:var(--display);font-size:1.8rem;letter-spacing:-.04em}.abstract-mini small{color:var(--muted)}');
  H.push('.story-copy .h2{margin-bottom:20px}.story-copy p{color:var(--muted);font-size:1.04rem;max-width:55ch}.values{list-style:none;padding:0;margin:28px 0 0;display:grid;gap:12px}.values li{display:flex;align-items:center;gap:11px;font-weight:750;font-size:.93rem}.chk{width:29px;height:29px;flex:0 0 29px;border-radius:10px;display:grid;place-items:center;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent)}.chk svg{width:16px;height:16px}');
  H.push('.cta-box{position:relative;overflow:hidden;border-radius:46px;padding:clamp(30px,5vw,64px);background:linear-gradient(135deg,var(--accent),var(--accent2));color:var(--on);display:grid;grid-template-columns:.88fr 1.12fr;gap:clamp(28px,5vw,60px);align-items:center;box-shadow:0 42px 95px -44px color-mix(in srgb,var(--accent) 84%,transparent)}.cta-box:before,.cta-box:after{content:"";position:absolute;border-radius:50%;border:1px solid rgba(255,255,255,.18);pointer-events:none}.cta-box:before{width:420px;height:420px;right:-140px;top:-200px}.cta-box:after{width:260px;height:260px;left:-120px;bottom:-150px}.cta-box .kicker{color:inherit;opacity:.8}.cta-box .h2{color:inherit}.cta-box p{color:inherit;opacity:.84;max-width:38ch}.contact-list{display:grid;gap:9px;margin-top:26px}.contact-row{display:flex;align-items:center;gap:11px;padding:11px 13px;border-radius:18px;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(10px);width:fit-content;max-width:100%}.contact-row>span:first-child{width:34px;height:34px;flex:0 0 34px;border-radius:11px;display:grid;place-items:center;background:rgba(255,255,255,.18)}.contact-row svg{width:17px;height:17px}.contact-row small{display:block;font-size:.64rem;letter-spacing:.08em;text-transform:uppercase;opacity:.75}.contact-row b{display:block;font-size:.8rem;line-height:1.35;font-weight:700;word-break:break-word}');
  H.push('.form-card{position:relative;z-index:2;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(16px);border-radius:30px;padding:clamp(18px,2.4vw,28px)}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:11px}.form-grid input,.form-grid textarea{width:100%;padding:14px 16px;border-radius:16px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.14);color:inherit;font:inherit;font-size:.9rem;outline:none;transition:border .2s ease,background .2s ease}.form-grid input:focus,.form-grid textarea:focus{border-color:rgba(255,255,255,.8);background:rgba(255,255,255,.2)}.form-grid input::placeholder,.form-grid textarea::placeholder{color:inherit;opacity:.68}.form-grid textarea{grid-column:1/-1;min-height:116px;resize:vertical}.form-grid .btn{grid-column:1/-1;background:var(--surface);color:var(--ink);box-shadow:none}.ok{display:none;margin-top:10px;font-weight:800;font-size:.86rem}.ok.show{display:block}');
  H.push('footer{padding:42px 0 48px;color:var(--muted);font-size:.84rem;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}footer b{color:var(--ink)}.foot-brand{display:inline-flex;align-items:center;gap:8px}.foot-brand .brand-mark{width:28px;height:28px;flex:0 0 28px;border-radius:9px;font-size:.78rem}');
  H.push('[data-reveal]{animation:riseIn .8s cubic-bezier(.2,.7,.2,1) both}[data-reveal].in{opacity:1;transform:none}');
  H.push('@keyframes riseIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}@keyframes shine{to{background-position:220% center}}@keyframes marquee{to{transform:translateX(-50%)}}@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}@keyframes drift{from{transform:translate3d(0,0,0) scale(1)}to{transform:translate3d(24px,-20px,0) scale(1.08)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{0%,100%{box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 16%,transparent)}50%{box-shadow:0 0 0 8px color-mix(in srgb,var(--accent) 5%,transparent)}}');
  H.push('.variant-1 .hero{grid-template-columns:.98fr 1.02fr}.variant-2 .hero{grid-template-columns:1.06fr .94fr}.variant-1 .art-main{right:auto;left:0}.variant-1 .art-secondary{left:auto;right:0}.variant-1 .art-badge{left:auto;right:24%;top:3%}.variant-2 .hero-art{transform:translateY(4px)}.variant-2 .art-main{width:90%;height:90%}.variant-2 .art-secondary{width:42%;bottom:1%}.variant-2 .marquee-band{transform:rotate(1.5deg)}.variant-3 .hero{grid-template-columns:1fr 1fr;gap:44px}.variant-3 .art-main{border-radius:82px 28px 82px 28px}.variant-3 .art-secondary{border-radius:28px 70px 28px 70px;transform:rotate(2deg)}.variant-3 .feat{border-radius:20px}.variant-3 .marquee-band{transform:rotate(1.1deg)}.variant-3 .btn{border-radius:18px}.variant-4 .hero{grid-template-columns:1fr;text-align:center;gap:46px;padding-top:56px}.variant-4 .hero-copy{display:flex;flex-direction:column;align-items:center;margin:0 auto;max-width:980px}.variant-4 h1{font-size:clamp(3.5rem,9vw,8rem)}.variant-4 .lead{margin:0 auto}.variant-4 .actions,.variant-4 .proof{justify-content:center}.variant-4 .hero-art{width:min(960px,100%);margin:0 auto;min-height:540px}.variant-4 .art-main{right:5%;width:72%}.variant-4 .art-secondary{left:8%}.variant-4 .bento .feat:nth-child(1){grid-column:span 12}.variant-5 .nav-shell{border-radius:18px}.variant-5 .btn{border-radius:12px}.variant-5 .hero{grid-template-columns:1.1fr .9fr}.variant-5 .h2{font-size:clamp(2.8rem,5.6vw,5.2rem);letter-spacing:-.065em}.variant-5 .feat{border-radius:18px}.variant-5 .feat:nth-child(1){grid-column:span 8}.variant-5 .feat:nth-child(2){grid-column:span 4}.variant-5 .g{border-radius:16px}.variant-5 .art-main{border-radius:20px}.variant-5 .art-secondary{border-radius:20px}');
  H.push('@media(max-width:980px){.links{display:none}.hero,.story,.cta-box,.sec-head{grid-template-columns:1fr}.hero{gap:42px;padding-top:42px;min-height:auto}.hero-art{min-height:520px}.sec-head{gap:13px}.bento .feat,.feat:nth-child(1),.feat:nth-child(2){grid-column:span 6}.feat-quote.wide{grid-column:span 12}.gallery-grid{grid-template-columns:1fr 1fr;grid-template-rows:230px 210px 220px}.g1{grid-column:1/3;grid-row:1}.g2{grid-column:1/2;grid-row:2}.g3{grid-column:2/3;grid-row:2}.g4{grid-column:1/2;grid-row:3}.g5{grid-column:2/3;grid-row:3}.story-visual{order:1}.story-copy{order:2}.story-img,.story-img img{min-height:380px}.story-badge{right:12px}}');
  H.push('@media(max-width:640px){body{font-size:16px}.nav-shell{padding:8px 9px 8px 11px;gap:10px}.brand-name{max-width:150px}.nav-shell>.btn{display:none}.hero{padding:36px 0 56px}.hero-art{min-height:440px}.art-main{width:88%;height:84%;border-radius:34px}.art-secondary{width:48%;height:34%;border-radius:25px;border-width:4px}.art-badge{padding:8px 10px;border-radius:17px;left:0;top:2%}.art-badge .badge-ico{width:32px;height:32px;flex-basis:32px;border-radius:11px}.art-rating{padding:9px 11px;border-radius:17px;max-width:190px}.ring.r1{width:100px;height:100px;right:-18px;top:-14px}.actions .btn{flex:1 1 auto}.bento .feat,.feat:nth-child(1),.feat:nth-child(2),.feat-quote.wide{grid-column:span 12;min-height:auto}.feat-quote.wide{flex-direction:column;align-items:flex-start;gap:14px}.gallery-grid{grid-template-columns:1fr;grid-template-rows:auto}.g{height:225px;grid-column:auto!important;grid-row:auto!important}.story-img,.story-img img{min-height:320px;border-radius:34px}.cta-box{border-radius:34px}.form-grid{grid-template-columns:1fr}.form-grid textarea{grid-column:auto}.contact-row{width:100%}.h2{font-size:clamp(2.2rem,11vw,3.2rem)}h1{font-size:clamp(2.95rem,14vw,4.5rem)}.sec{padding:62px 0}.marquee-track span{font-size:.82rem}}');
  H.push('@media(max-width:640px){.gallery-grid.many{grid-template-columns:1fr 1fr;grid-auto-rows:155px}.gallery-grid.many .g{height:auto!important}.gallery-grid.many .g:nth-child(8n+1){grid-column:span 2!important;grid-row:span 2!important}.gallery-grid.many .g:nth-child(8n+5){grid-column:auto!important;grid-row:auto!important}}');
  H.push('@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}[data-reveal]{opacity:1!important;transform:none!important}}');
  H.push('</style></head><body class="variant-' + variant + '">');
  H.push('<div class="amb a"></div><div class="amb b"></div><div class="amb c"></div>');
  H.push('<header class="site-header"><div class="wrap"><nav class="nav-shell">');
  H.push('<a class="brand" href="#top"><span class="brand-mark">' + esc(name.charAt(0).toUpperCase()) + '</span><span class="brand-name">' + esc(name) + '</span></a>');
  H.push('<div class="links"><a href="#services">DÃ©couvrir</a><a href="#galerie">Galerie</a><a href="#histoire">Notre approche</a><a href="#contact">Contact</a></div>');
  H.push('<a class="btn primary" href="#contact">' + esc(kit.cta || "Nous Ã©crire") + ' ' + svg(6) + '</a>');
  H.push('</nav></div></header><main id="top">');
  H.push('<section class="wrap hero"><div class="hero-copy"><span class="eyebrow"><span class="live"></span>' + esc(kit.eyebrow || "ExpÃ©rience sur mesure") + '</span><h1>' + titleHtml + '</h1><p class="lead">' + esc(tagline) + '</p><div class="actions"><a class="btn primary" href="#contact">' + esc(kit.cta || "DÃ©marrer") + ' ' + svg(6) + '</a><a class="btn ghost" href="#services">Voir lâunivers ' + svg(6) + '</a></div><div class="proof">' + proof + '</div></div>' + heroArt + '</section>');
  const marqueeWords = (kit.values && kit.values.length ? kit.values : ["Sur mesure", "Avec soin", "Pour durer"]).concat([name]).map(function(w){ return '<span><b>â¦</b>' + esc(w) + '</span>'; }).join("");
  H.push('<div class="marquee-band"><div class="marquee-track">' + marqueeWords + marqueeWords + '</div></div>');
  H.push('<section class="wrap sec" id="services"><div class="sec-head"><div><span class="kicker">' + esc(kit.eyebrow || "Ce que nous faisons") + '</span><h2 class="h2">Lâessentiel,<br><span class="grad">bien fait.</span></h2></div><p>Une expÃ©rience pensÃ©e pour aller Ã  lâessentiel sans sacrifier la qualitÃ©, avec une attention sincÃ¨re portÃ©e Ã  chaque Ã©tape.</p></div><div class="bento">' + featureCards + ctaTile + quoteTile + '</div></section>');
  if (allowPhotos) H.push('<section class="wrap sec" id="galerie"><div class="sec-head"><div><span class="kicker">En images</span><h2 class="h2">LâatmosphÃ¨re,<br><span class="grad">en un regard.</span></h2></div><p>' + (manyGallery ? esc(own.length + " photos sÃ©lectionnÃ©es, Ã  dÃ©couvrir en plein Ã©cran.") : 'Quelques aperÃ§us de lâunivers et du soin apportÃ© au cadre.') + '</p></div><div class="gallery-grid' + (manyGallery ? ' many' : '') + '">' + galleryImgs + '</div></section>');
  H.push('<section class="wrap sec story" id="histoire">' + storyVisual + '<div class="story-copy"><span class="kicker">Notre approche</span><h2 class="h2">Simple, juste,<br><span class="grad">humain.</span></h2><p>' + esc(about) + '</p><ul class="values">' + values + '</ul></div></section>');
  H.push('<section class="wrap sec" id="contact"><div class="cta-box"><div><span class="kicker">Contact</span><h2 class="h2">Parlons de votre projet.</h2><p>Laissez-nous un message. Nous vous rÃ©pondrons avec attention.</p><div class="contact-list">' + contactRows.join("") + '</div></div><form id="contactForm" class="form-card"><div class="form-grid"><input aria-label="Votre nom" placeholder="Votre nom" required><input aria-label="Votre e-mail" type="email" placeholder="Votre e-mail" required><textarea aria-label="Votre message" placeholder="Dites-nous ce que vous souhaitezâ¦" required></textarea><button class="btn" type="submit">Envoyer le message ' + svg(6) + '</button></div><div class="ok" id="ok">Merci ! Votre message a bien Ã©tÃ© enregistrÃ©. Nous revenons vers vous rapidement.</div></form></div></section>');
  H.push('</main><footer class="wrap"><span class="foot-brand"><span class="brand-mark">' + esc(name.charAt(0).toUpperCase()) + '</span><b>' + esc(name) + '</b></span><span>Â© ' + new Date().getFullYear() + ' ' + esc(name) + ' â Tous droits rÃ©servÃ©s</span><span>' + esc(C.footer || ('Design signature par Yiri' + (aiLabel ? ' Â· textes assistÃ©s par IA' : ''))) + '</span></footer>');
  H.push('<div class="lightbox" id="lightbox" hidden><button class="lb-close" id="lbClose" aria-label="Fermer">Ã</button><img id="lbImg" alt=""><div class="lb-cap" id="lbCap"></div></div>');
  H.push('<script>(function(){var f=document.getElementById("contactForm");if(f){f.addEventListener("submit",function(e){e.preventDefault();if(!f.reportValidity())return;var ok=document.getElementById("ok");if(ok)ok.classList.add("show");f.reset();});}var lb=document.getElementById("lightbox"),li=document.getElementById("lbImg"),lc=document.getElementById("lbCap");if(lb&&li){document.querySelectorAll("[data-lb]").forEach(function(fig){fig.addEventListener("click",function(){var im=fig.querySelector("img"),cp=fig.querySelector("figcaption");if(!im)return;li.src=im.src;li.alt=im.alt;if(lc)lc.textContent=cp?cp.textContent:"";lb.hidden=false;});});var cl=document.getElementById("lbClose");if(cl)cl.addEventListener("click",function(){lb.hidden=true;});lb.addEventListener("click",function(e){if(e.target===lb)lb.hidden=true;});document.addEventListener("keydown",function(e){if(e.key==="Escape")lb.hidden=true;});}})();</script>');
  H.push('</body></html>');
  return H.join("");
}

async function generateProject(env, client, prompt, ownPhotos, emit) {
  const id = crypto.randomUUID();
  const kit = pickSiteKit(prompt);
  const nameGuess = inferName(prompt);
  const seed = prompt + "|" + id + "|" + Date.now();
  const colorChoice = requestedColor(prompt);
  const prevIndex = await getIndex(env, client).catch(function () { return []; });
  const prevNames = new Set((Array.isArray(prevIndex) ? prevIndex : []).map(function (x) { return x && x.themeName ? x.themeName : ""; }).filter(Boolean));
  let theme = themeFor(seed); let styleTry = 0;
  if (colorChoice) { theme = { palette: colorChoice.palette, fonts: theme.fonts, layout: theme.layout, iconFamily: theme.iconFamily }; }
  else { while (prevNames.has(theme.palette[0]) && styleTry < 60) { styleTry++; theme = themeFor(seed + "|style" + styleTry); } }
  const meta = themeMeta(theme);
  const logs = [];
  const pushLog = function (agentId, agentName, tone, status) { logs.push({ agent: agentName, status: status, tone: tone, agentId: agentId }); };

  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis ta demande et je repÃ¨re le type de projet." });
  const kindText = kit && kit.eyebrow ? kit.eyebrow : "projet";
  const facts = []; if (colorChoice) facts.push("couleur Â« " + colorChoice.label + " Â»"); if (ownPhotos.length) facts.push(ownPhotos.length + " photo(s) client"); const phoneM = prompt.match(/(?:\+?\d[\d\s.-]{7,}\d)/); if (phoneM) facts.push("tÃ©lÃ©phone " + phoneM[0].trim());
  const naya = "Projet identifiÃ© : " + kindText + (nameGuess && nameGuess !== "Nouveau projet" ? " â Â« " + nameGuess + " Â»" : "") + (facts.length ? ". Faits extraits : " + facts.join(", ") : "") + ". Objectif : une page unique claire (prÃ©sentation, services, galerie, contact).";
  pushLog("naya", "Naya", "amber", naya);
  emit({ type: "agent", agent: "naya", state: "done", text: naya });

  emit({ type: "agent", agent: "archi", state: "thinking", text: "Je trace le plan et l'identitÃ© visuelle." });
  const fontA = String(meta.display).split(",")[0].replace(/'/g, "");
  const fontB = String(meta.body).split(",")[0].replace(/'/g, "");
  const archi = (colorChoice ? "Couleur demandÃ©e Â« " + colorChoice.label + " Â» respectÃ©e : " : "") + "palette Â« " + meta.paletteName + " Â» (" + meta.accent + " / " + meta.accent2 + "), polices " + fontA + " + " + fontB + ", structure Â« " + meta.layout + " Â», icÃ´nes " + meta.iconFamily + ".";
  pushLog("archi", "Architecte", "blue", archi);
  emit({ type: "agent", agent: "archi", state: "done", text: archi });

  emit({ type: "agent", agent: "search", state: "thinking", text: "Je cherche des informations fiables et je prÃ©pare les visuels." });
  const research = await researchWeb(prompt).catch(function () { return { summary: "", sources: [], query: "" }; });
  let aiPhoto = null; let imageProvider = null;
  const noPhotoAsked = /(?:sans\s+photos?|pas\s+de\s+photos?|aucune\s+photo|photos?\s*[:\-]?\s*non\b|\bnon\s+(?:pour\s+les\s+)?photos?)/i.test(prompt);
  if (!ownPhotos.length && !noPhotoAsked) {
    try {
      const openaiKey = await getOpenAIKey(env, client);
      const visual = await generateUniqueVisual(env, kit, prompt, nameGuess, openaiKey);
      aiPhoto = visual && visual.image ? visual.image : null; imageProvider = visual ? visual.provider : null;
    } catch (e) { aiPhoto = null; imageProvider = null; }
  }
  const ownStored = await persistImages(env, "", ownPhotos); const ownUrls = ownStored.photos;
  let aiPhotoUrl = null; if (aiPhoto) { const aiStored = await persistImages(env, "", [aiPhoto]); aiPhotoUrl = aiStored.photos[0] || null; }
  const searchNote = research.sources.length ? (research.sources.length + " source(s) consultÃ©e(s) : " + research.sources.slice(0, 3).map(function (s) { return s.title; }).join(" Â· ")) : "Aucune source web pertinente trouvÃ©e ; je m'appuie sur ta demande.";
  const imgNote = aiPhoto ? ("Image principale gÃ©nÃ©rÃ©e par " + (imageProvider === "openai" ? "GPT Image (OpenAI)" : "FLUX (gratuit, Cloudflare)")) : (ownPhotos.length ? (ownPhotos.length + " photo(s) du client intÃ©grÃ©e(s)") : "Visuels libres de droits sÃ©lectionnÃ©s");
  const searchText = searchNote + ". " + imgNote + ".";
  pushLog("search", "Chercheur", "blue", searchText);
  emit({ type: "agent", agent: "search", state: "done", text: searchText });

  const model = await getModelFor(env, client);
  let html = ""; let engine = "gabarit-local"; let modelLabel = "gabarit local"; let usedAI = false; let aiProblem = "";
  if (model) {
    emit({ type: "agent", agent: "redac", state: "working", text: "Je rÃ©dige les textes avec " + model.label + "." });
    emit({ type: "agent", agent: "front", state: "working", text: "Je gÃ©nÃ¨re le site avec " + model.label + "â¦" });
    const imgMode = ownPhotos.length ? "photos" : (aiPhoto ? "ai" : "stock");
    const messages = [ { role: "system", content: siteSystemPrompt(theme, prompt, kit, research, imgMode, ownPhotos.length) }, { role: "user", content: prompt } ];
    let lastEmit = 0;
    try {
      const raw = await streamModelText(model, env, messages, { max_tokens: 4096, temperature: 0.7 }, function (chars) {
        const t = Date.now();
        if (t - lastEmit > 600) { lastEmit = t; emit({ type: "progress", agent: "front", text: "J'Ã©cris le code du siteâ¦ " + chars + " caractÃ¨res reÃ§us" }); }
      });
      let candidate = extractHtml(String(raw || ""));
      candidate = applyVisualTokens(candidate, aiPhotoUrl, ownUrls, kit);
      const issues = validateHtml(candidate);
      const safety = scanSafety(candidate);
      if (issues.length === 0 && safety.length === 0) { html = candidate; engine = "modele"; modelLabel = model.label; usedAI = true; }
      else { aiProblem = issues.concat(safety).join(", "); }
    } catch (e) { aiProblem = (e && e.message) ? e.message : String(e); }
    if (usedAI) {
      emit({ type: "agent", agent: "redac", state: "done", text: "Textes rÃ©digÃ©s par " + modelLabel + "." });
      pushLog("redac", "RÃ©dacteur", "pink", "Textes rÃ©digÃ©s par " + modelLabel);
    } else {
      emit({ type: "agent", agent: "redac", state: "done", text: "Le modÃ¨le n'a pas abouti ; je passe au gabarit local." });
      emit({ type: "agent", agent: "front", state: "done", text: "Gabarit local construit Ã  partir de la palette." });
      pushLog("redac", "RÃ©dacteur", "pink", "Gabarit local (modÃ¨le indisponible)");
      pushLog("front", "DÃ©v front", "violet", "Gabarit local (" + (aiProblem ? aiProblem.slice(0, 140) : "modÃ¨le indisponible") + ")");
    }
  } else {
    emit({ type: "agent", agent: "redac", state: "done", text: "Aucun modÃ¨le disponible : j'utilise le gabarit local." });
    emit({ type: "agent", agent: "front", state: "done", text: "Gabarit local construit Ã  partir de la palette." });
    pushLog("redac", "RÃ©dacteur", "pink", "Gabarit local (aucun modÃ¨le disponible)");
    pushLog("front", "DÃ©v front", "violet", "Gabarit local construit");
  }
  const photoUrls = aiPhotoUrl ? [aiPhotoUrl].concat(ownUrls) : ownUrls;
  const sourceHtml = usedAI ? html : "";
  let finalName = nameGuess;
  const sourceTitle = String(sourceHtml || "").match(/<title[^>]*>([\s\S]{2,100}?)<\/title>/i);
  if (sourceTitle && sigClean(sourceTitle[1]) && sigClean(sourceTitle[1]).toLowerCase() !== "document") finalName = sigClean(sourceTitle[1]);
  html = signatureHtml(theme, prompt, finalName, photoUrls, sourceHtml, usedAI ? modelLabel : "");
  const audit = auditGeneratedSite(html, kit, colorChoice, meta);
  if (usedAI) {
    emit({ type: "agent", agent: "front", state: "done", text: "Design signature Yiri + textes rÃ©digÃ©s par " + modelLabel + " (" + html.length + " caractÃ¨res, icÃ´nes SVG et animations)." });
    pushLog("front", "DÃ©v front", "violet", "Design signature gÃ©nÃ©rÃ© (" + html.length + " caractÃ¨res)");
  }

  emit({ type: "agent", agent: "test", state: "thinking", text: "Je vÃ©rifie le HTML, le mobile et les scripts." });
  const testText = audit.ok ? ((usedAI ? "Site complet : " : "Gabarit local : ") + html.length + " caractÃ¨res, palette " + (colorChoice ? colorChoice.label : meta.paletteName) + " conforme, " + audit.unsplashCount + " visuel(s) du mÃ©tier Â« " + audit.kitLabel + " Â», aucun visuel hors sujet, viewport mobile, aucun script externe.") : ("Points Ã  vÃ©rifier : " + audit.issues.join(", ") + ".");
  pushLog("test", "Testeur", "lime", testText);
  emit({ type: "agent", agent: "test", state: "done", text: testText });

  emit({ type: "agent", agent: "sent", state: "thinking", text: "Je scanne les scripts et les liens." });
  const bad = scanSafety(html);
  const sentText = bad.length ? ("Points Ã  corriger : " + bad.join(", ")) : "Aucun script dangereux, aucun cookie, aucun stockage navigateur.";
  pushLog("sent", "Sentinelle", "steel", sentText);
  emit({ type: "agent", agent: "sent", state: "done", text: sentText });

  emit({ type: "agent", agent: "assem", state: "thinking", text: "J'harmonise le titre, le thÃ¨me et l'adresse." });
  let name = nameGuess;
  const titleMatch = html.match(/<title[^>]*>([^<]{2,90})<\/title>/i);
  if (titleMatch && titleMatch[1].trim() && titleMatch[1].trim().toLowerCase() !== "document") name = titleMatch[1].trim();
  const baseSlug = slugify(name);
  let slug = baseSlug;
  if (await env.YIRI_KV.get("site:" + slug)) slug = baseSlug + "-" + id.slice(0, 4);
  const assemText = "Titre Â« " + name + " Â», adresse publique /s/" + slug + ", thÃ¨me harmonisÃ©.";
  pushLog("assem", "Assembleur", "amber", assemText);
  emit({ type: "agent", agent: "assem", state: "done", text: assemText });

  const previewUrl = API_ORIGIN + "/s/" + slug;
  await env.YIRI_KV.put("site:" + slug, html);
  emit({ type: "agent", agent: "deploy", state: "done", text: "AperÃ§u en ligne et partageable : " + previewUrl });
  pushLog("deploy", "DÃ©ployeur", "emerald", "AperÃ§u en ligne, lien partageable");

  const excerpt = prompt.length > 140 ? prompt.slice(0, 137).trimEnd() + "â¦" : prompt;
  const project = { id: id, owner: client, name: name, slug: slug, prompt: prompt, html: html, photos: photoUrls, imageProvider: aiPhoto ? imageProvider : (ownPhotos.length ? "client" : "stock"), research: { summary: research.summary, sources: research.sources.slice(0, 4) }, theme: meta, createdAt: now(), updatedAt: now(), published: false, url: null, preview: true, previewUrl: previewUrl, engine: engine, model: modelLabel, logs: logs, excerpt: excerpt, version: 1, history: [] };
  await env.YIRI_KV.put("project:" + id, JSON.stringify(project));
  const idx = await getIndex(env, client); idx.unshift(metaOf(project)); await putIndex(env, client, idx);
  return project;
}

async function handleGenerate(request, env, stream) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("DÃ©cris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caractÃ¨res max).");
  const brief = b.brief && typeof b.brief === "object" ? b.brief : null;
  const questions = brief && Array.isArray(brief.questions) ? brief.questions.map(function (x) { return String(x || "").trim().slice(0, 240); }).filter(Boolean).slice(0, 5) : [];
  if (!questions.length) return err("RÃ©ponds d'abord aux questions de Naya avant de gÃ©nÃ©rer le site.", 400);
  const answers = brief && Array.isArray(brief.answers) ? brief.answers : [];
  const qa = questions.map(function (q, i) { const ans = String(answers[i] || "").trim().slice(0, 600); return q + "\nRÃ©ponse : " + (ans || "Pas de prÃ©cision, fais un choix professionnel."); }).join("\n");
  const fullPrompt = prompt + "\n\nPRÃCISIONS DONNÃES PAR LE CLIENT APRÃS LES QUESTIONS DE NAYA :\n" + qa;
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota quotidien gratuit atteint (" + q.dailyLimit + "/" + q.dailyLimit + "). Ajoute ta clÃ© OpenRouter dans Applications connectÃ©es ou reviens demain.", 429);
  const rawPhotos = (Array.isArray(b.photos) ? b.photos : []).filter(function (x) { return typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000; });
  if (rawPhotos.length > 30) return err("30 photos maximum par site.", 400);
  if (rawPhotos.length > 0 && rawPhotos.length < 15) return err("Ajoute entre 15 et 30 photos (ou aucune photo pour gÃ©nÃ©rer sans image).", 400);
  const ownPhotos = rawPhotos.slice(0, 30);
  if (!stream) {
    const events = [];
    const project = await generateProject(env, client, fullPrompt, ownPhotos, function (ev) { events.push(ev); });
    await bumpQuota(env, client);
    const quota = await quotaInfo(env, client);
    return json({ ok: true, project: project, quota: quota });
  }
  return sseResponse(async function (send) {
    const project = await generateProject(env, client, fullPrompt, ownPhotos, send);
    await bumpQuota(env, client);
    const quota = await quotaInfo(env, client);
    return { project: project, quota: quota };
  });
}

async function editLegacyCore(env, client, p, instruction, emit) {
  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis la modification demandÃ©e." });
  const instructionShort = instruction.length > 160 ? instruction.slice(0, 157) + "â¦" : instruction;
  emit({ type: "agent", agent: "naya", state: "done", text: "Modification comprise : Â« " + instructionShort + " Â»." });
  const model = await getModelFor(env, client);
  if (!model) throw new Error("Aucun modÃ¨le IA disponible. Ouvre Applications connectÃ©es â OpenRouter, ou rÃ©essaie plus tard.");
  emit({ type: "agent", agent: "front", state: "working", text: "Je modifie le code du site avec " + model.label + "â¦" });
  const sys = "Tu es Yiri, un studio de crÃ©ation de sites web. Tu reÃ§ois le code HTML complet d'un site existant et une demande de modification. Applique la modification demandÃ©e avec soin, en gardant le style, la palette et tout ce qui n'est pas concernÃ©. RÃ©ponds UNIQUEMENT par le nouveau code HTML complet : <!DOCTYPE html> ... </html>, sans markdown ni explication. Contraintes : un seul fichier, pas de script externe, pas de localStorage, pas de cookie, pas d'eval, responsive.";
  const messages = [ { role: "system", content: sys }, { role: "user", content: "DEMANDE DE MODIFICATION :\n" + instruction + "\n\nSITE ACTUEL (HTML complet) :\n" + p.html } ];
  let lastEmit = 0;
  const raw = await streamModelText(model, env, messages, { max_tokens: 4096, temperature: 0.4 }, function (chars) {
    const t = Date.now();
    if (t - lastEmit > 600) { lastEmit = t; emit({ type: "progress", agent: "front", text: "Je modifie le codeâ¦ " + chars + " caractÃ¨res reÃ§us" }); }
  });
  const newHtml = extractHtml(String(raw || ""));
  const issues = validateHtml(newHtml); const safety = scanSafety(newHtml);
  if (issues.length || safety.length) throw new Error("La modification n'a pas produit un site valide (" + issues.concat(safety).join(", ") + "). Reformule ta demande plus simplement.");
  emit({ type: "agent", agent: "front", state: "done", text: "Code modifiÃ© (" + newHtml.length + " caractÃ¨res)." });
  emit({ type: "agent", agent: "test", state: "thinking", text: "Je vÃ©rifie le site modifiÃ©." });
  emit({ type: "agent", agent: "test", state: "done", text: "HTML complet, viewport mobile, aucun script dangereux." });
  emit({ type: "agent", agent: "sent", state: "done", text: "Aucun script hostile dÃ©tectÃ©." });
  const logs = [
    { agent: "Naya", status: "Modification comprise : Â« " + instructionShort + " Â»", tone: "amber", agentId: "naya" },
    { agent: "DÃ©v front", status: "Code modifiÃ© avec " + model.label + " (" + newHtml.length + " caractÃ¨res)", tone: "violet", agentId: "front" },
    { agent: "Testeur", status: "HTML complet, viewport mobile vÃ©rifiÃ©s", tone: "lime", agentId: "test" },
    { agent: "Sentinelle", status: "Aucun script hostile dÃ©tectÃ©", tone: "steel", agentId: "sent" }
  ];
  p.html = newHtml; p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "modele"; p.model = model.label;
  p.history = (Array.isArray(p.history) ? p.history : []).concat([{ at: now(), instruction: instructionShort, model: model.label }]).slice(-10);
  p.logs = logs;
  await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
  if (p.published || p.preview || p.previewUrl) {
    await env.YIRI_KV.put("site:" + p.slug, p.html);
    p.preview = true; if (!p.previewUrl) p.previewUrl = API_ORIGIN + "/s/" + p.slug;
    const editDeployMsg = p.published ? "Site publiÃ© mis Ã  jour Ã  la mÃªme adresse." : "AperÃ§u partagÃ© mis Ã  jour Ã  la mÃªme adresse.";
    emit({ type: "agent", agent: "deploy", state: "done", text: editDeployMsg });
    logs.push({ agent: "DÃ©ployeur", status: editDeployMsg, tone: "emerald", agentId: "deploy" });
  }
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === p.id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  await bumpQuota(env, client);
  return p;
}

function parseJsonObjectLoose(raw) {
  let t = String(raw || "").trim();
  t = t.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/i, "").trim();
  const a = t.indexOf("{"); const b = t.lastIndexOf("}");
  if (a >= 0 && b > a) t = t.slice(a, b + 1);
  return JSON.parse(t);
}
function editSheetText(c) {
  const feats = Array.isArray(c.features) ? c.features : [];
  let out = "NAME: " + (c.name || "") + "\nTAGLINE: " + (c.tagline || "") + "\nABOUT: " + (c.about || "") + "\nPHONE: " + (c.phone || "") + "\nADDRESS: " + (c.address || "") + "\nHOURS: " + (c.hours || "") + "\nEYEBROW: " + (c.eyebrow || "") + "\nCTA: " + (c.cta || "") + "\nFOOTER: " + (c.footer || "") + "\nVALUES: " + (c.values || []).join(" | ") + "\n";
  for (let i = 0; i < 4; i++) { const f = feats[i] || { title: "", description: "" }; out += "FEATURE" + (i + 1) + "_TITLE: " + f.title + "\nFEATURE" + (i + 1) + "_DESC: " + f.description + "\n"; }
  out += "ACCENT: " + (c.accent || "NONE") + "\nACCENT2: " + (c.accent2 || "NONE") + "\n";
  return out;
}
function parseEditSheet(raw) {
  const lines = String(raw || "").split(/\r?\n/); const o = {}; const feats = [];
  lines.forEach(function(line){
    let t = line.replace(/\*\*/g, "").replace(/^[\s>*\-\u2022]+/, "").replace(/^\d+[.)]\s*/, "").trim();
    const m = t.match(/^([A-Z][A-Z0-9_]*)\s*[:=]\s*(.*)$/); if (!m) return;
    const k = m[1]; let v = m[2].trim().replace(/^[\"'`\u201c\u201d]+|[\"'`\u201c\u201d]+$/g, "").trim();
    if (k === "VALUES") { o.values = v.split(/\s*[|;]\s*/).map(function(x){return x.trim();}).filter(Boolean); return; }
    const fm = k.match(/^FEATURE(\d)_(TITLE|DESC)$/); if (fm) { const idx = Number(fm[1]) - 1; if (idx >= 0 && idx < 4) { feats[idx] = feats[idx] || {}; if (fm[2] === "TITLE") feats[idx].title = v; else feats[idx].description = v; } return; }
    if (k === "ACCENT" || k === "ACCENT2") { if (/^#[0-9a-fA-F]{6}$/.test(v)) o[k.toLowerCase()] = v; return; }
    const allowed = { NAME:"name", TAGLINE:"tagline", ABOUT:"about", PHONE:"phone", ADDRESS:"address", HOURS:"hours", EYEBROW:"eyebrow", CTA:"cta", FOOTER:"footer" };
    if (allowed[k]) o[allowed[k]] = v;
  });
  if (feats.length) o.features = feats.filter(function(f){ return f && f.title && f.description; });
  return o;
}
async function editSignatureCore(env, client, p, instruction, emit) {
  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis la modification demandÃ©e." });
  const instructionShort = instruction.length > 160 ? instruction.slice(0, 157) + "â¦" : instruction;
  emit({ type: "agent", agent: "naya", state: "done", text: "Modification comprise : Â« " + instructionShort + " Â»." });
  const model = await getModelFor(env, client);
  if (!model) throw new Error("Aucun modÃ¨le IA disponible. Ouvre Applications connectÃ©es â OpenRouter, ou rÃ©essaie plus tard.");
  const kit = Object.assign({}, pickSiteKit(p.prompt));
  const C = sigExtract(p.html, p.prompt, kit, p.name);
  const current = {
    name: p.name || "", tagline: C.tagline || "", about: C.about || "",
    phone: C.phone || "", address: C.address || "", hours: C.hours || "",
    footer: ((p.html || "").match(/<footer class="wrap">[\s\S]*<span>([^<]*)<\/span><\/footer>/) || [])[1] || "Design signature par Yiri",
    eyebrow: kit.eyebrow || "", cta: kit.cta || "", values: (kit.values || []).slice(0, 4),
    features: (C.features && C.features.length ? C.features : (kit.services || [])).slice(0, 4).map(function(f){ return { title: f[0], description: f[1] }; }),
    accent: (p.theme && p.theme.accent) || "", accent2: (p.theme && p.theme.accent2) || ""
  };
  const sys = "Tu es Yiri, directeur de crÃ©ation de sites web. Tu reÃ§ois la fiche de contenu d'un site existant et une demande de modification. Applique la demande avec soin, sans inventer d'informations non demandÃ©es. RÃ©ponds UNIQUEMENT par une fiche texte, une ligne par champ, sans markdown ni explication. Utilise exactement ces libellÃ©s, chacun sur sa ligne : NAME, TAGLINE, ABOUT, PHONE, ADDRESS, HOURS, EYEBROW, CTA, FOOTER, VALUES, FEATURE1_TITLE, FEATURE1_DESC, FEATURE2_TITLE, FEATURE2_DESC, FEATURE3_TITLE, FEATURE3_DESC, FEATURE4_TITLE, FEATURE4_DESC, ACCENT, ACCENT2. Format : LIBELLE: valeur. Pour VALUES sÃ©pare les valeurs par |. Pour ACCENT et ACCENT2 mets une couleur hexadÃ©cimale #RRGGBB si la demande change une couleur, sinon NONE. Recopie fidÃ¨lement tous les champs non concernÃ©s.";
  const user = "DEMANDE DE MODIFICATION :\n" + instruction + "\n\nFICHE ACTUELLE :\n" + editSheetText(current) + "\n\nRenvoie la fiche complÃ¨te mise Ã  jour, ligne par ligne.";
  emit({ type: "agent", agent: "front", state: "working", text: "Je prÃ©pare la modification avec " + model.label + "â¦" });
  let raw = "";
  try { raw = await streamModelText(model, env, [{ role: "system", content: sys }, { role: "user", content: user }], { max_tokens: 1500, temperature: 0.2, minLength: 1 }, null); }
  catch (e) { throw new Error("La modification n'a pas pu Ãªtre prÃ©parÃ©e. RÃ©essaie dans un instant."); }
  const u = parseEditSheet(raw);
  if (!u || typeof u !== "object") throw new Error("La modification n'a pas abouti. Reformule ta demande plus simplement.");
  const out = {};
  if (typeof u.name === "string" && u.name.trim()) out.name = u.name.trim().slice(0, 90);
  ["tagline","about","phone","address","hours","cta","eyebrow","footer"].forEach(function(k){ if (typeof u[k] === "string") out[k] = u[k].trim().slice(0, k === "about" ? 700 : 240); });
  if (Array.isArray(u.values)) { const vals = u.values.map(String).map(function(x){ return x.trim(); }).filter(Boolean).slice(0,4); if (vals.length) out.values = vals; }
  if (Array.isArray(u.features)) { const fs2=[]; u.features.forEach(function(f){ if (!f) return; let t="", d=""; if (Array.isArray(f)) { t=f[0]; d=f[1]; } else { t=f.title||f.titre||f.name; d=f.description||f.desc||f.text||f.details; } t=String(t||"").trim(); d=String(d||"").trim(); if (t && d) fs2.push([t.slice(0,90), d.slice(0,300)]); }); if (fs2.length) out.features = fs2.slice(0,4); }
  const newTheme = Object.assign({}, p.theme || {});
  if (typeof u.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(u.accent)) newTheme.accent = u.accent;
  if (typeof u.accent2 === "string" && /^#[0-9a-fA-F]{6}$/.test(u.accent2)) newTheme.accent2 = u.accent2;
  const newName = out.name || p.name;
  p.content = Object.assign({}, p.content || {}, out);
  let newHtml = signatureHtml(newTheme, p.prompt, newName, p.photos || [], p.html || "", p.model || "", out);
  const issues = validateHtml(newHtml); const safety = scanSafety(newHtml);
  if (issues.length || safety.length) throw new Error("La modification n'a pas produit un site valide (balise body absente, fichier incomplet).");
  emit({ type: "agent", agent: "front", state: "done", text: "Site mis Ã  jour (" + newHtml.length + " caractÃ¨res, design et photos conservÃ©s)." });
  emit({ type: "agent", agent: "test", state: "done", text: "HTML complet, viewport mobile, galerie et scripts vÃ©rifiÃ©s." });
  emit({ type: "agent", agent: "sent", state: "done", text: "Aucun script hostile dÃ©tectÃ©." });
  const logs = [
    { agent: "Naya", status: "Modification comprise : Â« " + instructionShort + " Â»", tone: "amber", agentId: "naya" },
    { agent: "DÃ©v front", status: "Modification appliquÃ©e avec " + model.label + " (design et photos conservÃ©s)", tone: "violet", agentId: "front" },
    { agent: "Testeur", status: "HTML complet, viewport mobile vÃ©rifiÃ©s", tone: "lime", agentId: "test" },
    { agent: "Sentinelle", status: "Aucun script hostile dÃ©tectÃ©", tone: "steel", agentId: "sent" }
  ];
  p.html = newHtml; p.name = newName; p.theme = newTheme; p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "modele"; p.model = model.label;
  p.history = (Array.isArray(p.history) ? p.history : []).concat([{ at: now(), instruction: instructionShort, model: model.label }]).slice(-10);
  p.logs = logs;
  await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
  if (p.published || p.preview || p.previewUrl) {
    await env.YIRI_KV.put("site:" + p.slug, p.html);
    p.preview = true; if (!p.previewUrl) p.previewUrl = API_ORIGIN + "/s/" + p.slug;
    const editDeployMsg = p.published ? "Site publiÃ© mis Ã  jour Ã  la mÃªme adresse." : "AperÃ§u partagÃ© mis Ã  jour Ã  la mÃªme adresse.";
    emit({ type: "agent", agent: "deploy", state: "done", text: editDeployMsg });
    logs.push({ agent: "DÃ©ployeur", status: editDeployMsg, tone: "emerald", agentId: "deploy" });
  }
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === p.id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  await bumpQuota(env, client);
  return p;
}
async function editProjectCore(env, client, p, instruction, emit) {
  if (p && p.html && (/class="feat/.test(p.html) || /name="yiri-engine" content="signature"/.test(p.html))) return await editSignatureCore(env, client, p, instruction, emit);
  return await editLegacyCore(env, client, p, instruction, emit);
}

async function handleEdit(request, env, url, id) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const instruction = String(b.instruction || "").trim();
  if (!client) return err("identifiant client manquant");
  if (instruction.length < 4) return err("DÃ©cris la modification en quelques mots.");
  if (instruction.length > 1200) return err("Demande trop longue (1200 caractÃ¨res max).");
  const p = await env.YIRI_KV.get("project:" + id, "json");
  if (!p || p.owner !== client) return err("projet introuvable", 404);
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota quotidien gratuit atteint. RÃ©essaie demain ou connecte OpenRouter.", 429);
  if (!b.stream) {
    const updated = await editProjectCore(env, client, p, instruction, function () {});
    const quota = await quotaInfo(env, client);
    return json({ ok: true, project: updated, quota: quota });
  }
  return sseResponse(async function (send) {
    const updated = await editProjectCore(env, client, p, instruction, send);
    const quota = await quotaInfo(env, client);
    return { project: updated, quota: quota };
  });
}

async function githubSync(env, client, p) {
  const rec = await env.YIRI_KV.get("cred:" + client + ":github", "json");
  if (!rec) return null;
  let token = ""; try { token = await decryptSecret(rec, env); } catch (e) { return { error: "Jeton GitHub illisible." }; }
  const H = { "authorization": "Bearer " + token, "accept": "application/vnd.github+json", "user-agent": "YiriStudio", "content-type": "application/json" };
  const ur = await fetch("https://api.github.com/user", { headers: H });
  if (!ur.ok) return { error: "Jeton GitHub refusÃ© (" + ur.status + ")." };
  const u = await ur.json(); const login = u.login;
  const repo = ("yiri-" + p.slug).slice(0, 60);
  const rr = await fetch("https://api.github.com/repos/" + login + "/" + repo, { headers: H });
  if (rr.status === 404) {
    const cr = await fetch("https://api.github.com/user/repos", { method: "POST", headers: H, body: JSON.stringify({ name: repo, private: false, auto_init: true, description: "Site crÃ©Ã© avec Yiri : " + p.name }) });
    if (!cr.ok && cr.status !== 422) return { error: "CrÃ©ation du dÃ©pÃ´t GitHub impossible (" + cr.status + ")." };
  } else if (!rr.ok) return { error: "AccÃ¨s au dÃ©pÃ´t GitHub refusÃ© (" + rr.status + ")." };
  let sha = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ex = await fetch("https://api.github.com/repos/" + login + "/" + repo + "/contents/index.html", { headers: H });
    if (ex.ok) { const ej = await ex.json(); sha = ej.sha; break; }
    if (ex.status !== 404) break;
    await new Promise(function (res) { setTimeout(res, 900); });
  }
  const payload = { message: "Publication Yiri â " + p.name, content: b64Utf8(p.html), branch: "main" };
  if (sha) payload.sha = sha;
  const put = await fetch("https://api.github.com/repos/" + login + "/" + repo + "/contents/index.html", { method: "PUT", headers: H, body: JSON.stringify(payload) });
  if (!put.ok) { const t = await put.text().catch(function () { return ""; }); return { error: "Ãcriture GitHub impossible (" + put.status + ") " + t.slice(0, 120) }; }
  return { repo: "https://github.com/" + login + "/" + repo, login: login, syncedAt: now() };
}

async function handlePublish(request, env, url) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const id = String(b.id || "");
  const p = await env.YIRI_KV.get("project:" + id, "json");
  if (!p || p.owner !== client) return err("projet introuvable", 404);
  p.published = true; if (!p.publishedAt) p.publishedAt = now(); p.updatedAt = now();
  p.yiriUrl = url.origin + "/s/" + p.slug;
  p.url = p.yiriUrl;
  await env.YIRI_KV.put("site:" + p.slug, p.html);
  let msg = "Site publiÃ© Ã  l'adresse " + p.yiriUrl + ".";
  try {
    const gh = await githubSync(env, client, p);
    if (gh && gh.repo) { p.github = gh; msg += " Code enregistrÃ© dans ton dÃ©pÃ´t GitHub : " + gh.repo; }
    else if (gh && gh.error) { p.github = { error: gh.error }; msg += " GitHub : " + gh.error; }
  } catch (e) { p.github = { error: (e && e.message) ? e.message : String(e) }; }
  await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  return json({ ok: true, project: p, message: msg });
}

async function validateProvider(provider, key, email, authType) {
  if (provider === "openrouter") {
    const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: "Bearer " + key } });
    if (!r.ok) return { error: "ClÃ© OpenRouter refusÃ©e (" + r.status + ")." };
    return { ok: true, label: "OpenRouter", extra: {} };
  }
  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: "Bearer " + key } });
    if (!r.ok) return { error: "ClÃ© OpenAI refusÃ©e (" + r.status + "). VÃ©rifie la clÃ© et la facturation du projet." };
    return { ok: true, label: "OpenAI", extra: {} };
  }
  if (provider === "github") {
    if (!/^(gh[pousr]_|github_pat_)/.test(key)) return { error: "GitHub n'accepte plus les mots de passe dans les applications. Colle un jeton personnel (il commence par ghp_ ou github_pat_) Ã  la place du mot de passe." };
    const r = await fetch("https://api.github.com/user", { headers: { authorization: "Bearer " + key, accept: "application/vnd.github+json", "user-agent": "YiriStudio" } });
    if (!r.ok) return { error: "Jeton GitHub refusÃ© (" + r.status + ")." };
    const u = await r.json().catch(function () { return {}; });
    return { ok: true, label: u.login ? ("GitHub Â· " + u.login) : "GitHub", extra: { login: u.login || null, email: email || null } };
  }
  if (provider === "cloudflare") {
    const useGlobal = authType === "global" || (email && typeof key === "string" && key.length === 37 && /^[0-9a-f]+$/i.test(key));
    if (useGlobal && !email) return { error: "Renseigne l'e-mail du compte Cloudflare avec la clÃ© globale." };
    const headers = useGlobal ? { "X-Auth-Email": email, "X-Auth-Key": key } : { authorization: "Bearer " + key };
    const r = await fetch("https://api.cloudflare.com/client/v4/user", { headers: headers });
    if (!r.ok) return { error: "Identifiants Cloudflare refusÃ©s (" + r.status + "). VÃ©rifie l'e-mail et la clÃ©, ou utilise un jeton API." };
    return { ok: true, label: useGlobal ? ("Cloudflare Â· " + email) : "Cloudflare (jeton API)", extra: { email: email || null, authType: useGlobal ? "global" : "token" } };
  }
  return { error: "Application inconnue." };
}

// --- coffre administrateur unique (cles fournisseurs chiffrees AES-GCM) ---
const VAULT_PROVIDERS = ["zai", "openrouter", "gemini", "openai", "deepseek", "qwen"];
const VAULT_TOKEN_SHA256 = "f736ba3ac73fef7872a3abccb8772ff18c77f8d519d5a9f953a8a0b9e367993c";
async function vaultSha256Hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s)));
  return Array.from(new Uint8Array(d)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
}
async function vaultTokenOk(t) {
  if (!t || typeof t !== "string" || t.length < 20) return false;
  return (await vaultSha256Hex(t)) === VAULT_TOKEN_SHA256;
}
async function validateVaultKey(provider, key) {
  const k = String(key || "").trim();
  try {
    if (provider === "zai") {
      const r = await fetch("https://api.z.ai/api/paas/v4/models", { headers: { authorization: "Bearer " + k } });
      if (r.status === 200) return { ok: true, label: "Z.ai (GLM)" };
      if (r.status === 401) return { error: "Cle Z.ai refusee (401). Copie la cle Standard complete." };
      if (r.status === 403) return { error: "Z.ai a refuse cette cle (403). Verifie qu'il s'agit d'une cle Standard et non Coding Plan." };
      return { error: "Z.ai : reponse " + r.status + "." };
    }
    if (provider === "openrouter") {
      const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: "Bearer " + k } });
      if (r.status === 200) return { ok: true, label: "OpenRouter" };
      if (r.status === 401) return { error: "Cle OpenRouter refusee (401)." };
      return { error: "OpenRouter : reponse " + r.status + "." };
    }
    if (provider === "gemini") {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": k } });
      if (r.status === 200) return { ok: true, label: "Google Gemini" };
      if (r.status === 400 || r.status === 401 || r.status === 403) return { error: "Cle Gemini refusee (" + r.status + ")." };
      return { error: "Gemini : reponse " + r.status + "." };
    }
    if (provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: "Bearer " + k } });
      if (r.status === 200) return { ok: true, label: "OpenAI" };
      if (r.status === 401) return { error: "Cle OpenAI refusee (401). Verifie la cle et la facturation du projet." };
      return { error: "OpenAI : reponse " + r.status + "." };
    }
    if (provider === "deepseek") {
      const r = await fetch("https://api.deepseek.com/models", { headers: { authorization: "Bearer " + k } });
      if (r.status === 200) return { ok: true, label: "DeepSeek" };
      if (r.status === 401) return { error: "Cle DeepSeek refusee (401)." };
      return { error: "DeepSeek : reponse " + r.status + "." };
    }
    if (provider === "qwen") {
      const bases = ["https://dashscope-intl.aliyuncs.com/compatible-mode/v1", "https://dashscope.aliyuncs.com/compatible-mode/v1"];
      let last = 0;
      for (const base of bases) {
        const r = await fetch(base + "/models", { headers: { authorization: "Bearer " + k } });
        last = r.status;
        if (r.status === 200) return { ok: true, label: "Qwen (Alibaba Cloud)", endpoint: base };
      }
      if (last === 401 || last === 403) return { error: "Cle Qwen refusee (" + last + "). Verifie la region Singapour et la facturation." };
      return { error: "Qwen : reponse " + last + "." };
    }
    return { error: "Fournisseur inconnu." };
  } catch (e) {
    return { error: "Impossible de joindre le service (" + ((e && e.message) || String(e)) + ")." };
  }
}
function vaultPageHtml() {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Yiri - Coffre des cles</title>
<style>
:root{--bg:#070b1f;--card:rgba(255,255,255,.055);--line:rgba(255,255,255,.12);--ink:#f3f5ff;--mut:#9aa3c7;--blue:#4f7cff;--vio:#8b5cf6;--fuc:#e94bd0;--ok:#34d399;--err:#fb7185}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:var(--ink);background:radial-gradient(900px 500px at 85% -10%,rgba(233,75,208,.22),transparent 60%),radial-gradient(800px 500px at 0% 0%,rgba(79,124,255,.28),transparent 60%),var(--bg);padding:22px 14px 46px}
.wrap{max-width:720px;margin:0 auto}
.brand{display:flex;align-items:center;gap:12px;margin-bottom:16px}
.logo{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-weight:800;font-size:24px;background:linear-gradient(135deg,var(--blue),var(--vio) 55%,var(--fuc));box-shadow:0 8px 30px rgba(139,92,246,.45)}
h1{font-size:22px;margin:0;letter-spacing:-.02em}
.sub{color:var(--mut);font-size:13px;margin-top:2px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;backdrop-filter:blur(10px);margin-bottom:14px}
.note{font-size:12.5px;line-height:1.55;color:var(--mut)}
.note b{color:var(--ink);font-weight:600}
.warn{display:none;background:rgba(251,113,133,.14);border:1px solid rgba(251,113,133,.4);color:#ffd7de;border-radius:14px;padding:12px 14px;font-size:13.5px;margin-bottom:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:13px 14px;margin-bottom:10px;transition:border-color .2s}
.card.done{border-color:rgba(52,211,153,.55)}
.head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:3px}
.name{font-weight:700;font-size:15px}
.role{font-size:11.5px;color:var(--mut);margin-bottom:9px}
.badge{font-size:11px;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.08);color:var(--mut);white-space:nowrap}
.badge.g{background:rgba(79,124,255,.18);color:#b9c9ff}
.badge.p{background:rgba(233,75,208,.16);color:#ffc4f3}
.row{display:flex;gap:8px}
input{flex:1;min-width:0;background:rgba(5,8,22,.65);border:1px solid var(--line);border-radius:11px;color:var(--ink);padding:11px 12px;font-size:14px;outline:none}
input:focus{border-color:var(--vio);box-shadow:0 0 0 3px rgba(139,92,246,.2)}
.eye{background:rgba(255,255,255,.07);border:1px solid var(--line);color:var(--ink);border-radius:11px;padding:0 12px;font-size:12px;cursor:pointer}
.state{margin-top:7px;font-size:12px;color:var(--mut);min-height:16px}
.state.on{color:var(--ok)}
.state.err{color:var(--err);line-height:1.4}
button.save{width:100%;border:0;border-radius:14px;padding:15px;font-size:15px;font-weight:700;color:#fff;background:linear-gradient(135deg,var(--blue),var(--vio) 55%,var(--fuc));cursor:pointer;margin-top:6px;box-shadow:0 10px 34px rgba(139,92,246,.4)}
button.save:disabled{opacity:.55;cursor:wait}
.msg{margin-top:12px;font-size:13px;text-align:center;min-height:18px}
.msg.bad{color:var(--err)}
.msg.good{color:var(--ok)}
.foot{text-align:center;color:var(--mut);font-size:11.5px;margin-top:18px}
</style>
</head>
<body>
<div class="wrap">
  <div class="brand"><div class="logo">Y</div><div><h1>Coffre des cl&eacute;s Yiri</h1><div class="sub">Espace administrateur unique &middot; acc&egrave;s par lien priv&eacute;</div></div></div>
  <div id="warn" class="warn">Lien incomplet : ouvre cette page depuis le lien exact qui t'a &eacute;t&eacute; envoy&eacute;.</div>
  <div class="panel note"><b>Une seule fois.</b> Colle les cl&eacute;s que tu poss&egrave;des, laisse les autres vides, puis touche Enregistrer. Chaque cl&eacute; est test&eacute;e aupr&egrave;s du fournisseur avant d'&ecirc;tre accept&eacute;e, puis chiffr&eacute;e c&ocirc;t&eacute; serveur (AES-GCM). Elle n'est jamais renvoy&eacute;e au navigateur, ni &eacute;crite dans GitHub. Seuls les 4 derniers caract&egrave;res restent visibles.</div>
  <div id="cards"></div>
  <button class="save" id="btn" type="button">Tester et enregistrer les cl&eacute;s</button>
  <div class="msg" id="msg"></div>
  <div class="foot">Yiri &middot; coffre administrateur</div>
</div>
<script>
(function(){
var API="https://yiri-api.ous-ouedraogo2.workers.dev";
var TOKEN="";
try{var hs=location.hash||"";var ss=location.search||"";var m=hs.match(/t=([^&]+)/)||ss.match(/[?&]t=([^&]+)/);if(m)TOKEN=decodeURIComponent(m[1]);}catch(e){}
var ONLY="";try{var pm=hs.match(/p=([a-z]+)/)||ss.match(/[?&]p=([a-z]+)/);if(pm)ONLY=pm[1];}catch(e){}
var LIST=[
{id:"zai",name:"Z.ai (GLM)",tier:"g",role:"Plan gratuit : GLM Flash texte et vision",ph:"Cle Standard Z.ai"},
{id:"openrouter",name:"OpenRouter",tier:"g",role:"Plan gratuit : routeur openrouter/free",ph:"sk-or-v1-..."},
{id:"gemini",name:"Google Gemini",tier:"g",role:"Plan gratuit : Gemini Flash texte. Abonnes : images Nano Banana",ph:"AIza..."},
{id:"openai",name:"OpenAI",tier:"p",role:"Abonnes : GPT Image",ph:"sk-proj-..."},
{id:"deepseek",name:"DeepSeek",tier:"p",role:"Abonnes : DeepSeek Flash",ph:"sk-..."},
{id:"qwen",name:"Qwen (Alibaba Cloud)",tier:"p",role:"Abonnes : Qwen production",ph:"sk-..."}
];
if(ONLY){LIST=LIST.filter(function(x){return x.id===ONLY;});}
var cards=document.getElementById("cards");
LIST.forEach(function(it){
  var d=document.createElement("div");d.className="card";d.id="card-"+it.id;
  d.innerHTML='<div class="head"><span class="name">'+it.name+'</span><span class="badge '+(it.tier==="g"?"g":"p")+'">'+(it.tier==="g"?"Gratuit":"Abonnes")+'</span></div><div class="role">'+it.role+'</div><div class="row"><input id="k-'+it.id+'" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="'+it.ph+'"><button type="button" class="eye" data-p="'+it.id+'">Voir</button></div><div class="state" id="st-'+it.id+'">Non connectee</div>';
  cards.appendChild(d);
});
Array.prototype.forEach.call(document.querySelectorAll(".eye"),function(b){b.addEventListener("click",function(){var inp=document.getElementById("k-"+b.dataset.p);if(inp.type==="password"){inp.type="text";b.textContent="Masquer";}else{inp.type="password";b.textContent="Voir";}});});
function setState(p,cls,text){var el=document.getElementById("st-"+p);el.className="state "+(cls||"");el.textContent=text;}
function msg(t,cls){var el=document.getElementById("msg");el.textContent=t;el.className="msg "+(cls||"");}
function loadStatus(){
  if(!TOKEN){document.getElementById("warn").style.display="block";document.getElementById("btn").disabled=true;return;}
  fetch(API+"/api/vault/status",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:TOKEN})}).then(function(r){return r.json();}).then(function(d){
    if(!d.ok){document.getElementById("warn").style.display="block";document.getElementById("warn").textContent=(d.error||"Lien invalide")+" - ouvre cette page depuis le lien exact recu.";document.getElementById("btn").disabled=true;return;}
    (d.keys||[]).forEach(function(k){if(k.connected){setState(k.provider,"on","Connectee \u00b7 \u2022\u2022\u2022\u2022"+k.last4);document.getElementById("card-"+k.provider).classList.add("done");}});
  }).catch(function(){msg("Verification de l'etat impossible pour le moment.","bad");});
}
document.getElementById("btn").addEventListener("click",function(){
  var btn=document.getElementById("btn");var keys=[];
  LIST.forEach(function(it){var v=document.getElementById("k-"+it.id).value.trim();if(v)keys.push({provider:it.id,key:v});});
  if(!keys.length){msg("Colle au moins une cle.","bad");return;}
  btn.disabled=true;msg("Test en cours aupres des fournisseurs...","");
  fetch(API+"/api/vault/save",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:TOKEN,keys:keys})}).then(function(r){return r.json();}).then(function(d){
    btn.disabled=false;
    if(!d.ok){msg(d.error||"Enregistrement refuse.","bad");return;}
    var okc=0,ko=0;
    (d.results||[]).forEach(function(x){
      if(x.ok){okc++;setState(x.provider,"on","Enregistree \u00b7 \u2022\u2022\u2022\u2022"+x.last4);document.getElementById("k-"+x.provider).value="";document.getElementById("card-"+x.provider).classList.add("done");}
      else{ko++;setState(x.provider,"err",x.error||"Refusee.");}
    });
    if(ko===0){msg(okc+" cle"+(okc>1?"s":"")+" enregistree"+(okc>1?"s":"")+" et chiffree"+(okc>1?"s":"")+".","good");}
    else{msg(okc+" enregistree(s), "+ko+" refusee(s). Corrige les champs en rouge puis reessaie.","bad");}
  }).catch(function(e){btn.disabled=false;msg("Connexion impossible. Verifie le reseau puis reessaie.","bad");});
});
var AUTO=/[?&]auto=1/.test(location.search||"");
if(AUTO){LIST.forEach(function(it){var inp=document.getElementById("k-"+it.id);var timer=null;inp.addEventListener("input",function(){clearTimeout(timer);timer=setTimeout(function(){if(inp.value.trim().length>=16&&!document.getElementById("btn").disabled){document.getElementById("btn").click();}},700);});});}
loadStatus();
})();
</script>
</body>
</html>`;
}

async function handleFetch(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (path === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "yiri-mvp", version: "0.7.3", build: "beauty-first", aiBinding: !!env.AI, kv: !!env.YIRI_KV, time: now() });
    }
    if (path === "/api/quota" && request.method === "GET") {
      const client = url.searchParams.get("client") || "";
      if (!client) return err("client manquant");
      return json({ ok: true, quota: await quotaInfo(env, client) });
    }
    if (path === "/vault" && request.method === "GET") {
      return new Response(vaultPageHtml(), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "referrer-policy": "no-referrer" } });
    }
    if (path === "/api/vault/status" && request.method === "POST") {
      const b = await request.json().catch(function () { return {}; });
      if (!(await vaultTokenOk(String(b.token || "")))) return err("Lien invalide ou expire.", 403);
      const keys = [];
      for (const p of VAULT_PROVIDERS) {
        const rec = await env.YIRI_KV.get("vault:" + p, "json");
        keys.push(rec ? { provider: p, connected: true, label: rec.label, last4: rec.last4, createdAt: rec.createdAt, updatedAt: rec.updatedAt || rec.createdAt } : { provider: p, connected: false });
      }
      return json({ ok: true, keys: keys });
    }
    if (path === "/api/vault/save" && request.method === "POST") {
      const b = await request.json().catch(function () { return {}; });
      if (!(await vaultTokenOk(String(b.token || "")))) return err("Lien invalide ou expire.", 403);
      const items = Array.isArray(b.keys) ? b.keys.slice(0, 12) : [];
      const results = [];
      for (const it of items) {
        const provider = String((it && it.provider) || "");
        const key = String((it && it.key) || "").trim();
        if (!VAULT_PROVIDERS.includes(provider)) { results.push({ provider: provider, ok: false, error: "Fournisseur inconnu." }); continue; }
        if (!key) continue;
        if (key.length < 16) { results.push({ provider: provider, ok: false, error: "Cle trop courte." }); continue; }
        const check = await validateVaultKey(provider, key);
        if (check.error) { results.push({ provider: provider, ok: false, error: check.error }); continue; }
        const enc = await encryptSecret(key, env);
        const rec = { iv: enc.iv, ct: enc.ct, provider: provider, label: check.label, last4: key.slice(-4), createdAt: now(), updatedAt: now(), endpoint: check.endpoint || null };
        await env.YIRI_KV.put("vault:" + provider, JSON.stringify(rec));
        results.push({ provider: provider, ok: true, label: rec.label, last4: rec.last4 });
      }
      if (!results.length) return err("Aucune cle fournie.");
      return json({ ok: true, results: results });
    }
    if (path === "/api/vault/delete" && request.method === "POST") {
      const b = await request.json().catch(function () { return {}; });
      if (!(await vaultTokenOk(String(b.token || "")))) return err("Lien invalide ou expire.", 403);
      const provider = String(b.provider || "");
      if (!VAULT_PROVIDERS.includes(provider)) return err("Fournisseur inconnu.");
      await env.YIRI_KV.delete("vault:" + provider);
      return json({ ok: true });
    }
    if (path === "/api/keys" && request.method === "GET") {
      const client = url.searchParams.get("client") || "";
      if (!client) return err("client manquant");
      const keys = []; for (const p of PROVIDERS) keys.push(await keyMeta(env, client, p));
      return json({ ok: true, keys: keys });
    }
    if (path === "/api/keys" && request.method === "POST") {
      const b = await request.json().catch(function () { return {}; });
      const client = b.client || ""; const provider = b.provider || ""; const key = b.key || ""; const email = String(b.email || "").trim(); const authType = b.authType || "";
      if (!client || !provider || !PROVIDERS.includes(provider)) return err("paramÃ¨tres invalides");
      if (!key || String(key).length < 16) return err("clÃ© trop courte");
      const check = await validateProvider(provider, String(key), email, authType);
      if (check.error) return err(check.error, 400);
      const enc = await encryptSecret(String(key), env);
      const rec = Object.assign({}, enc, { label: check.label, last4: String(key).slice(-4), createdAt: now(), email: (check.extra && check.extra.email) || null, authType: (check.extra && check.extra.authType) || null, login: (check.extra && check.extra.login) || null });
      await env.YIRI_KV.put("cred:" + client + ":" + provider, JSON.stringify(rec));
      return json({ ok: true, key: { provider: provider, connected: true, label: rec.label, last4: rec.last4, createdAt: rec.createdAt, email: rec.email, authType: rec.authType } });
    }
    if (path === "/api/keys" && request.method === "DELETE") {
      const b = await request.json().catch(function () { return {}; });
      const client = b.client || url.searchParams.get("client"); const provider = b.provider || url.searchParams.get("provider");
      if (!client || !provider) return err("paramÃ¨tres manquants");
      await env.YIRI_KV.delete("cred:" + client + ":" + provider);
      return json({ ok: true });
    }
    if (path === "/api/projects" && request.method === "GET") {
      const client = url.searchParams.get("client") || ""; if (!client) return err("client manquant");
      return json({ ok: true, projects: await getIndex(env, client) });
    }
    if (path.startsWith("/api/projects/") && path.endsWith("/edit") && request.method === "POST") {
      const id = path.split("/")[3];
      return await handleEdit(request, env, url, id);
    }
    if (path.startsWith("/api/projects/") && request.method === "GET") {
      const id = path.split("/")[3]; const client = url.searchParams.get("client") || "";
      const p = await env.YIRI_KV.get("project:" + id, "json");
      if (!p || p.owner !== client) return err("projet introuvable", 404);
      return json({ ok: true, project: p });
    }
    if (path.startsWith("/api/projects/") && path.endsWith("/photos") && request.method === "POST") {
      const id = path.split("/")[3]; const b = await request.json().catch(function () { return {}; }); const client = String(b.client || "");
      const p = await env.YIRI_KV.get("project:" + id, "json");
      if (!p || p.owner !== client) return err("projet introuvable", 404);
      const incoming = (Array.isArray(b.photos) ? b.photos : []).filter(function (x) { return typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000; }).slice(0, 30);
      if (!incoming.length) return err("aucune photo valide");
      const existingPhotos = Array.isArray(p.photos) ? p.photos : [];
      if (existingPhotos.length + incoming.length > 30) return err("Ce site peut contenir 30 photos maximum.", 400);
      p.photos = existingPhotos.concat(incoming);
      const upPhotos = await persistImages(env, "", p.photos); p.photos = upPhotos.photos;
      const sourceHtml = p.html || "";
      p.html = signatureHtml(p.theme, p.prompt, p.name, p.photos, sourceHtml, p.model || "", p.content || null);
      p.updatedAt = now(); p.version = (p.version || 1) + 1;
      await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
      if ((p.published || p.preview) && p.slug) await env.YIRI_KV.put("site:" + p.slug, p.html);
      const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
      return json({ ok: true, project: p });
    }
    if (path.startsWith("/api/projects/") && request.method === "DELETE") {
      const id = path.split("/")[3]; const client = url.searchParams.get("client") || "";
      const p = await env.YIRI_KV.get("project:" + id, "json");
      if (!p || p.owner !== client) return err("projet introuvable", 404);
      await env.YIRI_KV.delete("project:" + id);
      if (p.slug) await env.YIRI_KV.delete("site:" + p.slug);
      const idx = (await getIndex(env, client)).filter(function (x) { return x.id !== id; }); await putIndex(env, client, idx);
      return json({ ok: true });
    }
    if (path === "/api/brief" && request.method === "POST") return await handleBrief(request, env);
    if (path === "/api/generate" && request.method === "POST") return await handleGenerate(request, env, false);
    if (path === "/api/generate/stream" && request.method === "POST") return await handleGenerate(request, env, true);
    if (path === "/api/publish" && request.method === "POST") return await handlePublish(request, env, url);
    if (path.startsWith("/i/") && request.method === "GET") {
      const imgId = path.slice(3).replace(/[^a-z0-9]/g, "");
      const du = imgId ? await env.YIRI_KV.get("img:" + imgId) : null;
      if (!du) return new Response("Image introuvable", { status: 404 });
      const comma = du.indexOf(","); const mime = du.slice(5, comma); const bin = atob(du.slice(comma + 1));
      const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Response(arr, { headers: { ...CORS, "content-type": mime, "cache-control": "public, max-age=31536000, immutable" } });
    }
    if (path.startsWith("/s/") && request.method === "GET") {
      const slug = decodeURIComponent(path.slice(3)).replace(/[^a-z0-9-]/g, "");
      const html = await env.YIRI_KV.get("site:" + slug);
      if (!html) return new Response("<h1>Site introuvable</h1>", { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
      return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=30", "x-content-type-options": "nosniff" } });
    }
    if (path === "/" && request.method === "GET") {
      return json({ ok: true, name: "Yiri API", message: "API Yiri 0.2. Accueil : https://yiri-web.pages.dev", health: "/api/health" });
    }
    return err("route introuvable", 404);
  } catch (e) {
    return json({ ok: false, error: "Erreur interne : " + (e && e.message ? e.message : String(e)) }, 500);
  }
}

function researchQueries(prompt) {
  const out = [];
  const add = (s) => { s = String(s || "").replace(/[.:;!?].*$/, "").replace(/\s+/g, " ").trim().slice(0, 90); if (s.length >= 3 && !out.some(x => x.toLowerCase() === s.toLowerCase())) out.push(s); };
  add(inferName(prompt));
  const m = String(prompt).match(/\b(?:pour|d'un|d'une)\s+(?:un|une|le|la|les|mon|ma|mes)?\s*([^,.:;!?]{3,55})/i);
  if (m) add(m[1].replace(/\b(?:Ã |au|aux|en|sur)\s+.*$/i, ""));
  const city = String(prompt).match(/\b(?:Ã |au|aux|en|sur)\s+([A-ZÃ-Ã][\p{L}'â-]+(?:\s+[A-ZÃ-Ã][\p{L}'â-]+)*)/u);
  if (city) add(city[1]);
  const stop = new Set(["depuis","avec","pour","dans","site","vitrine","Ã©lÃ©gant","Ã©lÃ©gante","moderne","professionnel","professionnelle","crÃ©ation","crÃ©ations","contact","style","besoin","aussi","toutes","tous","leurs","votre","notre"]);
  const words = String(prompt).toLowerCase().match(/[a-zÃ -Ã¿]{5,}/g) || [];
  for (const x of words) { if (!stop.has(x)) { add(x); if (out.length >= 6) break; } }
  return out.slice(0, 6);
}
async function researchWeb(prompt) {
  const queries = researchQueries(prompt);
  const out = { query: queries.join(" | "), summary: "", sources: [] };
  if (!queries.length) return out;
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 3500);
    const r = await fetch("https://api.duckduckgo.com/?q=" + encodeURIComponent(queries.slice(0, 2).join(" ")) + "&format=json&no_html=1&skip_disambig=1", { headers: { "user-agent": "YiriStudio/1.0" }, signal: c.signal });
    clearTimeout(t);
    if (r.ok) {
      const d = await r.json();
      if (d.AbstractText) { out.summary = String(d.AbstractText).slice(0, 700); if (d.AbstractURL) out.sources.push({ title: String(d.Heading || queries[0]).slice(0, 120), snippet: out.summary.slice(0, 260), url: d.AbstractURL }); }
      const rel = Array.isArray(d.RelatedTopics) ? d.RelatedTopics : [];
      for (const it of rel) { if (out.sources.length >= 3) break; if (it && it.FirstURL && it.Text) out.sources.push({ title: String(it.Text).slice(0, 120), snippet: String(it.Text).slice(0, 260), url: it.FirstURL }); }
    }
  } catch (e) {}
  for (const q of queries) {
    if (out.sources.length >= 3) break;
    try {
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 3500);
      const r = await fetch("https://fr.wikipedia.org/w/api.php?action=opensearch&search=" + encodeURIComponent(q) + "&limit=1&namespace=0&format=json&origin=*", { headers: { "user-agent": "YiriStudio/1.0" }, signal: c.signal });
      clearTimeout(t);
      if (!r.ok) continue;
      const d = await r.json(); const titles = Array.isArray(d[1]) ? d[1] : [];
      for (const title of titles) {
        if (out.sources.length >= 3 || out.sources.some(s => s.title === title)) break;
        let snippet = ""; let url = "https://fr.wikipedia.org/wiki/" + encodeURIComponent(String(title).replace(/ /g, "_"));
        try {
          const c2 = new AbortController(); const t2 = setTimeout(() => c2.abort(), 3000);
          const s = await fetch("https://fr.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(String(title).replace(/ /g, "_")), { headers: { "user-agent": "YiriStudio/1.0" }, signal: c2.signal });
          clearTimeout(t2);
          if (s.ok) { const sd = await s.json(); snippet = String(sd.extract || "").split("\n")[0].slice(0, 280); if (sd.content_urls && sd.content_urls.desktop) url = sd.content_urls.desktop.page; }
        } catch (e2) {}
        out.sources.push({ title: String(title), snippet, url });
      }
    } catch (e) {}
  }
  if (!out.summary && out.sources.length) out.summary = out.sources.map(s => s.snippet).filter(Boolean).join(" ").slice(0, 900);
  return out;
}
function normalizeAiImage(out) {
  let img = out && out.image !== undefined ? out.image : (out && out.result ? out.result.image : null);
  if (!img) return null;
  if (typeof img === "string") {
    if (img.startsWith("data:image/")) return img;
    const clean = img.replace(/\s+/g, "");
    if (/^[A-Za-z0-9+/=]+$/.test(clean) && clean.length > 1000) {
      const mime = clean.startsWith("/9j/") ? "image/jpeg" : (clean.startsWith("iVBOR") ? "image/png" : "image/jpeg");
      return "data:" + mime + ";base64," + clean;
    }
    return null;
  }
  let bytes = null;
  if (img instanceof Uint8Array) bytes = img;
  else if (img instanceof ArrayBuffer) bytes = new Uint8Array(img);
  else if (Array.isArray(img)) bytes = new Uint8Array(img);
  if (!bytes || !bytes.length) return null;
  let bin = ""; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.slice(i, i + 8192));
  return "data:image/jpeg;base64," + btoa(bin);
}
async function generateOpenAIVisual(apiKey, prompt) {
  if (!apiKey) return null;
  const r = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "authorization": "Bearer " + apiKey, "content-type": "application/json" },
    body: JSON.stringify({ model: "gpt-image-1", prompt: prompt, n: 1, size: "1024x1024", quality: "medium", output_format: "jpeg", output_compression: 88 })
  });
  if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error("openai_image_" + r.status + "_" + t.slice(0, 140)); }
  const d = await r.json(); const item = d && Array.isArray(d.data) ? d.data[0] : null; if (!item) return null;
  if (item.b64_json) { const clean = String(item.b64_json).replace(/\s+/g, ""); if (clean.length > 1000) return "data:image/jpeg;base64," + clean; }
  if (item.url) {
    const ir = await fetch(item.url); if (!ir.ok) return null;
    const ab = await ir.arrayBuffer(); const bytes = new Uint8Array(ab); if (!bytes.length) return null;
    let bin = ""; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.slice(i, i + 8192));
    return "data:image/jpeg;base64," + btoa(bin);
  }
  return null;
}
async function generateUniqueVisual(env, kit, prompt, name, openaiKey) {
  const p = "Photographie publicitaire haut de gamme pour " + name + ". " + String(prompt || "").slice(0, 220) + ". Univers : " + (kit && kit.eyebrow ? kit.eyebrow : "crÃ©ation contemporaine") + ". Composition Ã©ditoriale professionnelle, lumiÃ¨re naturelle soignÃ©e, dÃ©tails nets, richesse des matiÃ¨res, cadrage Ã©lÃ©gant, aucune erreur de main, sans texte, sans logo, sans filigrane.";
  if (openaiKey) { try { const img = await generateOpenAIVisual(openaiKey, p); if (img) return { image: img, provider: "openai" }; } catch (e) {} }
  if (env.AI) { try { const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: p, steps: 4 }); const img = normalizeAiImage(out); if (img) return { image: img, provider: "flux" }; } catch (e) {} }
  return { image: null, provider: null };
}


export default { async fetch(request, env, ctx) { return handleFetch(request, env, ctx); } };
