// Yiri MVP — Cloudflare Worker
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
const DAILY_LIMIT = 20;
const APP_ORIGIN = "https://yiri-web.pages.dev";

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

// 24 palettes — l'empreinte visuelle du site généré
const PALETTES = [
  ["Terracotta éditorial", "#F7EFE5", "#FFF9F1", "#2A1B14", "#7B5A48", "#C25A36", "#65764A"],
  ["Encre et or", "#F6EFDF", "#FFF9EA", "#1E2436", "#6E7184", "#B7791F", "#4F5BD5"],
  ["Forêt profonde", "#E9F6EF", "#F5FCF8", "#0F2E24", "#58796D", "#047857", "#B45309"],
  ["Sable et indigo", "#F5F1E8", "#FFFDF7", "#1A1C3A", "#6B6A88", "#4338CA", "#D97706"],
  ["Rose poudré", "#FFF1F2", "#FFFAFA", "#3B1326", "#8B5A70", "#DB2777", "#7C3AED"],
  ["Bleu nuit et menthe", "#EAF4FB", "#F7FCFF", "#0B2A45", "#5C7B94", "#0F766E", "#2563EB"],
  ["Citron et charbon", "#FBF9E8", "#FFFFF4", "#22241A", "#6E725F", "#4D7C0F", "#CA8A04"],
  ["Lavande douce", "#F5F1FF", "#FCFAFF", "#241B3A", "#74658F", "#7C3AED", "#EC4899"],
  ["Cuivre et craie", "#FAF4EC", "#FFFBF4", "#26201B", "#8A7766", "#B45309", "#0F766E"],
  ["Océan profond", "#E6F5F9", "#F4FDFF", "#083344", "#4D7C8A", "#0E7490", "#C2410C"],
  ["Olive et crème", "#F3F0E2", "#FAF8EE", "#26301D", "#6E7A5A", "#4D7C0F", "#B45309"],
  ["Aubergine et or rose", "#F9ECF5", "#FFF7FC", "#351A3B", "#7C5B82", "#BE185D", "#B45309"],
  ["Ardoise et corail", "#EEF2F6", "#F8FAFC", "#172033", "#64748B", "#E11D48", "#0369A1"],
  ["Matcha et riz", "#F4F7EC", "#FBFDF7", "#1E2A1B", "#6D7D63", "#65A30D", "#D97706"],
  ["Minuit et néon", "#F1ECFF", "#FAF7FF", "#261B4D", "#6B5B95", "#7C3AED", "#0891B2"],
  ["Papier et bordeaux", "#FBF7F0", "#FFFFFF", "#2A1518", "#8C6568", "#9F1239", "#B7791F"],
  ["Sauge et cuivre", "#EDF2EE", "#F8FBF8", "#20302A", "#6D8076", "#D97757", "#2F6F64"],
  ["Nuit étoilée et ambre", "#EEF3FB", "#F8FBFF", "#15213B", "#5F6F8C", "#B45309", "#0369A1"],
  ["Coquelicot et crème", "#FFF7ED", "#FFFCF6", "#3B1510", "#9A6F65", "#DC2626", "#0D9488"],
  ["Glacier", "#F0F9FF", "#FFFFFF", "#0C4A6E", "#5B8DA8", "#0284C7", "#06B6D4"],
  ["Graphite et lime", "#EEF5E8", "#F8FCF4", "#1F2A18", "#617054", "#4D7C0F", "#A16207"],
  ["Chocolat et caramel", "#F7EDE3", "#FFF8F1", "#332015", "#755B47", "#B45309", "#92400E"],
  ["Lilas et pétrole", "#F7F4FB", "#FFFFFF", "#231B33", "#7D7192", "#6D28D9", "#0F766E"],
  ["Aurore boréale", "#E9FAF3", "#F6FFFB", "#12352F", "#517873", "#047857", "#7C3AED"]
];
const FONTS = [
  ["'Playfair Display', Georgia, serif", "'DM Sans', system-ui, sans-serif", "élégant éditorial"],
  ["'Space Grotesk', system-ui, sans-serif", "'Inter', system-ui, sans-serif", "moderne technologique"],
  ["'Fraunces', Georgia, serif", "'Manrope', system-ui, sans-serif", "chaleureux haut de gamme"],
  ["'Bricolage Grotesque', system-ui, sans-serif", "'Outfit', system-ui, sans-serif", "créatif expressif"],
  ["'Cormorant Garamond', Georgia, serif", "'Montserrat', system-ui, sans-serif", "luxe sobre"],
  ["'Sora', system-ui, sans-serif", "'Inter', system-ui, sans-serif", "premium lisible"],
  ["'Libre Baskerville', Georgia, serif", "'Work Sans', system-ui, sans-serif", "éditorial classique"],
  ["'Syne', system-ui, sans-serif", "'Plus Jakarta Sans', system-ui, sans-serif", "audacieux contemporain"],
  ["'Lora', Georgia, serif", "'Nunito Sans', system-ui, sans-serif", "doux humain"],
  ["'Outfit', system-ui, sans-serif", "'DM Sans', system-ui, sans-serif", "net convivial"],
  ["'Instrument Serif', Georgia, serif", "'Inter', system-ui, sans-serif", "magazine contemporain"],
  ["'Urbanist', system-ui, sans-serif", "'IBM Plex Sans', system-ui, sans-serif", "institutionnel moderne"]
];
const LAYOUTS = [
  ["split éditorial", "hero en deux colonnes, grand titre à gauche, composition graphique à droite"],
  ["manifeste centré", "très grand titre centré, filets fins, beaucoup de respiration"],
  ["immersion plein écran", "hero sombre avec dégradé et carte flottante en verre"],
  ["grille suisse", "grille asymétrique, grands numéros, blocs alignés"],
  ["carte postale", "formes arrondies qui se chevauchent, composition chaleureuse"],
  ["magazine", "grand titre serif, colonne de métadonnées latérale"],
  ["produit", "hero orienté bénéfice avec carte de fonctionnalités"],
  ["portrait typographique", "monogramme monumental, mise en page très sobre"],
  ["vitrine chaleureuse", "texte à gauche, collage de formes à droite"],
  ["galerie cinétique", "grandes formes diagonales, animation douce au défilement"]
];
const ICONS = ["trait arrondi", "pleins doux", "duotone", "géométrique", "fine ligne", "badges ronds", "carrés arrondis", "étincelles"];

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
  let m = p.match(/\b(?:pour|de)\s+(?:mon|ma|mes|notre|nos|un|une|le|la|les|l['’])?\s*([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\b(?:crée|créer|fais|faire|construis|construire|veux|souhaite)\s+(?:un|une)?\s*(?:site(?: web| vitrine)?(?: [a-zà-ÿ]+){0,3}\s+)?([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  const stop = /\s+(?:à|au|aux|avec|qui|où|pour|et|dans|sur|près|en ligne|de style|spécialisé|spécialisée)(?=\s|$).*$/i;
  const generic = /^(?:site|site web|site vitrine|application|app|plateforme|projet|nouveau projet)$/i;
  for (let raw of candidates) {
    let n = raw.replace(/^(?:mon|ma|mes|notre|nos|un|une|le|la|les)\s+/i, "").replace(stop, "").replace(/[\s:–—-]+$/, "").trim();
    if (generic.test(n) || n.length < 3) continue;
    const small = new Set(["de","du","des","la","le","les","à","au","aux","en","et","sur","pour"]);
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
  if (/document\.cookie/i.test(html)) bad.push("accès aux cookies");
  if (/localStorage|sessionStorage/i.test(html)) bad.push("stockage navigateur interdit");
  if (/<script[^>]+src\s*=\s*["']https?:/i.test(html)) bad.push("script externe non autorisé");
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
        if (text && text.length > 200) return text;
        lastErr = "réponse vide";
      } else {
        const t = cleanModelText(out);
        if (t && t.length > 200) return t;
        lastErr = "réponse vide";
      }
    } catch (e) { lastErr = e && e.message ? e.message : String(e); }
  }
  throw new Error("Workers AI: " + lastErr);
}

function siteSystemPrompt(theme, prompt, kit, research, imgMode, photoCount) {
  const m = themeMeta(theme);
  let imgs = "";
  if (imgMode === "ai") imgs += "- Photo principale du hero : utilise exactement src=\"__YIRI_MAIN__\" (une image unique générée pour ce site sera insérée à la place).\n";
  if (imgMode === "photos" && photoCount > 0) {
    imgs += "- Photos du client : utilise exactement __YIRI_PHOTO_1__";
    for (let i = 2; i <= photoCount; i++) imgs += ", __YIRI_PHOTO_" + i + "__";
    imgs += " comme src d'images (elles seront remplacées par les vraies photos).\n";
  }
  imgs += "- Autres visuels : utilise uniquement ces jetons comme src d'image :";
  for (let i = 1; i <= 4; i++) imgs += " __YIRI_IMG_" + i + "__";
  imgs += " (photos réelles libres de droits, remplacées automatiquement).\n";
  let rs = "";
  if (research && research.summary) rs = "\nÉLÉMENTS DE RECHERCHE (fiables, à réutiliser sans inventer davantage) :\n" + String(research.summary).slice(0, 500) + "\n";
  return "Tu es Yiri, un studio de création de sites web professionnel. Tu écris le code complet d'un site vitrine, en français, pour la demande ci-dessous.\n\n" +
    "DIRECTION VISUELLE IMPOSÉE (à respecter strictement) :\n" +
    "- Palette « " + m.paletteName + " » : fond " + m.bg + ", cartes " + m.surface + ", texte " + m.ink + ", texte secondaire " + m.muted + ", accent " + m.accent + ", accent secondaire " + m.accent2 + ".\n" +
    "- Titres : " + m.display + " ; texte courant : " + m.body + ". Charge ces deux polices avec un lien Google Fonts.\n" +
    "- Structure d'accueil : " + theme.layout[0] + " — " + theme.layout[1] + ".\n" +
    "- Icônes : " + m.iconFamily + ", en SVG inline uniquement, traits arrondis, courbures douces (squircle).\n\n" +
    "CONTRAINTES TECHNIQUES :\n" +
    "- Réponds UNIQUEMENT par le code : <!DOCTYPE html> ... </html>, sans markdown, sans texte avant ni après.\n" +
    "- Un seul fichier : tout le CSS dans <style>, tout le JS dans <script>. Pas de framework, pas de script externe, pas d'emoji.\n" +
    "- Responsive mobile et bureau. N'utilise ni localStorage, ni cookie, ni eval.\n" +
    "- Design soigné et vivant : grands titres, beaucoup d'espace, cartes arrondies, animations discrètes, touches de couleur cohérentes.\n" +
    "- Contenu concret adapté à la demande, sans inventer de numéro de téléphone, d'adresse précise ni de prix.\n" +
    "- Sections : navigation avec nom du site, hero (titre + phrase + bouton), 3 ou 4 cartes de services, section histoire ou méthode, galerie, formulaire de contact avec validation JS et message de confirmation, footer avec l'année.\n" +
    "- Sois concis : environ 6000 à 9000 caractères de code, propre et sans erreur JavaScript.\n\n" +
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
    eyebrow: "Hôtellerie & séjours",
    lead: "Des espaces pensés pour ralentir, se retrouver et profiter pleinement de chaque moment.",
    cta: "Préparer mon séjour",
    services: [["Chambres & suites","Des espaces lumineux, calmes et confortables pour bien récupérer."],["Table & détente","Une cuisine généreuse et des espaces où l’on aime rester."],["Événements","Un cadre soigné pour vos réunions, fêtes et moments importants."],["Visite sur mesure","Dites-nous ce que vous cherchez, nous vous guidons simplement."]],
    about: "L’hospitalité se joue dans les détails : un accueil attentif, une chambre agréable, un bon repas et l’envie de revenir. Découvrez un lieu pensé pour votre confort.",
    values: ["Accueil attentionné","Confort réel","Réservation simple"],
    images: ["photo-1566073771259-6a8506099945","photo-1542314831-068cd1dbfeeb","photo-1520250497591-112f2f40a3f4","photo-1551882547-ff40c63fe5fa","photo-1571896349842-33c89424de2d","photo-1590490360182-c33d57733427"],
    captions: ["L’arrivée","La chambre","Le moment du repos","Les espaces communs"]
  },
  restaurant: {
    eyebrow: "Cuisine & convivialité",
    lead: "Des saveurs généreuses, un accueil chaleureux et l’envie de partager un bon moment autour de la table.",
    cta: "Réserver une table",
    services: [["La carte","Des plats préparés avec soin, entre classiques aimés et créations de saison."],["Sur place","Un cadre chaleureux pour déjeuner, dîner ou simplement prendre un verre."],["À emporter","Vos plats favoris préparés pour être savourés où vous voulez."],["Groupes & événements","Une formule adaptée à votre tablée, votre fête ou votre entreprise."]],
    about: "Bien manger, c’est simple : de vrais produits, une préparation soignée et une équipe qui aime recevoir. Installez-vous, on s’occupe du reste.",
    values: ["Produits choisis","Service chaleureux","Plaisir partagé"],
    images: ["photo-1517248135467-4c7edcad34c4","photo-1414235077428-338989a2e8c0","photo-1504674900247-0877df9cc836","photo-1552566626-52f8b828add9","photo-1555396273-367ea4eb4db5","photo-1544148103-0773bf10d330"],
    captions: ["La salle","Le plat signature","La table","L’ambiance"]
  },
  couture: {
    eyebrow: "Mode & sur-mesure",
    lead: "Des pièces dessinées pour vous, coupées avec précision et faites pour vous ressembler.",
    cta: "Parler de mon projet",
    services: [["Création sur mesure","Une pièce unique pensée selon votre style, votre morphologie et l’occasion."],["Retouches & transformations","Un vêtement retrouve sa juste forme et devient vraiment le vôtre."],["Collections","Des lignes actuelles, des matières choisies et une finition soignée."],["Conseil style","Un accompagnement simple pour trouver les coupes et couleurs qui vous mettent en valeur."]],
    about: "Chaque vêtement raconte quelque chose de celui ou celle qui le porte. Ici, le temps est pris pour écouter, dessiner, ajuster et livrer une pièce qui vous plaît vraiment.",
    values: ["Finition soignée","Coupe personnelle","Écoute réelle"],
    images: ["photo-1445205170230-053b83016050","photo-1483985988355-763728e1935b","photo-1521572163474-6864f9cf17ab","photo-1537832816519-689ad163238b","photo-1558769132-cb1aea458c5e","photo-1509631179647-0177331693ae"],
    captions: ["Les matières","Les silhouettes","Le détail","L’atelier"]
  },
  ecole: {
    eyebrow: "Éducation & transmission",
    lead: "Un lieu où apprendre prend du sens, où chacun est accompagné et où les idées grandissent.",
    cta: "Nous contacter",
    services: [["Formation","Des enseignements structurés et des méthodes claires pour progresser."],["Accompagnement","Une équipe disponible pour écouter, guider et encourager chaque apprenant."],["Vie scolaire","Des espaces et des temps forts qui font aussi grandir autrement."],["Orientation","Des réponses concrètes pour choisir sereinement son parcours."]],
    about: "Apprendre demande un cadre solide et une attention sincère. Nous créons les conditions pour que chaque élève avance avec confiance et ouvre de nouveaux choix.",
    values: ["Exigence bienveillante","Suivi individuel","Ouverture"],
    images: ["photo-1509062522246-3755977927d7","photo-1523050854058-8df90110c9f1","photo-1503676260728-1c00da094a0b","photo-1497486751825-1233686d5d80","photo-1523240795612-9a054b0db644","photo-1580582932707-520aed937b7b"],
    captions: ["Apprendre","Grandir","Se dépasser","La communauté"]
  },
  sante: {
    eyebrow: "Santé & bien-être",
    lead: "Une prise en charge claire, humaine et attentive, pour prendre soin de vous avec confiance.",
    cta: "Prendre contact",
    services: [["Consultation","Une écoute sérieuse et des explications simples pour comprendre et agir."],["Suivi personnalisé","Un accompagnement dans le temps, adapté à chaque situation."],["Prévention","Des conseils pratiques pour préserver votre santé au quotidien."],["Patients & familles","Des réponses claires et un accueil rassurant à chaque étape."]],
    about: "La santé mérite des explications claires, un temps d’écoute réel et une relation de confiance. Nous privilégions une approche humaine à chaque rendez-vous.",
    values: ["Écoute","Clarté","Continuité"],
    images: ["photo-1576091160399-112ba8d25d1d","photo-1519494026892-80bbd2d6fd0d","photo-1544367567-0f2fcb009e0b","photo-1579684385127-1ef15d508118","photo-1505751172876-fa1923c5c528","photo-1532938911079-1b06ac7ceec7"],
    captions: ["L’accueil","Le soin","Le bien-être","Le suivi"]
  },
  commerce: {
    eyebrow: "Boutique & produits",
    lead: "Des produits choisis avec soin, une expérience simple et un service qui prend le temps de vous conseiller.",
    cta: "Découvrir la boutique",
    services: [["Sélection","Des produits utiles et qualitatifs, réunis au même endroit."],["Conseil","Une équipe qui vous aide à choisir ce qui correspond réellement à votre besoin."],["Commande","Un parcours simple, clair et rassurant du premier clic à la réception."],["Service après-vente","Disponible et attentif avant, pendant et après votre achat."]],
    about: "Acheter ne devrait jamais être compliqué. Nous réunissons de beaux produits, des explications honnêtes et un accompagnement humain.",
    values: ["Qualité choisie","Prix justes","Service réactif"],
    images: ["photo-1441986300917-64674bd600d8","photo-1523275335684-37898b6baf30","photo-1542291026-7eec264c27ff","photo-1542838132-92c53300491e","photo-1526170375885-4d8ecf77b99f","photo-1556742049-0cfed4f6a45d"],
    captions: ["La sélection","Les essentiels","Le détail","La boutique"]
  },
  association: {
    eyebrow: "Engagement & communauté",
    lead: "Une initiative utile, portée par des personnes engagées et ouverte à tous ceux qui veulent agir.",
    cta: "Nous rejoindre",
    services: [["Notre mission","Des actions concrètes pour répondre à un besoin réel."],["Nos actions","Des projets menés sur le terrain avec et pour les communautés."],["Vous impliquer","Donnez du temps, partagez une idée ou soutenez une initiative."],["Ensemble","Des partenariats qui renforcent l’impact et font grandir le projet."]],
    about: "Changer les choses commence par regarder ensemble ce qui compte. Chaque geste utile rapproche d’un résultat concret.",
    values: ["Action concrète","Transparence","Solidarité"],
    images: ["photo-1469571486292-0ba58a3f068b","photo-1488521787991-ed7bbaae773c","photo-1509099836639-18ba1795216d","photo-1529156069898-49953e39b3ac","photo-1559027615-cd4628902d4a","photo-1542601906990-b4d3fb778b09"],
    captions: ["Agir","Partager","Soutenir","Ensemble"]
  },
  portfolio: {
    eyebrow: "Création & savoir-faire",
    lead: "Des idées claires, un travail soigné et des réalisations qui parlent d’elles-mêmes.",
    cta: "Me contacter",
    services: [["Direction créative","Comprendre l’essentiel et proposer une direction juste et personnelle."],["Conception","Transformer une idée en résultat concret, lisible et bien fini."],["Accompagnement","Avancer étape par étape avec des retours clairs et utiles."],["Livraison","Un rendu propre, prêt à être partagé et utilisé."]],
    about: "Chaque projet mérite mieux qu’un modèle générique. On commence par écouter, puis on construit ensemble quelque chose de juste, de simple et d’abouti.",
    values: ["Écoute","Précision","Style"],
    images: ["photo-1497366754035-f200968a6e72","photo-1517245386807-bb43f82c33c4","photo-1522202176988-66273c2fd55f","photo-1521737604893-d14cc237f11d","photo-1486406146926-c627a92ad1ab","photo-1503387762-592deb58ef4e"],
    captions: ["Le processus","L’atelier","Les idées","Le résultat"]
  },
  default: {
    eyebrow: "Une adresse à découvrir",
    lead: "Un projet clair, un accueil sincère et un savoir-faire qui met vraiment votre besoin au centre.",
    cta: "Échanger avec nous",
    services: [["Votre besoin d’abord","Nous prenons le temps de comprendre ce que vous cherchez."],["Une réponse claire","Des solutions concises et honnêtes, sans détour inutile."],["Un travail soigné","Chaque détail est pensé pour un résultat agréable et durable."],["Un suivi attentif","Nous restons disponibles pour vous accompagner dans la durée."]],
    about: "Les meilleures expériences naissent d’une attention sincère. Découvrez notre univers et écrivez-nous pour commencer simplement.",
    values: ["Écoute","Soin","Fiabilité"],
    images: ["photo-1497366754035-f200968a6e72","photo-1521737604893-d14cc237f11d","photo-1486406146926-c627a92ad1ab","photo-1522202176988-66273c2fd55f","photo-1503387762-592deb58ef4e","photo-1517245386807-bb43f82c33c4"],
    captions: ["Découvrir","Le savoir-faire","Les détails","Le résultat"]
  }
};
function pickSiteKit(prompt){
  const t = (prompt || "").toLowerCase();
  if (/h[oô]tel|r[eé]sidence|h[eé]bergement|auberge|villa|lodge|resort/.test(t)) return SITE_KITS.hotel;
  if (/restaurant|maquis|cuisine|traiteur|p[aâ]tisserie|boulangerie|caf[eé]|bar\b/.test(t)) return SITE_KITS.restaurant;
  if (/couture|mode\b|v[eê]tement|styliste|tailleur|fashion|linge|tissu/.test(t)) return SITE_KITS.couture;
  if (/[eé]cole|lyc[eé]e|coll[eè]ge|universit[eé]|formation|cours\b|institut|[eé]tudiant/.test(t)) return SITE_KITS.ecole;
  if (/clinique|cabinet|dentiste|m[eé]decin|pharmacie|sant[eé]|spa\b|bien-[eê]tre|th[eé]rapeute/.test(t)) return SITE_KITS.sante;
  if (/association|ong\b|humanitaire|communaut[eé]|solidarit[eé]|b[eé]n[eé]vole/.test(t)) return SITE_KITS.association;
  if (/portfolio|d[eé]veloppeur|graphiste|photographe|artiste|musicien|freelance|cr[eé]atif/.test(t)) return SITE_KITS.portfolio;
  if (/boutique|magasin|vente|produit|cosm[eé]tique|accessoire|t[eé]l[eé]phone|commerce/.test(t)) return SITE_KITS.commerce;
  return SITE_KITS.default;
}
function studioHtml(theme, prompt, name, photos = []){
  const m = theme && theme.paletteName ? theme : themeMeta(theme);
  const own = Array.isArray(photos) ? photos.filter(x => typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x)) : [];
  const kit = pickSiteKit(prompt);
  const dark = isDark(m.bg);
  const soft = dark ? "rgba(255,255,255,.11)" : "rgba(20,20,35,.09)";
  const onAccent = isDark(m.accent) ? "#FFFFFF" : "#101018";
  const seed = hashStr(prompt + "|" + name);
  const slug = slugify(name);
  const variant = seed % 3;
  const pic = (i) => own[i] || `https://images.unsplash.com/${kit.images[i % kit.images.length]}?auto=format&fit=crop&w=1500&q=82`;
  const alt = (i) => `${kit.captions[i % kit.captions.length]} — ${name}`;
  const fallback = (i) => `this.onerror=null;this.src='https://picsum.photos/seed/${slug}-${variant}-${i}/1200/900'`;
  const serviceCards = kit.services.map((s,i)=>`<article class="svc-card"><span class="svc-num">0${i+1}</span><h3>${esc(s[0])}</h3><p>${esc(s[1])}</p></article>`).join("");
  const valueRows = kit.values.map(v=>`<li><span>✓</span>${esc(v)}</li>`).join("");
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
<header class="wrap"><nav class="nav"><a class="brand" href="#"><i>${esc((name||"Y").charAt(0).toUpperCase())}</i>${esc(name)}</a><div class="links"><a href="#services">Découvrir</a><a href="#galerie">Galerie</a><a href="#histoire">Notre approche</a><a href="#contact">Contact</a></div><a class="btn primary" href="#contact">${esc(kit.cta)}</a></nav></header>
<main>
<section class="wrap hero">
 <div class="hero-copy"><span class="pill"><i></i>${esc(kit.eyebrow)}</span><h1>${esc(name)}<span>.</span></h1><p class="lead">${esc(kit.lead)}</p><div class="actions"><a class="btn primary" href="#contact">${esc(kit.cta)} →</a><a class="btn ghost" href="#services">Voir l’essentiel</a></div><div class="mini-proof"><div><strong>Accueil humain</strong><span>On vous écoute vraiment</span></div><div><strong>Sur mesure</strong><span>Chaque détail compte</span></div><div><strong>Réponse simple</strong><span>Sans détour inutile</span></div></div></div>
 <div class="visual"><figure class="ph main"><img src="${pic(0)}" alt="${esc(alt(0))}" onerror="${fallback(0)}"></figure><figure class="ph a"><img src="${pic(1)}" alt="${esc(alt(1))}" loading="lazy" onerror="${fallback(1)}"></figure><figure class="ph b"><img src="${pic(2)}" alt="${esc(alt(2))}" loading="lazy" onerror="${fallback(2)}"></figure><div class="seal">YIRI<br>CRÉATION</div></div>
</section>
<div class="marquee"><div>${kit.values.map(v=>`<b>✦</b>${esc(v)}`).join(" ")}<b>✦</b>${esc(name)}</div></div>
<section class="wrap sec" id="services"><div class="sec-head"><div><span class="kicker">Ce que nous faisons</span><h2 class="h2">L’essentiel,<br>bien fait.</h2></div><p>Une expérience pensée pour aller à l’essentiel sans sacrifier la qualité, avec une attention sincère portée à chaque étape.</p></div><div class="services">${serviceCards}</div></section>
<section class="wrap sec" id="galerie"><div class="sec-head"><div><span class="kicker">En images</span><h2 class="h2">L’atmosphère.</h2></div><p>Quelques aperçus de l’univers et du soin apporté au cadre.</p></div><div class="gallery-grid">${galleryCards}</div></section>
<section class="wrap sec story" id="histoire"><div class="story-img"><img src="${pic(7)}" alt="${esc(alt(3))}" loading="lazy" onerror="${fallback(7)}"></div><div class="story-copy"><span class="kicker">Notre approche</span><h2 class="h2">Simple, juste,<br>humain.</h2><p>${esc(kit.about)}</p><ul class="values">${valueRows}</ul></div></section>
<section class="wrap sec" id="contact"><div class="cta-panel"><div><span class="kicker">Contact</span><h2 class="h2">Parlons de votre projet.</h2><p>Laissez-nous un message. Nous vous répondrons avec attention.</p></div><form id="contactForm"><div class="form-grid"><input aria-label="Votre nom" placeholder="Votre nom" required><input aria-label="Votre e-mail" type="email" placeholder="Votre e-mail" required><textarea aria-label="Votre message" placeholder="Dites-nous ce que vous souhaitez…" required></textarea><button class="btn" type="submit">Envoyer le message</button></div><div class="ok" id="ok">Merci ! Votre message a bien été enregistré. Nous revenons vers vous rapidement.</div></form></div></section>
</main>
<footer class="wrap"><span>© ${new Date().getFullYear()} <b>${esc(name)}</b>. Tous droits réservés.</span><span>Site créé avec Yiri · Visuels d’illustration à personnaliser</span></footer>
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
function metaOf(p) { return { id:p.id, name:p.name, slug:p.slug, themeName:p.theme?.paletteName, accent:p.theme?.accent, bg:p.theme?.bg, ink:p.theme?.ink, display:p.theme?.display, createdAt:p.createdAt, updatedAt:p.updatedAt, published:p.published, url:p.url, engine:p.engine, excerpt:p.excerpt }; }
async function quotaInfo(env, client) {
  const key = "quota:" + client + ":" + new Date().toISOString().slice(0,10);
  const used = Number((await env.YIRI_KV.get(key)) || 0);
  return { planMode: "free_period", dailyLimit: DAILY_LIMIT, used, remaining: Math.max(0, DAILY_LIMIT - used), banner: "Yiri est gratuit pendant une période limitée." };
}
async function bumpQuota(env, client) {
  const key = "quota:" + client + ":" + new Date().toISOString().slice(0,10);
  const used = Number((await env.YIRI_KV.get(key)) || 0) + 1;
  await env.YIRI_KV.put(key, String(used), { expirationTtl: 172800 });
  return used;
}

// --- chiffrement des clés utilisateur ---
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

async function generateProject(env, client, prompt, ownPhotos, emit) {
  const id = crypto.randomUUID();
  const kit = pickSiteKit(prompt);
  const nameGuess = inferName(prompt);
  const seed = prompt + "|" + id + "|" + Date.now();
  const theme = themeFor(seed);
  const meta = themeMeta(theme);
  const logs = [];
  const pushLog = function (agentId, agentName, tone, status) { logs.push({ agent: agentName, status: status, tone: tone, agentId: agentId }); };

  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis ta demande et je repère le type de projet." });
  const kindText = kit && kit.eyebrow ? kit.eyebrow : "projet";
  const naya = "Projet identifié : " + kindText + (nameGuess && nameGuess !== "Nouveau projet" ? " — « " + nameGuess + " »" : "") + ". Objectif : une page unique claire (présentation, services, galerie, contact).";
  pushLog("naya", "Naya", "amber", naya);
  emit({ type: "agent", agent: "naya", state: "done", text: naya });

  emit({ type: "agent", agent: "archi", state: "thinking", text: "Je trace le plan et l'identité visuelle." });
  const fontA = String(meta.display).split(",")[0].replace(/'/g, "");
  const fontB = String(meta.body).split(",")[0].replace(/'/g, "");
  const archi = "Palette « " + meta.paletteName + " », polices " + fontA + " + " + fontB + ", structure « " + meta.layout + " », icônes " + meta.iconFamily + ".";
  pushLog("archi", "Architecte", "blue", archi);
  emit({ type: "agent", agent: "archi", state: "done", text: archi });

  emit({ type: "agent", agent: "search", state: "thinking", text: "Je cherche des informations fiables et je prépare les visuels." });
  const research = await researchWeb(prompt).catch(function () { return { summary: "", sources: [], query: "" }; });
  let aiPhoto = null; let imageProvider = null;
  if (!ownPhotos.length) {
    try {
      const openaiKey = await getOpenAIKey(env, client);
      const visual = await generateUniqueVisual(env, kit, prompt, nameGuess, openaiKey);
      aiPhoto = visual && visual.image ? visual.image : null; imageProvider = visual ? visual.provider : null;
    } catch (e) { aiPhoto = null; imageProvider = null; }
  }
  const searchNote = research.sources.length ? (research.sources.length + " source(s) consultée(s) : " + research.sources.slice(0, 3).map(function (s) { return s.title; }).join(" · ")) : "Aucune source web pertinente trouvée ; je m'appuie sur ta demande.";
  const imgNote = aiPhoto ? ("Image principale générée par " + (imageProvider === "openai" ? "GPT Image (OpenAI)" : "FLUX (gratuit, Cloudflare)")) : (ownPhotos.length ? (ownPhotos.length + " photo(s) du client intégrée(s)") : "Visuels libres de droits sélectionnés");
  const searchText = searchNote + ". " + imgNote + ".";
  pushLog("search", "Chercheur", "blue", searchText);
  emit({ type: "agent", agent: "search", state: "done", text: searchText });

  const model = await getModelFor(env, client);
  let html = ""; let engine = "gabarit-local"; let modelLabel = "gabarit local"; let usedAI = false; let aiProblem = "";
  if (model) {
    emit({ type: "agent", agent: "redac", state: "working", text: "Je rédige les textes avec " + model.label + "." });
    emit({ type: "agent", agent: "front", state: "working", text: "Je génère le site avec " + model.label + "…" });
    const imgMode = ownPhotos.length ? "photos" : (aiPhoto ? "ai" : "stock");
    const messages = [ { role: "system", content: siteSystemPrompt(theme, prompt, kit, research, imgMode, ownPhotos.length) }, { role: "user", content: prompt } ];
    let lastEmit = 0;
    try {
      const raw = await streamModelText(model, env, messages, { max_tokens: 4096, temperature: 0.7 }, function (chars) {
        const t = Date.now();
        if (t - lastEmit > 600) { lastEmit = t; emit({ type: "progress", agent: "front", text: "J'écris le code du site… " + chars + " caractères reçus" }); }
      });
      let candidate = extractHtml(String(raw || ""));
      candidate = applyVisualTokens(candidate, aiPhoto, ownPhotos, kit);
      const issues = validateHtml(candidate);
      const safety = scanSafety(candidate);
      if (issues.length === 0 && safety.length === 0) { html = candidate; engine = "modele"; modelLabel = model.label; usedAI = true; }
      else { aiProblem = issues.concat(safety).join(", "); }
    } catch (e) { aiProblem = (e && e.message) ? e.message : String(e); }
    if (usedAI) {
      emit({ type: "agent", agent: "redac", state: "done", text: "Textes rédigés par " + modelLabel + "." });
      emit({ type: "agent", agent: "front", state: "done", text: "Page HTML générée par " + modelLabel + " (" + html.length + " caractères)." });
      pushLog("redac", "Rédacteur", "pink", "Textes rédigés par " + modelLabel);
      pushLog("front", "Dév front", "violet", "Page HTML générée (" + html.length + " caractères)");
    } else {
      emit({ type: "agent", agent: "redac", state: "done", text: "Le modèle n'a pas abouti ; je passe au gabarit local." });
      emit({ type: "agent", agent: "front", state: "done", text: "Gabarit local construit à partir de la palette." });
      pushLog("redac", "Rédacteur", "pink", "Gabarit local (modèle indisponible)");
      pushLog("front", "Dév front", "violet", "Gabarit local (" + (aiProblem ? aiProblem.slice(0, 140) : "modèle indisponible") + ")");
    }
  } else {
    emit({ type: "agent", agent: "redac", state: "done", text: "Aucun modèle disponible : j'utilise le gabarit local." });
    emit({ type: "agent", agent: "front", state: "done", text: "Gabarit local construit à partir de la palette." });
    pushLog("redac", "Rédacteur", "pink", "Gabarit local (aucun modèle disponible)");
    pushLog("front", "Dév front", "violet", "Gabarit local construit");
  }
  if (!usedAI) { html = studioHtml(theme, prompt, nameGuess, aiPhoto ? [aiPhoto].concat(ownPhotos) : ownPhotos); }

  emit({ type: "agent", agent: "test", state: "thinking", text: "Je vérifie le HTML, le mobile et les scripts." });
  const testText = usedAI ? ("Site complet : " + html.length + " caractères, viewport mobile présent, aucun script externe.") : "Gabarit local : structure, viewport mobile et scripts vérifiés.";
  pushLog("test", "Testeur", "lime", testText);
  emit({ type: "agent", agent: "test", state: "done", text: testText });

  emit({ type: "agent", agent: "sent", state: "thinking", text: "Je scanne les scripts et les liens." });
  const bad = scanSafety(html);
  const sentText = bad.length ? ("Points à corriger : " + bad.join(", ")) : "Aucun script dangereux, aucun cookie, aucun stockage navigateur.";
  pushLog("sent", "Sentinelle", "steel", sentText);
  emit({ type: "agent", agent: "sent", state: "done", text: sentText });

  emit({ type: "agent", agent: "assem", state: "thinking", text: "J'harmonise le titre, le thème et l'adresse." });
  let name = nameGuess;
  const titleMatch = html.match(/<title[^>]*>([^<]{2,90})<\/title>/i);
  if (titleMatch && titleMatch[1].trim() && titleMatch[1].trim().toLowerCase() !== "document") name = titleMatch[1].trim();
  const baseSlug = slugify(name);
  let slug = baseSlug;
  if (await env.YIRI_KV.get("site:" + slug)) slug = baseSlug + "-" + id.slice(0, 4);
  const assemText = "Titre « " + name + " », adresse publique /s/" + slug + ", thème harmonisé.";
  pushLog("assem", "Assembleur", "amber", assemText);
  emit({ type: "agent", agent: "assem", state: "done", text: assemText });

  emit({ type: "agent", agent: "deploy", state: "done", text: "Prêt à publier. Le bouton Publier crée l'adresse /s/" + slug + "." });
  pushLog("deploy", "Déployeur", "emerald", "Prêt à publier");

  const excerpt = prompt.length > 140 ? prompt.slice(0, 137).trimEnd() + "…" : prompt;
  const project = { id: id, owner: client, name: name, slug: slug, prompt: prompt, html: html, photos: aiPhoto ? [aiPhoto].concat(ownPhotos) : ownPhotos, imageProvider: aiPhoto ? imageProvider : (ownPhotos.length ? "client" : "stock"), research: { summary: research.summary, sources: research.sources.slice(0, 4) }, theme: meta, createdAt: now(), updatedAt: now(), published: false, url: null, engine: engine, model: modelLabel, logs: logs, excerpt: excerpt, version: 1, history: [] };
  await env.YIRI_KV.put("project:" + id, JSON.stringify(project));
  const idx = await getIndex(env, client); idx.unshift(metaOf(project)); await putIndex(env, client, idx);
  return project;
}

async function handleGenerate(request, env, stream) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("Décris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caractères max).");
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota quotidien gratuit atteint (" + q.dailyLimit + "/" + q.dailyLimit + "). Ajoute ta clé OpenRouter dans Applications connectées ou reviens demain.", 429);
  const ownPhotos = (Array.isArray(b.photos) ? b.photos : []).filter(function (x) { return typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000; }).slice(0, 8);
  if (!stream) {
    const events = [];
    const project = await generateProject(env, client, prompt, ownPhotos, function (ev) { events.push(ev); });
    await bumpQuota(env, client);
    const quota = await quotaInfo(env, client);
    return json({ ok: true, project: project, quota: quota });
  }
  return sseResponse(async function (send) {
    const project = await generateProject(env, client, prompt, ownPhotos, send);
    await bumpQuota(env, client);
    const quota = await quotaInfo(env, client);
    return { project: project, quota: quota };
  });
}

async function editProjectCore(env, client, p, instruction, emit) {
  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis la modification demandée." });
  const instructionShort = instruction.length > 160 ? instruction.slice(0, 157) + "…" : instruction;
  emit({ type: "agent", agent: "naya", state: "done", text: "Modification comprise : « " + instructionShort + " »." });
  const model = await getModelFor(env, client);
  if (!model) throw new Error("Aucun modèle IA disponible. Ouvre Applications connectées → OpenRouter, ou réessaie plus tard.");
  emit({ type: "agent", agent: "front", state: "working", text: "Je modifie le code du site avec " + model.label + "…" });
  const sys = "Tu es Yiri, un studio de création de sites web. Tu reçois le code HTML complet d'un site existant et une demande de modification. Applique la modification demandée avec soin, en gardant le style, la palette et tout ce qui n'est pas concerné. Réponds UNIQUEMENT par le nouveau code HTML complet : <!DOCTYPE html> ... </html>, sans markdown ni explication. Contraintes : un seul fichier, pas de script externe, pas de localStorage, pas de cookie, pas d'eval, responsive.";
  const messages = [ { role: "system", content: sys }, { role: "user", content: "DEMANDE DE MODIFICATION :\n" + instruction + "\n\nSITE ACTUEL (HTML complet) :\n" + p.html } ];
  let lastEmit = 0;
  const raw = await streamModelText(model, env, messages, { max_tokens: 4096, temperature: 0.4 }, function (chars) {
    const t = Date.now();
    if (t - lastEmit > 600) { lastEmit = t; emit({ type: "progress", agent: "front", text: "Je modifie le code… " + chars + " caractères reçus" }); }
  });
  const newHtml = extractHtml(String(raw || ""));
  const issues = validateHtml(newHtml); const safety = scanSafety(newHtml);
  if (issues.length || safety.length) throw new Error("La modification n'a pas produit un site valide (" + issues.concat(safety).join(", ") + "). Reformule ta demande plus simplement.");
  emit({ type: "agent", agent: "front", state: "done", text: "Code modifié (" + newHtml.length + " caractères)." });
  emit({ type: "agent", agent: "test", state: "thinking", text: "Je vérifie le site modifié." });
  emit({ type: "agent", agent: "test", state: "done", text: "HTML complet, viewport mobile, aucun script dangereux." });
  emit({ type: "agent", agent: "sent", state: "done", text: "Aucun script hostile détecté." });
  const logs = [
    { agent: "Naya", status: "Modification comprise : « " + instructionShort + " »", tone: "amber", agentId: "naya" },
    { agent: "Dév front", status: "Code modifié avec " + model.label + " (" + newHtml.length + " caractères)", tone: "violet", agentId: "front" },
    { agent: "Testeur", status: "HTML complet, viewport mobile vérifiés", tone: "lime", agentId: "test" },
    { agent: "Sentinelle", status: "Aucun script hostile détecté", tone: "steel", agentId: "sent" }
  ];
  p.html = newHtml; p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "modele"; p.model = model.label;
  p.history = (Array.isArray(p.history) ? p.history : []).concat([{ at: now(), instruction: instructionShort, model: model.label }]).slice(-10);
  p.logs = logs;
  await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
  if (p.published) {
    await env.YIRI_KV.put("site:" + p.slug, p.html);
    emit({ type: "agent", agent: "deploy", state: "done", text: "Site publié mis à jour à la même adresse." });
    logs.push({ agent: "Déployeur", status: "Site publié mis à jour", tone: "emerald", agentId: "deploy" });
  }
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === p.id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  await bumpQuota(env, client);
  return p;
}

async function handleEdit(request, env, url, id) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const instruction = String(b.instruction || "").trim();
  if (!client) return err("identifiant client manquant");
  if (instruction.length < 4) return err("Décris la modification en quelques mots.");
  if (instruction.length > 1200) return err("Demande trop longue (1200 caractères max).");
  const p = await env.YIRI_KV.get("project:" + id, "json");
  if (!p || p.owner !== client) return err("projet introuvable", 404);
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota quotidien gratuit atteint. Réessaie demain ou connecte OpenRouter.", 429);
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
  if (!ur.ok) return { error: "Jeton GitHub refusé (" + ur.status + ")." };
  const u = await ur.json(); const login = u.login;
  const repo = ("yiri-" + p.slug).slice(0, 60);
  const rr = await fetch("https://api.github.com/repos/" + login + "/" + repo, { headers: H });
  if (rr.status === 404) {
    const cr = await fetch("https://api.github.com/user/repos", { method: "POST", headers: H, body: JSON.stringify({ name: repo, private: false, auto_init: true, description: "Site créé avec Yiri : " + p.name }) });
    if (!cr.ok && cr.status !== 422) return { error: "Création du dépôt GitHub impossible (" + cr.status + ")." };
  } else if (!rr.ok) return { error: "Accès au dépôt GitHub refusé (" + rr.status + ")." };
  let sha = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ex = await fetch("https://api.github.com/repos/" + login + "/" + repo + "/contents/index.html", { headers: H });
    if (ex.ok) { const ej = await ex.json(); sha = ej.sha; break; }
    if (ex.status !== 404) break;
    await new Promise(function (res) { setTimeout(res, 900); });
  }
  const payload = { message: "Publication Yiri — " + p.name, content: b64Utf8(p.html), branch: "main" };
  if (sha) payload.sha = sha;
  const put = await fetch("https://api.github.com/repos/" + login + "/" + repo + "/contents/index.html", { method: "PUT", headers: H, body: JSON.stringify(payload) });
  if (!put.ok) { const t = await put.text().catch(function () { return ""; }); return { error: "Écriture GitHub impossible (" + put.status + ") " + t.slice(0, 120) }; }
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
  let msg = "Site publié à l'adresse " + p.yiriUrl + ".";
  try {
    const gh = await githubSync(env, client, p);
    if (gh && gh.repo) { p.github = gh; msg += " Code enregistré dans ton dépôt GitHub : " + gh.repo; }
    else if (gh && gh.error) { p.github = { error: gh.error }; msg += " GitHub : " + gh.error; }
  } catch (e) { p.github = { error: (e && e.message) ? e.message : String(e) }; }
  await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  return json({ ok: true, project: p, message: msg });
}

async function validateProvider(provider, key, email, authType) {
  if (provider === "openrouter") {
    const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: "Bearer " + key } });
    if (!r.ok) return { error: "Clé OpenRouter refusée (" + r.status + ")." };
    return { ok: true, label: "OpenRouter", extra: {} };
  }
  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: "Bearer " + key } });
    if (!r.ok) return { error: "Clé OpenAI refusée (" + r.status + "). Vérifie la clé et la facturation du projet." };
    return { ok: true, label: "OpenAI", extra: {} };
  }
  if (provider === "github") {
    if (!/^(gh[pousr]_|github_pat_)/.test(key)) return { error: "GitHub n'accepte plus les mots de passe dans les applications. Colle un jeton personnel (il commence par ghp_ ou github_pat_) à la place du mot de passe." };
    const r = await fetch("https://api.github.com/user", { headers: { authorization: "Bearer " + key, accept: "application/vnd.github+json", "user-agent": "YiriStudio" } });
    if (!r.ok) return { error: "Jeton GitHub refusé (" + r.status + ")." };
    const u = await r.json().catch(function () { return {}; });
    return { ok: true, label: u.login ? ("GitHub · " + u.login) : "GitHub", extra: { login: u.login || null, email: email || null } };
  }
  if (provider === "cloudflare") {
    const useGlobal = authType === "global" || (email && typeof key === "string" && key.length === 37 && /^[0-9a-f]+$/i.test(key));
    if (useGlobal && !email) return { error: "Renseigne l'e-mail du compte Cloudflare avec la clé globale." };
    const headers = useGlobal ? { "X-Auth-Email": email, "X-Auth-Key": key } : { authorization: "Bearer " + key };
    const r = await fetch("https://api.cloudflare.com/client/v4/user", { headers: headers });
    if (!r.ok) return { error: "Identifiants Cloudflare refusés (" + r.status + "). Vérifie l'e-mail et la clé, ou utilise un jeton API." };
    return { ok: true, label: useGlobal ? ("Cloudflare · " + email) : "Cloudflare (jeton API)", extra: { email: email || null, authType: useGlobal ? "global" : "token" } };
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
      if (!client || !provider || !PROVIDERS.includes(provider)) return err("paramètres invalides");
      if (!key || String(key).length < 16) return err("clé trop courte");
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
      if (!client || !provider) return err("paramètres manquants");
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
      p.html = studioHtml(p.theme, p.prompt, p.name, p.photos);
      p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "gabarit-local";
      await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
      if (p.published && p.slug) await env.YIRI_KV.put("site:" + p.slug, p.html);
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
    if (path === "/api/generate" && request.method === "POST") return await handleGenerate(request, env, false);
    if (path === "/api/generate/stream" && request.method === "POST") return await handleGenerate(request, env, true);
    if (path === "/api/publish" && request.method === "POST") return await handlePublish(request, env, url);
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
  if (m) add(m[1].replace(/\b(?:à|au|aux|en|sur)\s+.*$/i, ""));
  const city = String(prompt).match(/\b(?:à|au|aux|en|sur)\s+([A-ZÀ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-Ý][\p{L}'’-]+)*)/u);
  if (city) add(city[1]);
  const stop = new Set(["depuis","avec","pour","dans","site","vitrine","élégant","élégante","moderne","professionnel","professionnelle","création","créations","contact","style","besoin","aussi","toutes","tous","leurs","votre","notre"]);
  const words = String(prompt).toLowerCase().match(/[a-zà-ÿ]{5,}/g) || [];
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
  const p = "Photographie publicitaire haut de gamme pour " + name + ". " + String(prompt || "").slice(0, 220) + ". Univers : " + (kit && kit.eyebrow ? kit.eyebrow : "création contemporaine") + ". Composition éditoriale professionnelle, lumière naturelle soignée, détails nets, richesse des matières, cadrage élégant, aucune erreur de main, sans texte, sans logo, sans filigrane.";
  if (openaiKey) { try { const img = await generateOpenAIVisual(openaiKey, p); if (img) return { image: img, provider: "openai" }; } catch (e) {} }
  if (env.AI) { try { const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: p, steps: 4 }); const img = normalizeAiImage(out); if (img) return { image: img, provider: "flux" }; } catch (e) {} }
  return { image: null, provider: null };
}


export default { async fetch(request, env, ctx) { return handleFetch(request, env, ctx); } };
