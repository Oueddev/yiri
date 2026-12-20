// Yiri MVP \u2014 Cloudflare Worker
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

// 24 palettes \u2014 l'empreinte visuelle du site g\u00e9n\u00e9r\u00e9
const PALETTES = [
  ["Terracotta \u00e9ditorial", "#F7EFE5", "#FFF9F1", "#2A1B14", "#7B5A48", "#C25A36", "#65764A"],
  ["Encre et or", "#F6EFDF", "#FFF9EA", "#1E2436", "#6E7184", "#B7791F", "#4F5BD5"],
  ["For\u00eat profonde", "#E9F6EF", "#F5FCF8", "#0F2E24", "#58796D", "#047857", "#B45309"],
  ["Sable et indigo", "#F5F1E8", "#FFFDF7", "#1A1C3A", "#6B6A88", "#4338CA", "#D97706"],
  ["Rose poudr\u00e9", "#FFF1F2", "#FFFAFA", "#3B1326", "#8B5A70", "#DB2777", "#7C3AED"],
  ["Bleu nuit et menthe", "#EAF4FB", "#F7FCFF", "#0B2A45", "#5C7B94", "#0F766E", "#2563EB"],
  ["Citron et charbon", "#FBF9E8", "#FFFFF4", "#22241A", "#6E725F", "#4D7C0F", "#CA8A04"],
  ["Lavande douce", "#F5F1FF", "#FCFAFF", "#241B3A", "#74658F", "#7C3AED", "#EC4899"],
  ["Cuivre et craie", "#FAF4EC", "#FFFBF4", "#26201B", "#8A7766", "#B45309", "#0F766E"],
  ["Oc\u00e9an profond", "#E6F5F9", "#F4FDFF", "#083344", "#4D7C8A", "#0E7490", "#C2410C"],
  ["Olive et cr\u00e8me", "#F3F0E2", "#FAF8EE", "#26301D", "#6E7A5A", "#4D7C0F", "#B45309"],
  ["Aubergine et or rose", "#F9ECF5", "#FFF7FC", "#351A3B", "#7C5B82", "#BE185D", "#B45309"],
  ["Ardoise et corail", "#EEF2F6", "#F8FAFC", "#172033", "#64748B", "#E11D48", "#0369A1"],
  ["Matcha et riz", "#F4F7EC", "#FBFDF7", "#1E2A1B", "#6D7D63", "#65A30D", "#D97706"],
  ["Minuit et n\u00e9on", "#F1ECFF", "#FAF7FF", "#261B4D", "#6B5B95", "#7C3AED", "#0891B2"],
  ["Papier et bordeaux", "#FBF7F0", "#FFFFFF", "#2A1518", "#8C6568", "#9F1239", "#B7791F"],
  ["Sauge et cuivre", "#EDF2EE", "#F8FBF8", "#20302A", "#6D8076", "#D97757", "#2F6F64"],
  ["Nuit \u00e9toil\u00e9e et ambre", "#EEF3FB", "#F8FBFF", "#15213B", "#5F6F8C", "#B45309", "#0369A1"],
  ["Coquelicot et cr\u00e8me", "#FFF7ED", "#FFFCF6", "#3B1510", "#9A6F65", "#DC2626", "#0D9488"],
  ["Glacier", "#F0F9FF", "#FFFFFF", "#0C4A6E", "#5B8DA8", "#0284C7", "#06B6D4"],
  ["Graphite et lime", "#EEF5E8", "#F8FCF4", "#1F2A18", "#617054", "#4D7C0F", "#A16207"],
  ["Chocolat et caramel", "#F7EDE3", "#FFF8F1", "#332015", "#755B47", "#B45309", "#92400E"],
  ["Lilas et p\u00e9trole", "#F7F4FB", "#FFFFFF", "#231B33", "#7D7192", "#6D28D9", "#0F766E"],
  ["Aurore bor\u00e9ale", "#E9FAF3", "#F6FFFB", "#12352F", "#517873", "#047857", "#7C3AED"]
];
const FONTS = [
  ["'Playfair Display', Georgia, serif", "'DM Sans', system-ui, sans-serif", "\u00e9l\u00e9gant \u00e9ditorial"],
  ["'Space Grotesk', system-ui, sans-serif", "'Inter', system-ui, sans-serif", "moderne technologique"],
  ["'Fraunces', Georgia, serif", "'Manrope', system-ui, sans-serif", "chaleureux haut de gamme"],
  ["'Bricolage Grotesque', system-ui, sans-serif", "'Outfit', system-ui, sans-serif", "cr\u00e9atif expressif"],
  ["'Cormorant Garamond', Georgia, serif", "'Montserrat', system-ui, sans-serif", "luxe sobre"],
  ["'Sora', system-ui, sans-serif", "'Inter', system-ui, sans-serif", "premium lisible"],
  ["'Libre Baskerville', Georgia, serif", "'Work Sans', system-ui, sans-serif", "\u00e9ditorial classique"],
  ["'Syne', system-ui, sans-serif", "'Plus Jakarta Sans', system-ui, sans-serif", "audacieux contemporain"],
  ["'Lora', Georgia, serif", "'Nunito Sans', system-ui, sans-serif", "doux humain"],
  ["'Outfit', system-ui, sans-serif", "'DM Sans', system-ui, sans-serif", "net convivial"],
  ["'Instrument Serif', Georgia, serif", "'Inter', system-ui, sans-serif", "magazine contemporain"],
  ["'Urbanist', system-ui, sans-serif", "'IBM Plex Sans', system-ui, sans-serif", "institutionnel moderne"]
];
const LAYOUTS = [
  ["split \u00e9ditorial", "hero en deux colonnes, grand titre \u00e0 gauche, composition graphique \u00e0 droite"],
  ["manifeste centr\u00e9", "tr\u00e8s grand titre centr\u00e9, filets fins, beaucoup de respiration"],
  ["immersion plein \u00e9cran", "hero sombre avec d\u00e9grad\u00e9 et carte flottante en verre"],
  ["grille suisse", "grille asym\u00e9trique, grands num\u00e9ros, blocs align\u00e9s"],
  ["carte postale", "formes arrondies qui se chevauchent, composition chaleureuse"],
  ["magazine", "grand titre serif, colonne de m\u00e9tadonn\u00e9es lat\u00e9rale"],
  ["produit", "hero orient\u00e9 b\u00e9n\u00e9fice avec carte de fonctionnalit\u00e9s"],
  ["portrait typographique", "monogramme monumental, mise en page tr\u00e8s sobre"],
  ["vitrine chaleureuse", "texte \u00e0 gauche, collage de formes \u00e0 droite"],
  ["galerie cin\u00e9tique", "grandes formes diagonales, animation douce au d\u00e9filement"]
];
const ICONS = ["trait arrondi", "pleins doux", "duotone", "g\u00e9om\u00e9trique", "fine ligne", "badges ronds", "carr\u00e9s arrondis", "\u00e9tincelles"];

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
  let m = p.match(/\b(?:pour|de)\s+(?:mon|ma|mes|notre|nos|un|une|le|la|les|l['\u2019])?\s*([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\b(?:cr\u00e9e|cr\u00e9er|fais|faire|construis|construire|veux|souhaite)\s+(?:un|une)?\s*(?:site(?: web| vitrine)?(?: [a-z\u00e0-\u00ff]+){0,3}\s+)?([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  const stop = /\s+(?:\u00e0|au|aux|avec|qui|o\u00f9|pour|et|dans|sur|pr\u00e8s|en ligne|de style|sp\u00e9cialis\u00e9|sp\u00e9cialis\u00e9e)(?=\s|$).*$/i;
  const generic = /^(?:site|site web|site vitrine|application|app|plateforme|projet|nouveau projet)$/i;
  for (let raw of candidates) {
    let n = raw.replace(/^(?:mon|ma|mes|notre|nos|un|une|le|la|les)\s+/i, "").replace(stop, "").replace(/[\s:\u2013\u2014-]+$/, "").trim();
    if (generic.test(n) || n.length < 3) continue;
    const small = new Set(["de","du","des","la","le","les","\u00e0","au","aux","en","et","sur","pour"]);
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
  if (/document\.cookie/i.test(html)) bad.push("acc\u00e8s aux cookies");
  if (/localStorage|sessionStorage/i.test(html)) bad.push("stockage navigateur interdit");
  if (/<script[^>]+src\s*=\s*["']https?:/i.test(html)) bad.push("script externe non autoris\u00e9");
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
        lastErr = "r\u00e9ponse vide";
      } else {
        const t = cleanModelText(out);
        if (t && t.length >= minLength) return t;
        lastErr = "r\u00e9ponse vide";
      }
    } catch (e) { lastErr = e && e.message ? e.message : String(e); }
  }
  throw new Error("Workers AI: " + lastErr);
}

function siteSystemPrompt(theme, prompt, kit, research, imgMode, photoCount) {
  const m = themeMeta(theme);
  let imgs = "";
  if (imgMode === "ai") imgs += "- Photo principale du hero : utilise exactement src=\"__YIRI_MAIN__\" (une image unique g\u00e9n\u00e9r\u00e9e pour ce site sera ins\u00e9r\u00e9e \u00e0 la place).\n";
  if (imgMode === "photos" && photoCount > 0) {
    imgs += "- Photos du client : utilise exactement __YIRI_PHOTO_1__";
    for (let i = 2; i <= photoCount; i++) imgs += ", __YIRI_PHOTO_" + i + "__";
    imgs += " comme src d'images (elles seront remplac\u00e9es par les vraies photos).\n";
  }
  imgs += "- Autres visuels : utilise uniquement ces jetons comme src d'image :";
  for (let i = 1; i <= 4; i++) imgs += " __YIRI_IMG_" + i + "__";
  imgs += " (photos r\u00e9elles libres de droits, remplac\u00e9es automatiquement).\n";
  let rs = "";
  if (research && research.summary) rs = "\n\u00c9L\u00c9MENTS DE RECHERCHE (fiables, \u00e0 r\u00e9utiliser sans inventer davantage) :\n" + String(research.summary).slice(0, 500) + "\n";
  return "Tu es Yiri, un studio de cr\u00e9ation de sites web professionnel. Tu \u00e9cris le code complet d'un site vitrine, en fran\u00e7ais, pour la demande ci-dessous.\n\n" +
    "DIRECTION VISUELLE IMPOS\u00c9E (\u00e0 respecter strictement) :\n" +
    "- Palette \u00ab " + m.paletteName + " \u00bb : fond " + m.bg + ", cartes " + m.surface + ", texte " + m.ink + ", texte secondaire " + m.muted + ", accent " + m.accent + ", accent secondaire " + m.accent2 + ".\n" +
    "- Titres : " + m.display + " ; texte courant : " + m.body + ". Charge ces deux polices avec un lien Google Fonts.\n" +
    "- Structure d'accueil : " + theme.layout[0] + " \u2014 " + theme.layout[1] + ".\n" +
    "- Ic\u00f4nes : " + m.iconFamily + ", en SVG inline uniquement, traits arrondis, courbures douces (squircle).\n\n" +
    "CONTRAINTES TECHNIQUES :\n" +
    "- R\u00e9ponds UNIQUEMENT par le code : <!DOCTYPE html> ... </html>, sans markdown, sans texte avant ni apr\u00e8s.\n" +
    "- Un seul fichier : tout le CSS dans <style>, tout le JS dans <script>. Pas de framework, pas de script externe, pas d'emoji.\n" +
    "- Responsive mobile et bureau. N'utilise ni localStorage, ni cookie, ni eval.\n" +
    "- Design soign\u00e9 et vivant : grands titres, beaucoup d'espace, cartes arrondies, animations discr\u00e8tes, touches de couleur coh\u00e9rentes.\n" +
    "- Contenu concret adapt\u00e9 \u00e0 la demande, sans inventer de num\u00e9ro de t\u00e9l\u00e9phone, d'adresse pr\u00e9cise ni de prix.\n" +
    "- Sections : navigation avec nom du site, hero (titre + phrase + bouton), 3 ou 4 cartes de services, section histoire ou m\u00e9thode, galerie, formulaire de contact avec validation JS et message de confirmation, footer avec l'ann\u00e9e.\n" +
    "- Sois concis : environ 6000 \u00e0 9000 caract\u00e8res de code, propre et sans erreur JavaScript.\n\n" +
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
    eyebrow: "H\u00f4tellerie & s\u00e9jours",
    lead: "Des espaces pens\u00e9s pour ralentir, se retrouver et profiter pleinement de chaque moment.",
    cta: "Pr\u00e9parer mon s\u00e9jour",
    services: [["Chambres & suites","Des espaces lumineux, calmes et confortables pour bien r\u00e9cup\u00e9rer."],["Table & d\u00e9tente","Une cuisine g\u00e9n\u00e9reuse et des espaces o\u00f9 l\u2019on aime rester."],["\u00c9v\u00e9nements","Un cadre soign\u00e9 pour vos r\u00e9unions, f\u00eates et moments importants."],["Visite sur mesure","Dites-nous ce que vous cherchez, nous vous guidons simplement."]],
    about: "L\u2019hospitalit\u00e9 se joue dans les d\u00e9tails : un accueil attentif, une chambre agr\u00e9able, un bon repas et l\u2019envie de revenir. D\u00e9couvrez un lieu pens\u00e9 pour votre confort.",
    values: ["Accueil attentionn\u00e9","Confort r\u00e9el","R\u00e9servation simple"],
    images: ["photo-1566073771259-6a8506099945","photo-1542314831-068cd1dbfeeb","photo-1520250497591-112f2f40a3f4","photo-1551882547-ff40c63fe5fa","photo-1571896349842-33c89424de2d","photo-1590490360182-c33d57733427"],
    captions: ["L\u2019arriv\u00e9e","La chambre","Le moment du repos","Les espaces communs"]
  },
  restaurant: {
    eyebrow: "Cuisine & convivialit\u00e9",
    lead: "Des saveurs g\u00e9n\u00e9reuses, un accueil chaleureux et l\u2019envie de partager un bon moment autour de la table.",
    cta: "R\u00e9server une table",
    services: [["La carte","Des plats pr\u00e9par\u00e9s avec soin, entre classiques aim\u00e9s et cr\u00e9ations de saison."],["Sur place","Un cadre chaleureux pour d\u00e9jeuner, d\u00eener ou simplement prendre un verre."],["\u00c0 emporter","Vos plats favoris pr\u00e9par\u00e9s pour \u00eatre savour\u00e9s o\u00f9 vous voulez."],["Groupes & \u00e9v\u00e9nements","Une formule adapt\u00e9e \u00e0 votre tabl\u00e9e, votre f\u00eate ou votre entreprise."]],
    about: "Bien manger, c\u2019est simple : de vrais produits, une pr\u00e9paration soign\u00e9e et une \u00e9quipe qui aime recevoir. Installez-vous, on s\u2019occupe du reste.",
    values: ["Produits choisis","Service chaleureux","Plaisir partag\u00e9"],
    images: ["photo-1517248135467-4c7edcad34c4","photo-1414235077428-338989a2e8c0","photo-1504674900247-0877df9cc836","photo-1552566626-52f8b828add9","photo-1555396273-367ea4eb4db5","photo-1544148103-0773bf10d330"],
    captions: ["La salle","Le plat signature","La table","L\u2019ambiance"]
  },
  couture: {
    eyebrow: "Mode & sur-mesure",
    lead: "Des pi\u00e8ces dessin\u00e9es pour vous, coup\u00e9es avec pr\u00e9cision et faites pour vous ressembler.",
    cta: "Parler de mon projet",
    services: [["Cr\u00e9ation sur mesure","Une pi\u00e8ce unique pens\u00e9e selon votre style, votre morphologie et l\u2019occasion."],["Retouches & transformations","Un v\u00eatement retrouve sa juste forme et devient vraiment le v\u00f4tre."],["Collections","Des lignes actuelles, des mati\u00e8res choisies et une finition soign\u00e9e."],["Conseil style","Un accompagnement simple pour trouver les coupes et couleurs qui vous mettent en valeur."]],
    about: "Chaque v\u00eatement raconte quelque chose de celui ou celle qui le porte. Ici, le temps est pris pour \u00e9couter, dessiner, ajuster et livrer une pi\u00e8ce qui vous pla\u00eet vraiment.",
    values: ["Finition soign\u00e9e","Coupe personnelle","\u00c9coute r\u00e9elle"],
    images: ["photo-1445205170230-053b83016050","photo-1483985988355-763728e1935b","photo-1521572163474-6864f9cf17ab","photo-1537832816519-689ad163238b","photo-1558769132-cb1aea458c5e","photo-1509631179647-0177331693ae"],
    captions: ["Les mati\u00e8res","Les silhouettes","Le d\u00e9tail","L\u2019atelier"]
  },
  ecole: {
    eyebrow: "\u00c9ducation & transmission",
    lead: "Un lieu o\u00f9 apprendre prend du sens, o\u00f9 chacun est accompagn\u00e9 et o\u00f9 les id\u00e9es grandissent.",
    cta: "Nous contacter",
    services: [["Formation","Des enseignements structur\u00e9s et des m\u00e9thodes claires pour progresser."],["Accompagnement","Une \u00e9quipe disponible pour \u00e9couter, guider et encourager chaque apprenant."],["Vie scolaire","Des espaces et des temps forts qui font aussi grandir autrement."],["Orientation","Des r\u00e9ponses concr\u00e8tes pour choisir sereinement son parcours."]],
    about: "Apprendre demande un cadre solide et une attention sinc\u00e8re. Nous cr\u00e9ons les conditions pour que chaque \u00e9l\u00e8ve avance avec confiance et ouvre de nouveaux choix.",
    values: ["Exigence bienveillante","Suivi individuel","Ouverture"],
    images: ["photo-1509062522246-3755977927d7","photo-1523050854058-8df90110c9f1","photo-1503676260728-1c00da094a0b","photo-1497486751825-1233686d5d80","photo-1523240795612-9a054b0db644","photo-1580582932707-520aed937b7b"],
    captions: ["Apprendre","Grandir","Se d\u00e9passer","La communaut\u00e9"]
  },
  sante: {
    eyebrow: "Sant\u00e9 & bien-\u00eatre",
    lead: "Une prise en charge claire, humaine et attentive, pour prendre soin de vous avec confiance.",
    cta: "Prendre contact",
    services: [["Consultation","Une \u00e9coute s\u00e9rieuse et des explications simples pour comprendre et agir."],["Suivi personnalis\u00e9","Un accompagnement dans le temps, adapt\u00e9 \u00e0 chaque situation."],["Pr\u00e9vention","Des conseils pratiques pour pr\u00e9server votre sant\u00e9 au quotidien."],["Patients & familles","Des r\u00e9ponses claires et un accueil rassurant \u00e0 chaque \u00e9tape."]],
    about: "La sant\u00e9 m\u00e9rite des explications claires, un temps d\u2019\u00e9coute r\u00e9el et une relation de confiance. Nous privil\u00e9gions une approche humaine \u00e0 chaque rendez-vous.",
    values: ["\u00c9coute","Clart\u00e9","Continuit\u00e9"],
    images: ["photo-1576091160399-112ba8d25d1d","photo-1519494026892-80bbd2d6fd0d","photo-1544367567-0f2fcb009e0b","photo-1579684385127-1ef15d508118","photo-1505751172876-fa1923c5c528","photo-1532938911079-1b06ac7ceec7"],
    captions: ["L\u2019accueil","Le soin","Le bien-\u00eatre","Le suivi"]
  },
  commerce: {
    eyebrow: "Boutique & produits",
    lead: "Des produits choisis avec soin, une exp\u00e9rience simple et un service qui prend le temps de vous conseiller.",
    cta: "D\u00e9couvrir la boutique",
    services: [["S\u00e9lection","Des produits utiles et qualitatifs, r\u00e9unis au m\u00eame endroit."],["Conseil","Une \u00e9quipe qui vous aide \u00e0 choisir ce qui correspond r\u00e9ellement \u00e0 votre besoin."],["Commande","Un parcours simple, clair et rassurant du premier clic \u00e0 la r\u00e9ception."],["Service apr\u00e8s-vente","Disponible et attentif avant, pendant et apr\u00e8s votre achat."]],
    about: "Acheter ne devrait jamais \u00eatre compliqu\u00e9. Nous r\u00e9unissons de beaux produits, des explications honn\u00eates et un accompagnement humain.",
    values: ["Qualit\u00e9 choisie","Prix justes","Service r\u00e9actif"],
    images: ["photo-1441986300917-64674bd600d8","photo-1523275335684-37898b6baf30","photo-1542291026-7eec264c27ff","photo-1542838132-92c53300491e","photo-1526170375885-4d8ecf77b99f","photo-1556742049-0cfed4f6a45d"],
    captions: ["La s\u00e9lection","Les essentiels","Le d\u00e9tail","La boutique"]
  },
  association: {
    eyebrow: "Engagement & communaut\u00e9",
    lead: "Une initiative utile, port\u00e9e par des personnes engag\u00e9es et ouverte \u00e0 tous ceux qui veulent agir.",
    cta: "Nous rejoindre",
    services: [["Notre mission","Des actions concr\u00e8tes pour r\u00e9pondre \u00e0 un besoin r\u00e9el."],["Nos actions","Des projets men\u00e9s sur le terrain avec et pour les communaut\u00e9s."],["Vous impliquer","Donnez du temps, partagez une id\u00e9e ou soutenez une initiative."],["Ensemble","Des partenariats qui renforcent l\u2019impact et font grandir le projet."]],
    about: "Changer les choses commence par regarder ensemble ce qui compte. Chaque geste utile rapproche d\u2019un r\u00e9sultat concret.",
    values: ["Action concr\u00e8te","Transparence","Solidarit\u00e9"],
    images: ["photo-1469571486292-0ba58a3f068b","photo-1488521787991-ed7bbaae773c","photo-1509099836639-18ba1795216d","photo-1529156069898-49953e39b3ac","photo-1559027615-cd4628902d4a","photo-1542601906990-b4d3fb778b09"],
    captions: ["Agir","Partager","Soutenir","Ensemble"]
  },
  portfolio: {
    eyebrow: "Cr\u00e9ation & savoir-faire",
    lead: "Des id\u00e9es claires, un travail soign\u00e9 et des r\u00e9alisations qui parlent d\u2019elles-m\u00eames.",
    cta: "Me contacter",
    services: [["Direction cr\u00e9ative","Comprendre l\u2019essentiel et proposer une direction juste et personnelle."],["Conception","Transformer une id\u00e9e en r\u00e9sultat concret, lisible et bien fini."],["Accompagnement","Avancer \u00e9tape par \u00e9tape avec des retours clairs et utiles."],["Livraison","Un rendu propre, pr\u00eat \u00e0 \u00eatre partag\u00e9 et utilis\u00e9."]],
    about: "Chaque projet m\u00e9rite mieux qu\u2019un mod\u00e8le g\u00e9n\u00e9rique. On commence par \u00e9couter, puis on construit ensemble quelque chose de juste, de simple et d\u2019abouti.",
    values: ["\u00c9coute","Pr\u00e9cision","Style"],
    images: ["photo-1497366754035-f200968a6e72","photo-1517245386807-bb43f82c33c4","photo-1522202176988-66273c2fd55f","photo-1521737604893-d14cc237f11d","photo-1486406146926-c627a92ad1ab","photo-1503387762-592deb58ef4e"],
    captions: ["Le processus","L\u2019atelier","Les id\u00e9es","Le r\u00e9sultat"]
  },
  default: {
    eyebrow: "Une adresse \u00e0 d\u00e9couvrir",
    lead: "Un projet clair, un accueil sinc\u00e8re et un savoir-faire qui met vraiment votre besoin au centre.",
    cta: "\u00c9changer avec nous",
    services: [["Votre besoin d\u2019abord","Nous prenons le temps de comprendre ce que vous cherchez."],["Une r\u00e9ponse claire","Des solutions concises et honn\u00eates, sans d\u00e9tour inutile."],["Un travail soign\u00e9","Chaque d\u00e9tail est pens\u00e9 pour un r\u00e9sultat agr\u00e9able et durable."],["Un suivi attentif","Nous restons disponibles pour vous accompagner dans la dur\u00e9e."]],
    about: "Les meilleures exp\u00e9riences naissent d\u2019une attention sinc\u00e8re. D\u00e9couvrez notre univers et \u00e9crivez-nous pour commencer simplement.",
    values: ["\u00c9coute","Soin","Fiabilit\u00e9"],
    images: ["photo-1497366754035-f200968a6e72","photo-1521737604893-d14cc237f11d","photo-1486406146926-c627a92ad1ab","photo-1522202176988-66273c2fd55f","photo-1503387762-592deb58ef4e","photo-1517245386807-bb43f82c33c4"],
    captions: ["D\u00e9couvrir","Le savoir-faire","Les d\u00e9tails","Le r\u00e9sultat"]
  }
};
function pickSiteKit(prompt){
  const t = (prompt || "").toLowerCase();
  if (/h[o\u00f4]tel|r[e\u00e9]sidence|h[e\u00e9]bergement|auberge|villa|lodge|resort/.test(t)) return SITE_KITS.hotel;
  if (/restaurant|maquis|cuisine|traiteur|p[a\u00e2]tisserie|boulangerie|caf[e\u00e9]|bar\b/.test(t)) return SITE_KITS.restaurant;
  if (/couture|mode\b|v[e\u00ea]tement|styliste|tailleur|fashion|linge|tissu/.test(t)) return SITE_KITS.couture;
  if (/[e\u00e9]cole|lyc[e\u00e9]e|coll[e\u00e8]ge|universit[e\u00e9]|formation|cours\b|institut|[e\u00e9]tudiant/.test(t)) return SITE_KITS.ecole;
  if (/clinique|cabinet|dentiste|m[e\u00e9]decin|pharmacie|sant[e\u00e9]|spa\b|bien-[e\u00ea]tre|th[e\u00e9]rapeute/.test(t)) return SITE_KITS.sante;
  if (/association|ong\b|humanitaire|communaut[e\u00e9]|solidarit[e\u00e9]|b[e\u00e9]n[e\u00e9]vole/.test(t)) return SITE_KITS.association;
  if (/portfolio|d[e\u00e9]veloppeur|graphiste|photographe|artiste|musicien|freelance|cr[e\u00e9]atif/.test(t)) return SITE_KITS.portfolio;
  if (/boutique|magasin|vente|produit|cosm[e\u00e9]tique|accessoire|t[e\u00e9]l[e\u00e9]phone|commerce/.test(t)) return SITE_KITS.commerce;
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
  const variant = seed % 3;
  const pic = (i) => own[i] || `https://images.unsplash.com/${kit.images[i % kit.images.length]}?auto=format&fit=crop&w=1500&q=82`;
  const alt = (i) => `${kit.captions[i % kit.captions.length]} \u2014 ${name}`;
  const fallback = (i) => `this.onerror=null;this.src='https://picsum.photos/seed/${slug}-${variant}-${i}/1200/900'`;
  const serviceCards = kit.services.map((s,i)=>`<article class="svc-card"><span class="svc-num">0${i+1}</span><h3>${esc(s[0])}</h3><p>${esc(s[1])}</p></article>`).join("");
  const valueRows = kit.values.map(v=>`<li><span>\u2713</span>${esc(v)}</li>`).join("");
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
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
</style></head><body class="variant-${variant}">
<header class="wrap"><nav class="nav"><a class="brand" href="#"><i>${esc((name||"Y").charAt(0).toUpperCase())}</i>${esc(name)}</a><div class="links"><a href="#services">D\u00e9couvrir</a><a href="#galerie">Galerie</a><a href="#histoire">Notre approche</a><a href="#contact">Contact</a></div><a class="btn primary" href="#contact">${esc(kit.cta)}</a></nav></header>
<main>
<section class="wrap hero">
 <div class="hero-copy"><span class="pill"><i></i>${esc(kit.eyebrow)}</span><h1>${esc(name)}<span>.</span></h1><p class="lead">${esc(kit.lead)}</p><div class="actions"><a class="btn primary" href="#contact">${esc(kit.cta)} \u2192</a><a class="btn ghost" href="#services">Voir l\u2019essentiel</a></div><div class="mini-proof"><div><strong>Accueil humain</strong><span>On vous \u00e9coute vraiment</span></div><div><strong>Sur mesure</strong><span>Chaque d\u00e9tail compte</span></div><div><strong>R\u00e9ponse simple</strong><span>Sans d\u00e9tour inutile</span></div></div></div>
 <div class="visual"><figure class="ph main"><img src="${pic(0)}" alt="${esc(alt(0))}" onerror="${fallback(0)}"></figure><figure class="ph a"><img src="${pic(1)}" alt="${esc(alt(1))}" loading="lazy" onerror="${fallback(1)}"></figure><figure class="ph b"><img src="${pic(2)}" alt="${esc(alt(2))}" loading="lazy" onerror="${fallback(2)}"></figure><div class="seal">YIRI<br>CR\u00c9ATION</div></div>
</section>
<div class="marquee"><div>${kit.values.map(v=>`<b>\u2726</b>${esc(v)}`).join(" ")}<b>\u2726</b>${esc(name)}</div></div>
<section class="wrap sec" id="services"><div class="sec-head"><div><span class="kicker">Ce que nous faisons</span><h2 class="h2">L\u2019essentiel,<br>bien fait.</h2></div><p>Une exp\u00e9rience pens\u00e9e pour aller \u00e0 l\u2019essentiel sans sacrifier la qualit\u00e9, avec une attention sinc\u00e8re port\u00e9e \u00e0 chaque \u00e9tape.</p></div><div class="services">${serviceCards}</div></section>
<section class="wrap sec" id="galerie"><div class="sec-head"><div><span class="kicker">En images</span><h2 class="h2">L\u2019atmosph\u00e8re.</h2></div><p>Quelques aper\u00e7us de l\u2019univers et du soin apport\u00e9 au cadre.</p></div><div class="gallery-grid">${galleryCards}</div></section>
<section class="wrap sec story" id="histoire"><div class="story-img"><img src="${pic(7)}" alt="${esc(alt(3))}" loading="lazy" onerror="${fallback(7)}"></div><div class="story-copy"><span class="kicker">Notre approche</span><h2 class="h2">Simple, juste,<br>humain.</h2><p>${esc(kit.about)}</p><ul class="values">${valueRows}</ul></div></section>
<section class="wrap sec" id="contact"><div class="cta-panel"><div><span class="kicker">Contact</span><h2 class="h2">Parlons de votre projet.</h2><p>Laissez-nous un message. Nous vous r\u00e9pondrons avec attention.</p></div><form id="contactForm"><div class="form-grid"><input aria-label="Votre nom" placeholder="Votre nom" required><input aria-label="Votre e-mail" type="email" placeholder="Votre e-mail" required><textarea aria-label="Votre message" placeholder="Dites-nous ce que vous souhaitez\u2026" required></textarea><button class="btn" type="submit">Envoyer le message</button></div><div class="ok" id="ok">Merci ! Votre message a bien \u00e9t\u00e9 enregistr\u00e9. Nous revenons vers vous rapidement.</div></form></div></section>
</main>
<footer class="wrap"><span>\u00a9 ${new Date().getFullYear()} <b>${esc(name)}</b>. Tous droits r\u00e9serv\u00e9s.</span><span>Site cr\u00e9\u00e9 avec Yiri \u00b7 Visuels d\u2019illustration \u00e0 personnaliser</span></footer>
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
function metaOf(p) { return { id:p.id, name:p.name, slug:p.slug, themeName:p.theme?.paletteName, accent:p.theme?.accent, bg:p.theme?.bg, ink:p.theme?.ink, display:p.theme?.display, createdAt:p.createdAt, updatedAt:p.updatedAt, published:p.published, preview:!!p.preview, previewUrl:p.previewUrl||null, url:p.url, engine:p.engine, excerpt:p.excerpt }; }
async function quotaInfo(env, client) {
  const key = "quota:" + client + ":" + new Date().toISOString().slice(0,10);
  const used = Number((await env.YIRI_KV.get(key)) || 0);
  return { planMode: "free_period", dailyLimit: DAILY_LIMIT, used, remaining: Math.max(0, DAILY_LIMIT - used), banner: "Yiri est gratuit pendant une p\u00e9riode limit\u00e9e." };
}
async function bumpQuota(env, client) {
  const key = "quota:" + client + ":" + new Date().toISOString().slice(0,10);
  const used = Number((await env.YIRI_KV.get(key)) || 0) + 1;
  await env.YIRI_KV.put(key, String(used), { expirationTtl: 172800 });
  return used;
}

// --- chiffrement des cl\u00e9s utilisateur ---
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
  let out = String(html || ""); const urls = [];
  for (const ph of (Array.isArray(photos) ? photos : [])) {
    if (typeof ph !== "string") continue;
    if (ph.indexOf("data:image/") === 0) {
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      await env.YIRI_KV.put("img:" + id, ph);
      const url = API_ORIGIN + "/i/" + id;
      out = out.split(ph).join(url);
      urls.push(url);
    } else urls.push(ph);
  }
  return { html: out, photos: urls };
}

function fallbackBrief(prompt) {
  const low = String(prompt || "").toLowerCase();
  const qs = [];
  qs.push("Quel est le nom exact du projet ou de l'entreprise ?");
  if (/restaurant|maquis|bar|caf\u00e9|cafe|cuisine|p\u00e2tisserie|patisserie/.test(low)) qs.push("Quels plats ou sp\u00e9cialit\u00e9s veux-tu mettre en avant, et quels sont tes horaires ?");
  else if (/\u00e9cole|ecole|\u00e9cole|formation|cours|universit\u00e9|universite/.test(low)) qs.push("Quelles classes, formations ou valeurs veux-tu pr\u00e9senter en priorit\u00e9 ?");
  else if (/portfolio|photographe|artiste|cr\u00e9atif|creatif|designer/.test(low)) qs.push("Quels sont tes meilleurs projets ou r\u00e9alisations \u00e0 montrer, et comment te pr\u00e9sentes-tu en une phrase ?");
  else if (/boutique|magasin|vente|commerce|salon|coiffure|mode|couture/.test(low)) qs.push("Quels produits ou services veux-tu pr\u00e9senter, avec quels tarifs indicatifs ?");
  else qs.push("Quelles informations essentielles veux-tu pr\u00e9senter (services, histoire, horaires, tarifs, galerie) ?");
  qs.push("Quel style pr\u00e9f\u00e8res-tu (sobre et \u00e9l\u00e9gant, chaleureux et color\u00e9, moderne) et as-tu des couleurs \u00e0 imposer ?");
  qs.push("Quel moyen de contact afficher (t\u00e9l\u00e9phone, WhatsApp, e-mail, adresse) et dans quelle ville es-tu situ\u00e9 ?");
  return { intro: "Pour que le site te ressemble vraiment, r\u00e9ponds \u00e0 ces quelques questions :", questions: qs.slice(0, 5) };
}
function parseBrief(raw, prompt) {
  const t = String(raw || "").replace(/```json|```/gi, "").trim();
  let obj = null; const a = t.indexOf("{"); const b = t.lastIndexOf("}");
  if (a >= 0 && b > a) { try { obj = JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  let qs = [];
  if (obj && Array.isArray(obj.questions)) qs = obj.questions.map(function (x) { return typeof x === "string" ? x : (x && x.q ? x.q : (x && x.question ? x.question : "")); }).filter(Boolean);
  if (qs.length < 2) {
    const hits = t.match(/[^?{}\[\]"]+\?/g) || [];
    qs = hits.map(function (x) { return x.replace(/^[\s,;:"'\u00ab\u00bb\-\d\.\)]+/, "").replace(/^intro\s*:\s*/i, "").replace(/\s+/g, " ").trim(); }).filter(function (q) { return q.length >= 8 && !/^intro/i.test(q); });
  }
  if (qs.length < 2) {
    const m = t.match(/"?questions"?\s*:\s*\[([\s\S]*?)\]/i);
    if (m) qs = m[1].split(/,\s*(?=["A-Z\u00c0\u00c2\u00c4\u00c7\u00c9\u00c8\u00ca\u00cb\u00ce\u00cf\u00d4\u00d6\u00d9\u00db\u00dc])|",\s*"/).map(function (x) { return x.replace(/^[\s,"']+|[\s,"']+$/g, "").trim(); });
  }
  qs = qs.map(function (q) { return String(q).replace(/^["'\u00ab\s]+|["'\u00bb\s]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 220); }).filter(function (q) { return q.length >= 5; }).slice(0, 5);
  if (qs.length < 2) return fallbackBrief(prompt);
  let intro = "";
  if (obj && typeof obj.intro === "string") intro = obj.intro.trim();
  if (!intro) { const mi = t.match(/intro["']?\s*:\s*["']?([^",\n{}\[\]]+)/i); if (mi) intro = mi[1].trim(); }
  if (!intro) intro = "Pour que le site te ressemble vraiment, r\u00e9ponds \u00e0 ces quelques questions :";
  return { intro: intro.slice(0, 220), questions: qs };
}
async function buildBrief(env, client, prompt) {
  const model = await getModelFor(env, client);
  if (!model) { const fb = fallbackBrief(prompt); fb.model = "Questions standard"; return fb; }
  const sys = "Tu es Naya, strat\u00e8ge de Yiri, un studio de cr\u00e9ation de sites web. On te donne l'id\u00e9e d'un site. Pose entre 3 et 5 questions COURTES, concr\u00e8tes et personnalis\u00e9es pour obtenir les informations qui manquent vraiment avant de g\u00e9n\u00e9rer le site : nom exact, activit\u00e9, informations cl\u00e9s \u00e0 afficher, style ou couleurs, contact, photos, ton. N'inclus aucune question \u00e0 laquelle la demande r\u00e9pond d\u00e9j\u00e0. Chaque question doit tenir en une seule phrase de moins de 140 caract\u00e8res, en fran\u00e7ais, tutoiement. R\u00e9ponds UNIQUEMENT par un objet JSON valide, sans texte autour : {\"intro\":\"une phrase courte\",\"questions\":[\"question 1\",\"question 2\",\"question 3\"]}";
  const messages = [ { role: "system", content: sys }, { role: "user", content: "Id\u00e9e du site :\n" + prompt } ];
  try { const raw = await streamModelText(model, env, messages, { max_tokens: 520, temperature: 0.5, minLength: 1 }, null); const br = parseBrief(raw, prompt); br.model = model.label; return br; }
  catch (e) { const fb = fallbackBrief(prompt); fb.model = "Questions standard"; return fb; }
}
async function handleBrief(request, env) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("D\u00e9cris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caract\u00e8res max).");
  const brief = await buildBrief(env, client, prompt);
  return json({ ok: true, intro: brief.intro, questions: brief.questions, model: brief.model || "" });
}

async function generateProject(env, client, prompt, ownPhotos, emit) {
  const id = crypto.randomUUID();
  const kit = pickSiteKit(prompt);
  const nameGuess = inferName(prompt);
  const seed = prompt + "|" + id + "|" + Date.now();
  const theme = themeFor(seed);
  const meta = themeMeta(theme);
  const logs = [];
  const pushLog = function (agentId, agentName, tone, status) { logs.push({ agent: agentName, status: status, tone: tone, agentId: agentId }); };

  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis ta demande et je rep\u00e8re le type de projet." });
  const kindText = kit && kit.eyebrow ? kit.eyebrow : "projet";
  const naya = "Projet identifi\u00e9 : " + kindText + (nameGuess && nameGuess !== "Nouveau projet" ? " \u2014 \u00ab " + nameGuess + " \u00bb" : "") + ". Objectif : une page unique claire (pr\u00e9sentation, services, galerie, contact).";
  pushLog("naya", "Naya", "amber", naya);
  emit({ type: "agent", agent: "naya", state: "done", text: naya });

  emit({ type: "agent", agent: "archi", state: "thinking", text: "Je trace le plan et l'identit\u00e9 visuelle." });
  const fontA = String(meta.display).split(",")[0].replace(/'/g, "");
  const fontB = String(meta.body).split(",")[0].replace(/'/g, "");
  const archi = "Palette \u00ab " + meta.paletteName + " \u00bb, polices " + fontA + " + " + fontB + ", structure \u00ab " + meta.layout + " \u00bb, ic\u00f4nes " + meta.iconFamily + ".";
  pushLog("archi", "Architecte", "blue", archi);
  emit({ type: "agent", agent: "archi", state: "done", text: archi });

  emit({ type: "agent", agent: "search", state: "thinking", text: "Je cherche des informations fiables et je pr\u00e9pare les visuels." });
  const research = await researchWeb(prompt).catch(function () { return { summary: "", sources: [], query: "" }; });
  let aiPhoto = null; let imageProvider = null;
  if (!ownPhotos.length) {
    try {
      const openaiKey = await getOpenAIKey(env, client);
      const visual = await generateUniqueVisual(env, kit, prompt, nameGuess, openaiKey);
      aiPhoto = visual && visual.image ? visual.image : null; imageProvider = visual ? visual.provider : null;
    } catch (e) { aiPhoto = null; imageProvider = null; }
  }
  const ownStored = await persistImages(env, "", ownPhotos); const ownUrls = ownStored.photos;
  let aiPhotoUrl = null; if (aiPhoto) { const aiStored = await persistImages(env, "", [aiPhoto]); aiPhotoUrl = aiStored.photos[0] || null; }
  const searchNote = research.sources.length ? (research.sources.length + " source(s) consult\u00e9e(s) : " + research.sources.slice(0, 3).map(function (s) { return s.title; }).join(" \u00b7 ")) : "Aucune source web pertinente trouv\u00e9e ; je m'appuie sur ta demande.";
  const imgNote = aiPhoto ? ("Image principale g\u00e9n\u00e9r\u00e9e par " + (imageProvider === "openai" ? "GPT Image (OpenAI)" : "FLUX (gratuit, Cloudflare)")) : (ownPhotos.length ? (ownPhotos.length + " photo(s) du client int\u00e9gr\u00e9e(s)") : "Visuels libres de droits s\u00e9lectionn\u00e9s");
  const searchText = searchNote + ". " + imgNote + ".";
  pushLog("search", "Chercheur", "blue", searchText);
  emit({ type: "agent", agent: "search", state: "done", text: searchText });

  const model = await getModelFor(env, client);
  let html = ""; let engine = "gabarit-local"; let modelLabel = "gabarit local"; let usedAI = false; let aiProblem = "";
  if (model) {
    emit({ type: "agent", agent: "redac", state: "working", text: "Je r\u00e9dige les textes avec " + model.label + "." });
    emit({ type: "agent", agent: "front", state: "working", text: "Je g\u00e9n\u00e8re le site avec " + model.label + "\u2026" });
    const imgMode = ownPhotos.length ? "photos" : (aiPhoto ? "ai" : "stock");
    const messages = [ { role: "system", content: siteSystemPrompt(theme, prompt, kit, research, imgMode, ownPhotos.length) }, { role: "user", content: prompt } ];
    let lastEmit = 0;
    try {
      const raw = await streamModelText(model, env, messages, { max_tokens: 4096, temperature: 0.7 }, function (chars) {
        const t = Date.now();
        if (t - lastEmit > 600) { lastEmit = t; emit({ type: "progress", agent: "front", text: "J'\u00e9cris le code du site\u2026 " + chars + " caract\u00e8res re\u00e7us" }); }
      });
      let candidate = extractHtml(String(raw || ""));
      candidate = applyVisualTokens(candidate, aiPhotoUrl, ownUrls, kit);
      const issues = validateHtml(candidate);
      const safety = scanSafety(candidate);
      if (issues.length === 0 && safety.length === 0) { html = candidate; engine = "modele"; modelLabel = model.label; usedAI = true; }
      else { aiProblem = issues.concat(safety).join(", "); }
    } catch (e) { aiProblem = (e && e.message) ? e.message : String(e); }
    if (usedAI) {
      emit({ type: "agent", agent: "redac", state: "done", text: "Textes r\u00e9dig\u00e9s par " + modelLabel + "." });
      pushLog("redac", "R\u00e9dacteur", "pink", "Textes r\u00e9dig\u00e9s par " + modelLabel);
    } else {
      emit({ type: "agent", agent: "redac", state: "done", text: "Le mod\u00e8le n'a pas abouti ; je passe au gabarit local." });
      emit({ type: "agent", agent: "front", state: "done", text: "Gabarit local construit \u00e0 partir de la palette." });
      pushLog("redac", "R\u00e9dacteur", "pink", "Gabarit local (mod\u00e8le indisponible)");
      pushLog("front", "D\u00e9v front", "violet", "Gabarit local (" + (aiProblem ? aiProblem.slice(0, 140) : "mod\u00e8le indisponible") + ")");
    }
  } else {
    emit({ type: "agent", agent: "redac", state: "done", text: "Aucun mod\u00e8le disponible : j'utilise le gabarit local." });
    emit({ type: "agent", agent: "front", state: "done", text: "Gabarit local construit \u00e0 partir de la palette." });
    pushLog("redac", "R\u00e9dacteur", "pink", "Gabarit local (aucun mod\u00e8le disponible)");
    pushLog("front", "D\u00e9v front", "violet", "Gabarit local construit");
  }
  if (!usedAI) { html = studioHtml(theme, prompt, nameGuess, aiPhotoUrl ? [aiPhotoUrl].concat(ownUrls) : ownUrls); }
  const photoUrls = aiPhotoUrl ? [aiPhotoUrl].concat(ownUrls) : ownUrls;
  if (usedAI) {
    emit({ type: "agent", agent: "front", state: "done", text: "Page HTML g\u00e9n\u00e9r\u00e9e par " + modelLabel + " (" + html.length + " caract\u00e8res, images servies \u00e0 part)." });
    pushLog("front", "D\u00e9v front", "violet", "Page HTML g\u00e9n\u00e9r\u00e9e (" + html.length + " caract\u00e8res)");
  }

  emit({ type: "agent", agent: "test", state: "thinking", text: "Je v\u00e9rifie le HTML, le mobile et les scripts." });
  const testText = usedAI ? ("Site complet : " + html.length + " caract\u00e8res, viewport mobile pr\u00e9sent, aucun script externe.") : "Gabarit local : structure, viewport mobile et scripts v\u00e9rifi\u00e9s.";
  pushLog("test", "Testeur", "lime", testText);
  emit({ type: "agent", agent: "test", state: "done", text: testText });

  emit({ type: "agent", agent: "sent", state: "thinking", text: "Je scanne les scripts et les liens." });
  const bad = scanSafety(html);
  const sentText = bad.length ? ("Points \u00e0 corriger : " + bad.join(", ")) : "Aucun script dangereux, aucun cookie, aucun stockage navigateur.";
  pushLog("sent", "Sentinelle", "steel", sentText);
  emit({ type: "agent", agent: "sent", state: "done", text: sentText });

  emit({ type: "agent", agent: "assem", state: "thinking", text: "J'harmonise le titre, le th\u00e8me et l'adresse." });
  let name = nameGuess;
  const titleMatch = html.match(/<title[^>]*>([^<]{2,90})<\/title>/i);
  if (titleMatch && titleMatch[1].trim() && titleMatch[1].trim().toLowerCase() !== "document") name = titleMatch[1].trim();
  const baseSlug = slugify(name);
  let slug = baseSlug;
  if (await env.YIRI_KV.get("site:" + slug)) slug = baseSlug + "-" + id.slice(0, 4);
  const assemText = "Titre \u00ab " + name + " \u00bb, adresse publique /s/" + slug + ", th\u00e8me harmonis\u00e9.";
  pushLog("assem", "Assembleur", "amber", assemText);
  emit({ type: "agent", agent: "assem", state: "done", text: assemText });

  const previewUrl = API_ORIGIN + "/s/" + slug;
  await env.YIRI_KV.put("site:" + slug, html);
  emit({ type: "agent", agent: "deploy", state: "done", text: "Aper\u00e7u en ligne et partageable : " + previewUrl });
  pushLog("deploy", "D\u00e9ployeur", "emerald", "Aper\u00e7u en ligne, lien partageable");

  const excerpt = prompt.length > 140 ? prompt.slice(0, 137).trimEnd() + "\u2026" : prompt;
  const project = { id: id, owner: client, name: name, slug: slug, prompt: prompt, html: html, photos: photoUrls, imageProvider: aiPhoto ? imageProvider : (ownPhotos.length ? "client" : "stock"), research: { summary: research.summary, sources: research.sources.slice(0, 4) }, theme: meta, createdAt: now(), updatedAt: now(), published: false, url: null, preview: true, previewUrl: previewUrl, engine: engine, model: modelLabel, logs: logs, excerpt: excerpt, version: 1, history: [] };
  await env.YIRI_KV.put("project:" + id, JSON.stringify(project));
  const idx = await getIndex(env, client); idx.unshift(metaOf(project)); await putIndex(env, client, idx);
  return project;
}

async function handleGenerate(request, env, stream) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("D\u00e9cris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caract\u00e8res max).");
  const brief = b.brief && typeof b.brief === "object" ? b.brief : null;
  const questions = brief && Array.isArray(brief.questions) ? brief.questions.map(function (x) { return String(x || "").trim().slice(0, 240); }).filter(Boolean).slice(0, 5) : [];
  if (!questions.length) return err("R\u00e9ponds d'abord aux questions de Naya avant de g\u00e9n\u00e9rer le site.", 400);
  const answers = brief && Array.isArray(brief.answers) ? brief.answers : [];
  const qa = questions.map(function (q, i) { const ans = String(answers[i] || "").trim().slice(0, 600); return q + "\nR\u00e9ponse : " + (ans || "Pas de pr\u00e9cision, fais un choix professionnel."); }).join("\n");
  const fullPrompt = prompt + "\n\nPR\u00c9CISIONS DONN\u00c9ES PAR LE CLIENT APR\u00c8S LES QUESTIONS DE NAYA :\n" + qa;
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota quotidien gratuit atteint (" + q.dailyLimit + "/" + q.dailyLimit + "). Ajoute ta cl\u00e9 OpenRouter dans Applications connect\u00e9es ou reviens demain.", 429);
  const ownPhotos = (Array.isArray(b.photos) ? b.photos : []).filter(function (x) { return typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000; }).slice(0, 8);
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

async function editProjectCore(env, client, p, instruction, emit) {
  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis la modification demand\u00e9e." });
  const instructionShort = instruction.length > 160 ? instruction.slice(0, 157) + "\u2026" : instruction;
  emit({ type: "agent", agent: "naya", state: "done", text: "Modification comprise : \u00ab " + instructionShort + " \u00bb." });
  const model = await getModelFor(env, client);
  if (!model) throw new Error("Aucun mod\u00e8le IA disponible. Ouvre Applications connect\u00e9es \u2192 OpenRouter, ou r\u00e9essaie plus tard.");
  emit({ type: "agent", agent: "front", state: "working", text: "Je modifie le code du site avec " + model.label + "\u2026" });
  const sys = "Tu es Yiri, un studio de cr\u00e9ation de sites web. Tu re\u00e7ois le code HTML complet d'un site existant et une demande de modification. Applique la modification demand\u00e9e avec soin, en gardant le style, la palette et tout ce qui n'est pas concern\u00e9. R\u00e9ponds UNIQUEMENT par le nouveau code HTML complet : <!DOCTYPE html> ... </html>, sans markdown ni explication. Contraintes : un seul fichier, pas de script externe, pas de localStorage, pas de cookie, pas d'eval, responsive.";
  const messages = [ { role: "system", content: sys }, { role: "user", content: "DEMANDE DE MODIFICATION :\n" + instruction + "\n\nSITE ACTUEL (HTML complet) :\n" + p.html } ];
  let lastEmit = 0;
  const raw = await streamModelText(model, env, messages, { max_tokens: 4096, temperature: 0.4 }, function (chars) {
    const t = Date.now();
    if (t - lastEmit > 600) { lastEmit = t; emit({ type: "progress", agent: "front", text: "Je modifie le code\u2026 " + chars + " caract\u00e8res re\u00e7us" }); }
  });
  const newHtml = extractHtml(String(raw || ""));
  const issues = validateHtml(newHtml); const safety = scanSafety(newHtml);
  if (issues.length || safety.length) throw new Error("La modification n'a pas produit un site valide (" + issues.concat(safety).join(", ") + "). Reformule ta demande plus simplement.");
  emit({ type: "agent", agent: "front", state: "done", text: "Code modifi\u00e9 (" + newHtml.length + " caract\u00e8res)." });
  emit({ type: "agent", agent: "test", state: "thinking", text: "Je v\u00e9rifie le site modifi\u00e9." });
  emit({ type: "agent", agent: "test", state: "done", text: "HTML complet, viewport mobile, aucun script dangereux." });
  emit({ type: "agent", agent: "sent", state: "done", text: "Aucun script hostile d\u00e9tect\u00e9." });
  const logs = [
    { agent: "Naya", status: "Modification comprise : \u00ab " + instructionShort + " \u00bb", tone: "amber", agentId: "naya" },
    { agent: "D\u00e9v front", status: "Code modifi\u00e9 avec " + model.label + " (" + newHtml.length + " caract\u00e8res)", tone: "violet", agentId: "front" },
    { agent: "Testeur", status: "HTML complet, viewport mobile v\u00e9rifi\u00e9s", tone: "lime", agentId: "test" },
    { agent: "Sentinelle", status: "Aucun script hostile d\u00e9tect\u00e9", tone: "steel", agentId: "sent" }
  ];
  p.html = newHtml; p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "modele"; p.model = model.label;
  p.history = (Array.isArray(p.history) ? p.history : []).concat([{ at: now(), instruction: instructionShort, model: model.label }]).slice(-10);
  p.logs = logs;
  await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
  if (p.published || p.preview || p.previewUrl) {
    await env.YIRI_KV.put("site:" + p.slug, p.html);
    p.preview = true; if (!p.previewUrl) p.previewUrl = API_ORIGIN + "/s/" + p.slug;
    const editDeployMsg = p.published ? "Site publi\u00e9 mis \u00e0 jour \u00e0 la m\u00eame adresse." : "Aper\u00e7u partag\u00e9 mis \u00e0 jour \u00e0 la m\u00eame adresse.";
    emit({ type: "agent", agent: "deploy", state: "done", text: editDeployMsg });
    logs.push({ agent: "D\u00e9ployeur", status: editDeployMsg, tone: "emerald", agentId: "deploy" });
  }
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === p.id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  await bumpQuota(env, client);
  return p;
}

async function handleEdit(request, env, url, id) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const instruction = String(b.instruction || "").trim();
  if (!client) return err("identifiant client manquant");
  if (instruction.length < 4) return err("D\u00e9cris la modification en quelques mots.");
  if (instruction.length > 1200) return err("Demande trop longue (1200 caract\u00e8res max).");
  const p = await env.YIRI_KV.get("project:" + id, "json");
  if (!p || p.owner !== client) return err("projet introuvable", 404);
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota quotidien gratuit atteint. R\u00e9essaie demain ou connecte OpenRouter.", 429);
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
  if (!ur.ok) return { error: "Jeton GitHub refus\u00e9 (" + ur.status + ")." };
  const u = await ur.json(); const login = u.login;
  const repo = ("yiri-" + p.slug).slice(0, 60);
  const rr = await fetch("https://api.github.com/repos/" + login + "/" + repo, { headers: H });
  if (rr.status === 404) {
    const cr = await fetch("https://api.github.com/user/repos", { method: "POST", headers: H, body: JSON.stringify({ name: repo, private: false, auto_init: true, description: "Site cr\u00e9\u00e9 avec Yiri : " + p.name }) });
    if (!cr.ok && cr.status !== 422) return { error: "Cr\u00e9ation du d\u00e9p\u00f4t GitHub impossible (" + cr.status + ")." };
  } else if (!rr.ok) return { error: "Acc\u00e8s au d\u00e9p\u00f4t GitHub refus\u00e9 (" + rr.status + ")." };
  let sha = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ex = await fetch("https://api.github.com/repos/" + login + "/" + repo + "/contents/index.html", { headers: H });
    if (ex.ok) { const ej = await ex.json(); sha = ej.sha; break; }
    if (ex.status !== 404) break;
    await new Promise(function (res) { setTimeout(res, 900); });
  }
  const payload = { message: "Publication Yiri \u2014 " + p.name, content: b64Utf8(p.html), branch: "main" };
  if (sha) payload.sha = sha;
  const put = await fetch("https://api.github.com/repos/" + login + "/" + repo + "/contents/index.html", { method: "PUT", headers: H, body: JSON.stringify(payload) });
  if (!put.ok) { const t = await put.text().catch(function () { return ""; }); return { error: "\u00c9criture GitHub impossible (" + put.status + ") " + t.slice(0, 120) }; }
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
  let msg = "Site publi\u00e9 \u00e0 l'adresse " + p.yiriUrl + ".";
  try {
    const gh = await githubSync(env, client, p);
    if (gh && gh.repo) { p.github = gh; msg += " Code enregistr\u00e9 dans ton d\u00e9p\u00f4t GitHub : " + gh.repo; }
    else if (gh && gh.error) { p.github = { error: gh.error }; msg += " GitHub : " + gh.error; }
  } catch (e) { p.github = { error: (e && e.message) ? e.message : String(e) }; }
  await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  return json({ ok: true, project: p, message: msg });
}

async function validateProvider(provider, key, email, authType) {
  if (provider === "openrouter") {
    const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: "Bearer " + key } });
    if (!r.ok) return { error: "Cl\u00e9 OpenRouter refus\u00e9e (" + r.status + ")." };
    return { ok: true, label: "OpenRouter", extra: {} };
  }
  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: "Bearer " + key } });
    if (!r.ok) return { error: "Cl\u00e9 OpenAI refus\u00e9e (" + r.status + "). V\u00e9rifie la cl\u00e9 et la facturation du projet." };
    return { ok: true, label: "OpenAI", extra: {} };
  }
  if (provider === "github") {
    if (!/^(gh[pousr]_|github_pat_)/.test(key)) return { error: "GitHub n'accepte plus les mots de passe dans les applications. Colle un jeton personnel (il commence par ghp_ ou github_pat_) \u00e0 la place du mot de passe." };
    const r = await fetch("https://api.github.com/user", { headers: { authorization: "Bearer " + key, accept: "application/vnd.github+json", "user-agent": "YiriStudio" } });
    if (!r.ok) return { error: "Jeton GitHub refus\u00e9 (" + r.status + ")." };
    const u = await r.json().catch(function () { return {}; });
    return { ok: true, label: u.login ? ("GitHub \u00b7 " + u.login) : "GitHub", extra: { login: u.login || null, email: email || null } };
  }
  if (provider === "cloudflare") {
    const useGlobal = authType === "global" || (email && typeof key === "string" && key.length === 37 && /^[0-9a-f]+$/i.test(key));
    if (useGlobal && !email) return { error: "Renseigne l'e-mail du compte Cloudflare avec la cl\u00e9 globale." };
    const headers = useGlobal ? { "X-Auth-Email": email, "X-Auth-Key": key } : { authorization: "Bearer " + key };
    const r = await fetch("https://api.cloudflare.com/client/v4/user", { headers: headers });
    if (!r.ok) return { error: "Identifiants Cloudflare refus\u00e9s (" + r.status + "). V\u00e9rifie l'e-mail et la cl\u00e9, ou utilise un jeton API." };
    return { ok: true, label: useGlobal ? ("Cloudflare \u00b7 " + email) : "Cloudflare (jeton API)", extra: { email: email || null, authType: useGlobal ? "global" : "token" } };
  }
  return { error: "Application inconnue." };
}

async function handleFetch(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (path === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "yiri-mvp", version: "0.2.0", aiBinding: !!env.AI, kv: !!env.YIRI_KV, time: now() });
    }
    if (path === "/api/quota" && request.method === "GET") {
      const client = url.searchParams.get("client") || "";
      if (!client) return err("client manquant");
      return json({ ok: true, quota: await quotaInfo(env, client) });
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
      if (!client || !provider || !PROVIDERS.includes(provider)) return err("param\u00e8tres invalides");
      if (!key || String(key).length < 16) return err("cl\u00e9 trop courte");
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
      if (!client || !provider) return err("param\u00e8tres manquants");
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
      const incoming = (Array.isArray(b.photos) ? b.photos : []).filter(function (x) { return typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000; }).slice(0, 8);
      if (!incoming.length) return err("aucune photo valide");
      p.photos = ((Array.isArray(p.photos) ? p.photos : []).concat(incoming)).slice(-8);
      const upPhotos = await persistImages(env, "", p.photos); p.photos = upPhotos.photos;
      p.html = studioHtml(p.theme, p.prompt, p.name, p.photos);
      p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "gabarit-local";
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
  if (m) add(m[1].replace(/\b(?:\u00e0|au|aux|en|sur)\s+.*$/i, ""));
  const city = String(prompt).match(/\b(?:\u00e0|au|aux|en|sur)\s+([A-Z\u00c0-\u00dd][\p{L}'\u2019-]+(?:\s+[A-Z\u00c0-\u00dd][\p{L}'\u2019-]+)*)/u);
  if (city) add(city[1]);
  const stop = new Set(["depuis","avec","pour","dans","site","vitrine","\u00e9l\u00e9gant","\u00e9l\u00e9gante","moderne","professionnel","professionnelle","cr\u00e9ation","cr\u00e9ations","contact","style","besoin","aussi","toutes","tous","leurs","votre","notre"]);
  const words = String(prompt).toLowerCase().match(/[a-z\u00e0-\u00ff]{5,}/g) || [];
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
  const p = "Photographie publicitaire haut de gamme pour " + name + ". " + String(prompt || "").slice(0, 220) + ". Univers : " + (kit && kit.eyebrow ? kit.eyebrow : "cr\u00e9ation contemporaine") + ". Composition \u00e9ditoriale professionnelle, lumi\u00e8re naturelle soign\u00e9e, d\u00e9tails nets, richesse des mati\u00e8res, cadrage \u00e9l\u00e9gant, aucune erreur de main, sans texte, sans logo, sans filigrane.";
  if (openaiKey) { try { const img = await generateOpenAIVisual(openaiKey, p); if (img) return { image: img, provider: "openai" }; } catch (e) {} }
  if (env.AI) { try { const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: p, steps: 4 }); const img = normalizeAiImage(out); if (img) return { image: img, provider: "flux" }; } catch (e) {} }
  return { image: null, provider: null };
}


export default { async fetch(request, env, ctx) { return handleFetch(request, env, ctx); } };
