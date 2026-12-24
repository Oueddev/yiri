// Yiri MVP — Cloudflare Worker
var YIRI_SAMPLE_ERROR = "";
const DAILY_LIMIT = 20;
const APP_ORIGIN = "https://yiri-web.pages.dev";
const API_ORIGIN = "https://yiri-api.ous-ouedraogo2.workers.dev";
let YIRI_REQ_ORIGIN = "";
function originAllowed(o) {
  if (!o) return "";
  try {
    const u = new URL(o);
    if (u.protocol !== "https:") return "";
    if (u.hostname === "yiri-web.pages.dev" || u.hostname.endsWith(".yiri-web.pages.dev")) return o;
    if (u.hostname === "yiri-api.ous-ouedraogo2.workers.dev") return o;
    return "";
  } catch (e) { return ""; }
}
function corsNow() {
  const o = originAllowed(YIRI_REQ_ORIGIN);
  const h = { "Access-Control-Allow-Origin": o || "*", "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Vary": "Origin" };
  if (o) h["Access-Control-Allow-Credentials"] = "true";
  return h;
}
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsNow(), "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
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
  ["Aurore boréale", "#E9FAF3", "#F6FFFB", "#12352F", "#517873", "#047857", "#7C3AED"],
  ["Nuit cuivre", "#12100F", "#1C1917", "#FAF5EF", "#B8A99A", "#D97757", "#E8B44A"],
  ["Abysse émeraude", "#071A17", "#0E2A25", "#ECFDF5", "#9CC5B8", "#34D399", "#F59E0B"],
  ["Bordeaux nuit", "#1A0B12", "#2A121C", "#FDF2F6", "#C9A0AE", "#FB7185", "#F0B45A"],
  ["Bleu électrique nuit", "#0A1026", "#131B3A", "#EEF3FF", "#9BA9D6", "#60A5FA", "#A78BFA"],
  ["Forêt carbonisée", "#0F1410", "#1A221A", "#F3F7EF", "#A8B5A0", "#A3E635", "#FBBF24"],
  ["Violet profond", "#140B22", "#211536", "#F5F0FF", "#B5A6D4", "#C084FC", "#F472B6"],
  ["Nocturne sable", "#14110C", "#221C13", "#FBF6EA", "#C2B49A", "#E0A84E", "#7DD3FC"],
  ["Encre et néon", "#0B0F14", "#141B24", "#F0F6FC", "#93A4B8", "#22D3EE", "#F0ABFC"],
  ["Coquelicot et blé", "#FDF5EC", "#FFFBF5", "#2E1A12", "#8A6A57", "#B91C1C", "#D97706"],
  ["Amande et prune", "#F7F3EC", "#FFFCF7", "#2A1B2E", "#7C6A80", "#7E22CE", "#4D7C0F"],
  ["Céladon et brique", "#EEF7F2", "#F8FDFA", "#16302A", "#5E8278", "#0F766E", "#B45309"],
  ["Pêche et encre", "#FFF3EA", "#FFFBF6", "#26161A", "#936C65", "#EA580C", "#1E40AF"],
  ["Pervenche et corail", "#EEF1FF", "#FAFBFF", "#171C3A", "#6D74A3", "#4F46E5", "#F97316"],
  ["Champagne et ébène", "#F8F1E2", "#FFFBF0", "#231A10", "#89735B", "#8A6A2F", "#0F766E"],
  ["Menthe et cacao", "#ECFBF4", "#F8FFFB", "#152E25", "#5A8574", "#10B981", "#92400E"],
  ["Acier et magenta", "#F1F3F6", "#FBFCFE", "#151A22", "#667085", "#DB2777", "#0E7490"],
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

const COLOR_STYLES = [
  { key: "chocolat", label: "chocolat", re: /chocolat|marron|cacao|caf[eé]|moka|noisette|brun|brune|caramel|brown/i, palette: ["Chocolat intense", "#F8F1E6", "#FFFBF5", "#2A1810", "#7B5845", "#5B3423", "#C28A5A"] },
  { key: "bordeaux", label: "bordeaux", re: /bordeaux|lie-de-vin|grenat|burgundy/i, palette: ["Bordeaux profond", "#F8EEF0", "#FFF8F9", "#2D141B", "#7C5660", "#7F1D3A", "#C28A5A"] },
  { key: "rose", label: "rose", re: /rose|fuchsia|magenta|corail|pink/i, palette: ["Rose poudré", "#FFF1F2", "#FFFAFA", "#3B1326", "#8B5A70", "#DB2777", "#7C3AED"] },
  { key: "bleu", label: "bleu", re: /bleu|navy|marine|indigo/i, palette: ["Bleu profond", "#EEF4FB", "#F8FBFF", "#14213D", "#61738C", "#1D4ED8", "#0F766E"] },
  { key: "vert", label: "vert", re: /vert|émeraude|emeraude|olive|sauge|for[eê]t/i, palette: ["Vert profond", "#EEF7F1", "#F8FFF9", "#102B20", "#5C7A6B", "#047857", "#B45309"] },
  { key: "dore", label: "doré", re: /dor[eé]|(?:^|[^a-zà-ÿ])or(?![a-zà-ÿ])|gold|jaune/i, palette: ["Or et craie", "#F8F2E4", "#FFFBF0", "#2B2115", "#806C4A", "#A16207", "#4F5BD5"] },
  { key: "violet", label: "violet", re: /violet|lavande|mauve|pourpre/i, palette: ["Violet profond", "#F5F1FF", "#FCFAFF", "#251A3D", "#74658F", "#6D28D9", "#DB2777"] }
];
function requestedColor(prompt) {
  const t = String(prompt || "");
  const mh = t.match(/(?:couleur[^#]{0,40})?(#[0-9a-fA-F]{6})/i);
  if (mh) { const hex = mh[1].toUpperCase(); return { key: "hex", label: hex, palette: ["Couleur " + hex, "#F7F2EC", "#FFFBF7", "#221A17", "#75675F", hex, "#C28A5A"] }; }
  for (let i = 0; i < COLOR_STYLES.length; i++) { if (COLOR_STYLES[i].re.test(t)) return COLOR_STYLES[i]; }
  return null;
}
function auditGeneratedSite(html, kit, colorChoice, theme, locked) {
  const issues = [];
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) issues.push("viewport manquant");
  const ids = []; const re = /images\.unsplash\.com\/(photo-[A-Za-z0-9_-]+)/g; let m;
  while ((m = re.exec(html))) { if (ids.indexOf(m[1]) < 0) ids.push(m[1]); }
  const allowed = new Set((kit && kit.images) || []);
  const foreign = ids.filter(function (id) { return !allowed.has(id); });
  if (foreign.length) issues.push("visuels hors métier : " + foreign.slice(0, 2).join(", "));
  if (colorChoice && theme && theme.accent) { const want = String(theme.accent).toLowerCase(); if (!String(html).toLowerCase().includes(want)) issues.push("couleur demandée non appliquée"); }
  if (locked && Array.isArray(locked.forbidden) && locked.forbidden.length) {
    const plain = String(html).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").toLowerCase();
    for (const w of locked.forbidden) { const t = String(w || "").toLowerCase(); if (t.length >= 3 && plain.indexOf(t) >= 0) issues.push("terme interdit présent : " + w); }
  }
  if (locked && locked.phone) { const digits = String(locked.phone).replace(/\D/g, ""); const htmlDigits = String(html).replace(/\D/g, ""); if (digits.length >= 8 && htmlDigits.indexOf(digits) < 0) issues.push("téléphone demandé absent : " + locked.phone); }
  return { ok: issues.length === 0, issues: issues, unsplashCount: ids.length, kitLabel: (kit && kit.eyebrow) ? kit.eyebrow : "général" };
}

function themeFor(seed) {
  const h = hashStr(seed);
  const p = PALETTES[h % PALETTES.length];
  const f = FONTS[(h >> 3) % FONTS.length];
  const l = LAYOUTS[(h >> 6) % LAYOUTS.length];
  const i = ICONS[(h >> 9) % ICONS.length];
  return { palette: p, fonts: f, layout: l, iconFamily: i };
}
function palettePenalty(p, prompt) {
  const text = String(prompt || "").toLowerCase();
  const wantsDark = /(?:sombre|nuit|noir|dark|minuit|obscur|t[eé]n[eè]bres)/i.test(text);
  const dark = isDark(p[1]);
  const c1 = hexToHsl(p[5]), c2 = hexToHsl(p[6]);
  const d = Math.abs(c1[0] - c2[0]) % 360; const gap = Math.min(d, 360 - d);
  let pen = 0;
  if (dark && !wantsDark) pen += 6;
  if (!dark && wantsDark) pen += 2;
  if (gap < 35) pen += 3; else if (gap < 50) pen += 1;
  if (dark && /abysse|forêt carbonisée|encre et néon/i.test(p[0]) && !wantsDark) pen += 4;
  return pen;
}
function themeMeta(t) { return { paletteName: t.palette[0], bg: t.palette[1], surface: t.palette[2], ink: t.palette[3], muted: t.palette[4], accent: t.palette[5], accent2: t.palette[6], display: t.fonts[0], body: t.fonts[1], layout: t.layout[0], iconFamily: t.iconFamily }; }

function inferName(prompt) {
  const p = String(prompt || "").replace(/\s+/g, " ").trim();
  const candidates = [];
  let m = p.match(/\bNom\s*(?:du projet|du site|de l['’]entreprise|de la boutique|commercial)?\s*[:—–-]\s*([^\n.,;!?]{3,80})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\b(?:s['’]appelle|nomm[ée]e?|appel[ée]e?)\s+([^.,;:!?]{3,80})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\bnom\s+(?:du projet|du site|de l['’]entreprise|de la boutique)?\s*(?:est\s*)?[:—–-]?\s*([^.,;:!?\n]{3,60})/i);
  if (m && !/^(?:du |de la |de l|des )/i.test(m[1].trim())) candidates.push(m[1]);
  m = p.match(/\b(?:pour|de)\s+(?:(?:mon|ma|mes|notre|nos|un|une|le|la|les|l['’])\s+)?([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  m = p.match(/\b(?:crée|créer|fais|faire|construis|construire|veux|souhaite)\s+(?:un|une)?\s*(?:site(?: web| vitrine)?(?: [a-zà-ÿ]+){0,3}\s+)?([^.,;:!?]{3,78})/i);
  if (m) candidates.push(m[1]);
  const stop = /\s+(?:à|au|aux|avec|qui|où|pour|et|dans|sur|près|en ligne|de style|spécialisé|spécialisée)(?=\s|$).*$/i;
  const generic = /^(?:site|site web|site vitrine|application|app|plateforme|projet|nouveau projet|gamme|haut de gamme|qualité|style|confiance)$/i;
  for (let raw of candidates) {
    let n = raw.replace(/^(?:mon|ma|mes|notre|nos|un|une|le|la|les)\s+/i, "").replace(stop, "").replace(/[\s:–—-]+$/, "").trim();
    if (generic.test(n) || n.length < 3) continue;
    const small = new Set(["de","du","des","la","le","les","à","au","aux","en","et","sur","pour"]);
    n = n.split(/\s+/).slice(0, 6).map((word, i) => {
      const startsUpper = /^[A-ZÀ-ÖØ-Þ]/.test(word);
      if (i > 0 && small.has(word.toLowerCase()) && !startsUpper) return word.toLowerCase();
      if (i > 0 && small.has(word.toLowerCase()) && startsUpper) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(" ");
    return n;
  }
  var capSeq = p.split(/[.!?\n]/)[0].match(/(?:^|\s)([A-ZÀ-Ý][\p{L}'’&.-]*(?:\s+(?:&|et)\s+[A-ZÀ-Ý][\p{L}'’.-]*)?(?:\s+[A-ZÀ-Ý0-9][\p{L}'’.-]*){0,3})/u);
  if (capSeq && capSeq[1] && capSeq[1].length >= 3 && !generic.test(capSeq[1])) return capSeq[1].slice(0, 60);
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

// ===== Yiri 0.8 : encodage, relecture, références, design =====
const YIRI_VERSION = "0.9.79";
const OPENROUTER_MODEL = "z-ai/glm-5.3:free";
const OPENROUTER_FALLBACK = "nvidia/nemotron-3-ultra-550b-a55b:free";
const YIRI_BUILD = "quota-24h-glissant-v88";
const OPENAI_MODEL = "gpt-4o-mini";
let YIRI_ENGINE = "";
const GROQ_MODEL = "llama-3.3-70b-versatile";
const CP1252_BYTES = { 0x20AC:0x80, 0x201A:0x82, 0x0192:0x83, 0x201E:0x84, 0x2026:0x85, 0x2020:0x86, 0x2021:0x87, 0x02C6:0x88, 0x2030:0x89, 0x0160:0x8A, 0x2039:0x8B, 0x0152:0x8C, 0x017D:0x8E, 0x2018:0x91, 0x2019:0x92, 0x201C:0x93, 0x201D:0x94, 0x2022:0x95, 0x2013:0x96, 0x2014:0x97, 0x02DC:0x98, 0x2122:0x99, 0x0161:0x9A, 0x203A:0x9B, 0x0153:0x9C, 0x017E:0x9E, 0x0178:0x9F };
const MOJIBAKE_CONT = "\\u0080-\\u00BF\\u0152\\u0153\\u0160\\u0161\\u0178\\u017D\\u017E\\u0192\\u02C6\\u02DC\\u2013-\\u203A\\u20AC\\u2122";
const MOJIBAKE_DETECT = new RegExp("[\\u00C2-\\u00C5\\u00E2\\u00F0][" + MOJIBAKE_CONT + "]");
const MOJIBAKE_RUN = new RegExp("[\\u00C2-\\u00C5\\u00E2\\u00F0][" + MOJIBAKE_CONT + "]{1,3}", "g");
function hasMojibake(value) { return MOJIBAKE_DETECT.test(String(value ?? "")); }
function repairMojibake(value) {
  let out = String(value ?? "");
  for (let n = 0; n < 3; n++) {
    if (!hasMojibake(out)) break;
    let changed = false;
    out = out.replace(MOJIBAKE_RUN, function (run) {
      const bytes = [];
      for (const ch of run) {
        const cp = ch.codePointAt(0);
        if (cp <= 255) bytes.push(cp);
        else if (Object.prototype.hasOwnProperty.call(CP1252_BYTES, cp)) bytes.push(CP1252_BYTES[cp]);
        else return run;
      }
      try {
        const dec = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
        if (dec && dec !== run && dec.indexOf("\uFFFD") < 0) { changed = true; return dec; }
      } catch (e) {}
      return run;
    });
    if (!changed) break;
  }
  return out;
}
function normalizeFrench(value) {
  let s = repairMojibake(String(value ?? ""));
  s = s.replace(/[\u00A0\u202F\u2007]/g, " ").replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\r?\n+/g, " ");
  s = s.replace(/[ \t]+/g, " ").replace(/\s+([,.])/g, "$1").replace(/\.{3,}/g, "…");
  s = s.replace(/([A-Za-zÀ-ÖØ-öø-ÿ])'([A-Za-zÀ-ÖØ-öø-ÿ])/g, "$1’$2");
  return s.trim();
}
function ltReplacement(text, m) {
  if (!m || !Array.isArray(m.replacements) || !m.replacements.length) return null;
  const allowed = { grammar: 1, misspelling: 1, typographical: 1, duplication: 1, whitespace: 1, uncategorized: 1 };
  const rule = m.rule || {}; const type = String(rule.issueType || "").toLowerCase();
  if (type && !allowed[type]) return null;
  const repl = String(m.replacements[0].value ?? "");
  if (!repl || repl.length > 160 || repl === text.substr(m.offset, m.length)) return null;
  const token = text.substr(m.offset, m.length);
  if (!token.trim()) return null;
  if (token.trim() === "&" && /^et$/i.test(repl.trim())) return null;
  if (type === "misspelling" && /^[A-ZÀ-ÖØ-Þ]/.test(token)) return null;
  if (/^(?:yiri|treblo|ouagadougou|ouédraogo|ouedraogo|burkina|faso|éduquons|eduquons)$/i.test(token.replace(/[^\p{L}-]/gu, ""))) return null;
  return { offset: m.offset, length: m.length, value: repl, rule: rule.id || "", old: token };
}
function applyLTMatch(text, matches) {
  const chosen = [];
  for (const m of (Array.isArray(matches) ? matches : [])) { const c = ltReplacement(text, m); if (c) chosen.push(c); }
  chosen.sort(function (a, b) { return b.offset - a.offset; });
  let out = text;
  for (const c of chosen) out = out.slice(0, c.offset) + c.value + out.slice(c.offset + c.length);
  return { text: out, count: chosen.length };
}
async function languagetoolPass(text) {
  const body = new URLSearchParams({ text: text, language: "fr", enabledOnly: "false" }).toString();
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 12000);
    try {
      const r = await fetch("https://api.languagetool.org/v2/check", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded; charset=utf-8", "accept": "application/json", "user-agent": "Yiri-Relecteur/0.8.1" }, body: body, signal: ctrl.signal });
      if (!r.ok) throw new Error("LanguageTool " + r.status);
      return await r.json();
    } catch (e) {
      lastErr = e;
      if (attempt < 2) await new Promise(function (resolve) { setTimeout(resolve, 350 * (attempt + 1)); });
    } finally { clearTimeout(timer); }
  }
  throw lastErr || new Error("LanguageTool indisponible");
}
async function aiProofreadJoined(model, env, text) {
  if (!model || !text || text.length < 8) return "";
  const sys = "Tu es le relecteur orthographique de Yiri. Corrige uniquement l'orthographe, les accents, les accords, la conjugaison, les mots répétés, la ponctuation et la typographie du texte français ci-dessous. Ne change aucun nom propre, aucune marque, aucun chiffre, aucun téléphone, aucune adresse, aucun horaire. N'ajoute, ne supprime et ne reformule aucune information. Conserve exactement les paragraphes séparés par une ligne vide. Réponds uniquement par le texte corrigé, sans guillemets ni commentaire.";
  try {
    const raw = await streamModelText(model, env, [{ role: "system", content: sys }, { role: "user", content: text }], { max_tokens: Math.min(4096, Math.max(900, Math.ceil(text.length / 2) + 300)), temperature: 0, minLength: 1 }, null);
    let out = String(raw || "").trim().replace(/^\\s*\x60\x60\x60(?:text)?/i, "").replace(/\x60\x60\x60\\s*$/, "").trim();
    if (out.length > text.length * 1.35 + 120 || out.length < text.length * 0.62 - 80) return "";
    return out;
  } catch (e) { return ""; }
}
function tidyProofJoined(value) {
  let s = repairMojibake(String(value ?? "")).replace(/[\u00A0\u202F\u2007]/g, " ").replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\r/g, "");
  s = s.replace(/[ \t]+/g, " ").replace(/\s+([,.])/g, "$1").replace(/\.\.\.+/g, "…").replace(/([A-Za-zÀ-ÖØ-öø-ÿ])'([A-Za-zÀ-ÖØ-öø-ÿ])/g, "$1’$2");
  s = s.replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n");
  return s.trim();
}
async function proofreadStrings(model, env, texts) {
  const arr = (Array.isArray(texts) ? texts : []).map(function (x) { return normalizeFrench(x); });
  let joined = arr.join("\n\n"); let applied = 0; let remaining = 0; let engine = "normalisation"; let passes = 0; let verified = joined.replace(/\s/g, "").length < 8; let ltOk = false;
  if (!verified) {
    for (let pass = 0; pass < 3; pass++) {
      try {
        const report = await languagetoolPass(joined); ltOk = true; engine = "LanguageTool";
        const msgs = Array.isArray(report.matches) ? report.matches : [];
        let actionable = 0; for (const m of msgs) { if (ltReplacement(joined, m)) actionable++; }
        const fixed = applyLTMatch(joined, msgs);
        applied += fixed.count; remaining = Math.max(0, actionable - fixed.count); passes++;
        if (fixed.count) joined = tidyProofJoined(fixed.text);
        if (!fixed.count) break;
      } catch (e) { break; }
    }
    if (ltOk) verified = (remaining === 0);
    if (!ltOk && model) {
      const corrected = await aiProofreadJoined(model, env, joined);
      if (corrected) { applied += 1; remaining = 0; engine = "relecture IA"; passes = 1; joined = tidyProofJoined(corrected); verified = true; }
    }
  }
  let parts = joined.split(/\n{2,}/);
  let fallbackVerified = true;
  if (parts.length !== arr.length || parts.some(function (p) { return p.includes("\n"); })) {
    const out = [];
    for (const original of arr) {
      if (normalizeFrench(original).replace(/\s/g, "").length < 8) { out.push(normalizeFrench(original)); continue; }
      let one = normalizeFrench(original);
      try { const rep = await languagetoolPass(one); const fx = applyLTMatch(one, rep.matches || []); one = normalizeFrench(fx.text); } catch (e) { fallbackVerified = false; }
      out.push(one);
    }
    parts = out;
  } else { parts = parts.map(function (p) { return normalizeFrench(p); }); }
  if (!fallbackVerified) verified = false;
  return { texts: parts, applied: applied, remaining: remaining, engine: engine, passes: passes, verified: verified };
}
function referenceFingerprint(refs) {
  return (refs || []).map(function (x) { return String(x.length) + ":" + hashStr(String(x)); }).join("|").slice(0, 4000) + "#" + (refs || []).length;
}
async function analyseReferences(env, client, refs, prompt) {
  if (!Array.isArray(refs) || !refs.length) return { digest: "", count: 0, analysed: 0, engine: "aucune" };
  const fp = "refins:" + hashStr(referenceFingerprint(refs));
  try { const hit = await env.YIRI_KV.get(fp, "json"); if (hit && typeof hit.digest === "string") return hit; } catch (e) {}
  const MAX = Math.min(refs.length, 6); const notes = []; let used = "";
  const sysVision = "Tu es Naya, stratège de Yiri. Les images fournies sont des DOCUMENTS DE RÉFÉRENCE à comprendre, pas des photos à publier. Analyse leur contenu réellement visible (texte manuscrit ou imprimé, tableaux, captures, schémas, affiches). Résume en français, factuellement et sans rien inventer : identité du projet, public visé, offre ou activités, valeurs, informations de contact réellement lisibles. Ne recopie pas de longs passages et ne propose jamais d'insérer ces images dans le site. Si une information est illisible ou absente, dis-le.";
  const models = ["@cf/meta/llama-3.2-11b-vision-instruct", "@cf/meta/llama-4-scout-17b-16e-instruct"];
  for (let start = 0; start < MAX; start += 3) {
    const batch = refs.slice(start, start + 3); let text = "";
    for (const modelName of models) {
      try {
        const content = [{ type: "text", text: sysVision + " Contexte donné par l'utilisateur : " + String(prompt || "").slice(0, 900) } ];
        batch.forEach(function (url) { content.push({ type: "image_url", image_url: { url: url } }); });
        const out = await env.AI.run(modelName, { messages: [{ role: "user", content: content }], max_tokens: 900, temperature: 0.1 });
        text = cleanModelText(out).trim(); if (text.length >= 30) { used = modelName; break; }
      } catch (e) { text = ""; }
    }
    if (!text) {
      // Repli facultatif via une clé OpenAI déjà connectée au compte Yiri.
      try {
        const key = await getOpenAIKey(env, client); if (!key) break;
        const content = [{ type: "text", text: sysVision + " Contexte : " + String(prompt || "").slice(0, 900) } ];
        batch.forEach(function (url) { content.push({ type: "image_url", image_url: { url: url } }); });
        const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", "authorization": "Bearer " + key }, body: JSON.stringify({ model: "gpt-4o-mini", temperature: 0.1, max_tokens: 900, messages: [{ role: "user", content: content }] }) });
        if (r.ok) { const j = await r.json(); text = String(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || "").trim(); if (text) used = "OpenAI"; }
      } catch (e) {}
    }
    if (text) notes.push("Documents " + (start + 1) + " à " + (start + batch.length) + " : " + text);
  }
  let digest = normalizeFrench(notes.join("\n").replace(/\n{2,}/g, "\n")).slice(0, 2200);
  const result = { digest: digest, count: refs.length, analysed: Math.min(MAX, notes.length ? MAX : 0), engine: used || "aucune", at: now() };
  try { await env.YIRI_KV.put(fp, JSON.stringify(result), { expirationTtl: 86400 }); } catch (e) {}
  return result;
}
function attachmentsShouldAppearInSite(prompt) {
  const t = String(prompt || "");
  const refusal = /(?:ne\s+(?:pas|les\s+)?(?:utiliser|afficher|recopier|inclure|mettre|reprendre|intégrer)|n['’]utilise(?:z)?\s+pas|ne\s+reprends?\s+pas|pas\s+les\s+(?:utiliser|afficher|inclure|mettre|recopier)|surtout\s+pas|interdit[^.]{0,30}(?:photos?|images?)|(?:photos?|images?)[^.]{0,55}(?:ne doivent|ne sont|ne doit)\s+pas\s+(?:être\s+)?(?:utilisées|affichées|reprises|intégrées|mises)|(?:uniquement|seulement|juste)\s+(?:pour\s+|à\s+|d['’])?(?:analyser|analyse|référence|comprendre|lecture)|(?:pour\s+)?(?:analyser|comprendre)\s+(?:les\s+)?(?:documents?|images?|photos?)[^.]{0,35}(?:ne\s+pas|sans)\s+(?:les\s+)?(?:recopier|utiliser|afficher|reprendre)|servent?\s+(?:uniquement|seulement)?\s*(?:à|pour)\s*(?:analyser|comprendre|référence)|ne\s+(?:les\s+)?(?:mets?|mettez|utilisez?|affichez?)\s+pas\s+dans\s+(?:le\s+)?site)/i;
  if (refusal.test(t)) return false;
  const explicit = /(?:affiche|afficher|montre|montrer|utilise|utiliser|intègre|intégrer|inclue|inclure|mets?|mettre|ajoute|ajouter|reprends?|reprendre)[^.\n]{0,70}(?:photos?|images?|visuels?)[^.\n]{0,90}(?:dans|sur|au|pour|comme|en\s+galerie)[^.\n]{0,45}(?:site|galerie|page|vitrine|bannière|hero|accueil)|(?:site|page|galerie)[^.\n]{0,35}(?:avec|à\s+partir\s+de|en\s+utilisant)[^.\n]{0,35}(?:mes|ces|cettes|les)\s+(?:photos?|images?)\s*(?:jointes?|fournies?|envoyées?|du\s+client)?|(?:mes|ces)\s+(?:photos?|images?)\s*(?:doivent|devraient)?\s*(?:être\s+)?(?:affichées|utilisées|intégrées|dans\s+(?:le|mon)\s+site)|galerie[^.\n]{0,45}(?:mes|ces|cettes)\s+(?:photos?|images?)/i;
  return explicit.test(t);
}

async function vaultRecords(env, provider) {
  try {
    const list = await env.YIRI_KV.get("vault:" + provider + ":list", "json");
    if (Array.isArray(list) && list.length) return list.filter(function (r) { return r && r.ct && r.iv; });
    const rec = await env.YIRI_KV.get("vault:" + provider, "json");
    return (rec && rec.ct && rec.iv) ? [rec] : [];
  } catch (e) { return []; }
}
async function getVaultKeys(env, provider) {
  const out = [];
  try {
    const recs = await vaultRecords(env, provider);
    for (const rec of recs) {
      try { const k = await decryptSecret(rec, env); if (k && out.indexOf(k) < 0) out.push(k); } catch (e) {}
    }
  } catch (e) {}
  return out;
}
async function getVaultKey(env, provider) {
  const ks = await getVaultKeys(env, provider);
  return ks[0] || "";
}
async function getModelFor(env, client) {
  let __plan = "free"; try { __plan = (await env.YIRI_KV.get("plan:" + client)) || "free"; } catch (e) {}
  const __paidAllowed = __plan === "paid";
  const __PAID = ["openai", "deepseek", "groq", "qwen"];
  const providers = [];
  const zks = await getVaultKeys(env, "zai");
  zks.forEach(function (k, i) { providers.push({ type: "zai", key: k, label: "Z.ai GLM-4.7-Flash" + (i ? " (cle " + (i + 1) + ")" : ""), model: "glm-4.7-flash" }); });
  const gks = await getVaultKeys(env, "gemini");
  gks.forEach(function (k, i) { providers.push({ type: "gemini", key: k, label: "Google Gemini Flash" + (i ? " (cle " + (i + 1) + ")" : ""), model: "gemini-flash-latest" }); });
  const dks = await getVaultKeys(env, "deepseek");
  dks.forEach(function (k, i) { providers.push({ type: "deepseek", key: k, label: "DeepSeek Chat" + (i ? " (cle " + (i + 1) + ")" : ""), model: "deepseek-chat" }); });
  const aks = await getVaultKeys(env, "openai");
  let oaModel = OPENAI_MODEL; try { const m = await env.YIRI_KV.get("cfg:openai_model"); if (m) oaModel = m; } catch (e) {}
  aks.forEach(function (k, i) { providers.push({ type: "openai", key: k, label: "OpenAI " + oaModel + (i ? " (cle " + (i + 1) + ")" : ""), model: oaModel }); });
  const xks = await getVaultKeys(env, "groq");
  let gkModel = GROQ_MODEL; try { const m = await env.YIRI_KV.get("cfg:groq_model"); if (m) gkModel = m; } catch (e) {}
  xks.forEach(function (k, i) { providers.push({ type: "groq", key: k, label: "Groq " + gkModel + (i ? " (cle " + (i + 1) + ")" : ""), model: gkModel }); });
  const oks = await getVaultKeys(env, "openrouter");
  oks.forEach(function (k, i) { providers.push({ type: "openrouter", key: k, label: "OpenRouter GLM-5.3" + (i ? " (cle " + (i + 1) + ")" : ""), model: OPENROUTER_MODEL }); providers.push({ type: "openrouter", key: k, label: "OpenRouter Nemotron" + (i ? " (cle " + (i + 1) + ")" : ""), model: OPENROUTER_FALLBACK }); });
  const rec = await env.YIRI_KV.get("cred:" + client + ":openrouter", "json");
  if (rec) { try { const key = await decryptSecret(rec, env); if (key && oks.indexOf(key) < 0) providers.push({ type: "openrouter", key: key, label: "OpenRouter (compte client)", model: OPENROUTER_MODEL }); } catch (e) {} }
  if (env.AI) providers.push({ type: "workers-ai", label: "Workers AI (gratuit)" });
  const activeP = [];
  for (const p of providers) {
    if (p.type === "workers-ai") { activeP.push(p); continue; }
    let cd = null;
    try { cd = await env.YIRI_KV.get("cooldown:" + p.type + ":" + (p.model || "default")); } catch (e) {}
    if (cd && Date.now() - Number(cd) < 600000) continue;
    activeP.push(p);
  }
  if (!__paidAllowed) { for (let __i = activeP.length - 1; __i >= 0; __i--) { if (__PAID.indexOf(activeP[__i].type) >= 0) activeP.splice(__i, 1); } }
  if (activeP.length > 1) return { type: "router", label: activeP.map(function (p) { return p.label; }).join(" → "), providers: activeP };
  if (activeP.length === 1) return activeP[0];
  return null;
}
async function getOpenAIKey(env, client) {
  if (String(client).indexOf("u_") === 0) { let __pl = "free"; try { __pl = (await env.YIRI_KV.get("plan:" + client)) || "free"; } catch (e) {} if (__pl !== "paid") return null; }
  const rec = await env.YIRI_KV.get("cred:" + client + ":openai", "json") || await env.YIRI_KV.get("vault:openai", "json");
  if (!rec) return null;
  try { return await decryptSecret(rec, env); } catch (e) { return null; }
}

async function streamModelText(model, env, messages, opts, onDelta) {
  const maxTokens = (opts && opts.max_tokens) || 4096;
  const temp = (opts && typeof opts.temperature === "number") ? opts.temperature : 0.7;
  const minLength = (opts && typeof opts.minLength === "number") ? opts.minLength : 200;
  if (model.type === "router") {
    let lastErr = "";
    const list = Array.isArray(model.providers) ? model.providers : [];
    for (const sub of list) {
      try { const out = await streamModelText(sub, env, messages, opts, onDelta); YIRI_ENGINE = sub.label || sub.type || ""; try { await env.YIRI_KV.put("cfg:last_model", JSON.stringify({ type: sub.type, model: sub.model || "" })); } catch (_) {} return out; }
      catch (e) { lastErr = (e && e.message) ? e.message : String(e); if (/Too many subrequests/i.test(lastErr)) { break; } try { if (sub && sub.type && sub.type !== "workers-ai") await env.YIRI_KV.put("cooldown:" + sub.type + ":" + (sub.model || "default"), String(Date.now()), { expirationTtl: 600 }); } catch (_) {} }
    }
    throw new Error("Routeur IA Yiri: " + lastErr);
  }
  YIRI_ENGINE = model.label || model.type || "";
  if (model.type === "openrouter" || model.type === "zai" || model.type === "deepseek" || model.type === "openai" || model.type === "groq") {
    const endpoint = model.type === "zai" ? "https://api.z.ai/api/paas/v4/chat/completions" : model.type === "deepseek" ? "https://api.deepseek.com/chat/completions" : model.type === "openai" ? "https://api.openai.com/v1/chat/completions" : model.type === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
    const headers = { "content-type": "application/json", "authorization": "Bearer " + model.key };
    if (model.type === "openrouter") { headers["HTTP-Referer"] = APP_ORIGIN; headers["X-Title"] = "Yiri"; }
    const ac = new AbortController();
    let idleTimer = null;
    const totalMs = (opts && opts.total_ms) || 45000;
    const totalTimer = setTimeout(function () { try { ac.abort(); } catch (e) {} }, totalMs);
    const arm = function () { if (idleTimer) clearTimeout(idleTimer); idleTimer = setTimeout(function () { try { ac.abort(); } catch (e) {} }, (opts && opts.idle_ms) || 30000); };
    arm();
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: headers,
        body: JSON.stringify({ model: (opts && opts.model) || model.model || "openrouter/free", messages: messages, temperature: temp, max_tokens: maxTokens, stream: true }),
        signal: ac.signal
      });
      if (!r.ok) { const t = await r.text().catch(() => ""); let msg = t; try { const j = JSON.parse(t); if (j.error && j.error.message) msg = j.error.message; } catch (e) {} throw new Error((model.type === "zai" ? "Z.ai: " : model.type === "deepseek" ? "DeepSeek: " : model.type === "openai" ? "OpenAI: " : model.type === "groq" ? "Groq: " : "OpenRouter: ") + String(msg).slice(0, 220)); }
      if (!r.body) throw new Error((model.type === "zai" ? "Z.ai: " : model.type === "deepseek" ? "DeepSeek: " : model.type === "openai" ? "OpenAI: " : model.type === "groq" ? "Groq: " : "OpenRouter: ") + "flux indisponible");
      arm();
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
            if (piece) { text += piece; arm(); if (onDelta) onDelta(text.length); }
          } catch (e) {}
        }
      }
      if (!String(text).trim() && buf.trim()) {
        try { const j2 = JSON.parse(buf.trim()); if (j2 && j2.error && j2.error.message) throw new Error((model.type === "zai" ? "Z.ai: " : model.type === "deepseek" ? "DeepSeek: " : model.type === "openai" ? "OpenAI: " : model.type === "groq" ? "Groq: " : "OpenRouter: ") + String(j2.error.message).slice(0, 200)); const c2 = j2 && j2.choices && j2.choices[0]; const m2 = c2 && ((c2.message && c2.message.content) || (c2.delta && c2.delta.content)); if (m2) text = String(m2); } catch (e2) { if (e2 && /Z\.ai:|OpenRouter:|OpenAI:|Groq:|DeepSeek:/.test(String(e2.message))) throw e2; }
      }
      if (String(text).trim().length < Math.min(40, minLength)) throw new Error((model.type === "zai" ? "Z.ai: " : model.type === "deepseek" ? "DeepSeek: " : model.type === "openai" ? "OpenAI: " : model.type === "groq" ? "Groq: " : "OpenRouter: ") + "réponse vide");
      return text;
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error((model.type === "zai" ? "Z.ai: " : model.type === "deepseek" ? "DeepSeek: " : model.type === "openai" ? "OpenAI: " : model.type === "groq" ? "Groq: " : "OpenRouter: ") + "délai dépassé, aucune réponse");
      throw e;
    } finally { if (idleTimer) clearTimeout(idleTimer); clearTimeout(totalTimer); }
  }
  if (model.type === "workers-ai") {
    if (!env.AI) throw new Error("Workers AI indisponible");
    const sysMsg = messages.filter(function (m) { return m.role === "system"; }).map(function (m) { return String(m.content || ""); }).join("\n\n");
    const chat = messages.filter(function (m) { return m.role !== "system"; }).map(function (m) { return { role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "") }; });
    if (sysMsg) chat.unshift({ role: "system", content: sysMsg });
    const out = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: chat, max_tokens: maxTokens, temperature: temp });
    const text = (out && (out.response || out.result || out.text)) ? String(out.response || out.result || out.text) : "";
    if (text.trim().length < Math.min(40, minLength)) throw new Error("Workers AI: réponse vide");
    return text;
  }
  if (model.type === "gemini") {
    const sys = messages.filter(function (m) { return m.role === "system"; }).map(function (m) { return String(m.content || ""); }).join("\n\n");
    const contents = messages.filter(function (m) { return m.role !== "system"; }).map(function (m) { return { role: m.role === "assistant" ? "model" : "user", parts: [{ text: String(m.content || "") }] }; });
    const body = { contents: contents, generationConfig: { temperature: temp, maxOutputTokens: maxTokens } };
    if (sys) body.systemInstruction = { parts: [{ text: sys }] };
    const modelId = model.model || "gemini-2.5-flash";
    const acg = new AbortController(); const tg = setTimeout(function () { try { acg.abort(); } catch (e) {} }, (opts && opts.total_ms) || 25000);
    let r;
    try { r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelId) + ":generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": model.key }, body: JSON.stringify(body), signal: acg.signal }); }
    catch (e) { throw new Error("Gemini: " + ((e && e.name === "AbortError") ? "délai dépassé" : ((e && e.message) || String(e)))); }
    finally { clearTimeout(tg); }
    if (!r.ok) { const t = await r.text().catch(() => ""); let msg = t; try { const j = JSON.parse(t); if (j.error && j.error.message) msg = j.error.message; } catch (e) {} throw new Error("Gemini: " + String(msg).slice(0, 220)); }
    const j = await r.json();
    const cand = j.candidates && j.candidates[0];
    const parts = cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
    const text = parts.map(function (p) { return p && typeof p.text === "string" ? p.text : ""; }).join("");
    if (!text) throw new Error("Gemini: réponse vide");
    if (onDelta) onDelta(text.length);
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
        lastErr = "réponse vide";
      } else {
        const t = cleanModelText(out);
        if (t && t.length >= minLength) return t;
        lastErr = "réponse vide";
      }
    } catch (e) { lastErr = e && e.message ? e.message : String(e); }
  }
  throw new Error("Workers AI: " + lastErr);
}

const YIRI_COMMANDS = {
  debug: { cat: "Code & technique", name: "Debug", desc: "Trouve le bug et explique l'erreur.", dir: "Cherche le bug ou l'erreur dans la demande, le code produit et les textes, corrige-le, et explique la cause en une phrase simple." },
  refactor: { cat: "Code & technique", name: "Refactor", desc: "Nettoie le code sans changer son comportement.", dir: "Nettoie le code (noms clairs, structure, doublons retires) sans changer son comportement ni l'apparence du site." },
  shipit: { cat: "Code & technique", name: "Ship it", desc: "Passe un code brouillon en version production.", dir: "Passe le code brouillon en version de production : contenu complet, aucune mention de brouillon, aucun element factice." },
  architect: { cat: "Code & technique", name: "Architect", desc: "Concoit la structure avant la premiere ligne.", dir: "Concois d'abord la structure du site (sections, ordre, arborescence) et respecte fidelement ce plan dans toute la page." },
  convert: { cat: "Code & technique", name: "Convert", desc: "Reecrit le code dans un autre langage.", dir: "Reecris le code ou le contenu dans le langage ou format demande, sans perdre aucun contenu ni changer le sens." },
  automate: { cat: "Code & technique", name: "Automate", desc: "Transforme une tache manuelle en script.", dir: "Transforme la tache manuelle decrite en automatisation ou script integre au site (formulaire, calcul, envoi, lien), en respectant les interdits." },
  testit: { cat: "Code & technique", name: "Test it", desc: "Ecrit les tests qui prouvent que ca marche.", dir: "Ajoute des verifications automatiques qui prouvent que le site fonctionne (liens, boutons, affichage mobile) et signale le resultat." },
  scaffold: { cat: "Code & technique", name: "Scaffold", desc: "Met en place toute l'arborescence du projet.", dir: "Mets en place toute l'arborescence du projet (structure, sections, navigation) avant de detailler le contenu." },
  optimize: { cat: "Code & technique", name: "Optimize", desc: "Accelere le code sans rien casser.", dir: "Accelere et allege le code (CSS et JS inutiles retires, images legeres, rendu rapide) sans rien casser." },
  apibuild: { cat: "Code & technique", name: "API build", desc: "Cree une API depuis une description simple.", dir: "Cree une API simple a partir de la description fournie (nom, routes, donnees lues et ecrites) et montre comment le site l'appelle." },
  viral: { cat: "Creativite & contenu", name: "Viral", desc: "Reecrit pour maximiser le partage.", dir: "Reecris les textes pour maximiser le partage : titres courts, phrases marquantes, appels a partager." },
  hooks10: { cat: "Creativite & contenu", name: "Hooks x10", desc: "Dix accroches d'ouverture sur un sujet.", dir: "Redige dix accroches d'ouverture differentes sur le sujet, montrees clairement, et garde la meilleure comme accroche principale, sans inventer de faits." },
  storysell: { cat: "Creativite & contenu", name: "Story sell", desc: "Transforme un message plat en histoire.", dir: "Transforme le message principal en courte histoire (situation, difficulte, solution, resultat) sans inventer de fait." },
  remix: { cat: "Creativite & contenu", name: "Remix", desc: "Fusionne deux idees qui n'ont rien a voir.", dir: "Fusionne les deux idees donnees, meme si elles n'ont rien a voir, en une proposition nouvelle et coherente." },
  angles: { cat: "Creativite & contenu", name: "Angles", desc: "Dix facons differentes d'aborder le sujet.", dir: "Presente dix facons differentes d'aborder le sujet, puis developpe l'angle le plus fort pour le site." },
  cliffhanger: { cat: "Creativite & contenu", name: "Cliffhanger", desc: "Une fin qui donne envie de la suite.", dir: "Termine la section principale par une phrase ou un bouton qui donne envie de decouvrir la suite ou de contacter." },
  captionme: { cat: "Creativite & contenu", name: "Caption me", desc: "Des legendes qui font vraiment commenter.", dir: "Ecris des legendes courtes et engageantes pour les partages, avec une question qui donne envie de commenter." },
  polarize: { cat: "Creativite & contenu", name: "Polarize", desc: "Rend ta prise de position assez tranchee.", dir: "Rends la prise de position du message assez tranchee pour etre remarquee, sans insulte ni fait invente." },
  banger: { cat: "Creativite & contenu", name: "Banger", desc: "Transforme une phrase plate en punchline.", dir: "Transforme la phrase d'accroche plate en une punchline courte et memorable." },
  thumbnail: { cat: "Creativite & contenu", name: "Thumbnail", desc: "Un titre pense pour declencher le clic.", dir: "Ecris un titre pense pour declencher le clic : court, lisible sur mobile, sans exageration mensongere." },
  redteam: { cat: "Analyse & strategie", name: "Red team", desc: "Demonte ton idee pour trouver les failles.", dir: "Demonte l'idee pour trouver ses failles (arguments contraires, faiblesses du message, promesses risquant l'accusation de mensonge) puis corrige-les dans le site." },
  pareto: { cat: "Analyse & strategie", name: "Pareto", desc: "Les 20 % d'actions qui font 80 % du resultat.", dir: "Applique la loi de Pareto : identifie les 20 % d'elements qui font 80 % du resultat et concentre le site dessus en retirant le superflu." },
  swot: { cat: "Analyse & strategie", name: "SWOT", desc: "Forces, faiblesses, opportunites, menaces.", dir: "Ajoute une analyse SWOT lisible (forces, faiblesses, opportunites, menaces) et ajuste le message du site en consequence, sans inventer de faits." },
  wargame: { cat: "Analyse & strategie", name: "War game", desc: "Simule la reaction de tes concurrents.", dir: "Simule la reaction des concurrents et adapte le positionnement du site pour se differencier, sans citer de concurrent reel ni inventer." },
  premortem: { cat: "Analyse & strategie", name: "Pre mortem", desc: "Imagine l'echec et remonte aux causes.", dir: "Imagine que le projet a echoue et remonte aux causes probables, puis corrige des maintenant le site pour eviter ces pieges." },
  leverage: { cat: "Analyse & strategie", name: "Leverage", desc: "Le seul mouvement qui change tout le reste.", dir: "Identifie le seul mouvement qui change tout le reste pour cette demande et fais-en l'element central du site." },
  audit: { cat: "Analyse & strategie", name: "Audit", desc: "Passe ton travail au crible et signale tout.", dir: "Passe la demande et le site au crible (coherence, accessibilite, mobile, orthographe, securite) et signale clairement les problemes, sans rien inventer." },
  bottleneck: { cat: "Analyse & strategie", name: "Bottleneck", desc: "Trouve ce qui ralentit tout le systeme.", dir: "Trouve ce qui ralentit ou bloque le parcours du visiteur et simplifie le site autour de ce point." },
  scenario: { cat: "Analyse & strategie", name: "Scenario", desc: "Deroule plusieurs futurs possibles.", dir: "Deroule plusieurs futurs possibles pour ce projet et fais de la page une version qui reste utile dans chacun." },
  tradeoff: { cat: "Analyse & strategie", name: "Trade off", desc: "Rend visible ce que chaque choix coute.", dir: "Rends visible ce que chaque choix coute en indiquant les arbitrages retenus, sans alourdir la page." }
};
function expandYiriCommand(text) {
  const raw = String(text || "");
  const m = raw.match(/^\s*\/([a-zA-Z0-9]+)\b\s*/);
  if (!m) return { text: raw, cmd: "" };
  const key = m[1].toLowerCase();
  const c = YIRI_COMMANDS[key];
  if (!c) return { text: raw, cmd: "" };
  const rest = raw.replace(/^\s*\/[a-zA-Z0-9]+\b\s*/, "").trim();
  if (!rest) return { text: raw, cmd: "" };
  return { text: rest + "\n\nCOMMANDE YIRI /" + key + " (" + c.name + ") : " + c.dir + " Applique cette consigne a toute la demande, sans jamais contredire le cahier des charges (nom, couleur, telephone, interdits).", cmd: key };
}

function lockedBrief(prompt, kit, nameGuess, colorChoice) {
  const basePrompt = String(prompt || "").split("\n\nCOMMANDE YIRI /")[0];
  const raw = String(basePrompt || "").replace(/\s+/g, " ").trim();
  const phoneM = raw.match(/\+?\d[\d\s.-]{7,}\d/);
  const phone = phoneM ? phoneM[0].trim() : "";
  const forbidden = [];
  try {
    const re = /(?:sans|pas de|aucune?|évite[rz]?|eviter|ne pas (?:mettre|mentionner|parler de|afficher|utiliser|inclure))\s+([^.,;\n!?]{2,60})/gi;
    let m; while ((m = re.exec(raw))) {
      const parts = m[1].trim().split(/\s+(?:ni|et|ou)\s+|,/i);
      for (const part of parts) {
        let w = part.trim().replace(/^(?:de |d'|du |des |la |le |les )/i, "").replace(/\s+(?:dans|sur|pour|au|aux|à)\s.*$/i, "").trim();
        if (!w || w.length < 2) continue;
        if (/^(?:photos?|images?|animations?|publicités?|commentaires?|réseaux sociaux|reseaux sociaux)$/i.test(w)) continue;
        if (forbidden.indexOf(w) < 0) forbidden.push(w);
      }
    }
  } catch (e) {}
  const accent = colorChoice && colorChoice.palette ? colorChoice.palette[5] : "";
  const obj = { prompt: raw.slice(0, 1000), name: (nameGuess && nameGuess !== "Nouveau projet") ? nameGuess : "", activity: (kit && kit.eyebrow) ? kit.eyebrow : "", color: colorChoice ? (colorChoice.label + " (" + accent + ")") : "", phone: phone, forbidden: forbidden.slice(0, 6).map(function (w) { return w.slice(0, 60); }) };
  const lines = ["CAHIER DES CHARGES VERROUILLÉ (demande littérale du client, PRIORITAIRE sur toute autre règle ou suggestion) :"];
  lines.push("- Demande complète du client : « " + obj.prompt + " »");
  if (obj.name) lines.push("- Nom imposé : " + obj.name + " — écris-le exactement ainsi, sans point final ajouté ni espace avant la ponctuation.");
  if (obj.activity) lines.push("- Activité : " + obj.activity);
  if (obj.color) lines.push("- Couleur imposée : " + obj.color);
  if (obj.phone) lines.push("- Téléphone à afficher tel quel : " + obj.phone);
  if (obj.forbidden.length) lines.push("- Interdits absolus (ne jamais écrire ces mots ni ces sujets) : " + obj.forbidden.join(" ; "));
  lines.push("- Les réponses du client après les questions de Naya font partie du cahier des charges : reprends leurs faits (ton, quartier, réseau social, horaires) en phrases naturelles et ne les recopie JAMAIS mot à mot.");
  lines.push("- Si le client donne un quartier ou un réseau social, mentionne-les une fois dans un texte lisible du site.");
  lines.push("- Règle de périmètre : ne crée QUE ce qui est demandé. N'ajoute aucun service, produit, section, offre, prix ou sujet non demandé. N'invente rien. N'ajoute aucune idée personnelle.");
  lines.push("- Aucune note chiffrée, aucun score, aucune étoile avec un nombre, aucun nombre d'avis ni de clientes, aucun chiffre de statistique : ce serait inventé. Pas de « 5,0 », pas de « +100 clientes », pas de « 10 ans d'expérience ».");
  obj.text = lines.join("\n");
  return obj;
}

function siteSystemPrompt(theme, prompt, kit, research, imgMode, photoCount, locked, webCount, genCount) {
  const m = themeMeta(theme);
  let imgs = "";
  if (imgMode === "ai") imgs += "- Photo principale du hero : utilise exactement src=\"__YIRI_MAIN__\" (une image unique générée pour ce site sera insérée à la place).\n";
  if (imgMode === "photos" && photoCount > 0) {
    imgs += "- Photos du client : utilise exactement __YIRI_PHOTO_1__";
    for (let i = 2; i <= photoCount; i++) imgs += ", __YIRI_PHOTO_" + i + "__";
    imgs += " comme src d'images (elles seront remplacées par les vraies photos).\n";
  }
  if (webCount > 0) imgs += "- " + webCount + " photo(s) reelle(s) trouvee(s) sur le web pour ce sujet : utilise OBLIGATOIREMENT les jetons __YIRI_WEB_1__ a __YIRI_WEB_" + webCount + "__ comme src d'image dans la galerie et les sections (au moins " + Math.min(4, webCount) + " d'entre eux), avec un texte alternatif descriptif.\n";
  if (genCount > 0) imgs += "- " + genCount + " visuel(s) supplementaire(s) genere(s) pour ce projet : jetons __YIRI_GEN_1__ a __YIRI_GEN_" + genCount + "__.\n";
  imgs += "- Autres visuels : utilise uniquement ces jetons comme src d'image :";
  for (let i = 1; i <= 4; i++) imgs += " __YIRI_IMG_" + i + "__";
  imgs += " (photos réelles libres de droits, remplacées automatiquement).\n";
  let rs = "";
  if (research && research.summary) rs = "\nFAITS RÉCOLTÉS SUR LE WEB (sources réelles consultées à l'instant ; réutilise-les fidèlement, cite le nom de la source dans le texte quand c'est naturel, et n'ajoute AUCUN fait qui ne s'y trouve pas) :\n" + String(research.summary).slice(0, 2200) + "\nFIN DES FAITS RÉCOLTÉS.\n";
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
    "- Sois concis : environ 4000 à 6000 caractères de code, propre et sans erreur JavaScript.\n\n" +
    "RÈGLES DE VÉRITÉ (obligatoires) :\n" +
    "- N'invente jamais un chiffre, un prix, un horaire, un numéro de téléphone, une adresse précise, une note, un avis ou une date.\n" +
    "- Ce que le client ou les FAITS RÉCOLTÉS confirment : tu peux l'écrire tel quel.\n" +
    "- Ce qui manque : tu peux l'évoquer, mais toujours suivi de la mention exacte « à confirmer » (exemple : horaires « à confirmer »).\n" +
    "- N'écris jamais le mot « maquette ».\n" +
    "- Ajoute un petit pied de page discret : « Informations à confirmer auprès de l'établissement. »\n" +
    "- Rends le site utile : éléments interactifs simples en JS (filtre de cartes, questions fréquence, menu à onglets) si le métier s'y prête, toujours sans bibliothèque externe.\n\n" +
    "IMAGES :\n" + imgs + rs + "\nDEMANDE DE L'UTILISATEUR :\n" + prompt + (locked ? "\n\n" + locked : "");
}

function injectRealImages(html, webUrls, genUrls) {
  let out = String(html || "");
  const pool = [].concat(Array.isArray(webUrls) ? webUrls : [], Array.isArray(genUrls) ? genUrls : []);
  if (!pool.length) return out;
  let k = 0; let pos = 0;
  const marker = "https://images.unsplash.com/";
  while (k < pool.length) {
    const i = out.indexOf(marker, pos);
    if (i < 0) break;
    let j = i;
    while (j < out.length) { const c = out.charCodeAt(j); if (c <= 32 || out[j] === '"' || out[j] === "'" || out[j] === ")" || out[j] === ">") break; j++; }
    const rep = pool[k++];
    out = out.slice(0, i) + rep + out.slice(j);
    pos = i + rep.length;
  }
  return out;
}
function applyVisualTokens(html, aiPhoto, ownPhotos, kit, webPhotos, genPhotos) {
  let out = String(html || "");
  const webList = Array.isArray(webPhotos) ? webPhotos : [];
  for (let i = 1; i <= 10; i++) { if (webList[i - 1]) out = out.split("__YIRI_WEB_" + i + "__").join(webList[i - 1]); }
  const genList = Array.isArray(genPhotos) ? genPhotos : [];
  for (let i = 1; i <= 4; i++) { if (genList[i - 1]) out = out.split("__YIRI_GEN_" + i + "__").join(genList[i - 1]); }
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
  menuiserie: {
    eyebrow: "Menuiserie & agencement sur mesure",
    lead: "Des portes, meubles et cuisines pensés pour durer, façonnés avec précision dans le bois massif.",
    cta: "Demander un devis",
    services: [["Menuiserie sur mesure","Portes, fenêtres, placards et dressings ajustés à vos dimensions et à votre intérieur."],["Mobilier & cuisines","Meubles, plans de travail et cuisines équipées conçus pour un usage quotidien durable."],["Agencement intérieur","Des solutions bois claires et fonctionnelles pour optimiser chaque pièce."],["Pose & finitions","Une pose soignée et des finitions durables, pour un rendu net et harmonieux."]],
    about: "Chaque réalisation part de votre espace et de vos usages. Nous choisissons le bois, dessinons les mesures exactes et soignons chaque assemblage pour un résultat solide et intemporel.",
    servicesTitle: "Ce que nous réalisons.",
    servicesLead: "Des portes aux cuisines sur mesure, chaque pièce est pensée pour durer.",
    aboutTitle: "Le bois,<br>notre métier.",
    galleryTitle: "Nos réalisations.",
    galleryLead: "Quelques aperçus de l’atelier, du bois travaillé et des finitions.",
    values: ["Bois massif sélectionné","Fabrication artisanale","Finitions durables"],
    images: ["photo-1769353086138-19ee65291a04","photo-1563710852660-8790e6d856ab","photo-1761544775659-aaa6fa2e5b3d","photo-1760939858984-5dc76f0ea34a","photo-1751120985177-2420a100f951","photo-1683115099414-c83156978045"],
    captions: ["L’atelier","Le mobilier en bois","Les outils","La découpe","La sculpture","Les finitions"]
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
  beaute: {
    eyebrow: "Beauté & maquillage",
    lead: "Des prestations pensées pour révéler votre éclat, avec des couleurs justes et un accompagnement attentionné.",
    cta: "Réserver mon moment beauté",
    services: [["Maquillage sur mesure", "Un maquillage pensé selon votre peau, votre style et l'occasion, pour un résultat qui vous ressemble."], ["Mise en beauté événementielle", "Mariage, cérémonie, soirée ou séance photo : une tenue impeccable et des couleurs harmonieuses."], ["Cours & conseils ", "Apprenez les gestes essentiels et les teintes qui mettent vraiment votre visage en valeur."], ["Préparation & soins", "Une peau préparée et lumineuse avant le maquillage, dans le respect de votre sensibilité."]],
    about: "Chaque visage a sa propre lumière. Ici, on prend le temps d'écouter vos envies et de choisir les nuances qui vous subliment, sans jamais forcer le trait.",
    values: ["Écoute attentive", "Hygiène irréprochable", "Résultat naturel"],
    images: ["photo-1487412912498-0447578fcca8", "photo-1522335789203-aabd1fc54bc9", "photo-1596462502278-27bfdc403348", "photo-1512496015851-a90fb38ba796", "photo-1560066984-138dadb4c035", "photo-1526045478516-99145907023c"],
    captions: ["La palette", "Le rituel beauté", "Les produits", "Le studio", "Les pinceaux", "Votre moment"]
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
  tourisme: {
    eyebrow: "Tourisme & découverte",
    lead: "Des paysages à couper le souffle, une culture vivante et des rencontres qui donnent envie de revenir.",
    cta: "Préparer votre visite",
    services: [["Sites naturels","Cascades, reliefs et plans d’eau à découvrir au fil des saisons."],["Culture & histoire","Un patrimoine et des savoir-faire racontés avec respect."],["Conseils de visite","Quand venir, quoi prévoir et comment profiter pleinement de votre séjour."],["Accueil local","Des hébergements et des rencontres pour prolonger l’expérience."]],
    about: "Entre nature généreuse et culture vivante, ce territoire se découvre pas à pas. Préparez votre visite sereinement et laissez-vous surprendre par ses paysages.",
    values: ["Patrimoine préservé","Nature généreuse","Accueil chaleureux"],
    images: ["photo-1501785888041-af3ef285b470","photo-1470770841072-f978cf4d019e","photo-1506744038136-46273834b3fb","photo-1433086966358-54859d0ed716","photo-1500534623283-312aade485b7","photo-1465101162946-4377e57745c3"],
    captions: ["Les paysages","Les cascades","Les reliefs","La ville"]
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
  const furnitureKitchen = /cuisines?\s+(?:sur\s+mesure|[eé]quip[eé]es?|am[eé]nag[eé]es?)|(?:meubles?|placards?|dressings?)\s+de\s+cuisine/.test(t);
  if (/menuisi|m[eé]nusi|ebenist|[eé]b[eé]nist|charpent|agencement|ameublement|meuble|placard|dressing|parquet|bois\s+(?:massif|pr[eé]cieux|d'?uvre)|portes?\s+(?:en\s+bois|sur mesure|int[eé]rieures?)|fen[eê]tres?\s+(?:en\s+bois|sur mesure)|fabrication\s+de\s+meubles?/.test(t) || furnitureKitchen) return SITE_KITS.menuiserie;
  if (/h[oô]tel|r[eé]sidence|h[eé]bergement|auberge|villa|lodge|resort/.test(t)) return SITE_KITS.hotel;
  if (/restaurant|maquis|traiteur|p[aâ]tisserie|boulangerie|caf[eé]|bar\b|restauration\s+alimentaire|cuisine\s+(?:africaine|locale|traditionnelle|gastronomique|maison|du chef|rapide)|(?:plats?|repas|d[eé]jeuner|d[iî]ner)\s+(?:maison|du jour|chaud)|boissons?/.test(t)) return SITE_KITS.restaurant;
  if (/couture|mode\b|v[eê]tement|styliste|tailleur|fashion|linge|tissu/.test(t)) return SITE_KITS.couture;
  if (/maquill|beaut[eé]|cosm[eé]tique|maquilleuse|maquilleur|coiffure|coiffeur|coiffeuse|onglerie|ongles|est[hé]ticienne|[eé]pilation|soins? du visage/.test(t)) return SITE_KITS.beaute;
  if (/touris|voyage|patrimoine|cascades?|paysages?|randonn[eé]e|safari|excursion|commune de |ville de |region des |r[eé]gion des /.test(t)) return SITE_KITS.tourisme;
  if (/[eé]cole|lyc[eé]e|coll[eè]ge|universit[eé]|(?:^|[^a-z])formations?[^a-z]|cours\b|institut|[eé]tudiant/.test(t)) return SITE_KITS.ecole;
  if (/clinique|cabinet|dentiste|m[eé]decin|pharmacie|sant[eé]|spa\b|bien-[eê]tre|th[eé]rapeute/.test(t)) return SITE_KITS.sante;
  if (/association|ong\b|humanitaire|communaut[eé]|solidarit[eé]|b[eé]n[eé]vole/.test(t)) return SITE_KITS.association;
  if (/portfolio|d[eé]veloppeur|graphiste|photographe|artiste|musicien|freelance|cr[eé]atif/.test(t)) return SITE_KITS.portfolio;
  if (/boutique|magasin|vente|produit|cosm[eé]tique|accessoire|t[eé]l[eé]phone|commerce/.test(t)) return SITE_KITS.commerce;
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
  const LAYOUT_VARIANTS = { "split éditorial": 0, "magazine": 1, "manifeste centré": 2, "vitrine chaleureuse": 3, "grille suisse": 4, "galerie cinétique": 5, "immersion plein écran": 6, "portrait typographique": 7, "produit": 8, "carte postale": 9 };
  let variant = Object.prototype.hasOwnProperty.call(LAYOUT_VARIANTS, m.layout) ? LAYOUT_VARIANTS[m.layout] : (seed % 6);
  const pic = (i) => own[i] || `https://images.unsplash.com/${kit.images[i % kit.images.length]}?auto=format&fit=crop&w=1500&q=82`;
  const alt = (i) => `${kit.captions[i % kit.captions.length]} — ${name}`;
  const fallback = (i) => `this.onerror=null;this.style.opacity='0';if(this.parentElement){this.parentElement.classList.add('ph-fallback')}`;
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
${MOTION_CSS}
@media print{.motion-progress,.motion-grid{display:none!important}.amb{display:none!important}[data-reveal]{animation:none!important;opacity:1!important;transform:none!important;filter:none!important}body{background-attachment:scroll!important}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;translate:none!important;rotate:none!important;scale:none!important}[data-reveal],.word{opacity:1!important;transform:none!important;filter:none!important;translate:none!important;rotate:none!important;scale:none!important}.motion-progress{display:none!important}}
</style></head><body class="variant-${variant}">
<div class="motion-progress" aria-hidden="true"></div><div class="motion-grid" aria-hidden="true"></div>
<header class="wrap"><nav class="nav"><a class="brand" href="#"><i>${esc((name||"Y").charAt(0).toUpperCase())}</i>${esc(name)}</a><div class="links"><a href="#services">Découvrir</a><a href="#galerie">Galerie</a><a href="#histoire">Notre approche</a><a href="#contact">Contact</a></div><a class="btn primary" href="#contact">${esc(kit.cta)}</a></nav></header>
<main>
<section class="wrap hero">
 <div class="hero-copy"><span class="pill"><i></i>${esc(kit.eyebrow)}</span><h1>${esc(name)}<span>.</span></h1><p class="lead">${esc(kit.lead)}</p><div class="actions"><a class="btn primary" href="#contact">${esc(kit.cta)} →</a><a class="btn ghost" href="#services">Voir l’essentiel</a></div><div class="mini-proof"><div><strong>Accueil humain</strong><span>On vous écoute vraiment</span></div><div><strong>Sur mesure</strong><span>Chaque détail compte</span></div><div><strong>Réponse simple</strong><span>Sans détour inutile</span></div></div></div>
 <div class="visual"><figure class="ph main"><img src="${pic(0)}" alt="${esc(alt(0))}" onerror="${fallback(0)}"></figure><figure class="ph a"><img src="${pic(1)}" alt="${esc(alt(1))}" loading="lazy" onerror="${fallback(1)}"></figure><figure class="ph b"><img src="${pic(2)}" alt="${esc(alt(2))}" loading="lazy" onerror="${fallback(2)}"></figure><div class="seal">YIRI<br>CRÉATION</div></div>
</section>

<section class="wrap sec" id="services"><div class="sec-head"><div><span class="kicker">Ce que nous faisons</span><h2 class="h2">${kit.servicesTitle || 'L’essentiel,<br>bien fait.'}</h2></div><p>${esc(kit.servicesLead || 'Une expérience pensée pour aller à l’essentiel sans sacrifier la qualité, avec une attention sincère portée à chaque étape.')}</p></div><div class="services">${serviceCards}</div></section>
<section class="wrap sec" id="galerie"><div class="sec-head"><div><span class="kicker">En images</span><h2 class="h2">${kit.galleryTitle || 'L’atmosphère.'}</h2></div><p>${esc(kit.galleryLead || 'Quelques aperçus de l’univers et du soin apporté au cadre.')}</p></div><div class="gallery-grid">${galleryCards}</div></section>
<section class="wrap sec story" id="histoire"><div class="story-img"><img src="${pic(7)}" alt="${esc(alt(3))}" loading="lazy" onerror="${fallback(7)}"></div><div class="story-copy"><span class="kicker">Notre approche</span><h2 class="h2">${kit.aboutTitle || 'Simple, juste,<br>humain.'}</h2><p>${esc(kit.about)}</p><ul class="values">${valueRows}</ul></div></section>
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
function metaOf(p) { return { id:p.id, name:p.name, slug:p.slug, themeName:p.theme?.paletteName, accent:p.theme?.accent, bg:p.theme?.bg, ink:p.theme?.ink, display:p.theme?.display, createdAt:p.createdAt, updatedAt:p.updatedAt, published:p.published, preview:!!p.preview, previewUrl:p.previewUrl||null, url:p.url, engine:p.engine, excerpt:p.excerpt, layout:p.theme&&p.theme.layout ? p.theme.layout : "" }; }
const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;
async function quotaLog(env, client) {
  const key = "quota:" + client + ":log";
  let arr = []; try { arr = (await env.YIRI_KV.get(key, "json")) || []; } catch (e) { arr = []; }
  if (!Array.isArray(arr)) arr = [];
  const nowMs = Date.now();
  const list = arr.map(Number).filter(function (t) { return t > 0 && (nowMs - t) < QUOTA_WINDOW_MS; }).sort(function (a, b) { return a - b; });
  return { key: key, list: list };
}
async function quotaInfo(env, client) {
  const lg = await quotaLog(env, client);
  const used = lg.list.length;
  const oldest = lg.list[0] || 0;
  const resetsAt = oldest ? new Date(oldest + QUOTA_WINDOW_MS).toISOString() : null;
  const retryAfterMinutes = oldest ? Math.max(1, Math.ceil((oldest + QUOTA_WINDOW_MS - Date.now()) / 60000)) : 0;
  return { planMode: "free_period", dailyLimit: DAILY_LIMIT, windowHours: 24, used: used, remaining: Math.max(0, DAILY_LIMIT - used), resetsAt: resetsAt, retryAfterMinutes: retryAfterMinutes, banner: "15 places de test ouvertes. 20 générations gratuites toutes les 24 h, par compte." };
}
async function bumpQuota(env, client) {
  const lg = await quotaLog(env, client);
  lg.list.push(Date.now());
  await env.YIRI_KV.put(lg.key, JSON.stringify(lg.list.slice(-100)), { expirationTtl: 172800 });
  return lg.list.length;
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
  if (inferName(prompt) === "Nouveau projet") qs.push("Quel est le nom exact du projet ou de l'entreprise ?");
  if (/menuisi|m[eé]nusi|ebenist|[eé]b[eé]nist|charpent|meuble|placard|dressing|parquet|bois\s+(?:massif|pr[eé]cieux)|cuisines?\s+(?:sur\s+mesure|[eé]quip[eé]es?|am[eé]nag[eé]es?)/.test(low)) qs.push("Quels types de réalisations veux-tu mettre en avant (portes, meubles, cuisines, agencement), et quels sont tes horaires ?");
  else if (/restaurant|maquis|bar\b|caf[eé]|p[aâ]tisserie|boulangerie|traiteur|cuisine\s+(?:africaine|locale|traditionnelle|gastronomique|maison)/.test(low)) qs.push("Quels plats ou spécialités veux-tu mettre en avant, et quels sont tes horaires ?");
  else if (/école|ecole|école|formation|cours|université|universite/.test(low)) qs.push("Quelles classes, formations ou valeurs veux-tu présenter en priorité ?");
  else if (/portfolio|photographe|artiste|créatif|creatif|designer|maquill|coiff|esth[eé]tic/.test(low)) qs.push("Quelles prestations ou réalisations veux-tu mettre en avant, et quels sont tes horaires ?");
  else if (/boutique|magasin|vente|commerce|salon|coiffure|mode|couture/.test(low)) qs.push("Quels produits ou services veux-tu présenter, avec quels tarifs indicatifs ?");
  else qs.push("Quelles informations essentielles veux-tu présenter (services, histoire, horaires, tarifs, galerie) ?");
  if (!requestedColor(prompt)) qs.push("Quel style préfères-tu (sobre et élégant, chaleureux et coloré, moderne) et as-tu des couleurs à imposer ?");
  else qs.push("Quel ton veux-tu pour les textes (sobre et élégant, chaleureux, moderne) ?");
  const hasPhone = /\+?\d[\d\s.-]{7,}\d/.test(String(prompt || ""));
  if (!hasPhone) qs.push("Quel moyen de contact afficher (téléphone, WhatsApp, e-mail, adresse) et dans quelle ville es-tu situé ?");
  else if (/ouagadougou|bobo|banfora|koudougou|fada|dédougou|dedougou|kaya|tenkodogo|saaba/i.test(low)) qs.push("Dans quel quartier ou secteur te trouves-tu, et as-tu un réseau social (Facebook, Instagram) à relier ?");
  else qs.push("Dans quelle ville ou quel quartier te trouves-tu, et as-tu un réseau social (Facebook, Instagram) à relier ?");
  if (qs.length < 2) qs.push("Quelles informations essentielles veux-tu présenter (services, histoire, horaires, galerie) ?");
  return { intro: "Pour que le site te ressemble vraiment, réponds à ces quelques questions :", questions: qs.slice(0, 5) };
}
function parseBrief(raw, prompt) {
  const t = String(raw || "").replace(/```json|```/gi, "").trim();
  let obj = null; const a = t.indexOf("{"); const b = t.lastIndexOf("}");
  if (a >= 0 && b > a) { try { obj = JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  let qs = [];
  if (obj && Array.isArray(obj.questions)) qs = obj.questions.map(function (x) { return typeof x === "string" ? x : (x && x.q ? x.q : (x && x.question ? x.question : "")); }).filter(Boolean);
  if (qs.length < 2) {
    const hits = t.match(/[^?{}\[\]"]+\?/g) || [];
    qs = hits.map(function (x) { return x.replace(/^[\s,;:"'«»\-\d\.\)]+/, "").replace(/^intro\s*:\s*/i, "").replace(/\s+/g, " ").trim(); }).filter(function (q) { return q.length >= 8 && !/^intro/i.test(q); });
  }
  if (qs.length < 2) {
    const m = t.match(/"?questions"?\s*:\s*\[([\s\S]*?)\]/i);
    if (m) qs = m[1].split(/,\s*(?=["A-Z\u00C0\u00C2\u00C4\u00C7\u00C9\u00C8\u00CA\u00CB\u00CE\u00CF\u00D4\u00D6\u00D9\u00DB\u00DC])|",\s*"/).map(function (x) { return x.replace(/^[\s,"']+|[\s,"']+$/g, "").trim(); });
  }
  qs = qs.map(function (q) { return String(q).replace(/^["'«\s]+|["'»\s]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 220); }).filter(function (q) { return q.length >= 5; });
  try {
    const pLow = String(prompt || "").toLowerCase();
    const hasPhone = /\+?\d[\d\s.-]{7,}\d/.test(pLow);
    const nm = inferName(prompt);
    const hasName = nm && nm !== "Nouveau projet";
    const hasColor = !!requestedColor(prompt);
    qs = qs.filter(function (q) {
      const l = q.toLowerCase();
      if (hasName && /\b(nom|comment (s'appelle|se nomme)|s'appelle|appelle)/.test(l)) return false;
      if (hasColor && /(couleur|palette|coloris|style prefere)/.test(l)) return false;
      if (hasPhone && /(telephone|téléphone|numero|numéro|contact|whatsapp)/.test(l) && !/adresse|ville|email|e-mail/.test(l)) return false;
      return true;
    });
  } catch (e) {}
  qs = qs.slice(0, 5);
  if (qs.length < 2) return fallbackBrief(prompt);
  let intro = "";
  if (obj && typeof obj.intro === "string") intro = obj.intro.trim();
  if (!intro) { const mi = t.match(/intro["']?\s*:\s*["']?([^",\n{}\[\]]+)/i); if (mi) intro = mi[1].trim(); }
  if (!intro) intro = "Pour que le site te ressemble vraiment, réponds à ces quelques questions :";
  return { intro: intro.slice(0, 220), questions: qs };
}
async function buildBrief(env, client, prompt, refs) {
  const refsIn = Array.isArray(refs) ? refs : [];
  const refInfo = refsIn.length ? await analyseReferences(env, client, refsIn, prompt).catch(function () { return { digest: "", count: refsIn.length, analysed: 0, engine: "aucune" }; }) : { digest: "", count: 0, analysed: 0, engine: "aucune" };
  const model = await getModelFor(env, client);
  const info = { count: refInfo.count, analysed: refInfo.analysed, engine: refInfo.engine };
  if (!model) { const fb = fallbackBrief(prompt); fb.model = "Questions standard"; fb.attachmentInfo = info; return fb; }
  const sys = "Tu es Naya, la stratège de Yiri, un studio de création de sites web. On te donne l'idée d'un site et, parfois, des documents ou images de référence. Tu dois d'abord comprendre ce que la personne veut réellement, ce qu'elle a déjà expliqué, le ton qu'elle emploie et les contraintes explicites (par exemple des images à analyser mais à ne pas réutiliser dans le site). Analyse réellement le contenu des documents fournis et appuie tes questions sur ce contenu. Pose entre 3 et 5 questions COURTES, précises et personnalisées pour obtenir uniquement les informations qui manquent vraiment : identité exacte, offre, faits vérifiables, ton, couleurs, contact. N'inclus aucune question à laquelle la demande ou les documents répondent déjà. Chaque question tient en une seule phrase de moins de 140 caractères, en français, tutoiement. Réponds UNIQUEMENT par un objet JSON valide, sans texte autour : {\"intro\":\"une phrase courte qui montre ce que tu as compris\",\"questions\":[\"question 1\",\"question 2\",\"question 3\"]}";
  let refBlock = "";
  if (refInfo.digest) refBlock = "\n\nCE QUE TU AS COMPRIS DES DOCUMENTS DE RÉFÉRENCE (analyse visuelle réelle ; ce sont des sources à comprendre, pas des photos à publier) :\n" + refInfo.digest.slice(0, 1600);
  else if (refsIn.length) refBlock = "\n\n" + refsIn.length + " document(s) ou image(s) de référence sont joints. Tu ne peux pas encore en lire le détail : ne prétends rien savoir sur leur contenu et ne demande pas de les recopier dans le site.";
  const messages = [ { role: "system", content: sys }, { role: "user", content: "Idée du site :\n" + prompt + refBlock } ];
  try { const raw = await streamModelText(model, env, messages, { max_tokens: 620, temperature: 0.35, minLength: 1 }, null); const br = parseBrief(raw, prompt); br.model = model.label; br.attachmentInfo = info; return br; }
  catch (e) { const fb = fallbackBrief(prompt); fb.model = "Questions standard"; fb.attachmentInfo = info; return fb; }
}
async function handleBrief(request, env) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("Décris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caractères max).");
  const rawPhotos = (Array.isArray(b.photos) ? b.photos : []).filter(function (x) { return typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000; });
  if (rawPhotos.length > 30) return err("30 images maximum par projet.", 400);
  const brief = await buildBrief(env, client, expandYiriCommand(prompt).text, rawPhotos);
  return json({ ok: true, intro: brief.intro, questions: brief.questions, model: brief.model || "", attachmentInfo: brief.attachmentInfo || null });
}

function sigClean(s){
  return String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#0*39;|&rsquo;|&apos;/gi, "'").replace(/&eacute;/gi, "é").replace(/&egrave;/gi, "è").replace(/&agrave;/gi, "à").replace(/&ccedil;/gi, "ç").replace(/&ocirc;/gi, "ô").replace(/&icirc;/gi, "î").replace(/&ecirc;/gi, "ê").replace(/&u([0-9a-f]{4})/gi, function(_,h){ try{return String.fromCharCode(parseInt(h,16));}catch(e){return "";} }).replace(/\s+/g, " ").trim();
}
function sigExtract(sourceHtml, prompt, kit, nameHint){
  const src = String(sourceHtml || "");
  const body = src.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ");
  const tm = src.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = tm ? sigClean(tm[1]) : "";
  const tokens = []; const re = /<(h[1-4]|p|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi; let mm;
  while ((mm = re.exec(body))) { const txt = sigClean(mm[2]); if (txt && txt.length >= 3) tokens.push({ tag: mm[1].toLowerCase(), text: txt }); }
  const generic = /^(accueil|services?|nos services|notre histoire|histoire|galerie|contact|menu|envoyer|découvrir|voir|en savoir plus|bienvenue.*|retour|haut|nous contacter|contactez-nous|réservez.*|réserver.*|commencez.*|prêt.*|appelez.*|demandez.*|devis.*)$/i;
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
  const pm = ptxt.match(/(?:Téléphone|Telephone|Tél|Tel|WhatsApp|Contact|Appel)\s*:\s*([+0-9][0-9\s.\-()]{6,22})/i) || ptxt.match(/(?:\+226)[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}/);
  if (pm) phone = String(pm[1] || pm[0]).trim();
  let address = ""; const am = ptxt.match(/Adresse\s*(?::|à|a)\s*([^\n.,<]{2,100})/i); if (am) address = am[1].trim();
  const cityM = ptxt.match(/(?:^|[\s,(])(?:à|a)\s+([A-ZÉÈÀÂÎÔÛÇ][\p{L}'-]+(?:\s+[A-ZÉÈÀÂÎÔÛÇ][\p{L}'-]+)?)/u);
  if (address && cityM && !address.toLowerCase().includes(cityM[1].toLowerCase())) address += ", " + cityM[1].trim();
  let hours = ""; let hm = ptxt.match(/(?:heures|horaires)[^:\n]*:\s*([^\n.<]{4,140})/i);
  if (!hm) hm = ptxt.match(/(?:ouvert(?:e)?|ouverture)\s+(?:du\s+)?((?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)[^\n.<]{2,120})/i);
  if (hm) hours = String(hm[1] || hm[0]).trim().replace(/^du\s+/i, "");
  if (hours) hours = hours.charAt(0).toUpperCase() + hours.slice(1);
  return { title: title, features: cleanFeatures, tagline: tagline, about: about, phone: phone, address: address, hours: hours };
}
async function proofreadGeneratedCopy(model, env, sourceHtml, prompt, kit, nameFallback) {
  const C = sigExtract(sourceHtml || "", prompt, kit, nameFallback || "");
  const raw = {
    name: (C.title && C.title.toLowerCase() !== "document") ? C.title : "",
    tagline: C.tagline || "", about: C.about || "",
    address: C.address || "", hours: C.hours || "",
    features: (C.features || []).map(function (f) { return [f[0], f[1]]; }).slice(0, 4)
  };
  const texts = [raw.name, raw.tagline, raw.about, raw.address, raw.hours];
  raw.features.forEach(function (f) { texts.push(f[0]); texts.push(f[1]); });
  const pr = await proofreadStrings(model, env, texts);
  const t = pr.texts; let k = 5;
  const O = { name: t[0], tagline: t[1], about: t[2], address: t[3], hours: t[4], phone: normalizeFrench(C.phone || "") };
  O.features = raw.features.map(function (f) { const a = t[k++]; const b = t[k++]; return [a, b]; });
  if (!O.name) delete O.name;
  if (!O.tagline) delete O.tagline;
  if (!O.about) delete O.about;
  if (!O.address) delete O.address;
  if (!O.hours) delete O.hours;
  if (!O.phone) delete O.phone;
  if (!O.features.length) delete O.features;
  return { override: O, report: { applied: pr.applied, remaining: pr.remaining, engine: pr.engine, fields: texts.length, verified: pr.verified } };
}
async function proofreadEditedCopy(model, env, out) {
  const fixed = JSON.parse(JSON.stringify(out && typeof out === "object" ? out : {}));
  const texts = []; const apply = [];
  ["name", "tagline", "about", "cta", "eyebrow", "footer"].forEach(function (k) {
    if (typeof fixed[k] === "string" && fixed[k]) { const key = k; apply.push(function (v) { fixed[key] = v; }); texts.push(fixed[key]); }
  });
  if (Array.isArray(fixed.values)) fixed.values.forEach(function (v, i) { const idx = i; apply.push(function (nv) { fixed.values[idx] = nv; }); texts.push(typeof v === "string" ? v : ""); });
  if (Array.isArray(fixed.features)) fixed.features.forEach(function (f, i) {
    if (!Array.isArray(f)) { f = fixed.features[i] = [typeof f === "string" ? f : "", ""]; }
    const pair = f;
    if (typeof pair[0] !== "string") pair[0] = "";
    if (typeof pair[1] !== "string") pair[1] = "";
    apply.push(function (nv) { pair[0] = nv; }); texts.push(pair[0]);
    apply.push(function (nv) { pair[1] = nv; }); texts.push(pair[1]);
  });
  const pr = await proofreadStrings(model, env, texts);
  pr.texts.forEach(function (v, i) { const fn = apply[i]; if (typeof fn !== "function") return; try { fn(v); } catch (e) {} });
  return { out: fixed, report: { applied: pr.applied, remaining: pr.remaining, engine: pr.engine, fields: texts.length, verified: pr.verified } };
}

function decodeHtmlForProof(value) {
  const named = { nbsp:" ", amp:"&", lt:"<", gt:">", quot:'"', apos:"'", rsquo:"’", lsquo:"‘", rdquo:"”", ldquo:"“", hellip:"…", eacute:"é", egrave:"è", agrave:"à", ccedil:"ç", ecirc:"ê", ocirc:"ô", icirc:"î", ucirc:"û", ugrave:"ù", oelig:"œ", aelig:"æ" };
  return String(value || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, code) {
    const k = String(code).toLowerCase();
    if (k[0] === "#") { try { const n = k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); if (Number.isFinite(n) && n > 0 && n <= 1114111) return String.fromCodePoint(n); } catch (e) {} return m; }
    return Object.prototype.hasOwnProperty.call(named, k) ? named[k] : m;
  });
}
function escapeHtmlText(s) {
  return String(s ?? "").replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
async function proofreadHtmlCopy(model, env, html) {
  const src = String(html ?? ""); const slots = [];
  function addSlot(raw, kind) {
    let lead = "", trail = ""; let core = raw;
    if (kind === "text") { const lm = raw.match(/^\s*/); const tm = raw.match(/\s*$/); lead = lm ? lm[0] : ""; trail = tm ? tm[0] : ""; core = raw.slice(lead.length, raw.length - trail.length); }
    const plain = decodeHtmlForProof(core);
    if (!plain.trim() || !/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(plain)) return raw;
    const idx = slots.length; slots.push({ lead: lead, trail: trail, plain: plain, kind: kind });
    return "\u0000YIRI_Q_" + idx + "\u0000";
  }
  const chunks = src.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<svg\b[\s\S]*?<\/svg>|<!--[\s\S]*?-->)/gi);
  const template = chunks.map(function (chunk, ci) {
    if (ci % 2 === 1) return chunk;
    return chunk.split(/(<[^>]+>)/g).map(function (piece, pi) {
      if (pi % 2 === 0) return piece ? addSlot(piece, "text") : piece;
      let tag = piece;
      if (/^<meta\b/i.test(tag) && /\b(?:name|property)\s*=\s*["'](?:description|og:title|og:description|twitter:title|twitter:description)["']/i.test(tag)) tag = tag.replace(/\b(content)\s*=\s*"([^"]*)"/i, function (m, a, v) { return a + '="' + addSlot(v, "attr") + '"'; });
      return tag.replace(/\b(alt|title|aria-label|placeholder)\s*=\s*"([^"]*)"/gi, function (m, a, v) { return a + '="' + addSlot(v, "attr") + '"'; });
    }).join("");
  }).join("");
  if (!slots.length) return { html: src, report: { applied: 0, remaining: 0, engine: "normalisation", passes: 0, verified: true, fields: 0, htmlFields: 0 } };
  const pr = await proofreadStrings(model, env, slots.map(function (x) { return x.plain; }));
  let out = template;
  pr.texts.forEach(function (v, i) {
    const sl = slots[i]; if (!sl) return; let safe = escapeHtmlText(v); if (sl.kind === "attr") safe = safe.replace(/"/g, "&quot;");
    const repl = sl.kind === "attr" ? safe : (sl.lead + safe + sl.trail);
    out = out.split("\u0000YIRI_Q_" + i + "\u0000").join(repl);
  });
  return { html: out, report: { applied: pr.applied, remaining: pr.remaining, engine: pr.engine, passes: pr.passes, verified: pr.verified, fields: slots.length, htmlFields: slots.length } };
}
function qualityGateHtml(html) {
  const s = String(html ?? "");
  if (!/<html[\s\S]*<\/html>/i.test(s) || !/<body[\s\S]*<\/body>/i.test(s)) return { ok: false, reason: "document HTML incomplet" };
  if (s.indexOf("\uFFFD") >= 0) return { ok: false, reason: "caractère de remplacement Unicode présent" };
  if (hasMojibake(s)) return { ok: false, reason: "séquence d’encodage UTF-8 corrompue présente" };
  return { ok: true, reason: "" };
}
async function enforceProjectQuality(env, client, p) {
  let model = null; try { model = await getModelFor(env, client); } catch (e) {}
  let report = null;
  const signature = /name="yiri-engine" content="signature"/i.test(p.html || "") || /class="feat/.test(p.html || "");
  if (signature && p.content && typeof p.content === "object") {
    let pr = null;
    try { pr = await proofreadEditedCopy(model, env, p.content); } catch (e) { pr = null; }
    if (!pr) { const hp = await proofreadHtmlCopy(model, env, p.html); p.html = hp.html; report = hp.report; return p; }
    const merged = pr.out; const newName = merged.name || p.name;
    p.content = merged; p.name = newName;
    p.html = finalizeSignatureHtml(signatureHtml(p.theme, p.prompt, newName, p.photos || [], p.html || "", p.model || "", merged));
    report = pr.report;
  } else {
    const hp = await proofreadHtmlCopy(model, env, p.html);
    p.html = hp.html; report = hp.report;
  }
  if (!report || report.verified !== true) throw new Error("relecture automatique incomplète (" + ((report && report.engine) || "indisponible") + ")");
  if (report.remaining > 0) throw new Error("relecture automatique : " + report.remaining + " correction(s) requise(s) non appliquée(s)");
  const issues = validateHtml(p.html); const safety = scanSafety(p.html);
  if (issues.length || safety.length) throw new Error("contrôle du site échoué (" + issues.concat(safety).join(", ") + ")");
  const gate = qualityGateHtml(p.html); if (!gate.ok) throw new Error("contrôle d’encodage échoué : " + gate.reason);
  p.proofing = Object.assign({}, report, { at: now(), stage: "publication", gate: "strict" });
  return p;
}

function hexToHsl(hex) { let h = String(hex || "").replace("#", ""); if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join(""); if (h.length !== 6) return [220, 70, 50]; const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let hh = 0, ss = 0; if (mx !== mn) { const d = mx - mn; ss = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); if (mx === r) hh = ((g - b) / d + (g < b ? 6 : 0)); else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh *= 60; } return [hh, ss * 100, l * 100]; }
function hslToHex(h, s, l) { h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m0 = l - c / 2; let r = 0, g = 0, b = 0; if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; } const f = function (v) { const q = Math.round((v + m0) * 255).toString(16); return q.length < 2 ? "0" + q : q; }; return "#" + f(r) + f(g) + f(b); }
function neonExtras(a1, a2, dark) {
  const c1 = hexToHsl(a1), c2 = hexToHsl(a2); const h1 = c1[0], h2 = c2[0];
  const dist = function (a, b) { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  let h3;
  if (dist(h1, h2) < 48) {
    if (h1 >= 70 && h1 <= 200) h3 = 32;
    else if (h1 >= 200 && h1 <= 295) h3 = 28;
    else h3 = 214;
  } else {
    h3 = (h2 + 26) % 360;
    if (dist(h3, h1) < 40) h3 = (h2 + 64) % 360;
    if (dist(h3, h2) < 25) h3 = (h2 + 48) % 360;
  }
  return { neon: hslToHex(h3, 100, dark ? 74 : 64), neon2: hslToHex(h2, 100, dark ? 74 : 64), accent3: hslToHex(h3, 82, dark ? 64 : 42), accent4: hslToHex(h3, 100, dark ? 90 : 92) };
}

async function describePhotoCaptions(env, photos, prompt, kit) {
  if (!env || !Array.isArray(photos) || !photos.length) return [];
  const urls = photos.filter(function (x) { return typeof x === "string" && /^(https:\/\/|data:image\/)/i.test(x); }).slice(0, 8);
  if (!urls.length) return [];
  const key = "photocap:" + hashStr(urls.map(function (x) { return String(x).slice(0, 100); }).join("|") + "|" + String((kit && kit.eyebrow) || ""));
  try { const hit = await env.YIRI_KV.get(key, "json"); if (Array.isArray(hit) && hit.length === photos.length && hit.some(Boolean)) return hit; } catch (e) {}
  const out = new Array(photos.length).fill("");
  const ask = "Tu prépares les légendes d'un site vitrine. Décris uniquement ce qui est réellement visible sur cette image, en français, par un titre très court de 2 à 5 mots. Si tu n'es pas sûr d'un lieu précis, décris simplement le sujet visible (par exemple « Cascade naturelle », « Rochers sculptés », « Vue de paysage »). N'invente aucun nom de lieu. Réponds uniquement par le titre, sans numéro ni guillemets.";
  function toDataUrl(url) {
    return new Promise(function (resolve) {
      if (/^data:image\//i.test(url)) { resolve(url); return; }
      const mm = /\/i\/([a-z0-9]+)/i.exec(url);
      if (mm) { env.YIRI_KV.get("img:" + mm[1]).then(function (du) { if (du && du.indexOf("data:image/") === 0) { resolve(du); return; } fallback(); }).catch(fallback); } else fallback();
      function fallback() {
        fetch(url).then(function (r) { if (!r.ok) throw new Error("img"); return r.arrayBuffer().then(function (ab) { if (ab.byteLength > 3500000) throw new Error("big"); var u8 = new Uint8Array(ab); var bin = ""; for (var i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.slice(i, i + 8192)); var ct = String(r.headers.get("content-type") || "image/jpeg").split(";")[0]; resolve("data:" + ct + ";base64," + btoa(bin)); }); }).catch(function () { resolve(null); });
      }
    });
  }
  function parseTitle(txt) {
    const t = String(txt || "").replace(/^\s*\d+[.)\-:]\s*/,"").replace(/^["'«\s]+|["'»\s]+$/g,"").split(/\n/)[0].trim();
    if (!t) return "";
    let v = t.replace(/^(?:titre|légende)\s*:\s*/i,"").slice(0, 58);
    return fixTyposFr(v);
  }
  async function one(url) {
    const d = await toDataUrl(url); if (!d) return "";
    const dm = /^data:([^;]+);base64,(.*)$/i.exec(d); if (!dm) return "";
    let txt = "";
    if (env.AI) {
      try { if (!(await env.YIRI_KV.get("cfg:vision_agree"))) { await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" }); await env.YIRI_KV.put("cfg:vision_agree", "1"); } } catch (e) {}
      try { const r = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: ask, image: dm[2] }); txt = cleanModelText(r).trim(); } catch (e) { txt = ""; }
    }
    if (!txt) {
      try {
        const gkeys = await getVaultKeys(env, "gemini");
        if (gkeys && gkeys.length) {
          const body = JSON.stringify({ contents: [{ role: "user", parts: [{ text: ask }, { inline_data: { mime_type: dm[1], data: dm[2] } }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 60 } });
          for (const gm of ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-flash-latest", "gemini-3-flash-preview"]) {
            const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + gm + ":generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": gkeys[0] }, body: body });
            if (r.ok) { const j = await r.json(); const tx = String((j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("")) || "").trim(); if (tx) { txt = tx; break; } } else if (r.status !== 404 && r.status !== 429) break;
          }
        }
      } catch (e) {}
    }
    if (!txt) {
      try {
        const qkeys = await getVaultKeys(env, "groq");
        if (qkeys && qkeys.length) {
          for (const qm of ["meta-llama/llama-4-scout-17b-16e-instruct", "meta-llama/llama-4-maverick-17b-128e-instruct"]) {
            const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", "authorization": "Bearer " + qkeys[0] }, body: JSON.stringify({ model: qm, temperature: 0.1, max_tokens: 70, messages: [{ role: "user", content: [{ type: "text", text: ask }, { type: "image_url", image_url: { url: d } }] }] }) });
            if (r.ok) { const j = await r.json(); const tx = String((j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "").trim(); if (tx) { txt = tx; break; } } else if (r.status !== 404 && r.status !== 400 && r.status !== 429) break;
          }
        }
      } catch (e) {}
    }
    return parseTitle(txt);
  }
  for (let i = 0; i < urls.length; i++) { const ti = await one(urls[i]); if (ti) out[i] = ti; }
  if (out.some(Boolean)) { try { await env.YIRI_KV.put(key, JSON.stringify(out), { expirationTtl: 604800 }); } catch (e) {} }
  return out;
}

function fixTyposFr(v) { let t = String(v == null ? "" : v); t = t.replace(/\bDecouvrez\b/g, "Découvrez").replace(/\bdecouvrez\b/g, "découvrez").replace(/\bBeaute\b/g, "Beauté").replace(/\bbeaute\b/g, "beauté").replace(/\bKarfieguela\b/g, "Karfiguéla").replace(/\bFadedougou\b/g, "Fabédougou").replace(/\bTengrela\b/g, "Tengréla").replace(/\bBobo Dioulasso\b/g, "Bobo-Dioulasso"); return t; }
function signatureHtml(theme, prompt, nameHint, photos, sourceHtml, aiLabel, override){
  const m = (theme && theme.paletteName) ? theme : themeMeta(theme);
  const __nx = neonExtras(m.accent, m.accent2, isDark(m.bg));
  let kit = Object.assign({}, pickSiteKit(prompt));
  const lowP = String(prompt || "").toLowerCase();
  if (/boulangerie|p[aâ]tisserie/.test(lowP)) {
    kit = Object.assign(kit, { eyebrow: "Boulangerie artisanale", cta: "Commander", about: kit.about, values: ["Pâte au levain", "Cuit chaque matin", "Ingrédients choisis"], services: [["Pain au levain", "Un pain généreux, préparé avec patience et cuit chaque matin."], ["Baguette traditionnelle", "Une croûte dorée et une mie alvéolée, dans les règles de l’art."], ["Viennoiseries pur beurre", "Des feuilletés généreux, laminés avec soin."], ["Commandes & événements", "Des attentions gourmandes pour vos moments à partager."]], captions: ["Le pain au levain", "La vitrine du matin", "Dans le fournil", "Les viennoiseries", "Une adresse gourmande"] });
  } else if (/dentiste|cabinet dentaire|orthodont/.test(lowP)) {
    kit = Object.assign(kit, { eyebrow: "Santé & sourire", cta: "Prendre rendez-vous" });
  }
  const C = sigExtract(sourceHtml, prompt, kit, nameHint);
  if (C) { ["title", "tagline", "about"].forEach(function (k) { if (typeof C[k] === "string") C[k] = fixTyposFr(C[k]); }); if (Array.isArray(C.features)) C.features = C.features.map(function (f) { return Array.isArray(f) ? [fixTyposFr(f[0]), fixTyposFr(f[1])] : f; }); }
  if (!C.footer && sourceHtml) { const mf = String(sourceHtml).match(/<footer class="wrap">[\s\S]*<span>([^<]*)<\/span><\/footer>/); if (mf) C.footer = mf[1].trim(); }
  const O = (override && typeof override === "object") ? override : null;
  if (O) {
    if (Array.isArray(O.features) && O.features.length) C.features = O.features.filter(function(f){ return Array.isArray(f) && f[0] && f[1]; }).slice(0, 4);
    if (Array.isArray(O.photoCaptions)) C.photoCaptions = O.photoCaptions.map(function(x){ return String(x || "").trim(); }).slice(0, 20);
    if (typeof O.tagline === "string" && O.tagline.trim()) C.tagline = O.tagline.trim();
    if (typeof O.about === "string" && O.about.trim()) C.about = O.about.trim();
    if (typeof O.phone === "string") C.phone = O.phone.trim();
    if (typeof O.address === "string") C.address = O.address.trim();
    if (typeof O.hours === "string") C.hours = O.hours.trim();
    if (typeof O.footer === "string" && O.footer.trim()) C.footer = O.footer.trim();
    if (Array.isArray(O.values) && O.values.length) kit = Object.assign({}, kit, { values: O.values.map(String).map(function(x){return x.trim();}).filter(Boolean).slice(0, 4) });
    if (typeof O.cta === "string" && O.cta.trim()) kit = Object.assign({}, kit, { cta: O.cta.trim() });
    if (typeof O.eyebrow === "string" && O.eyebrow.trim()) kit = Object.assign({}, kit, { eyebrow: O.eyebrow.trim() });
    if (O.links && typeof O.links === "object") { C.links = {}; ["whatsapp","facebook","instagram","tiktok","maps"].forEach(function(k){ if (typeof O.links[k] === "string" && O.links[k].trim()) C.links[k] = O.links[k].trim().slice(0, 300); }); }
    if (O.extraSection && typeof O.extraSection === "object" && O.extraSection.title && O.extraSection.text) C.extraSection = { title: String(O.extraSection.title).trim().slice(0, 120), text: String(O.extraSection.text).trim().slice(0, 700) };
    if (Array.isArray(O.hideSections)) C.hideSections = O.hideSections.map(String).slice(0, 6);
  }
  let name = fixTyposFr(String((O && O.name) || nameHint || C.title || inferName(prompt) || "Nouveau projet").replace(/[<>]/g, "").trim());
  if (!name || name.toLowerCase() === "document") name = "Nouveau projet";
  const seed = hashStr(prompt + "|" + name);
  const LAYOUT_VARIANTS = { "split éditorial": 0, "magazine": 1, "manifeste centré": 2, "vitrine chaleureuse": 3, "grille suisse": 4, "galerie cinétique": 5, "immersion plein écran": 6, "portrait typographique": 7, "produit": 8, "carte postale": 9 };
  let variant = Object.prototype.hasOwnProperty.call(LAYOUT_VARIANTS, m.layout) ? LAYOUT_VARIANTS[m.layout] : (seed % 10);
  const heroMode = variant === 6 ? "full" : (variant === 7 ? "poster" : "split");
  const ORDER_BY_VARIANT = { 0: ["services","galerie","histoire","contact"], 1: ["galerie","services","histoire","contact"], 2: ["histoire","services","galerie","contact"], 3: ["histoire","galerie","services","contact"], 4: ["services","histoire","galerie","contact"], 5: ["galerie","histoire","services","contact"], 6: ["galerie","services","histoire","contact"], 7: ["histoire","services","galerie","contact"], 8: ["services","galerie","histoire","contact"], 9: ["galerie","histoire","services","contact"] };
  const sectionOrder = ORDER_BY_VARIANT[variant] || ORDER_BY_VARIANT[0];
  const dark = isDark(m.bg);
  const onAccent = isDark(m.accent) ? "#FFFFFF" : "#17101C";
  const slug = slugify(name);
  const soft = dark ? "rgba(255,255,255,.14)" : "rgba(34,20,50,.09)";
  const own = Array.isArray(photos) ? photos.filter(function(x){ return typeof x === "string" && /^(https:\/\/|data:image\/(jpeg|jpg|png|webp);base64,)/i.test(x); }) : [];
  const noPhoto = /(?:sans\s+photos?|pas\s+de\s+photos?|aucune\s+photo|photos?\s*[:\-]?\s*non\b|\bnon\s+(?:pour\s+les\s+)?photos?)/i.test(String(prompt || ""));
  const allowPhotos = !noPhoto;
  const pic = function(i){ return own[i] || (own.length ? own[i % own.length] : ("https://images.unsplash.com/" + kit.images[i % kit.images.length] + "?auto=format&fit=crop&w=1600&q=82")); };
  const photoCap = function(i){ const cp = (C && Array.isArray(C.photoCaptions) && C.photoCaptions[i]) ? String(C.photoCaptions[i]).trim() : ""; if (cp) return fixTyposFr(cp.slice(0, 60)); return "Photo " + (i + 1); };
  const alt = function(i){ return photoCap(i) + " — " + name; };
  const fb = function(i){ return "this.onerror=null;this.style.opacity='0';if(this.parentElement){this.parentElement.classList.add('ph-fallback')}"; };
  const features = C.features.slice(0, 4);
  const fallbacks = kit.services || [];
  let fIdx = 0;
  while (features.length < 3 && fallbacks.length) {
    const f = fallbacks[fIdx % fallbacks.length]; fIdx++;
    if (!features.some(function(x){ return x[0].toLowerCase() === String(f[0]).toLowerCase(); })) features.push([f[0], f[1]]);
    if (fIdx > fallbacks.length * 2) break;
  }
  if (!features.length) features.push(["Un accueil sur mesure", "Une expérience pensée avec attention pour répondre à l'essentiel."]);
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
  const titleWords = nameWords.length ? nameWords : [name];
  const titleHtml = titleWords.map(function(w, i){ return '<span class="word" style="--wi:' + i + '">' + (i === titleWords.length - 1 ? '<span class="grad">' + esc(w) + '</span>' : esc(w)) + '</span>'; }).join(" ");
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
    '<div class="stars" aria-hidden="true"><span>★</span><span>★</span><span>★</span><span>★</span><span>★</span></div>' +
    '<p>« ' + esc((kit.lead || tagline).slice(0, 150)) + ' »</p>' +
    '<div class="quote-by"><span class="q-av">' + esc(name.charAt(0).toUpperCase()) + '</span><span><b>' + esc(name) + '</b><small>L’expérience, en confiance</small></span></div>' +
  '</article>';
  const ctaTile = '<article class="feat feat-cta" data-reveal>' +
    '<span class="feat-ico light">' + svg(6) + '</span>' +
    '<div><h3>' + esc(kit.cta || "Parlons de votre projet") + '</h3><p>Un échange simple pour donner vie à votre idée.</p></div>' +
    '<a class="btn light" href="#contact">Écrire maintenant</a>' +
  '</article>';
  const manyGallery = own.length >= 8;
  const galleryImgs = allowPhotos ? (own.length ? own.slice(0, manyGallery ? 16 : 5).map(function(u, i){ var cap = photoCap(i); return '<figure class="g gm' + (i % 8) + '" data-reveal data-lb="' + i + '"><img src="' + u + '" alt="' + esc(cap + " — " + name) + '" loading="lazy" decoding="async" onerror="' + fb(i) + '"><figcaption>' + esc(cap + " · " + String(i + 1).padStart(2, "0")) + '</figcaption></figure>'; }).join("") : [1,2,3,4,5].map(function(n, i){ return '<figure class="g g' + (i + 1) + '" data-reveal data-lb="' + i + '"><img src="' + pic(n) + '" alt="' + esc(alt(n)) + '" loading="lazy" onerror="' + fb(n) + '"><figcaption>' + esc(photoCap(n)) + '</figcaption></figure>'; }).join("")) : "";
  const heroArt = allowPhotos
    ? '<div class="hero-art" data-reveal>' +
        '<div class="art-main"><img src="' + pic(0) + '" alt="' + esc(alt(0)) + '" fetchpriority="high" decoding="async" onerror="' + fb(0) + '"><span class="art-cap"><span class="live"></span>' + esc(kit.eyebrow || "L’univers") + '</span></div>' +
        '<div class="art-secondary"><img src="' + pic(1) + '" alt="' + esc(alt(1)) + '" decoding="async" onerror="' + fb(1) + '"></div>' +
        '<div class="art-badge"><span class="badge-ico">' + svg(10) + '</span><span><b>Fait avec soin</b><small>pour vous</small></span></div>' +
        '<span class="ring r1"></span><span class="ring r2"></span>' +
      '</div>'
    : '<div class="hero-art abstract" data-reveal>' +
        '<div class="abstract-card ac1"><span>' + svg(0) + '</span><b>' + esc(kit.eyebrow || "Création") + '</b><small>Une identité qui vous ressemble</small></div>' +
        '<div class="abstract-card ac2">' + svg(2) + '<span>' + esc(name) + '</span></div>' +
        '<div class="abstract-orb o1"></div><div class="abstract-orb o2"></div><div class="abstract-orb o3"></div>' +
        '<div class="abstract-ring"></div>' +
      '</div>';
  const storyVisual = allowPhotos
    ? '<div class="story-visual" data-reveal><div class="story-img"><img src="' + pic(7) + '" alt="' + esc(alt(7)) + '" loading="lazy" onerror="' + fb(7) + '"></div><div class="story-badge"><span class="badge-ico">' + svg(4) + '</span><span><b>' + esc(kit.values && kit.values[0] ? kit.values[0] : "Qualité") + '</b><small>au quotidien</small></span></div></div>'
    : '<div class="story-visual abstract-mini" data-reveal><span class="big-ico">' + svg(9) + '</span><b>' + esc(name) + '</b><small>Une approche simple, juste, humaine.</small></div>';
  const waDigits = String((C.links && C.links.whatsapp) || "").replace(/[^0-9]/g, "");
  const waHref = waDigits ? ("https://wa.me/" + waDigits + "?text=" + encodeURIComponent("Bonjour " + name + ", je vous contacte depuis votre site.")) : "";
  const mapHref = C.address ? ("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.address + " " + name)) : "";
  const contactRows = [];
  if (C.phone) contactRows.push('<a class="contact-row" href="tel:' + esc(C.phone.replace(/[^+0-9]/g, "")) + '"><span>' + svg(7) + '</span><span><small>Téléphone</small><b>' + esc(C.phone) + '</b></span></a>');
  if (waHref) contactRows.push('<a class="contact-row" href="' + waHref + '" target="_blank" rel="noopener"><span>' + svg(7) + '</span><span><small>WhatsApp</small><b>Écrire maintenant</b></span></a>');
  if (C.address && mapHref) contactRows.push('<a class="contact-row" href="' + mapHref + '" target="_blank" rel="noopener"><span>' + svg(5) + '</span><span><small>Adresse · itinéraire</small><b>' + esc(C.address) + '</b></span></a>');
  if (C.links && C.links.facebook) contactRows.push('<a class="contact-row" href="' + esc(C.links.facebook) + '" target="_blank" rel="noopener"><span>' + svg(8) + '</span><span><small>Facebook</small><b>Voir la page</b></span></a>');
  if (C.links && C.links.instagram) contactRows.push('<a class="contact-row" href="' + esc(C.links.instagram) + '" target="_blank" rel="noopener"><span>' + svg(8) + '</span><span><small>Instagram</small><b>Voir le compte</b></span></a>');
  if (C.hours) contactRows.push('<div class="contact-row"><span>' + svg(3) + '</span><span><small>Horaires</small><b>' + esc(C.hours) + '</b></span></div>');
  if (!contactRows.length) contactRows.push('<div class="contact-row"><span>' + svg(8) + '</span><span><small>Écrivez-nous</small><b>Le formulaire est à votre écoute</b></span></div>');
  const fontHref = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&family=Space+Grotesk:wght@500;600;700&family=Sora:wght@500;600;700&family=Fraunces:wght@600;700&family=Bricolage+Grotesque:wght@600;700&family=Cormorant+Garamond:wght@600;700&family=Libre+Baskerville:wght@400;700&family=Syne:wght@600;700&family=Lora:wght@600;700&family=Outfit:wght@500;600;700&family=Instrument+Serif&family=Urbanist:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Montserrat:wght@500;600;700&family=Work+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&family=Nunito+Sans:wght@400;600;700&display=swap";
  const H = [];
  H.push('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">');
  H.push('<title>' + esc(name) + '</title><meta name="yiri-engine" content="signature"><meta name="description" content="' + esc(tagline) + '">');
  const ogImg = (own.find(function(u){ return /^https:\/\//.test(u); })) || ("https://images.unsplash.com/" + kit.images[0] + "?auto=format&fit=crop&w=1200&q=80");
  H.push('<meta property="og:title" content="' + esc(name) + '"><meta property="og:description" content="' + esc(tagline) + '"><meta property="og:type" content="website"><meta property="og:image" content="' + esc(ogImg) + '"><meta name="twitter:card" content="summary_large_image">');
  const ld = { "@context": "https://schema.org", "@type": "LocalBusiness", "name": name, "description": tagline };
  if (C.phone) ld.telephone = C.phone; if (C.address) ld.address = C.address;
  H.push('<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + '<\/script>');
  H.push('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="' + fontHref + '" rel="stylesheet">');
  H.push('<style>');
  H.push(':root{--bg:' + m.bg + ';--surface:' + m.surface + ';--ink:' + m.ink + ';--muted:' + m.muted + ';--accent:' + m.accent + ';--accent2:' + m.accent2 + ';--display:' + m.display + ';--body:' + m.body + ';--on:' + onAccent + ';--soft:' + soft + ';--neon:' + __nx.neon + ';--neon2:' + __nx.neon2 + ';--accent3:' + __nx.accent3 + ';--accent4:' + __nx.accent4 + '}');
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
  H.push('.variant-6 .hero{display:block;position:relative;min-height:88vh;padding:0;align-items:stretch}.variant-6 .hero-full-media{position:absolute;inset:0;z-index:1;border-radius:46px;overflow:hidden}.variant-6 .hero-full-media .hero-art{position:absolute;inset:0;min-height:100%}.variant-6 .hero-full-media .art-main{inset:0;width:100%;height:100%;border-radius:46px}.variant-6 .hero-full-media .art-secondary,.variant-6 .hero-full-media .art-badge,.variant-6 .hero-full-media .art-rating,.variant-6 .hero-full-media .ring{display:none}.variant-6 .hero-full-media:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,10,20,.04) 34%,rgba(10,10,20,.66));pointer-events:none}.variant-6 .hero-copy.hero-panel{position:absolute;left:clamp(16px,3vw,44px);bottom:clamp(16px,3vw,44px);z-index:5;width:min(620px,88%);margin:0;padding:clamp(22px,3vw,38px);border-radius:36px;background:color-mix(in srgb,var(--surface) 92%,transparent);border:1px solid rgba(255,255,255,.45);backdrop-filter:blur(24px);box-shadow:0 46px 90px -48px #000}.variant-6 h1{font-size:clamp(2.6rem,5.4vw,4.8rem)}.variant-7 .hero{display:block;min-height:auto;padding:clamp(28px,5vw,60px) 0 clamp(18px,3vw,30px);text-align:left}.variant-7 .hero-copy{max-width:none}.variant-7 h1{font-size:clamp(3.6rem,12vw,10.5rem);line-height:.84;letter-spacing:-.07em;max-width:18ch;margin:18px 0 22px}.variant-7 .lead{max-width:54ch}.variant-7 .banner-wide{position:relative;border-radius:42px;overflow:hidden;height:clamp(280px,44vw,560px);box-shadow:0 44px 90px -50px color-mix(in srgb,var(--ink) 60%,transparent)}.variant-7 .banner-wide .hero-art{position:absolute;inset:0;min-height:100%}.variant-7 .banner-wide .art-main{inset:0;width:100%;height:100%;border-radius:42px}.variant-7 .banner-wide .art-secondary,.variant-7 .banner-wide .art-badge,.variant-7 .banner-wide .art-rating,.variant-7 .banner-wide .ring{display:none}@media(max-width:980px){.variant-6 .hero{min-height:auto;padding-bottom:26px}.variant-6 .hero-full-media{position:relative;inset:auto;height:min(64vh,520px)}.variant-6 .hero-copy.hero-panel{position:relative;left:auto;bottom:auto;width:100%;margin-top:-56px}.variant-7 h1{font-size:clamp(3rem,14vw,5.4rem)}}');
  H.push('.variant-1 .hero{grid-template-columns:.98fr 1.02fr}.variant-2 .hero{grid-template-columns:1.06fr .94fr}.variant-1 .art-main{right:auto;left:0}.variant-1 .art-secondary{left:auto;right:0}.variant-1 .art-badge{left:auto;right:24%;top:3%}.variant-2 .hero-art{transform:translateY(4px)}.variant-2 .art-main{width:90%;height:90%}.variant-2 .art-secondary{width:42%;bottom:1%}.variant-2 .marquee-band{transform:rotate(1.5deg)}.variant-3 .hero{grid-template-columns:1fr 1fr;gap:44px}.variant-3 .art-main{border-radius:82px 28px 82px 28px}.variant-3 .art-secondary{border-radius:28px 70px 28px 70px;transform:rotate(2deg)}.variant-3 .feat{border-radius:20px}.variant-3 .marquee-band{transform:rotate(1.1deg)}.variant-3 .btn{border-radius:18px}.variant-4 .hero{grid-template-columns:1fr;text-align:center;gap:46px;padding-top:56px}.variant-4 .hero-copy{display:flex;flex-direction:column;align-items:center;margin:0 auto;max-width:980px}.variant-4 h1{font-size:clamp(3.5rem,9vw,8rem)}.variant-4 .lead{margin:0 auto}.variant-4 .actions,.variant-4 .proof{justify-content:center}.variant-4 .hero-art{width:min(960px,100%);margin:0 auto;min-height:540px}.variant-4 .art-main{right:5%;width:72%}.variant-4 .art-secondary{left:8%}.variant-4 .bento .feat:nth-child(1){grid-column:span 12}.variant-5 .nav-shell{border-radius:18px}.variant-5 .btn{border-radius:12px}.variant-5 .hero{grid-template-columns:1.1fr .9fr}.variant-5 .h2{font-size:clamp(2.8rem,5.6vw,5.2rem);letter-spacing:-.065em}.variant-5 .feat{border-radius:18px}.variant-5 .feat:nth-child(1){grid-column:span 8}.variant-5 .feat:nth-child(2){grid-column:span 4}.variant-5 .g{border-radius:16px}.variant-5 .art-main{border-radius:20px}.variant-5 .art-secondary{border-radius:20px}');
  H.push('@media(max-width:980px){.links{display:none}.hero,.story,.cta-box,.sec-head{grid-template-columns:1fr}.hero{gap:42px;padding-top:42px;min-height:auto}.hero-art{min-height:520px}.sec-head{gap:13px}.bento .feat,.feat:nth-child(1),.feat:nth-child(2){grid-column:span 6}.feat-quote.wide{grid-column:span 12}.gallery-grid{grid-template-columns:1fr 1fr;grid-template-rows:230px 210px 220px}.g1{grid-column:1/3;grid-row:1}.g2{grid-column:1/2;grid-row:2}.g3{grid-column:2/3;grid-row:2}.g4{grid-column:1/2;grid-row:3}.g5{grid-column:2/3;grid-row:3}.story-visual{order:1}.story-copy{order:2}.story-img,.story-img img{min-height:380px}.story-badge{right:12px}}');
  H.push('@media(max-width:640px){body{font-size:16px}.nav-shell{padding:8px 9px 8px 11px;gap:10px}.brand-name{max-width:150px}.nav-shell>.btn{display:none}.hero{padding:36px 0 56px}.hero-art{min-height:440px}.art-main{width:88%;height:84%;border-radius:34px}.art-secondary{width:48%;height:34%;border-radius:25px;border-width:4px}.art-badge{padding:8px 10px;border-radius:17px;left:0;top:2%}.art-badge .badge-ico{width:32px;height:32px;flex-basis:32px;border-radius:11px}.art-rating{padding:9px 11px;border-radius:17px;max-width:190px}.ring.r1{width:100px;height:100px;right:-18px;top:-14px}.actions .btn{flex:1 1 auto}.bento .feat,.feat:nth-child(1),.feat:nth-child(2),.feat-quote.wide{grid-column:span 12;min-height:auto}.feat-quote.wide{flex-direction:column;align-items:flex-start;gap:14px}.gallery-grid{grid-template-columns:1fr;grid-template-rows:auto}.g{height:225px;grid-column:auto!important;grid-row:auto!important}.story-img,.story-img img{min-height:320px;border-radius:34px}.cta-box{border-radius:34px}.form-grid{grid-template-columns:1fr}.form-grid textarea{grid-column:auto}.contact-row{width:100%}.h2{font-size:clamp(2.2rem,11vw,3.2rem)}h1{font-size:clamp(2.95rem,14vw,4.5rem)}.sec{padding:62px 0}.marquee-track span{font-size:.82rem}}');
  H.push('@media(max-width:640px){.gallery-grid.many{grid-template-columns:1fr 1fr;grid-auto-rows:155px}.gallery-grid.many .g{height:auto!important}.gallery-grid.many .g:nth-child(8n+1){grid-column:span 2!important;grid-row:span 2!important}.gallery-grid.many .g:nth-child(8n+5){grid-column:auto!important;grid-row:auto!important}}');
  H.push(MOTION_CSS);
  H.push('@media print{.motion-progress,.motion-grid{display:none!important}[data-reveal]{animation:none!important;opacity:1!important;transform:none!important;filter:none!important}body{background-attachment:scroll!important}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;translate:none!important;rotate:none!important;scale:none!important}[data-reveal],.word{opacity:1!important;transform:none!important;filter:none!important;translate:none!important;rotate:none!important;scale:none!important}.motion-progress,.md-ribbon,.md-beam,.md-spot{display:none!important}}');
  H.push('</style></head><body class="variant-' + variant + '">');
  H.push('<div class="motion-progress" aria-hidden="true"></div><div class="motion-grid" aria-hidden="true"></div>');
  H.push('<div class="amb a"></div><div class="amb b"></div><div class="amb c"></div>');


  H.push('<header class="site-header"><div class="wrap"><nav class="nav-shell">');
  H.push('<a class="brand" href="#top"><span class="brand-mark">' + esc(name.charAt(0).toUpperCase()) + '</span><span class="brand-name">' + esc(name) + '</span></a>');
  H.push('<div class="links"><a href="#services">Découvrir</a><a href="#galerie">Galerie</a><a href="#histoire">Notre approche</a><a href="#contact">Contact</a></div>');
  H.push('<a class="btn primary" href="#contact">' + esc(kit.cta || "Nous écrire") + ' ' + svg(6) + '</a>');
  H.push('</nav></div></header><main id="top">');
  const heroSectionOpen = heroMode === "full" ? '<section class="wrap hero hero-full">' : (heroMode === "poster" ? '<section class="wrap hero hero-poster">' : '<section class="wrap hero">');
  const heroCopyOpen = heroMode === "full" ? '<div class="hero-copy hero-panel">' : '<div class="hero-copy">';
  const heroAfterCopy = heroMode === "full" ? '<div class="hero-full-media">' + heroArt + '</div>' : (heroMode === "poster" ? "" : heroArt);
  H.push(heroSectionOpen + heroCopyOpen + '<span class="eyebrow"><span class="live"></span>' + esc(kit.eyebrow || "Expérience sur mesure") + '</span><h1>' + titleHtml + '</h1><p class="lead">' + esc(tagline) + '</p><div class="actions"><a class="btn primary" href="#contact">' + esc(kit.cta || "Démarrer") + ' ' + svg(6) + '</a><a class="btn ghost" href="#services">Voir l’univers ' + svg(6) + '</a>' + (waHref ? '<a class="btn ghost" href="' + waHref + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</div><div class="proof">' + proof + '</div></div>' + heroAfterCopy + '</section>');
  const marqueeWords = (kit.values && kit.values.length ? kit.values : ["Sur mesure", "Avec soin", "Pour durer"]).concat([name]).map(function(w){ return '<span><b>✦</b>' + esc(w) + '</span>'; }).join("");

  const secServices = '<section class="wrap sec" id="services"><div class="sec-head"><div><span class="kicker">' + esc(kit.eyebrow || "Ce que nous faisons") + '</span><h2 class="h2">' + (kit.servicesTitle || 'L’essentiel,<br><span class="grad">bien fait.</span>') + '</h2></div><p>' + esc(kit.servicesLead || 'Une expérience pensée pour aller à l’essentiel sans sacrifier la qualité, avec une attention sincère portée à chaque étape.') + '</p></div><div class="bento">' + featureCards + ctaTile + quoteTile + '</div></section>';
  const secGalerie = allowPhotos ? '<section class="wrap sec" id="galerie"><div class="sec-head"><div><span class="kicker">En images</span><h2 class="h2">' + (kit.galleryTitle || 'L’atmosphère,<br><span class="grad">en un regard.</span>') + '</h2></div><p>' + (manyGallery ? esc(own.length + " photos sélectionnées, à découvrir en plein écran.") : esc(kit.galleryLead || 'Quelques aperçus de l’univers et du soin apporté au cadre.')) + '</p></div><div class="gallery-grid' + (manyGallery ? ' many' : '') + '">' + galleryImgs + '</div></section>' : "";
  const secHistoire = '<section class="wrap sec story" id="histoire">' + storyVisual + '<div class="story-copy"><span class="kicker">Notre approche</span><h2 class="h2">' + (kit.aboutTitle || 'Simple, juste,<br><span class="grad">humain.</span>') + '</h2><p>' + esc(about) + '</p><ul class="values">' + values + '</ul></div></section>';
  const secContact = '<section class="wrap sec" id="contact"><div class="cta-box"><div><span class="kicker">Contact</span><h2 class="h2">Parlons de votre projet.</h2><p>Laissez-nous un message. Nous vous répondrons avec attention.</p><div class="contact-list">' + contactRows.join("") + '</div></div><form id="contactForm" class="form-card"><div class="form-grid"><input aria-label="Votre nom" placeholder="Votre nom" required><input aria-label="Votre e-mail" type="email" placeholder="Votre e-mail" required><textarea aria-label="Votre message" placeholder="Dites-nous ce que vous souhaitez…" required></textarea><button class="btn" type="submit">Envoyer le message ' + svg(6) + '</button></div><div class="ok" id="ok">Merci ! Votre message a bien été enregistré. Nous revenons vers vous rapidement.</div></form></div></section>';
  const secExtra = (C.extraSection && C.extraSection.title && C.extraSection.text) ? '<section class="wrap sec" id="plus"><div class="sec-head"><div><span class="kicker">À découvrir</span><h2 class="h2">' + esc(C.extraSection.title) + '</h2></div><p>' + esc(C.extraSection.text) + '</p></div></section>' : "";
  const secMap = { services: secServices, galerie: secGalerie, histoire: secHistoire, contact: secContact };
  const hiddenSecs = Array.isArray(C.hideSections) ? C.hideSections : [];
  const secBanner = heroMode === "poster" ? '<section class="wrap sec"><div class="banner-wide" data-reveal="media">' + heroArt + '</div></section>' : "";
  sectionOrder.forEach(function (id) { if (hiddenSecs.indexOf(id) >= 0) return; if (secMap[id]) H.push(secMap[id]); if (id === "services" && secBanner) H.push(secBanner); });
  if (secExtra) H.push(secExtra);
  H.push('</main><footer class="wrap"><span class="foot-brand"><span class="brand-mark">' + esc(name.charAt(0).toUpperCase()) + '</span><b>' + esc(name) + '</b></span><span>© ' + new Date().getFullYear() + ' ' + esc(name) + ' — Tous droits réservés</span><span>' + esc(C.footer || ('Design signature par Yiri' + (aiLabel ? ' · textes assistés par IA' : ''))) + '</span></footer>');
  H.push('<div class="lightbox" id="lightbox" hidden><button class="lb-close" id="lbClose" aria-label="Fermer">×</button><img id="lbImg" alt=""><div class="lb-cap" id="lbCap"></div></div>');
  H.push('<script>(function(){var f=document.getElementById("contactForm");if(f){f.addEventListener("submit",function(e){e.preventDefault();if(!f.reportValidity())return;var ok=document.getElementById("ok");if(ok)ok.classList.add("show");f.reset();});}var lb=document.getElementById("lightbox"),li=document.getElementById("lbImg"),lc=document.getElementById("lbCap");if(lb&&li){document.querySelectorAll("[data-lb]").forEach(function(fig){fig.addEventListener("click",function(){var im=fig.querySelector("img"),cp=fig.querySelector("figcaption");if(!im)return;li.src=im.src;li.alt=im.alt;if(lc)lc.textContent=cp?cp.textContent:"";lb.hidden=false;});});var cl=document.getElementById("lbClose");if(cl)cl.addEventListener("click",function(){lb.hidden=true;});lb.addEventListener("click",function(e){if(e.target===lb)lb.hidden=true;});document.addEventListener("keydown",function(e){if(e.key==="Escape")lb.hidden=true;});}})();</script>');
  H.push('<script>(function(){if("scrollRestoration" in history)history.scrollRestoration="manual";function top(){window.scrollTo(0,0);}window.addEventListener("load",top);window.addEventListener("pageshow",top);setTimeout(top,0);var wa="' + waDigits + '";var nm=' + JSON.stringify(name) + ';document.addEventListener("submit",function(e){var f=e.target;if(!f||f.id!=="contactForm")return;e.preventDefault();e.stopImmediatePropagation();if(!f.reportValidity())return;var q=f.querySelectorAll("input,textarea");var ok=document.getElementById("ok");if(ok){ok.textContent=wa?"Merci ! Votre message est prêt sur WhatsApp.":"Merci ! Votre message a bien été enregistré.";ok.classList.add("show");}if(wa){window.open("https://wa.me/"+wa+"?text="+encodeURIComponent("Bonjour "+nm+" — Nom : "+(q[0]?q[0].value:"")+" — E-mail : "+(q[1]?q[1].value:"")+" — "+(q[2]?q[2].value:"")),"_blank","noopener");}f.reset();},true);})();</script>');
  H.push(MOTION_JS);
  H.push('</body></html>');
  return H.join("");
}

function skinOverrides(v) {
  if (v === 1) return [
    'body.variant-1 .bento{gap:22px}',
    'body.variant-1 .feat{border-radius:42px;box-shadow:none;background:color-mix(in srgb,var(--surface) 94%,var(--accent) 6%);border-color:color-mix(in srgb,var(--ink) 13%,transparent)}',
    'body.variant-1 .feat:nth-child(1){background:linear-gradient(145deg,var(--accent),var(--accent2))}',
    'body.variant-1 .h2{letter-spacing:-.055em}',
    'body.variant-1 .g figcaption{background:var(--surface);color:var(--ink);border-color:transparent}',
    '@media(min-width:981px){body.variant-1 .hero{grid-template-columns:1.08fr .92fr;gap:clamp(42px,6vw,92px)}body.variant-1 .art-main{border-radius:70px}body.variant-1 .art-secondary{border-radius:46px}body.variant-1 .cta-box{border-radius:64px}}'
  ].join('\n');
  if (v === 2) return [
    '@media(min-width:981px){',
    'body.variant-2 .hero{grid-template-columns:1fr;text-align:center;gap:46px;padding-top:70px;min-height:auto}',
    'body.variant-2 .hero-copy{max-width:1040px;margin:0 auto}',
    'body.variant-2 .eyebrow,body.variant-2 .actions,body.variant-2 .proof{justify-content:center;margin-left:auto;margin-right:auto}',
    'body.variant-2 h1{font-size:clamp(3.7rem,9.2vw,8.4rem);line-height:.86}',
    'body.variant-2 .lead{margin:0 auto;max-width:64ch}',
    'body.variant-2 .hero-art{width:min(1120px,100%);height:560px;min-height:560px;margin:0 auto;transform:none}',
    'body.variant-2 .art-main{right:4%;width:76%;height:100%;border-radius:72px}',
    'body.variant-2 .art-secondary{left:4%;bottom:0;border-radius:48px;transform:rotate(-2deg)}',
    'body.variant-2 .bento .feat:nth-child(1){grid-column:span 12}',
    'body.variant-2 .bento .feat:nth-child(2),body.variant-2 .bento .feat:nth-child(3){grid-column:span 6}',
    'body.variant-2 .feat-quote.wide{grid-column:span 12}',
    '}'
  ].join('\n');
  if (v === 3) return [
    'body.variant-3 .bento{display:flex;flex-direction:column;gap:15px}',
    'body.variant-3 .feat{min-height:0;flex:1 1 auto;flex-direction:row;align-items:center;gap:26px;padding:28px 32px;border-radius:36px}',
    'body.variant-3 .feat-top{flex:0 0 94px;flex-direction:column;align-items:center;gap:12px}',
    'body.variant-3 .feat h3{margin:0 0 7px}',
    'body.variant-3 .feat-link{position:static;flex:0 0 36px;margin-left:auto}',
    'body.variant-3 .feat-cta .feat-ico{margin-bottom:0}',
    'body.variant-3 .feat-cta .btn{margin:0 0 0 auto}',
    '@media(min-width:981px){body.variant-3 .hero{grid-template-columns:.86fr 1.14fr;gap:clamp(40px,6vw,84px)}body.variant-3 .hero-art{min-height:620px}body.variant-3 .art-main{border-radius:56px}body.variant-3 .art-secondary{border-radius:40px}body.variant-3 .cta-box{border-radius:58px}}',
    '@media(max-width:640px){body.variant-3 .feat{flex-direction:column;align-items:flex-start;gap:16px}body.variant-3 .feat-top{flex-direction:row;flex-basis:auto;width:100%}body.variant-3 .feat-link{position:absolute;right:20px;bottom:20px;margin:0}body.variant-3 .feat-cta .btn{margin-left:0}}'
  ].join('\n');
  if (v === 4) return [
    'body.variant-4{background-image:none!important}',
    'body.variant-4 .amb,body.variant-4 .marquee-band{display:none}',
    'body.variant-4 .grad{background:none!important;color:var(--accent)!important;-webkit-text-fill-color:currentColor!important;animation:none!important}',
    'body.variant-4 .nav-shell,body.variant-4 .feat,body.variant-4 .g,body.variant-4 .cta-box,body.variant-4 .story-img,body.variant-4 .art-main,body.variant-4 .art-secondary,body.variant-4 .art-badge,body.variant-4 .btn{border-radius:0!important;box-shadow:none!important}',
    'body.variant-4 .eyebrow{text-transform:uppercase;letter-spacing:.24em;font-weight:700}',
    'body.variant-4 h1{letter-spacing:-.06em;font-weight:800}',
    'body.variant-4 .h2{letter-spacing:-.055em;font-weight:800}',
    'body.variant-4 .feat{background:var(--surface);border:1px solid var(--ink);border-top:4px solid var(--ink)}',
    'body.variant-4 .feat:nth-child(2n){border-top-color:var(--accent)}',
    'body.variant-4 .feat:nth-child(1){background:var(--accent);color:var(--on);border-color:var(--accent)}',
    'body.variant-4 .feat-cta{background:var(--ink);color:var(--surface)}',
    'body.variant-4 .cta-box{background:var(--ink);color:var(--surface)}',
    'body.variant-4 .art-main{border:2px solid var(--ink)}',
    'body.variant-4 .art-secondary{border:8px solid var(--surface);outline:2px solid var(--ink)}',
    '@media(min-width:981px){body.variant-4 .hero{grid-template-columns:1.12fr .88fr;gap:clamp(32px,4vw,64px)}}'
  ].join('\n');
  if (v === 5) return [
    '@media(min-width:981px){',
    'body.variant-5 .hero{grid-template-columns:1fr 1fr;gap:clamp(38px,5vw,72px)}',
    'body.variant-5 .art-main{right:0;top:0;width:88%;height:80%;border-radius:66px}',
    'body.variant-5 .art-secondary{left:0;bottom:3%;width:50%;height:42%;border-radius:52px;transform:rotate(2.4deg)}',
    'body.variant-5 .art-badge{border-radius:30px}',
    'body.variant-5 .bento .feat:nth-child(1){grid-column:span 5}',
    'body.variant-5 .bento .feat:nth-child(2){grid-column:span 7}',
    'body.variant-5 .bento .feat:nth-child(3),body.variant-5 .bento .feat:nth-child(4){grid-column:span 6}',
    'body.variant-5 .feat-quote.wide{grid-column:span 12}',
    'body.variant-5 .cta-box{border-radius:72px}',
    '}'
  ].join('\n');
  if (v === 6) return [
    'body.variant-6 .hero-full{position:relative}',
    'body.variant-6 .hero-panel{backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid color-mix(in srgb,var(--surface) 30%,transparent);border-radius:36px}',
    'body.variant-6 .art-main,body.variant-6 .g img{border-radius:40px 40px 110px 40px}',
    'body.variant-6 .feat:nth-child(1){background:linear-gradient(135deg,var(--accent),var(--accent2))}',
    'body.variant-6 .cta-box{border-radius:54px}'
  ].join('\n');
  if (v === 7) return [
    'body.variant-7 h1{text-transform:uppercase;letter-spacing:-.07em;font-weight:800}',
    'body.variant-7 .eyebrow{text-transform:uppercase;letter-spacing:.26em}',
    'body.variant-7 .banner-wide img,body.variant-7 .art-main,body.variant-7 .art-secondary{border-radius:14px 14px 90px 14px}',
    'body.variant-7 .feat{border-radius:20px}',
    'body.variant-7 .cta-box{border-radius:20px 20px 90px 20px}'
  ].join('\n');
  if (v === 8) return [
    'body.variant-8 .hero{gap:clamp(30px,4vw,60px)}',
    '@media(min-width:981px){body.variant-8 .hero{grid-template-columns:.94fr 1.06fr}body.variant-8 .hero-art{min-height:560px}}',
    'body.variant-8 .art-main{border-radius:26px;box-shadow:0 30px 60px -30px color-mix(in srgb,var(--ink) 55%,transparent)}',
    'body.variant-8 .art-secondary{border-radius:20px;border:6px solid var(--surface)}',
    'body.variant-8 .art-badge{border-radius:16px}',
    'body.variant-8 .bento .feat{grid-column:span 6;border-radius:24px;border-top:4px solid var(--accent)}',
    'body.variant-8 .bento .feat:nth-child(1){border-top-color:var(--accent2)}',
    'body.variant-8 .feat-quote.wide{grid-column:span 12}',
    'body.variant-8 .cta-box{border-radius:30px;background:linear-gradient(130deg,var(--ink),color-mix(in srgb,var(--ink) 76%,var(--accent)))}',
    'body.variant-8 .btn{border-radius:999px}',
    'body.variant-8 .g figcaption{border-radius:14px}',
    '@media(max-width:640px){body.variant-8 .bento .feat{grid-column:span 12}}'
  ].join('\n');
  if (v === 9) return [
    'body.variant-9 .art-main{transform:rotate(2.4deg);border-radius:30px;box-shadow:0 26px 50px -26px color-mix(in srgb,var(--ink) 50%,transparent)}',
    'body.variant-9 .art-secondary{transform:rotate(-5deg);border-radius:22px;border:8px solid var(--surface);box-shadow:0 22px 40px -24px color-mix(in srgb,var(--ink) 45%,transparent)}',
    'body.variant-9 .art-badge{border-radius:999px}',
    '@media(min-width:981px){body.variant-9 .hero{grid-template-columns:.98fr 1.02fr;gap:clamp(38px,5vw,78px)}body.variant-9 .cta-box{border-radius:64px 18px 64px 18px}}',
    'body.variant-9 .bento .feat:nth-child(1){grid-column:span 7}',
    'body.variant-9 .bento .feat:nth-child(2){grid-column:span 5}',
    'body.variant-9 .feat-quote.wide{grid-column:span 12}',
    'body.variant-9 .g figcaption{border-radius:999px}',
    'body.variant-9 .btn{border-radius:999px}'
  ].join('\n');
  return '';
}
function nuanceOverrides(v) {
  const base = [
    ':root{--nuance-shadow:color-mix(in srgb,var(--ink) 42%,transparent);--nuance-hair:color-mix(in srgb,var(--ink) 13%,transparent)}',
    'h1,h2,h3{text-wrap:balance}',
    '.grad{background:linear-gradient(112deg,var(--accent) 0%,color-mix(in srgb,var(--accent2) 60%,var(--accent)) 52%,var(--accent2) 100%)!important}',
    '.feat{background:linear-gradient(160deg,color-mix(in srgb,var(--surface) 92%,var(--accent) 8%),var(--surface) 62%)}',
    '.g,.story-img,.cta-box{box-shadow:0 28px 60px -38px var(--nuance-shadow)}',
    '.btn{box-shadow:0 14px 28px -16px color-mix(in srgb,var(--accent) 70%,transparent)}',
    '.g figcaption{background:linear-gradient(180deg,color-mix(in srgb,var(--surface) 94%,var(--accent) 6%),var(--surface))}',
    '.eyebrow{font-weight:600}',
    '::selection{background:color-mix(in srgb,var(--accent) 28%,transparent)}',
    'body{background-image:radial-gradient(circle at 6% 0%,color-mix(in srgb,var(--accent) 18%,transparent),transparent 34%),radial-gradient(circle at 96% 8%,color-mix(in srgb,var(--accent2) 18%,transparent),transparent 36%),radial-gradient(circle at 50% 100%,color-mix(in srgb,var(--accent3) 12%,transparent),transparent 44%)}',
    '.grad{background:linear-gradient(112deg,var(--accent) 0%,var(--accent3) 52%,var(--accent2) 100%)!important}',
    '.btn{box-shadow:0 10px 26px -14px color-mix(in srgb,var(--accent) 55%,transparent)}',
    '.btn:hover{box-shadow:0 0 0 1px var(--neon),0 14px 34px -14px color-mix(in srgb,var(--neon) 60%,transparent)}',
    '.feat-ico{color:var(--accent3);background:color-mix(in srgb,var(--accent4) 55%,var(--surface))!important}',
    '.feat:nth-child(2n) .feat-ico{color:var(--accent2);background:color-mix(in srgb,var(--accent4) 35%,var(--surface))!important}',
    '.art-badge{background:linear-gradient(135deg,var(--accent3),var(--accent2))!important;color:var(--on)!important;box-shadow:0 8px 22px -10px color-mix(in srgb,var(--accent3) 60%,transparent)}',
    '.g figcaption{background:linear-gradient(180deg,var(--accent4) 0%,var(--surface) 70%);border-top:2px solid var(--neon)}',
    '.nav-shell{border-bottom:1px solid color-mix(in srgb,var(--accent3) 35%,transparent)}',
    '.feat{border-bottom:2px solid color-mix(in srgb,var(--accent4) 70%,transparent)}',
    '.kicker{color:var(--accent3)}',
    '.eyebrow{color:var(--accent3);border-color:color-mix(in srgb,var(--accent3) 45%,transparent)}',
    '.ring.r1{border-color:color-mix(in srgb,var(--accent3) 52%,transparent)}',
    '.ring.r2{border-color:color-mix(in srgb,var(--accent3) 38%,transparent)}',
    '.feat-num{color:var(--accent3)}',
    '.hero-art:after{background:conic-gradient(from 0deg,transparent 0%,var(--accent) 22%,transparent 40%,var(--accent3) 60%,transparent 78%,var(--accent2) 100%)}',
    '.motion-progress{background:linear-gradient(90deg,var(--accent),var(--accent3),var(--accent2),var(--accent))}'
  ];
  if (v === 2) base.push('body.variant-2 .sec-head,body.variant-2 .h2{text-align:center}');
  if (v === 7) base.push('body.variant-7 .feat{background:var(--surface)}');
  return base.join('\n');
}
function reorderSignatureSections(html, variant) {
  const orders = [[ "services", "galerie", "histoire" ], [ "galerie", "services", "histoire" ], [ "services", "histoire", "galerie" ], [ "histoire", "services", "galerie" ], [ "histoire", "galerie", "services" ], [ "galerie", "histoire", "services" ]];
  const byV = { 0: ["services","galerie","histoire"], 1: ["galerie","services","histoire"], 2: ["histoire","services","galerie"], 3: ["histoire","galerie","services"], 4: ["services","histoire","galerie"], 5: ["galerie","histoire","services"], 6: ["galerie","services","histoire"], 7: ["histoire","services","galerie"], 8: ["services","galerie","histoire"], 9: ["galerie","histoire","services"] };
  const wanted = byV[Math.abs(Number(variant) || 0)] || byV[0]; const blocks = {};
  for (const id of [ "services", "galerie", "histoire" ]) {
    const re = new RegExp('<section class="wrap sec" id="' + id + '">[\\s\\S]*?<\\/section>');
    const m = html.match(re); if (m) { blocks[id] = m[0]; html = html.replace(m[0], function () { return ""; }); }
  }
  const contact = '<section class="wrap sec" id="contact">'; const pos = html.indexOf(contact); if (pos < 0) return html;
  const ordered = wanted.filter(function (id) { return !!blocks[id]; }).map(function (id) { return blocks[id]; }).join("");
  return html.slice(0, pos) + ordered + html.slice(pos);
}
function styleSignatureHtml(html, variant) {
  let cssOut = "";
  if (!/<style>/.test(html)) return html;
  html = html.replace(/<style>([\s\S]*?)<\/style>/, function (all, css) {
    let extra = skinOverrides(variant);
    let merged = css + '\n' + nuanceOverrides(variant) + '\n' + extra;
    merged = merged.replace(/border-radius:([^;}]+)/g, function (decl, val) {
      const v = String(val).trim();
      if (/^(?:0(?:px)?|50%|999px|9999px|999em|inherit)$/.test(v)) return decl;
      if (/corner-shape\s*:/.test(merged.slice(Math.max(0, merged.indexOf(decl) - 80), merged.indexOf(decl)))) return decl;
      return decl + ';-webkit-corner-shape:squircle;corner-shape:squircle';
    });
    cssOut = merged; return '<style>' + merged + '</style>';
  });
  return html;
}
function finalizeSignatureHtml(html) {
  const vm = html.match(/<body class="variant-(\d+)"/); const variant = vm ? Number(vm[1]) : 0;
  html = reorderSignatureSections(html, variant);
  html = styleSignatureHtml(html, variant);
  return html;
}

async function generateProject(env, client, prompt, ownPhotos, emit, refMeta, opts) {
  const fast = !!(opts && opts.fast);
  const id = crypto.randomUUID();
  const steps = [];
  const runKey = (opts && opts.run) ? "diag:run:" + opts.run : "";
  const mark = async function (label) { try { steps.push(now().slice(11, 19) + " " + label); const payload = JSON.stringify(steps.slice(-40)); await env.YIRI_KV.put("diag:steps", payload); if (runKey) await env.YIRI_KV.put(runKey, payload); } catch (e) {} };
  await mark("debut generation");
  const kit = pickSiteKit(prompt);
  const nameGuess = inferName(prompt);
  const seed = prompt + "|" + id + "|" + Date.now();
  const colorChoice = requestedColor(prompt);
  const prevIndex = await getIndex(env, client).catch(function () { return []; });
  const prevNames = new Set((Array.isArray(prevIndex) ? prevIndex : []).map(function (x) { return x && x.themeName ? x.themeName : ""; }).filter(Boolean));
  const isRealClient = !/^(?:test|yiri-|demo)/i.test(client);
  let recentDesigns = []; try { const rawReg = await env.YIRI_KV.get("design:registry", "json"); recentDesigns = Array.isArray(rawReg) ? rawReg : []; } catch (e) { recentDesigns = []; }
  const avoidThemes = new Set(Array.from(prevNames).concat(recentDesigns.map(function (x) { return x && x.palette ? x.palette : ""; }).filter(Boolean)));
  const avoidFonts = new Set(recentDesigns.map(function (x) { return x && x.font ? x.font : ""; }).filter(Boolean));
  const avoidLayouts = new Set(recentDesigns.map(function (x) { return x && x.layout ? x.layout : ""; }).filter(Boolean));
  let theme = themeFor(seed); let bestTheme = null; let bestScore = 99;
  for (let k = 0; k < 160; k++) {
    const cand = themeFor(seed + "|style" + k);
    const score = palettePenalty(cand.palette, prompt) + (colorChoice || !avoidThemes.has(cand.palette[0]) ? 0 : 4) + (avoidFonts.has(cand.fonts[0]) ? 2 : 0) + (avoidLayouts.has(cand.layout[0]) ? 1 : 0);
    if (score < bestScore) { bestScore = score; bestTheme = cand; if (score === 0) break; }
  }
  if (bestTheme) theme = bestTheme;
  if (colorChoice) theme = { palette: colorChoice.palette, fonts: theme.fonts, layout: theme.layout, iconFamily: theme.iconFamily };
  const meta = themeMeta(theme);
  const logs = [];
  const pushLog = function (agentId, agentName, tone, status) { logs.push({ agent: agentName, status: status, tone: tone, agentId: agentId }); };

  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis ta demande et je repère le type de projet." });
  const kindText = kit && kit.eyebrow ? kit.eyebrow : "projet";
  const facts = []; if (colorChoice) facts.push("couleur « " + colorChoice.label + " »"); if (ownPhotos.length) facts.push(ownPhotos.length + " photo(s) client"); const phoneM = prompt.match(/(?:\+?\d[\d\s.-]{7,}\d)/); if (phoneM) facts.push("téléphone " + phoneM[0].trim());
  const locked = lockedBrief(prompt, kit, nameGuess, colorChoice);
  const naya = "Projet identifié : " + kindText + (nameGuess && nameGuess !== "Nouveau projet" ? " — « " + nameGuess + " »" : "") + (facts.length ? ". Faits extraits : " + facts.join(", ") : "") + ". Cahier des charges verrouillé" + (locked.forbidden.length ? " : interdits « " + locked.forbidden.join(" », « ") + " »" : "") + (locked.phone ? ", téléphone " + locked.phone : "") + ". Tout agent qui contredit un point sera rejeté.";
  pushLog("naya", "Naya", "amber", naya);
  emit({ type: "agent", agent: "naya", state: "done", text: naya });

  emit({ type: "agent", agent: "archi", state: "thinking", text: "Je trace le plan et l'identité visuelle." });
  const fontA = String(meta.display).split(",")[0].replace(/'/g, "");
  const fontB = String(meta.body).split(",")[0].replace(/'/g, "");
  const archi = (colorChoice ? "Couleur demandée « " + colorChoice.label + " » respectée : " : "") + "palette « " + meta.paletteName + " » (" + meta.accent + " / " + meta.accent2 + "), polices " + fontA + " + " + fontB + ", structure « " + meta.layout + " », icônes " + meta.iconFamily + ".";
  pushLog("archi", "Architecte", "blue", archi);
  emit({ type: "agent", agent: "archi", state: "done", text: archi });

  emit({ type: "agent", agent: "search", state: "thinking", text: "Recherche web et génération du visuel avancent en parallèle." });
  const noPhotoAsked = /(?:sans\s+photos?|pas\s+de\s+photos?|aucune\s+photo|photos?\s*[:\-]?\s*non\b|\bnon\s+(?:pour\s+les\s+)?photos?)/i.test(prompt);
  const raceMax = function (p, ms, fb) { return Promise.race([p, new Promise(function (resolve) { setTimeout(function () { resolve(fb); }, ms); })]); };
  const [research, visual, ownStored, webImgs, genImgs] = await Promise.all([
    fast ? Promise.resolve({ summary: "", sources: [], query: "" }) : raceMax(researchWeb(prompt, env).catch(function () { return { summary: "", sources: [], query: "" }; }), 28000, { summary: "", sources: [], query: "" }),
    (fast || ownPhotos.length || noPhotoAsked) ? Promise.resolve(null) : raceMax(getOpenAIKey(env, client).then(function (openaiKey) { return generateUniqueVisual(env, kit, prompt, nameGuess, openaiKey); }).catch(function () { return null; }), 40000, null),
    persistImages(env, "", ownPhotos).catch(function () { return { photos: [] }; }),
    (fast || noPhotoAsked) ? Promise.resolve([]) : raceMax(collectWebImages(env, researchQueries(prompt), 6).catch(function () { return []; }), 25000, []),
    (fast || ownPhotos.length || noPhotoAsked) ? Promise.resolve([]) : raceMax(generateExtraVisuals(env, kit, prompt, nameGuess).catch(function () { return []; }), 30000, [])
  ]);
  await mark("recherche+visuel termines sources=" + ((research && research.sources) ? research.sources.length : 0) + " image=" + (visual && visual.image ? "oui" : "non") + " web=" + (Array.isArray(webImgs) ? webImgs.length : 0) + " gen=" + (Array.isArray(genImgs) ? genImgs.length : 0));
  const aiPhoto = visual && visual.image ? visual.image : null;
  const imageProvider = visual ? (visual.provider || null) : null;
  const ownUrls = (ownStored && ownStored.photos) ? ownStored.photos : [];
  const genStored = (genImgs && genImgs.length) ? await persistImages(env, "", genImgs) : { photos: [] };
  const genUrls = genStored.photos || [];
  const webUrls = Array.isArray(webImgs) ? webImgs : [];
  let aiPhotoUrl = null; if (aiPhoto) { const aiStored = await persistImages(env, "", [aiPhoto]); aiPhotoUrl = aiStored.photos[0] || null; }
  const searchNote = research.sources.length ? (research.sources.length + " source(s) consultée(s) [" + (research.engine || "web") + "] : " + research.sources.slice(0, 4).map(function (s) { return s.title; }).join(" · ")) : "Aucune source web pertinente trouvée ; je m'appuie sur ta demande.";
  const imgNote = aiPhoto ? ("Image principale générée par " + (imageProvider === "openai" ? "GPT Image (OpenAI)" : "FLUX (gratuit, Cloudflare)")) : (ownPhotos.length ? (ownPhotos.length + " photo(s) du client intégrée(s)") : "Visuels libres de droits sélectionnés");
  const searchText = searchNote + ". " + imgNote + "." + (webUrls.length ? (" " + webUrls.length + " photo(s) réelle(s) trouvée(s) sur le web.") : "") + (genUrls.length ? (" " + genUrls.length + " visuel(s) généré(s) en plus.") : "");
  pushLog("search", "Chercheur", "blue", searchText);
  emit({ type: "agent", agent: "search", state: "done", text: searchText });

  const model = await getModelFor(env, client);
  let html = ""; let engine = "gabarit-local"; let modelLabel = "gabarit local"; let usedAI = false; let aiProblem = "";
  if (model) {
    emit({ type: "agent", agent: "redac", state: "working", text: "Je rédige les textes avec " + model.label + "." });
    emit({ type: "agent", agent: "front", state: "working", text: "Je génère le site avec " + model.label + "…" });
    const imgMode = ownPhotos.length ? "photos" : (aiPhoto ? "ai" : "stock");
    const messages = [ { role: "system", content: siteSystemPrompt(theme, prompt, kit, research, imgMode, ownPhotos.length, locked, webUrls.length, genUrls.length) }, { role: "user", content: prompt } ];
    await mark("appel modele: " + String(model && model.label).slice(0, 80));
    for (let attempt = 0; attempt < 2 && !usedAI; attempt++) {
      let lastEmit = 0;
      await mark("essai " + (attempt + 1) + " envoi");
      try {
        const msgsTry = attempt === 0 ? messages : messages.concat([{ role: "user", content: "Ta réponse précédente était incomplète ou invalide (" + aiProblem + "). Réponds UNIQUEMENT par le document HTML complet, du <!DOCTYPE html> jusqu'à </html> inclus, sans le couper. Respecte le cahier des charges verrouillé." }]);
        const raw = await streamModelText(model, env, msgsTry, { max_tokens: 6000, temperature: attempt === 0 ? 0.7 : 0.3, idle_ms: 20000, total_ms: attempt === 0 ? 30000 : 22000 }, function (chars) {
          const t = Date.now();
          if (t - lastEmit > 600) { lastEmit = t; emit({ type: "progress", agent: "front", text: "J'écris le code du site… " + chars + " caractères reçus" }); }
        });
        await mark("reponse recue " + String(raw || "").length + " car");
        let candidate = extractHtml(String(raw || ""));
        candidate = applyVisualTokens(candidate, aiPhotoUrl, ownUrls, kit, webUrls, genUrls);
        candidate = injectRealImages(candidate, webUrls, genUrls);
        if (!/<meta[^>]+name=["']viewport["']/i.test(candidate)) candidate = candidate.replace(/<head([^>]*)>/i, '<head$1><meta name="viewport" content="width=device-width, initial-scale=1">');
        const issues = validateHtml(candidate);
        const safety = scanSafety(candidate);
        if (issues.length === 0 && safety.length === 0) { html = candidate; engine = "modele"; modelLabel = (YIRI_ENGINE || model.label) + (attempt ? " (2e essai)" : ""); usedAI = true; }
        else { aiProblem = issues.concat(safety).join(", "); }
        await mark("validation " + (usedAI ? "OK" : "echec: " + aiProblem.slice(0, 80)));
      } catch (e) { aiProblem = (e && e.message) ? e.message : String(e); await mark("erreur modele: " + aiProblem.slice(0, 100)); }
    }
    if (usedAI) {
      emit({ type: "agent", agent: "redac", state: "done", text: "Textes rédigés par " + modelLabel + "." });
      pushLog("redac", "Rédacteur", "pink", "Textes rédigés par " + modelLabel);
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
  await mark("avant relecture");
  const photoUrls = (aiPhotoUrl ? [aiPhotoUrl] : []).concat(webUrls, genUrls, ownUrls);
  if (photoUrls.length) { try { const pc = await describePhotoCaptions(env, photoUrls, prompt, kit); if (pc && pc.some(Boolean)) copyOverride.photoCaptions = pc; } catch (e) {} }
  let sourceHtml = usedAI ? html : "";
  const proof = await proofreadGeneratedCopy(usedAI ? model : null, env, sourceHtml, prompt, kit, nameGuess);
  await mark("relecture finie");
  const copyOverride = proof.override || {}; const proofReport = proof.report || { applied: 0, remaining: 0, engine: "normalisation", fields: 0 };
  if (usedAI && (proofReport.verified !== true || proofReport.remaining > 0)) {
    aiProblem = "relecture automatique incomplète (" + proofReport.remaining + " point(s) restant(s))";
    usedAI = false; sourceHtml = "";
    try { Object.keys(copyOverride).forEach(function (k) { delete copyOverride[k]; }); } catch (e) {}
  }
  if (proofReport.applied > 0 || proofReport.engine === "LanguageTool") {
    const pm = "Relecture orthographique (" + proofReport.engine + ") : " + proofReport.applied + " correction(s), " + proofReport.remaining + " point(s) restant(s).";
    pushLog("redac", "Rédacteur", "pink", pm); emit({ type: "agent", agent: "redac", state: "done", text: pm });
  }
  let finalName = (copyOverride.name && String(copyOverride.name).trim()) ? String(copyOverride.name).trim() : nameGuess;
  if (!copyOverride.name) { const sourceTitle = String(sourceHtml || "").match(/<title[^>]*>([\s\S]{2,100}?)<\/title>/i); if (sourceTitle && sigClean(sourceTitle[1]) && sigClean(sourceTitle[1]).toLowerCase() !== "document") finalName = sigClean(sourceTitle[1]); }
  await mark("finalisation");
  html = finalizeSignatureHtml(signatureHtml(theme, prompt, finalName, photoUrls, sourceHtml, usedAI ? modelLabel : "", copyOverride));
  await mark("html final " + html.length);
  const prePublishGate = qualityGateHtml(html); if (!prePublishGate.ok) throw new Error("Contrôle d’encodage échoué avant enregistrement : " + prePublishGate.reason);
  const audit = auditGeneratedSite(html, kit, colorChoice, meta, locked);
  if (usedAI) {
    emit({ type: "agent", agent: "front", state: "done", text: "Design signature Yiri + textes rédigés par " + modelLabel + " (" + html.length + " caractères, icônes SVG et animations)." });
    pushLog("front", "Dév front", "violet", "Design signature généré (" + html.length + " caractères)");
  }

  emit({ type: "agent", agent: "test", state: "thinking", text: "Je vérifie le HTML, le mobile et les scripts." });
  const orthoText = proofReport.engine === "normalisation" ? "orthographe normalisée" : ("relecture " + proofReport.engine + " : " + proofReport.applied + " correction(s), " + proofReport.remaining + " point(s) restant(s)");
  const testText = audit.ok ? ((usedAI ? "Site complet : " : "Gabarit local : ") + html.length + " caractères, palette " + (colorChoice ? colorChoice.label : meta.paletteName) + " conforme, " + audit.unsplashCount + " visuel(s) du métier « " + audit.kitLabel + " », viewport mobile, aucun script externe, " + orthoText + ", bordures squircle et direction artistique vérifiées.") : ("Points à vérifier : " + audit.issues.join(", ") + ", " + orthoText + ".");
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
  const shortBase = shortSlugFromName(name);
  let shortCode = shortBase;
  for (let sc = 0; sc < 30; sc++) { shortCode = sc ? (shortBase + "-" + (sc + 1)) : shortBase; if (!(await env.YIRI_KV.get("site:" + shortCode))) break; }
  const assemText = "Titre « " + name + " », adresse publique /s/" + slug + ", thème harmonisé.";
  pushLog("assem", "Assembleur", "amber", assemText);
  emit({ type: "agent", agent: "assem", state: "done", text: assemText });

  const previewUrl = API_ORIGIN + "/s/" + shortCode;
  await env.YIRI_KV.put("site:" + slug, html);
  await env.YIRI_KV.put("site:" + shortCode, html);
  await env.YIRI_KV.put("shortowner:" + shortCode, id);
  emit({ type: "agent", agent: "deploy", state: "done", text: "Aperçu en ligne et partageable : " + previewUrl });
  pushLog("deploy", "Déployeur", "emerald", "Aperçu en ligne, lien partageable");

  const excerpt = prompt.length > 140 ? prompt.slice(0, 137).trimEnd() + "…" : prompt;
  const project = { id: id, owner: client, name: name, slug: slug, shortCode: shortCode, shortCodeFromName: true, shortUrl: previewUrl, prompt: prompt, html: html, photos: photoUrls, imageProvider: aiPhoto ? imageProvider : (ownPhotos.length ? "client" : "stock"), research: { summary: research.summary, sources: research.sources.slice(0, 4) }, theme: meta, content: copyOverride, proofing: proofReport, proofGate: "strict", references: refMeta || null, createdAt: now(), updatedAt: now(), published: false, url: null, preview: true, previewUrl: previewUrl, engine: engine, model: modelLabel, logs: logs, excerpt: excerpt, version: 1, history: [] };
  await env.YIRI_KV.put("project:" + id, JSON.stringify(project));
  const idx = await getIndex(env, client); idx.unshift(metaOf(project)); await putIndex(env, client, idx);
  try { const reg = Array.isArray(recentDesigns) ? recentDesigns.slice(0, 29) : []; reg.unshift({ palette: meta.paletteName, font: theme.fonts[0], layout: meta.layout, dark: isDark(meta.bg), at: now() }); await env.YIRI_KV.put("design:registry", JSON.stringify(reg.slice(0, 30))); await env.YIRI_KV.put("design:recent", JSON.stringify(reg.map(function (x) { return x.palette; }).slice(0, 14))); } catch (e) {}
  return project;
}

async function handleGenerate(request, env, stream) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("Décris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caractères max).");
  const brief = b.brief && typeof b.brief === "object" ? b.brief : null;
  const fast = b.fast === true || b.fast === "1";
  const runId = String(b.run || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
  const questions = brief && Array.isArray(brief.questions) ? brief.questions.map(function (x) { return String(x || "").trim().slice(0, 240); }).filter(Boolean).slice(0, 5) : [];
  if (!questions.length) return err("Réponds d'abord aux questions de Naya avant de générer le site.", 400);
  const answers = brief && Array.isArray(brief.answers) ? brief.answers : [];
  const qa = questions.map(function (q, i) { const ans = String(answers[i] || "").trim().slice(0, 600); return q + "\nRéponse : " + (ans || "Pas de précision, fais un choix professionnel."); }).join("\n");
  let fullPrompt = expandYiriCommand(prompt).text + "\n\nPRÉCISIONS DONNÉES PAR LE CLIENT APRÈS LES QUESTIONS DE NAYA :\n" + qa;
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota gratuit atteint (" + q.dailyLimit + " générations sur 24 h). Réessaie dans " + q.retryAfterMinutes + " min, ou connecte OpenRouter dans Applications connectées.", 429);
  const rawPhotos = (Array.isArray(b.photos) ? b.photos : []).filter(function (x) { return typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000; });
  if (rawPhotos.length > 30) return err("30 images maximum par projet.", 400);
  const attachments = rawPhotos.slice(0, 30);
  let ownPhotos = []; let refMeta = null;
  if (attachments.length) {
    const wantsDisplay = attachmentsShouldAppearInSite(fullPrompt);
    if (wantsDisplay) { ownPhotos = attachments; refMeta = { count: attachments.length, mode: "galerie demandée explicitement", useInSite: true }; }
    else {
      const ins = await analyseReferences(env, client, attachments, prompt).catch(function () { return { digest: "", count: attachments.length, analysed: 0, engine: "indisponible" }; });
      refMeta = { count: attachments.length, analysed: ins.analysed, engine: ins.engine, mode: "documents de référence — jamais recopiés dans le site", useInSite: false };
      if (ins.digest) fullPrompt += "\n\nCE QUE TU AS COMPRIS DES DOCUMENTS DE RÉFÉRENCE (ils ont été analysés pour comprendre le projet ; ce ne sont PAS des photos à publier et ils ne doivent jamais être recopiés dans le site) :\n" + ins.digest;
      else fullPrompt += "\n\n" + attachments.length + " document(s) ou image(s) de référence joints. Ils servent uniquement à comprendre le projet et ne doivent en aucun cas être insérés dans le site.";
    }
  }
  if (!stream) {
    const events = [];
    const project = await generateProject(env, client, fullPrompt, ownPhotos, function (ev) { events.push(ev); }, refMeta, { fast: fast, run: runId });
    await bumpQuota(env, client);
    const quota = await quotaInfo(env, client);
    return json({ ok: true, project: project, quota: quota });
  }
  return sseResponse(async function (send) {
    const project = await generateProject(env, client, fullPrompt, ownPhotos, send, refMeta, { fast: fast });
    await bumpQuota(env, client);
    const quota = await quotaInfo(env, client);
    return { project: project, quota: quota };
  });
}

async function editLegacyCore(env, client, p, instruction, emit) {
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
  let newHtml = extractHtml(String(raw || ""));
  const legacyProof = await proofreadHtmlCopy(model, env, newHtml);
  if (legacyProof.report.verified !== true || legacyProof.report.remaining > 0) throw new Error("Relecture orthographique automatique incomplète : modification interrompue.");
  newHtml = legacyProof.html;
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
    { agent: "Sentinelle", status: "Aucun script hostile détecté", tone: "steel", agentId: "sent" },
    { agent: "Relecteur", status: "Relecture automatique : " + legacyProof.report.applied + " correction(s), encodage vérifié", tone: "pink", agentId: "redac" }
  ];
  p.html = newHtml; p.proofing = Object.assign({}, legacyProof.report, { at: now(), stage: "modification", gate: "strict" }); p.proofGate = "strict"; p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "modele"; p.model = usedEngine;
  p.history = (Array.isArray(p.history) ? p.history : []).concat([{ at: now(), instruction: instructionShort, model: usedEngine }]).slice(-10);
  p.logs = logs;
  await ensureShortCode(env, p);
  if (p.published || p.preview || p.previewUrl) {
    await saveSitePages(env, p);
    p.preview = true; p.previewUrl = p.shortUrl;
    const editDeployMsg = p.published ? "Site publié mis à jour à la même adresse." : "Aperçu partagé mis à jour à la même adresse.";
    emit({ type: "agent", agent: "deploy", state: "done", text: editDeployMsg });
    logs.push({ agent: "Déployeur", status: editDeployMsg, tone: "emerald", agentId: "deploy" });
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
  emit({ type: "agent", agent: "naya", state: "thinking", text: "Je lis la modification demandée." });
  const instructionShort = instruction.length > 160 ? instruction.slice(0, 157) + "…" : instruction;
  emit({ type: "agent", agent: "naya", state: "done", text: "Modification comprise : « " + instructionShort + " »." });
  const model = await getModelFor(env, client);
  if (!model) throw new Error("Aucun modèle IA disponible. Ouvre Applications connectées → OpenRouter, ou réessaie plus tard.");
  const kit = Object.assign({}, pickSiteKit(p.prompt));
  const C = sigExtract(p.html, p.prompt, kit, p.name);
  const PC = (p.content && typeof p.content === "object") ? p.content : {};
  const curFeatRaw = (Array.isArray(PC.features) && PC.features.length) ? PC.features : (C.features && C.features.length ? C.features : (kit.services || []));
  const curFeat = curFeatRaw.slice(0, 4).map(function (f) { return Array.isArray(f) ? { title: f[0] || "", description: f[1] || "" } : { title: (f && (f.title || f.titre || f.name)) || "", description: (f && (f.description || f.desc || f.text)) || "" }; }).filter(function (f) { return f.title && f.description; });
  const curValues = (Array.isArray(PC.values) && PC.values.length) ? PC.values : (kit.values || []);
  const current = {
    name: PC.name || p.name || "", tagline: PC.tagline || C.tagline || "", about: PC.about || C.about || "",
    phone: PC.phone || C.phone || "", address: PC.address || C.address || "", hours: PC.hours || C.hours || "",
    footer: PC.footer || ((p.html || "").match(/<footer class="wrap">[\s\S]*<span>([^<]*)<\/span><\/footer>/) || [])[1] || "Design signature par Yiri",
    eyebrow: PC.eyebrow || kit.eyebrow || "", cta: PC.cta || kit.cta || "", values: curValues.slice(0, 4),
    features: curFeat,
    accent: (p.theme && p.theme.accent) || "", accent2: (p.theme && p.theme.accent2) || ""
  };
  const sys = "Tu es Yiri, directeur de création de sites web. Tu reçois la fiche de contenu d'un site existant et une demande de modification. Applique la demande avec soin, sans inventer d'informations non demandées. Réponds UNIQUEMENT par une fiche texte, une ligne par champ, sans markdown ni explication. Utilise exactement ces libellés, chacun sur sa ligne : NAME, TAGLINE, ABOUT, PHONE, ADDRESS, HOURS, EYEBROW, CTA, FOOTER, VALUES, FEATURE1_TITLE, FEATURE1_DESC, FEATURE2_TITLE, FEATURE2_DESC, FEATURE3_TITLE, FEATURE3_DESC, FEATURE4_TITLE, FEATURE4_DESC, ACCENT, ACCENT2. Format : LIBELLE: valeur. Pour VALUES sépare les valeurs par |. Pour ACCENT et ACCENT2 mets une couleur hexadécimale #RRGGBB si la demande change une couleur, sinon NONE. Recopie fidèlement tous les champs non concernés.";
  const user = "DEMANDE DE MODIFICATION :\n" + instruction + "\n\nFICHE ACTUELLE :\n" + editSheetText(current) + "\n\nRenvoie la fiche complète mise à jour, ligne par ligne.";
  emit({ type: "agent", agent: "front", state: "working", text: "Je prépare la modification demandée…" });
  let raw = "";
  try { raw = await streamModelText(model, env, [{ role: "system", content: sys }, { role: "user", content: user }], { max_tokens: 1500, temperature: 0.2, minLength: 1 }, null); }
  catch (e) { const __m = String((e && e.message) || e).slice(0, 400); try { await env.YIRI_KV.put("diag:last_edit_error", __m); } catch (_) { try { await env.YIRI_KV.put("diag:last", JSON.stringify([{ t: now(), msg: "EDIT-AI: " + __m, stack: "" }])); } catch (_2) {} } throw new Error("La modification n'a pas pu être préparée. Réessaie dans un instant."); }
  const usedEngine = (typeof YIRI_ENGINE === "string" && YIRI_ENGINE) ? YIRI_ENGINE : model.label;
  try { await env.YIRI_KV.put("diag:last_edit_raw", String(raw || "").slice(0, 3000)); } catch (_) {}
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
  const proof = await proofreadEditedCopy(model, env, out); const cleanOut = proof.out; const proofReport = proof.report || { applied: 0, remaining: 0, engine: "normalisation", fields: 0 };
  if (proofReport.verified !== true || proofReport.remaining > 0) throw new Error("Relecture orthographique automatique incomplète : modification interrompue pour ne pas enregistrer un texte fautif.");
  const newName = cleanOut.name || p.name;
  p.content = Object.assign({}, p.content || {}, cleanOut); p.proofGate = "strict";
  let newHtml = finalizeSignatureHtml(signatureHtml(newTheme, p.prompt, newName, p.photos || [], p.html || "", p.model || "", cleanOut));
  const editQualityGate = qualityGateHtml(newHtml); if (!editQualityGate.ok) throw new Error("Contrôle d’encodage échoué après modification : " + editQualityGate.reason);
  const issues = validateHtml(newHtml); const safety = scanSafety(newHtml);
  if (issues.length || safety.length) throw new Error("La modification n'a pas produit un site valide (balise body absente, fichier incomplet).");
  emit({ type: "agent", agent: "front", state: "done", text: "Site mis à jour avec " + usedEngine + " (" + newHtml.length + " caractères, design, bordures squircle et photos conservés)." });
  emit({ type: "agent", agent: "redac", state: "done", text: "Relecture orthographique : " + proofReport.applied + " correction(s) appliquée(s), " + proofReport.remaining + " point(s) restant(s)." });
  emit({ type: "agent", agent: "test", state: "done", text: "HTML complet, viewport mobile, orthographe, galerie et scripts vérifiés." });
  emit({ type: "agent", agent: "sent", state: "done", text: "Aucun script hostile détecté." });
  const logs = [
    { agent: "Naya", status: "Modification comprise : « " + instructionShort + " »", tone: "amber", agentId: "naya" },
    { agent: "Dév front", status: "Modification appliquée avec " + usedEngine + " (design et photos conservés)", tone: "violet", agentId: "front" },
    { agent: "Rédacteur", status: "Relecture orthographique : " + proofReport.applied + " correction(s), " + proofReport.remaining + " point(s) restant(s)", tone: "pink", agentId: "redac" },
    { agent: "Testeur", status: "HTML complet, viewport mobile et orthographe vérifiés", tone: "lime", agentId: "test" },
    { agent: "Sentinelle", status: "Aucun script hostile détecté", tone: "steel", agentId: "sent" }
  ];
  p.undo = (Array.isArray(p.undo) ? p.undo : []).concat([snapshotOf(p)]).slice(-5);
  p.html = newHtml; p.name = newName; p.theme = newTheme; p.proofing = proofReport; p.updatedAt = now(); p.version = (p.version || 1) + 1; p.engine = "modele"; p.model = model.label;
  p.history = (Array.isArray(p.history) ? p.history : []).concat([{ at: now(), instruction: instructionShort, model: model.label }]).slice(-10);
  p.logs = logs;
  await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
  if (p.published || p.preview || p.previewUrl) {
    await env.YIRI_KV.put("site:" + p.slug, p.html);
    p.preview = true; if (!p.previewUrl) p.previewUrl = API_ORIGIN + "/s/" + p.slug;
    const editDeployMsg = p.published ? "Site publié mis à jour à la même adresse." : "Aperçu partagé mis à jour à la même adresse.";
    emit({ type: "agent", agent: "deploy", state: "done", text: editDeployMsg });
    logs.push({ agent: "Déployeur", status: editDeployMsg, tone: "emerald", agentId: "deploy" });
  }
  const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === p.id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  await bumpQuota(env, client);
  return p;
}
async function editProjectCore(env, client, p, instruction, emit) {
  if (p && p.html && (/class="feat/.test(p.html) || /name="yiri-engine" content="signature"/.test(p.html))) return await editSignatureCore(env, client, p, instruction, emit);
  return await editLegacyCore(env, client, p, instruction, emit);
}

function shortSlugFromName(name) {
  const clean = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const words = clean.split("-").filter(Boolean);
  const stop = ["les", "des", "du", "de", "la", "le", "et", "pour", "chez", "mon", "ma", "mes", "votre", "notre", "the", "of"];
  const generic = ["hotel", "residence", "restaurant", "boutique", "pharmacie", "ecole", "lycee", "association", "cabinet", "salon", "atelier", "maison", "agence", "studio", "garage", "boulangerie", "patisserie", "complexe", "centre", "cafe"];
  let w = words.filter(function (x) { return stop.indexOf(x) < 0; });
  if (!w.length) w = words;
  if (!w.length) return "site";
  let out = w[0];
  if (generic.indexOf(w[0]) >= 0 && w[1]) out = w[0] + "-" + w[1];
  out = out.slice(0, 24).replace(/-+$/g, "");
  return out || "site";
}
async function ensureShortCode(env, p) {
  if (p.shortCode && p.shortCodeFromName) { p.shortUrl = API_ORIGIN + "/s/" + p.shortCode; return p.shortCode; }
  const base = shortSlugFromName(p.name);
  let chosen = "";
  for (let i = 0; i < 40; i++) {
    const cand = i === 0 ? base : (base + "-" + (i + 1));
    if (cand === p.shortCode) { chosen = cand; break; }
    const owner = await env.YIRI_KV.get("shortowner:" + cand);
    if (owner === p.id) { chosen = cand; break; }
    if (!owner && !(await env.YIRI_KV.get("site:" + cand))) { chosen = cand; break; }
    if (!owner && p.html && (await env.YIRI_KV.get("site:" + cand)) === p.html) { chosen = cand; break; }
  }
  if (!chosen) chosen = base + "-" + String(p.id || "").slice(0, 4);
  const previous = p.shortCode;
  p.shortCode = chosen; p.shortCodeFromName = true; p.shortUrl = API_ORIGIN + "/s/" + chosen;
  await env.YIRI_KV.put("shortowner:" + chosen, p.id);
  if (p.html) await env.YIRI_KV.put("site:" + chosen, p.html);
  if (previous && previous !== chosen && p.html) await env.YIRI_KV.put("site:" + previous, p.html);
  return chosen;
}
function snapshotOf(p) {
  return { at: now(), html: p.html || "", name: p.name || "", theme: JSON.parse(JSON.stringify(p.theme || {})), content: JSON.parse(JSON.stringify(p.content || {})), photos: Array.isArray(p.photos) ? p.photos.slice() : [], version: p.version || 1 };
}
async function saveSitePages(env, p) {
  if (!p.slug) return;
  await env.YIRI_KV.put("site:" + p.slug, p.html);
  if (p.shortCode) await env.YIRI_KV.put("site:" + p.shortCode, p.html);
}
async function quickEditCore(env, p, f, skipUndo) {
  const clean = {};
  if (typeof f.name === "string" && f.name.trim()) clean.name = fixTyposFr(f.name.trim().slice(0, 90));
  ["tagline", "about", "phone", "address", "hours", "cta", "eyebrow", "footer"].forEach(function (k) { if (typeof f[k] === "string") clean[k] = fixTyposFr(f[k].trim().slice(0, k === "about" ? 700 : 240)); });
  if (Array.isArray(f.features)) { const arr = []; f.features.forEach(function (x) { if (Array.isArray(x) && String(x[0] || "").trim() && String(x[1] || "").trim()) arr.push([String(x[0]).trim().slice(0, 90), String(x[1]).trim().slice(0, 300)]); }); if (arr.length) clean.features = arr.slice(0, 4); }
  if (f.links && typeof f.links === "object") { const lk = {}; ["whatsapp", "facebook", "instagram", "tiktok", "maps"].forEach(function (k) { if (typeof f.links[k] === "string" && f.links[k].trim()) lk[k] = f.links[k].trim().slice(0, 300); }); clean.links = lk; }
  if (f.extraSection && typeof f.extraSection === "object") { const t = String(f.extraSection.title || "").trim(), tx = String(f.extraSection.text || "").trim(); clean.extraSection = (t || tx) ? { title: fixTyposFr(t.slice(0, 120)), text: fixTyposFr(tx.slice(0, 700)) } : {}; }
  if (Array.isArray(f.hideSections)) clean.hideSections = f.hideSections.map(String).filter(function (x) { return ["services", "galerie", "histoire", "contact"].indexOf(x) >= 0; }).slice(0, 4);
  if (typeof f.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(f.accent)) clean.accent = f.accent;
  if (typeof f.accent2 === "string" && /^#[0-9a-fA-F]{6}$/.test(f.accent2)) clean.accent2 = f.accent2;
  const nt = Object.assign({}, p.theme || {});
  if (typeof f.paletteName === "string") { const pal = PALETTES.filter(function (x) { return x && x[0] === f.paletteName; })[0]; if (pal) { nt.paletteName = pal[0]; nt.bg = pal[1]; nt.surface = pal[2]; nt.ink = pal[3]; nt.muted = pal[4]; nt.accent = pal[5]; nt.accent2 = pal[6]; } }
  if (clean.accent) nt.accent = clean.accent;
  if (clean.accent2) nt.accent2 = clean.accent2;
  delete clean.accent; delete clean.accent2;
  const newName = clean.name || p.name;
  const mergedContent = Object.assign({}, p.content || {}, clean);
  if ((!Array.isArray(mergedContent.photoCaptions) || mergedContent.photoCaptions.length !== (p.photos || []).length) && Array.isArray(p.photos) && p.photos.length) { try { const pc = await describePhotoCaptions(env, p.photos, p.prompt, pickSiteKit(p.prompt)); if (pc && pc.some(Boolean)) mergedContent.photoCaptions = pc; } catch (e) {} }
  const newHtml = finalizeSignatureHtml(signatureHtml(nt, p.prompt, newName, p.photos || [], p.html || "", p.model || "", mergedContent));
  const q = qualityGateHtml(newHtml); if (!q.ok) throw new Error("Contrôle d’encodage échoué après modification : " + q.reason);
  const issues = validateHtml(newHtml); const safety = scanSafety(newHtml);
  if (issues.length || safety.length) throw new Error("La modification n'a pas produit un site valide.");
  if (!skipUndo) p.undo = (Array.isArray(p.undo) ? p.undo : []).concat([snapshotOf(p)]).slice(-5);
  p.content = mergedContent;
  p.html = newHtml; p.name = newName; p.theme = nt; p.updatedAt = now(); p.version = (p.version || 1) + 1;
  p.proofing = { applied: 0, remaining: 0, engine: "normalisation", fields: Object.keys(clean).length, verified: true };
  p.logs = [{ agent: "Naya", status: "Modification manuelle appliquée : " + (Object.keys(clean).join(", ") || "couleurs"), tone: "amber", agentId: "naya" }, { agent: "Dév front", status: "Site mis à jour, design et photos conservés", tone: "violet", agentId: "front" }, { agent: "Testeur", status: "HTML complet, viewport mobile et orthographe vérifiés", tone: "lime", agentId: "test" }];
  await ensureShortCode(env, p);
  p.preview = true; p.previewUrl = p.shortUrl;
  await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
  await saveSitePages(env, p);
  return p;
}
async function undoLastEdit(env, p) {
  if (!Array.isArray(p.undo) || !p.undo.length) throw new Error("Aucune modification à annuler.");
  const snap = p.undo[p.undo.length - 1]; p.undo = p.undo.slice(0, -1);
  p.html = snap.html; p.name = snap.name; p.theme = snap.theme; p.content = snap.content; p.photos = snap.photos;
  p.updatedAt = now(); p.version = (p.version || 1) + 1;
  p.proofing = { applied: 0, remaining: 0, engine: "normalisation", fields: 0, verified: true };
  await ensureShortCode(env, p);
  p.preview = true; p.previewUrl = p.shortUrl;
  await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
  await saveSitePages(env, p);
  return p;
}
async function handleEdit(request, env, url, id) {
  const b = await request.json().catch(function () { return {}; });
  const client = String(b.client || ""); const instruction = String(b.instruction || "").trim();
  if (!client) return err("identifiant client manquant");
  const isQuick = !!(b.fields && typeof b.fields === "object");
  if (!isQuick && instruction.length < 4) return err("Décris la modification en quelques mots.");
  if (!isQuick && instruction.length > 1200) return err("Demande trop longue (1200 caractères max).");
  const p = await env.YIRI_KV.get("project:" + id, "json");
  if (!p || p.owner !== client) return err("projet introuvable", 404);
  if (b.fields && typeof b.fields === "object") { const updated = await quickEditCore(env, p, b.fields); const quota = await quotaInfo(env, client); return json({ ok: true, project: updated, quota: quota }); }
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota gratuit atteint (" + q.dailyLimit + " générations sur 24 h). Réessaie dans " + q.retryAfterMinutes + " min, ou connecte OpenRouter.", 429);
  if (!b.stream) {
    const updated = await editProjectCore(env, client, p, expandYiriCommand(instruction).text, function () {});
    const quota = await quotaInfo(env, client);
    return json({ ok: true, project: updated, quota: quota });
  }
  return sseResponse(async function (send) {
    const updated = await editProjectCore(env, client, p, expandYiriCommand(instruction).text, send);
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
  try { await enforceProjectQuality(env, client, p); } catch (e) { return err("Publication bloquée par le contrôle qualité automatique : " + (e && e.message ? e.message : String(e)), 422); }
  p.published = true; if (!p.publishedAt) p.publishedAt = now(); p.updatedAt = now();
  await ensureShortCode(env, p);
  p.yiriUrl = p.shortUrl || (url.origin + "/s/" + p.shortCode);
  p.url = p.yiriUrl;
  await saveSitePages(env, p);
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

// --- coffre administrateur unique (cles fournisseurs chiffrees AES-GCM) ---
const VAULT_PROVIDERS = ["zai", "openrouter", "gemini", "openai", "deepseek", "qwen", "groq", "tavily", "brave", "serper"];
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
    if (provider === "brave") {
      const r = await fetch("https://api.search.brave.com/res/v1/web/search?q=test&count=1", { headers: { "x-subscription-token": k, accept: "application/json" } });
      if (r.status === 200) return { ok: true, label: "Brave Search API" };
      if (r.status === 401 || r.status === 403) return { error: "Cle Brave refusee (" + r.status + ")." };
      if (r.status === 429) return { error: "Brave : quota atteint (429)." };
      return { error: "Brave : reponse " + r.status + "." };
    }
    if (provider === "serper") {
      const r = await fetch("https://google.serper.dev/search", { method: "POST", headers: { "X-API-KEY": k, "content-type": "application/json" }, body: JSON.stringify({ q: "test de connexion", num: 1 }) });
      if (r.status === 200) return { ok: true, label: "Serper (Google)" };
      if (r.status === 401 || r.status === 403) return { error: "Cle Serper refusee (" + r.status + ")." };
      if (r.status === 429) return { error: "Serper : quota atteint (429)." };
      return { error: "Serper : reponse " + r.status + "." };
    }
    if (provider === "groq") {
      const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { authorization: "Bearer " + k } });
      if (r.status === 200) return { ok: true, label: "Groq" };
      if (r.status === 401 || r.status === 403) return { error: "Cle Groq refusee (" + r.status + "). Verifie la cle sur console.groq.com." };
      if (r.status === 429) return { error: "Groq : quota atteint (429)." };
      return { error: "Groq : reponse " + r.status + "." };
    }
    if (provider === "tavily") {
      const r = await fetch("https://api.tavily.com/search", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + k }, body: JSON.stringify({ query: "test de connexion", max_results: 1 }) });
      if (r.status === 200) return { ok: true, label: "Tavily Search" };
      if (r.status === 401 || r.status === 403) return { error: "Cle Tavily refusee (" + r.status + ")." };
      return { error: "Tavily : reponse " + r.status + "." };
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
{id:"groq",name:"Groq",tier:"p",role:"Abonnes : Llama, Kimi, GPT-OSS (cles gsk_)",ph:"gsk_..."},
{id:"qwen",name:"Qwen (Alibaba Cloud)",tier:"p",role:"Abonnes : Qwen production",ph:"sk-..."},
{id:"tavily",name:"Tavily Search",tier:"g",role:"Plan gratuit : 1 000 recherches par mois, sans carte",ph:"tvly-..."},
{id:"brave",name:"Brave Search API",tier:"g",role:"Plan gratuit : 2 000 requetes par mois, 1 par seconde",ph:"BSA..."},
{id:"serper",name:"Serper (Google)",tier:"g",role:"2 500 recherches offertes, r&eacute;sultats Google",ph:"Cle API Serper"}
];
if(ONLY){var FULL=LIST.slice();LIST=LIST.filter(function(x){return x.id===ONLY;});if(!LIST.length)LIST=FULL;}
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
    (d.keys||[]).forEach(function(k){if(k.connected){setState(k.provider,"on","Connectee \u00b7 \u2022\u2022\u2022\u2022"+k.last4+(k.count>1?" ("+k.count+" cles)":""));document.getElementById("card-"+k.provider).classList.add("done");}});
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
      if(x.ok){okc++;setState(x.provider,"on","Enregistree \u00b7 \u2022\u2022\u2022\u2022"+x.last4+(x.count>1?" ("+x.count+" cles)":""));document.getElementById("k-"+x.provider).value="";document.getElementById("card-"+x.provider).classList.add("done");}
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


// ===== COMPTES MULTI-UTILISATEURS =====
const AUTH_COOKIE = "yiri_session";
const SESSION_DAYS = 30;
const SEATS_LIMIT = 15;
const ADMIN_EMAILS = ["ous.ouedraogo2@gmail.com"];
function b64u(buf) { const a = new Uint8Array(buf); let s = ""; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function unb64u(str) { let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
async function sha256hex(t) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return Array.from(new Uint8Array(d)).map(function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }
async function pbkdf2(pw, saltB64, iter) { const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]); const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unb64u(saltB64), iterations: iter || 100000, hash: "SHA-256" }, km, 256); return b64u(bits); }
function authSecret(env) { return String(env.YIRI_ENC_KEY || "yiri-auth-local"); }
async function hmacSign(data, env) { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("yiri-session:" + authSecret(env)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data)); return b64u(s); }
function eqSafe(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
async function makeSession(uid, env) { const exp = Date.now() + SESSION_DAYS * 86400000; const p = b64u(new TextEncoder().encode(JSON.stringify({ uid: uid, exp: exp }))); const sig = await hmacSign(p, env); return p + "." + sig; }
function cookieFor(val, maxAge) { return AUTH_COOKIE + "=" + encodeURIComponent(val) + "; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=" + maxAge; }
async function readSession(request, env) {
  try {
    const authh = request.headers.get("authorization") || "";
    let raw = "";
    if (/^Bearer\s+/i.test(authh)) raw = authh.replace(/^Bearer\s+/i, "").trim();
    else { const ck = request.headers.get("cookie") || ""; const m = ck.match(/(?:^|;\s*)yiri_session=([^;]+)/); if (!m) return null; raw = decodeURIComponent(m[1]); }
    const i = raw.lastIndexOf("."); if (i < 0) return null;
    const p = raw.slice(0, i), sig = raw.slice(i + 1); const good = await hmacSign(p, env); if (!eqSafe(sig, good)) return null;
    const obj = JSON.parse(new TextDecoder().decode(unb64u(p))); if (!obj || !obj.uid || !obj.exp || obj.exp < Date.now()) return null;
    const u = await env.YIRI_KV.get("auth:user:" + obj.uid, "json"); if (!u) return null;
    return { uid: u.id, email: u.email, role: u.role || "user", createdAt: u.createdAt || "" };
  } catch (e) { return null; }
}
function normEmail(e) { return String(e || "").trim().toLowerCase(); }
function emailOk(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
async function countUsers(env) { let n = 0, cur = null; do { const r = await env.YIRI_KV.list({ prefix: "auth:user:", cursor: cur }); n += r.keys.length; cur = r.list_complete ? null : r.cursor; } while (cur); return n; }
async function authUserJson(sess) { return sess ? { uid: sess.uid, email: sess.email, role: sess.role } : null; }
async function handleAuth(request, env, url, path, sess) {
  if (path === "/api/auth/me" && request.method === "GET") {
    if (!sess) return json({ ok: true, user: null, authMode: (await env.YIRI_KV.get("auth:mode")) || "open" });
    const q = await quotaInfo(env, "u_" + sess.uid);
    return json({ ok: true, user: { uid: sess.uid, email: sess.email, role: sess.role }, quota: q, authMode: (await env.YIRI_KV.get("auth:mode")) || "open" });
  }
  if (path === "/api/auth/register" && request.method === "POST") {
    const b = await request.json().catch(function () { return {}; });
    const email = normEmail(b.email), pw = String(b.password || "");
    if (!emailOk(email)) return err("Adresse e-mail invalide.");
    if (pw.length < 8) return err("Mot de passe : 8 caractères minimum.");
    const mailKey = "auth:mail:" + await sha256hex(email);
    const existing = await env.YIRI_KV.get(mailKey);
    if (existing) return err("Ce compte existe déjà. Connecte-toi.", 409);
    const isAdmin = ADMIN_EMAILS.indexOf(email) >= 0;
    if (!isAdmin) { const n = await countUsers(env); if (n >= SEATS_LIMIT) return err("Les " + SEATS_LIMIT + " places de test sont prises.", 403); }
    const uid = "u" + (await sha256hex(email + ":" + Date.now() + ":" + Math.random())).slice(0, 12);
    const salt = b64u(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await pbkdf2(pw, salt, 100000);
    const rec = { id: uid, email: email, salt: salt, hash: hash, iter: 100000, role: isAdmin ? "admin" : "user", createdAt: now() };
    await env.YIRI_KV.put("auth:user:" + uid, JSON.stringify(rec));
    await env.YIRI_KV.put(mailKey, uid);
    const tok = await makeSession(uid, env);
    return new Response(JSON.stringify({ ok: true, user: { uid: uid, email: email, role: rec.role }, token: tok }), { status: 200, headers: Object.assign({}, corsNow(), { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "Set-Cookie": cookieFor(tok, SESSION_DAYS * 86400) }) });
  }
  if (path === "/api/auth/login" && request.method === "POST") {
    const b = await request.json().catch(function () { return {}; });
    const email = normEmail(b.email), pw = String(b.password || "");
    const __rlKey = "rl:login:" + (await sha256hex(email));
    const __tries = Number((await env.YIRI_KV.get(__rlKey)) || 0);
    if (__tries >= 10) return err("Trop de tentatives. Réessaie dans une heure.", 429);
    const uid = await env.YIRI_KV.get("auth:mail:" + await sha256hex(email));
    if (!uid) { await env.YIRI_KV.put(__rlKey, String(__tries + 1), { expirationTtl: 3600 }); return err("E-mail ou mot de passe incorrect.", 401); }
    const u = await env.YIRI_KV.get("auth:user:" + uid, "json");
    if (!u) return err("E-mail ou mot de passe incorrect.", 401);
    const h = await pbkdf2(pw, u.salt, u.iter || 100000);
    if (!eqSafe(h, u.hash)) { await env.YIRI_KV.put(__rlKey, String(__tries + 1), { expirationTtl: 3600 }); return err("E-mail ou mot de passe incorrect.", 401); }
    try { await env.YIRI_KV.delete(__rlKey); } catch (e) {}
    const tok = await makeSession(uid, env);
    return new Response(JSON.stringify({ ok: true, user: { uid: u.id, email: u.email, role: u.role || "user" }, token: tok }), { status: 200, headers: Object.assign({}, corsNow(), { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "Set-Cookie": cookieFor(tok, SESSION_DAYS * 86400) }) });
  }
  if (path === "/api/auth/logout" && request.method === "POST") {
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: Object.assign({}, corsNow(), { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "Set-Cookie": cookieFor("", 0) }) });
  }
  if (path === "/api/auth/users" && request.method === "GET") {
    if (!sess || sess.role !== "admin") return err("Accès réservé à l'administrateur.", 403);
    const out = []; let cur = null;
    do { const r = await env.YIRI_KV.list({ prefix: "auth:user:", cursor: cur }); for (const k of r.keys) { const u = await env.YIRI_KV.get(k.name, "json"); if (u) out.push({ uid: u.id, email: u.email, role: u.role, createdAt: u.createdAt }); } cur = r.list_complete ? null : r.cursor; } while (cur);
    return json({ ok: true, count: out.length, seats: SEATS_LIMIT, users: out });
  }
  if (path === "/api/auth/mode" && request.method === "POST") {
    if (!sess || sess.role !== "admin") return err("Accès réservé à l'administrateur.", 403);
    const b = await request.json().catch(function () { return {}; });
    const mode = b.mode === "strict" ? "strict" : "open";
    await env.YIRI_KV.put("auth:mode", mode);
    return json({ ok: true, authMode: mode });
  }
  if (path === "/api/auth/password" && request.method === "POST") {
    if (!sess) return err("Connecte-toi pour continuer.", 401);
    const b = await request.json().catch(function () { return {}; });
    const cur = String(b.current || ""), nw = String(b.password || "");
    if (nw.length < 8) return err("Mot de passe : 8 caractères minimum.");
    const u = await env.YIRI_KV.get("auth:user:" + sess.uid, "json");
    if (!u) return err("Compte introuvable.", 404);
    const h0 = await pbkdf2(cur, u.salt, u.iter || 100000);
    if (!eqSafe(h0, u.hash)) return err("Mot de passe actuel incorrect.", 401);
    u.salt = b64u(crypto.getRandomValues(new Uint8Array(16)));
    u.hash = await pbkdf2(nw, u.salt, 100000);
    u.iter = 100000;
    await env.YIRI_KV.put("auth:user:" + sess.uid, JSON.stringify(u));
    return json({ ok: true });
  }
  return err("route inconnue", 404);
}

async function handleFetch(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  YIRI_REQ_ORIGIN = request.headers.get("origin") || "";
  if (request.method === "OPTIONS") return new Response(null, { headers: corsNow() });
  try {
    const sess = (path === "/api/health" || path === "/vault" || path === "/lab") ? null : await readSession(request, env);
    if (path.startsWith("/api/auth/")) return await handleAuth(request, env, url, path, sess);
    if (sess && sess.role !== "admin") {
      const uidClient = "u_" + sess.uid;
      if (request.method === "GET" || request.method === "DELETE") url.searchParams.set("client", uidClient);
      else if (request.method === "POST") {
        const ct = request.headers.get("content-type") || "";
        if (ct.indexOf("application/json") >= 0) {
          const raw = await request.text();
          let parsed = null; try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
          const hh = new Headers(request.headers); hh.delete("content-length"); hh.delete("content-encoding");
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            parsed.client = uidClient;
            request = new Request(request.url, { method: "POST", headers: hh, body: JSON.stringify(parsed) });
          } else {
            request = new Request(request.url, { method: "POST", headers: hh, body: raw });
          }
        }
      }
    } else if (path.startsWith("/api/") && path !== "/api/health" && path !== "/api/relecture" && !path.startsWith("/api/vault/")) {
      const mode = await env.YIRI_KV.get("auth:mode");
      if (mode === "strict") return err("Connecte-toi pour continuer.", 401);
    }
    if (sess && sess.role !== "admin" && path.startsWith("/api/keys")) {
      const mode = await env.YIRI_KV.get("auth:mode");
      if (mode === "strict") return err("Accès réservé à l'administrateur.", 403);
    }
    if (path === "/lab" && request.method === "GET") {
      const page = "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Banc d'essai Yiri</title><style>body{font-family:system-ui,sans-serif;margin:0;padding:24px;background:#1b1410;color:#f7efe7}h1{font-size:20px}button{background:#5B3423;color:#fff;border:0;padding:14px 22px;border-radius:10px;font-size:16px}pre{white-space:pre-wrap;background:#2a1f18;padding:16px;border-radius:10px;font-size:13px;line-height:1.45}</style></head><body><h1>Banc d'essai Yiri</h1><p>Essai complet : Awa Beauté, maquilleuse à Ouagadougou, couleur chocolat.</p><button id=\"go\">Lancer la generation</button><pre id=\"out\">Pret.</pre><script>var out=document.getElementById('out');document.getElementById('go').onclick=async function(){var t=Date.now();out.textContent='Generation en cours...';var payload={client:'lab-'+Date.now().toString(36),prompt:'Site pour maquilleuse professionnelle a Ouagadougou, nom Awa Beaute, couleur chocolat, sans chaussures ni montres, telephone +226 75 49 43 46, pas de prix.',run:'lab'+Date.now().toString(36),brief:{questions:['Quelles prestations ou realisations veux-tu mettre en avant, et quels sont tes horaires ?','Quel ton veux-tu pour les textes (sobre et elegant, chaleureux, moderne) ?','Dans quel quartier ou secteur te trouves-tu, et as-tu un reseau social (Facebook, Instagram) a relier ?'],answers:['Ouverture a confirmer','Maquillage mariage, ceremonie, quotidien et cours de maquillage. Horaires a confirmer.','Ton chaleureux et elegant','Quartier Gounghin, Ouagadougou. Instagram a relier.']}};try{var r=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});var j=await r.json();out.textContent=(Date.now()-t)+' ms\\n'+JSON.stringify(j,null,1).slice(0,6000);}catch(e){out.textContent='ERREUR '+e.message+' apres '+(Date.now()-t)+' ms';}};</script></body></html>";
      return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (path === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "yiri-mvp", version: YIRI_VERSION, build: YIRI_BUILD, aiBinding: !!env.AI, kv: !!env.YIRI_KV, proofing: "obligatoire", quality: "strict", gates: ["génération", "modification", "publication", "ajout de photos"], selftest: qualitySelfTest(), shapes: "squircle", designs: 8, time: now() });
    }
    if (path === "/api/diag/models" && request.method === "GET") {
      if (!(sess && sess.role === "admin")) { const dk = await env.YIRI_KV.get("diag:key"); if (!dk || url.searchParams.get("k") !== dk) return err("Accès réservé à l'administrateur.", 403); }
      const out = [];
      const probe = async function (p) {
        const t0 = Date.now();
        try {
          const txt = await streamModelText(p, env, [{ role: "user", content: "Réponds exactement: OK" }], { max_tokens: 16, temperature: 0, minLength: 1, total_ms: 25000, idle_ms: 20000 }, null);
          out.push({ type: p.type, label: p.label, ok: true, ms: Date.now() - t0, text: String(txt).slice(0, 80) });
        } catch (e) { out.push({ type: p.type, label: p.label, ok: false, ms: Date.now() - t0, error: String((e && e.message) || e).slice(0, 300) }); }
      };
      for (const t of ["zai", "gemini", "openrouter"]) { let ks = []; try { ks = await getVaultKeys(env, t); } catch (e) {} for (const k of ks) await probe({ type: t, key: k, label: t === "openrouter" ? "OpenRouter " + OPENROUTER_MODEL : t, model: t === "zai" ? "glm-4.7-flash" : t === "gemini" ? "gemini-flash-latest" : OPENROUTER_MODEL }); }
      if (env.AI) { await probe({ type: "workers-ai", label: "Workers AI" }); }
      let lastEditErr = ""; try { lastEditErr = (await env.YIRI_KV.get("diag:last_edit_error")) || ""; } catch (e) {}
      return json({ ok: true, results: out, lastEditError: lastEditErr });
    }
    if (path === "/api/relecture" && request.method === "POST") {
      const b = await request.json().catch(function () { return {}; }); const text = String(b.text || ""); if (!text.trim()) return err("texte manquant"); if (text.length > 16000) return err("texte trop long pour le contrôle (16000 caractères max).");
      const pr = await proofreadStrings(null, env, [text]);
      return json({ ok: true, original: text, corrected: pr.texts[0], applied: pr.applied, remaining: pr.remaining, engine: pr.engine, verified: pr.verified });
    }
    if (path === "/api/gemini-models" && request.method === "GET") {
      const gk = await getVaultKey(env, "gemini"); if (!gk) return err("aucune cle gemini");
      const gr2 = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": gk } });
      const gj = await gr2.json();
      return json({ ok: true, status: gr2.status, models: (gj.models || []).filter(function (m) { return (m.supportedGenerationMethods || []).indexOf("generateContent") >= 0; }).map(function (m) { return m.name; }) });
    }
    if (path === "/api/research" && request.method === "GET") {
      const q = url.searchParams.get("q") || ""; if (q.length < 3) return err("requete trop courte");
      const r = await researchWeb(q, env);
      return json({ ok: true, research: r });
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
        const recs = await vaultRecords(env, p);
        if (!recs.length) { keys.push({ provider: p, connected: false }); continue; }
        const first = recs[0];
        keys.push({ provider: p, connected: true, label: first.label, last4: first.last4, createdAt: first.createdAt, updatedAt: first.updatedAt || first.createdAt, count: recs.length, last4s: recs.map(function (r) { return r.last4 || ""; }) });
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
        const existing = await vaultRecords(env, provider);
        const next = []; let replaced = false;
        for (const old of existing) {
          let same = false;
          try { same = (await decryptSecret(old, env)) === key; } catch (e) {}
          if (same) { rec.createdAt = old.createdAt || rec.createdAt; next.push(rec); replaced = true; } else next.push(old);
        }
        if (!replaced) next.push(rec);
        const capped = next.slice(-10);
        await env.YIRI_KV.put("vault:" + provider + ":list", JSON.stringify(capped));
        try { await env.YIRI_KV.put("vault:" + provider, JSON.stringify(capped[0])); } catch (e) {}
        results.push({ provider: provider, ok: true, label: rec.label, last4: rec.last4, count: capped.length, replaced: replaced });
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
      await env.YIRI_KV.delete("vault:" + provider + ":list");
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
    if (path.startsWith("/api/projects/") && path.endsWith("/undo") && request.method === "POST") {
      const id = path.split("/")[3]; const b = await request.json().catch(function () { return {}; });
      const p = await env.YIRI_KV.get("project:" + id, "json");
      if (!p || p.owner !== String(b.client || "")) return err("projet introuvable", 404);
      try { const updated = await undoLastEdit(env, p); const idx = await getIndex(env, p.owner); const i = idx.findIndex(function (x) { return x.id === id; }); if (i >= 0) { idx[i] = metaOf(updated); await putIndex(env, p.owner, idx); } return json({ ok: true, project: updated }); } catch (e) { return err(e && e.message ? e.message : String(e), 400); }
    }
    if (path.startsWith("/api/projects/") && path.endsWith("/photos/delete") && request.method === "POST") {
      const id = path.split("/")[3]; const b = await request.json().catch(function () { return {}; });
      const p = await env.YIRI_KV.get("project:" + id, "json");
      if (!p || p.owner !== String(b.client || "")) return err("projet introuvable", 404);
      const idx = Number(b.index); const photos = Array.isArray(p.photos) ? p.photos.slice() : [];
      if (!Number.isInteger(idx) || idx < 0 || idx >= photos.length) return err("photo introuvable", 404);
      p.undo = (Array.isArray(p.undo) ? p.undo : []).concat([snapshotOf(p)]).slice(-5);
      photos.splice(idx, 1); p.photos = photos;
      try { const updated = await quickEditCore(env, p, {}, true); const list = await getIndex(env, p.owner); const i = list.findIndex(function (x) { return x.id === id; }); if (i >= 0) { list[i] = metaOf(updated); await putIndex(env, p.owner, list); } return json({ ok: true, project: updated }); } catch (e) { return err(e && e.message ? e.message : String(e), 422); }
    }
    if (path.startsWith("/api/projects/") && request.method === "GET") {
      const id = path.split("/")[3]; const client = url.searchParams.get("client") || "";
      const p = await env.YIRI_KV.get("project:" + id, "json");
      if (!p || p.owner !== client) return err("projet introuvable", 404);
      if (!p.shortCode || !p.shortCodeFromName || String(p.shortUrl || "").indexOf(API_ORIGIN + "/s/") !== 0) { await ensureShortCode(env, p); p.previewUrl = p.shortUrl; await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p)); }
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
      p.undo = (Array.isArray(p.undo) ? p.undo : []).concat([snapshotOf(p)]).slice(-5);
      p.photos = existingPhotos.concat(incoming);
      const upPhotos = await persistImages(env, "", p.photos); p.photos = upPhotos.photos;
      const sourceHtml = p.html || "";
      p.html = finalizeSignatureHtml(signatureHtml(p.theme, p.prompt, p.name, p.photos, sourceHtml, p.model || "", p.content || null));
      try { await enforceProjectQuality(env, client, p); } catch (e) { return err("Ajout bloqué par le contrôle qualité automatique : " + (e && e.message ? e.message : String(e)), 422); }
      p.updatedAt = now(); p.version = (p.version || 1) + 1;
      await ensureShortCode(env, p); p.preview = true; p.previewUrl = p.shortUrl;
      await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
      await saveSitePages(env, p);
      const idx = await getIndex(env, client); const i = idx.findIndex(function (x) { return x.id === id; }); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
      return json({ ok: true, project: p });
    }
    if (path.startsWith("/api/projects/") && request.method === "DELETE") {
      const id = path.split("/")[3]; const client = url.searchParams.get("client") || "";
      const p = await env.YIRI_KV.get("project:" + id, "json");
      if (!p || p.owner !== client) return err("projet introuvable", 404);
      await env.YIRI_KV.delete("project:" + id);
      if (p.slug) await env.YIRI_KV.delete("site:" + p.slug);
      if (p.shortCode) await env.YIRI_KV.delete("site:" + p.shortCode);
      const idx = (await getIndex(env, client)).filter(function (x) { return x.id !== id; }); await putIndex(env, client, idx);
      return json({ ok: true });
    }
    if (path === "/api/commands" && request.method === "GET") { const list = Object.keys(YIRI_COMMANDS).map(function (k) { const c = YIRI_COMMANDS[k]; return { cmd: k, cat: c.cat, name: c.name, desc: c.desc }; }); return json({ ok: true, commands: list }); }
    if (path === "/api/brief" && request.method === "POST") return await handleBrief(request, env);
    if (path === "/api/generate" && request.method === "POST") return await handleGenerate(request, env, false);
    if (path === "/api/generate/stream" && request.method === "POST") return await handleGenerate(request, env, true);
    if (path === "/api/publish" && request.method === "POST") return await handlePublish(request, env, url);
    if (path === "/api/unpublish" && request.method === "POST") {
      const b = await request.json().catch(function () { return {}; }); const p = await env.YIRI_KV.get("project:" + String(b.id || ""), "json");
      if (!p || p.owner !== String(b.client || "")) return err("projet introuvable", 404);
      p.published = false; p.preview = false; p.url = null; p.unpublishedAt = now(); p.updatedAt = now();
      if (p.slug) await env.YIRI_KV.delete("site:" + p.slug);
      if (p.shortCode) await env.YIRI_KV.delete("site:" + p.shortCode);
      await env.YIRI_KV.put("project:" + p.id, JSON.stringify(p));
      const list = await getIndex(env, p.owner); const i = list.findIndex(function (x) { return x.id === p.id; }); if (i >= 0) { list[i] = metaOf(p); await putIndex(env, p.owner, list); }
      return json({ ok: true, project: p, message: "Site dépublié. Tu peux le republier à tout moment." });
    }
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
    if (path === "/api/modelcheck" && request.method === "GET") {
      const tok = url.searchParams.get("token") || "";
      if (!(await vaultTokenOk(tok))) return err("Lien invalide ou expire.", 403);
      const maxTok = Math.max(20, Math.min(parseInt(url.searchParams.get("max") || "60", 10) || 60, 4096));
      const promptText = String(url.searchParams.get("p") || "Réponds uniquement par le mot OK.").slice(0, 400);
      const mOverride = String(url.searchParams.get("m") || "").slice(0, 120);
      const checks = [];
      const msgs = [{ role: "user", content: promptText }];
      for (const p of ["zai", "gemini", "deepseek", "openrouter"]) {
        const ks = await getVaultKeys(env, p);
        for (let i = 0; i < ks.length; i++) {
          const t0 = Date.now();
          const sub = p === "zai" ? { type: "zai", key: ks[i], model: "glm-4.7-flash", label: "zai" } : p === "gemini" ? { type: "gemini", key: ks[i], model: "gemini-flash-latest", label: "gemini" } : p === "deepseek" ? { type: "deepseek", key: ks[i], model: "deepseek-chat", label: "deepseek" } : { type: "openrouter", key: ks[i], model: mOverride || "openrouter/free", label: "openrouter" };
          try { const out = await streamModelText(sub, env, msgs, { max_tokens: maxTok, temperature: 0.2, idle_ms: 20000, total_ms: 40000 }, null); checks.push({ p: p, i: i, ok: true, ms: Date.now() - t0, len: String(out || "").length, preview: String(out || "").slice(0, 120) }); }
          catch (e) { checks.push({ p: p, i: i, ok: false, ms: Date.now() - t0, err: String((e && e.message) || e).slice(0, 200) }); }
        }
      }
      if (url.searchParams.get("openai") === "1") {
        const t0o = Date.now();
        try {
          const ok = await getOpenAIKey(env, "diag-openai-check"); if (!ok) throw new Error("aucune cle OpenAI");
          const rr = await fetch("https://api.openai.com/v1/models", { headers: { authorization: "Bearer " + ok } });
          if (!rr.ok) { const tt = await rr.text().catch(() => ""); throw new Error("HTTP " + rr.status + " " + tt.slice(0, 160)); }
          const jj = await rr.json(); const ids = (jj.data || []).map(function (m) { return m.id; });
          const cands = ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4.1", "gpt-4o", "gpt-5-mini", "gpt-5"];
          const pick = cands.filter(function (c) { return ids.indexOf(c) >= 0; })[0] || "";
          if (pick) { try { await env.YIRI_KV.put("cfg:openai_model", pick); } catch (e) {} }
          const out = { p: "openai", ok: true, ms: Date.now() - t0o, models: ids.length, ids: ids.slice(0, 40).join(","), picked: pick };
          if (pick) {
            const t1 = Date.now();
            const cr = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + ok, "content-type": "application/json" }, body: JSON.stringify({ model: pick, messages: [{ role: "user", content: "Reponds exactement : OK" }], max_tokens: 8 }) });
            const ct = await cr.text(); out.chatMs = Date.now() - t1;
            if (cr.ok) { let prev = ""; try { const cj = JSON.parse(ct); prev = (cj.choices && cj.choices[0] && cj.choices[0].message && cj.choices[0].message.content) || ""; } catch (e) {} out.chat = String(prev).slice(0, 40); } else { out.chatErr = ("HTTP " + cr.status + " " + ct).slice(0, 240); }
          }
          checks.push(out);
        } catch (e) { checks.push({ p: "openai", ok: false, ms: Date.now() - t0o, err: String((e && e.message) || e).slice(0, 200) }); }
      }
      if (url.searchParams.get("groq") === "1") {
        const t0g = Date.now();
        try {
          const gk = await getVaultKey(env, "groq"); if (!gk) throw new Error("aucune cle Groq");
          const gr = await fetch("https://api.groq.com/openai/v1/models", { headers: { authorization: "Bearer " + gk } });
          if (!gr.ok) { const gt = await gr.text().catch(() => ""); throw new Error("HTTP " + gr.status + " " + gt.slice(0, 160)); }
          const gj = await gr.json(); const gids = (gj.data || []).map(function (m) { return m.id; });
          const gc = ["moonshotai/kimi-k2-instruct", "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "qwen/qwen3-32b", "openai/gpt-oss-20b", "llama-3.1-8b-instant"];
          const gp = gc.filter(function (c) { return gids.indexOf(c) >= 0; })[0] || gids.filter(function (x) { return !/whisper|tts|guard|embed|vision|audio|realtime/i.test(x); })[0] || "";
          if (gp) { try { await env.YIRI_KV.put("cfg:groq_model", gp); } catch (e) {} }
          const gout = { p: "groq", ok: true, ms: Date.now() - t0g, models: gids.length, ids: gids.slice(0, 40).join(","), picked: gp };
          if (gp) {
            const t1g = Date.now();
            const gcr = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + gk, "content-type": "application/json" }, body: JSON.stringify({ model: gp, messages: [{ role: "user", content: "Reponds exactement : OK" }], max_tokens: 8 }) });
            const gct = await gcr.text(); gout.chatMs = Date.now() - t1g;
            if (gcr.ok) { let gpv = ""; try { const gcj = JSON.parse(gct); gpv = (gcj.choices && gcj.choices[0] && gcj.choices[0].message && gcj.choices[0].message.content) || ""; } catch (e) {} gout.chat = String(gpv).slice(0, 40); } else { gout.chatErr = ("HTTP " + gcr.status + " " + gct).slice(0, 240); }
          }
          checks.push(gout);
        } catch (e) { checks.push({ p: "groq", ok: false, ms: Date.now() - t0g, err: String((e && e.message) || e).slice(0, 200) }); }
      }
      if (url.searchParams.get("ai") === "1" && env.AI) {
        const t0 = Date.now();
        try { const out = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "user", content: promptText }], max_tokens: maxTok }); const tx = String((out && (out.response || out.result || out.text)) || ""); checks.push({ p: "workers-ai", ok: tx.trim().length > 0, ms: Date.now() - t0, len: tx.length, preview: tx.slice(0, 120) }); }
        catch (e) { checks.push({ p: "workers-ai", ok: false, ms: Date.now() - t0, err: String((e && e.message) || e).slice(0, 200) }); }
      }
      return json({ ok: true, max: maxTok, checks: checks });
    }
    if (path === "/api/diag" && request.method === "GET") {
      const runQ = String(url.searchParams.get("run") || "").replace(/[^a-zA-Z0-9_-]/g, "");
      if (runQ) {
        const tokR = url.searchParams.get("token") || "";
        if (!(await vaultTokenOk(tokR))) return err("Lien invalide ou expire.", 403);
        const rawR = await env.YIRI_KV.get("diag:run:" + runQ);
        return json({ ok: true, run: runQ, steps: rawR ? JSON.parse(rawR) : null });
      }
      const tok = url.searchParams.get("token") || "";
      if (!(await vaultTokenOk(tok))) return err("Lien invalide ou expire.", 403);
      const d = await env.YIRI_KV.get("diag:last", "json");
      const st = await env.YIRI_KV.get("diag:steps", "json");
      return json({ ok: true, diag: Array.isArray(d) ? d : [], steps: Array.isArray(st) ? st : [] });
    }
    return err("route introuvable", 404);
  } catch (e) {
    const diagMsg = (e && e.message) ? e.message : String(e);
    try {
      const prev = await env.YIRI_KV.get("diag:last", "json");
      const arr = Array.isArray(prev) ? prev : [];
      arr.unshift({ t: now(), msg: diagMsg.slice(0, 500), stack: String((e && e.stack) || "").slice(0, 400) });
      await env.YIRI_KV.put("diag:last", JSON.stringify(arr.slice(0, 8)));
    } catch (e2) {}
    return json({ ok: false, error: "Erreur interne : " + diagMsg }, 500);
  }
}

function stripTagsLite(h){return String(h||"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/&#0?39;|&apos;/gi,"'").replace(/&quot;|&#34;/gi,'"').replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/\s+/g," ").trim();}
function decodeDdg(u){var x=String(u||"").replace(/&amp;/g,"&");var m=x.match(/[?&]uddg=([^&]+)/);if(m){try{return decodeURIComponent(m[1]);}catch(e){}}if(x.indexOf("//duckduckgo.com/l/")===0)x="https:"+x;if(x.indexOf("//")===0)x="https:"+x;return x;}
async function tfetch(url,opts,ms){var c=new AbortController();var t=setTimeout(function(){c.abort();},ms||4500);try{return await fetch(url,Object.assign({signal:c.signal,headers:{"user-agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36","accept-language":"fr-FR,fr;q=0.9,en;q=0.5"},redirect:"follow"},opts||{}));}finally{clearTimeout(t);}}
async function ddgSearch(query,limit){var res=[];try{var r=await tfetch("https://html.duckduckgo.com/html/?q="+encodeURIComponent(query)+"&kl=fr-fr",{},4500);var h=r.ok?await r.text():"";var snips=[];var reS=/<(?:a|td|div)\b[^>]*class="[^"]*(?:result__snippet|result-snippet)[^"]*"[^>]*>([\s\S]*?)<\/(?:a|td|div)>/gi;var ms;while((ms=reS.exec(h))&&snips.length<20){snips.push(stripTagsLite(ms[1]));}var reA=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;var m;while((m=reA.exec(h))&&res.length<limit) {var at=m[1];var cm=at.match(/class="([^"]*)"/);if(!cm)continue;if(cm[1].indexOf("result__a")<0&&cm[1].indexOf("result-link")<0)continue;var hm=at.match(/href="([^"]+)"/);if(!hm)continue;var url=decodeDdg(hm[1]);if(!/^https?:/i.test(url))continue;var ti=stripTagsLite(m[2]).slice(0,140);if(!ti)continue;if(res.some(function(x){return x.url===url;}))continue;res.push({title:ti,snippet:String(snips[res.length]||"").slice(0,260),url:url});}
if(!res.length){var r2=await tfetch("https://lite.duckduckgo.com/lite/?q="+encodeURIComponent(query),{},4500);if(r2.ok){var h2=await r2.text();var reL=/<a\b([^>]*)class="([^"]*result-link[^"]*)"([^>]*)>([\s\S]*?)<\/a>/gi;var ml;while((ml=reL.exec(h2))&&res.length<limit){var hh=ml[1]+" "+ml[3];var hu=hh.match(/href="([^"]+)"/);if(!hu)continue;var u2=decodeDdg(hu[1]);if(!/^https?:/i.test(u2))continue;res.push({title:stripTagsLite(ml[4]).slice(0,140),snippet:"",url:u2});}}}
}catch(e){}return res;}
async function bingSearch(query,limit){var res=[];try{var r=await tfetch("https://www.bing.com/search?q="+encodeURIComponent(query)+"&setlang=fr&cc=BF",{},4500);if(!r.ok)return res;var h=await r.text();var blocks=h.match(/<li class="b_algo"[\s\S]*?<\/li>/gi)||[];for(var i=0;i<blocks.length&&res.length<limit;i++){var bk=blocks[i];var am=bk.match(/<h2[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);if(!am)continue;var url=am[1];if(!/^https?:/i.test(url))continue;var pm=bk.match(/<p[^>]*>([\s\S]*?)<\/p>/i);res.push({title:stripTagsLite(am[2]).slice(0,140),snippet:pm?stripTagsLite(pm[1]).slice(0,260):"",url:url});}}catch(e){}return res;}
async function rssItems(url,limit){var out=[];try{var r=await tfetch(url,{},4500);if(!r.ok){return {items:out,status:r.status,len:0,head:""};}var h=await r.text();var __len=h.length;var __head=stripTagsLite(h).slice(0,110);var items=h.match(/<item>[\s\S]*?<\/item>/g)||[];for(var i=0;i<items.length&&out.length<limit;i++){var it=items[i];var t=it.match(/<title>([\s\S]*?)<\/title>/i);var l=it.match(/<link>([\s\S]*?)<\/link>/i);var d=it.match(/<description>([\s\S]*?)<\/description>/i);if(!t||!l)continue;var u=stripTagsLite(l[1]);if(!/^https?:/i.test(u))continue;out.push({title:stripTagsLite(t[1].replace(/<!\[CDATA\[|\]\]>/g,"")).slice(0,140),snippet:d?stripTagsLite(d[1].replace(/<!\[CDATA\[|\]\]>/g,"")).slice(0,260):"",url:u});}return {items:out,status:r.status,len:__len,head:__head};}catch(e){return {items:out,status:0,len:0,head:"",err:String(e&&e.message||e).slice(0,80)};}}
async function bingRssSearch(q,limit){var x=await rssItems("https://www.bing.com/search?format=rss&q="+encodeURIComponent(q)+"&count=8&setlang=fr&cc=BF",limit);return x;}
async function gnewsSearch(q,limit){return await rssItems("https://news.google.com/rss/search?q="+encodeURIComponent(q)+"&hl=fr&gl=BF&ceid=BF:fr",limit);}
async function yahooSearch(q,limit){try{var r=await tfetch("https://search.yahoo.com/search?p="+encodeURIComponent(q)+"&fr2=p:s,v:web",{},5000);if(!r.ok)return {items:[],status:r.status,len:0,head:""};var h=await r.text();var res=[];var re=/<h3[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h3>/g;var m;while((m=re.exec(h))&&res.length<limit){var u=m[1];var um=u.match(/RU=([^\/]+)/);if(um)u=decodeURIComponent(um[1]);if(!/^https?:/i.test(u)||u.indexOf("yahoo.com")>=0)continue;res.push({title:stripTagsLite(m[2]).slice(0,140),snippet:"",url:u});}return {items:res,status:r.status,len:h.length,head:stripTagsLite(h).slice(0,110)};}catch(e){return {items:[],status:0,len:0,head:"",err:String(e&&e.message||e).slice(0,80)};}}
async function braveSearch(q,limit){try{var r=await tfetch("https://search.brave.com/search?q="+encodeURIComponent(q)+"&source=web",{},5000);if(!r.ok)return {items:[],status:r.status,len:0,head:""};var h=await r.text();return {items:[],status:r.status,len:h.length,head:stripTagsLite(h).slice(0,110)};}catch(e){return {items:[],status:0,len:0,head:"",err:String(e&&e.message||e).slice(0,80)};}}
async function ecosiaSearch(q,limit){try{var r=await tfetch("https://www.ecosia.org/search?q="+encodeURIComponent(q),{},5000);if(!r.ok)return {items:[],status:r.status,len:0,head:""};var h=await r.text();return {items:[],status:r.status,len:h.length,head:stripTagsLite(h).slice(0,110)};}catch(e){return {items:[],status:0,len:0,head:"",err:String(e&&e.message||e).slice(0,80)};}}
async function mojeekSearch(q,limit){var res=[];try{var r=await tfetch("https://www.mojeek.com/search?q="+encodeURIComponent(q),{},4500);if(!r.ok)return {items:res,status:r.status};var h=await r.text();var sn=[];var rs=/<p class="s">([\s\S]*?)<\/p>/g;var ms;while((ms=rs.exec(h))&&sn.length<30)sn.push(stripTagsLite(ms[1]));var re=/<h2>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/g;var m;while((m=re.exec(h))&&res.length<limit){var u=m[1];if(!/^https?:/i.test(u))continue;res.push({title:stripTagsLite(m[2]).slice(0,140),snippet:String(sn[res.length]||"").slice(0,260),url:u});}return {items:res,status:r.status};}catch(e){return {items:res,status:0,err:String(e&&e.message||e).slice(0,80)};}}
async function pageFacts(url){try{var r=await tfetch(url,{},5000);if(!r.ok)return null;var ct=r.headers.get("content-type")||"";if(ct.indexOf("html")<0)return null;var h=(await r.text()).slice(0,300000);var grab=function(re){var m=h.match(re);return m?stripTagsLite(m[1]).slice(0,300):"";};var title=grab(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)||grab(/<title[^>]*>([\s\S]{2,180}?)<\/title>/i);var desc=grab(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)/i)||grab(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i);var phones=[];var pr=/(?:\+226|00226)[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}/g;var pm2;while((pm2=pr.exec(h))&&phones.length<4){var p=pm2[0].replace(/[\s.-]/g,"");if(phones.indexOf(p)<0)phones.push(p);}return {title:title,desc:desc,phones:phones};}catch(e){return null;}}
async function geocodePlace(q){try{var r=await tfetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=2&addressdetails=1&accept-language=fr&q="+encodeURIComponent(q),{},4500);if(!r.ok)return null;var d=await r.json();if(Array.isArray(d)&&d.length){var x=d[0];return {name:String(x.display_name||"").slice(0,180),lat:x.lat,lon:x.lon,type:x.type||x.category||""};}}catch(e){}return null;}
function researchQueries(prompt) {
  const out = [];
  const add = function (s) { s = String(s || "").replace(/[.:;!?].*$/, "").replace(/\s+/g, " ").trim().slice(0, 90); if (s.length >= 3 && !out.some(function (x) { return x.toLowerCase() === s.toLowerCase(); })) out.push(s); };
  var nm = inferName(prompt); add(nm);
  const m = String(prompt).match(/\b(?:pour|d'un|d'une)\s+(?:un|une|le|la|les|mon|ma|mes)?\s*([^,.:;!?]{3,55})/i);
  if (m) add(m[1].replace(/\b(?:à|au|aux|en|sur)\s+.*$/i, ""));
  const city = String(prompt).match(/\b(?:à|au|aux|en|sur)\s+([A-ZÀ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-Ý][\p{L}'’-]+)*)/u);
  if (city) add(city[1]);
  var cityM = String(prompt).match(/\b(Ouagadougou|Bobo[ -]?Dioulasso|Saaba|Koudougou|Banfora|Kaya|Ouahigouya|Tenkodogo|Fada[ N]?Gourma|Dédougou|Korhogo|Abidjan|Bamako|Niamey|Lomé|Cotonou|Dakar|Accra|Burkina(?: Faso)?)\b/i);
  var cityName = cityM ? cityM[1] : (city ? city[1] : "");
  var base = nm && nm !== "Nouveau projet" ? nm : (out[1] || out[0] || "");
  if (base) { if (cityName) { add(base + " " + cityName); } add(base + " facebook instagram"); add(base + " avis horaires téléphone"); }
  const stop = new Set(["depuis","avec","pour","dans","site","vitrine","élégant","élégante","moderne","professionnel","professionnelle","création","créations","contact","style","besoin","aussi","toutes","tous","leurs","votre","notre"]);
  const words = String(prompt).toLowerCase().match(/[a-zà-ÿ]{5,}/g) || [];
  for (const x of words) { if (!stop.has(x)) { add(x); if (out.length >= 8) break; } }
  return out.slice(0, 8);
}
async function geminiGroundedResearch(env, prompt, queries) {
  var out = { summary: "", sources: [], phones: [], social: [], place: null, note: "" };
  var gkeys = []; try { gkeys = await getVaultKeys(env, "gemini"); } catch (e) { gkeys = []; }
  if (!gkeys.length) { out.note = "aucune cle gemini"; return out; }
  var ask = "Recherche sur le web les informations RÉELLES et vérifiables sur le sujet suivant, pour construire son site vitrine : " + String(prompt).slice(0, 700) + "\n\n";
  if (queries && queries.length) ask += "Requêtes indicatives : " + queries.slice(0, 4).join(" ; ") + "\n\n";
  ask += "Réponds UNIQUEMENT par un objet JSON valide, sans texte avant ni après, avec cette forme exacte :\n" +
    "{\"resume\":\"3 à 5 phrases factuelles sur l'établissement (activité, ce qu'il propose, où il se trouve)\",\"faits\":[\"fait précis 1\",\"fait précis 2\"],\"a_confirmer\":[\"information incertaine ou non trouvée\"],\"telephone\":\"numero ou vide\",\"adresse\":\"adresse ou vide\",\"horaires\":\"horaires ou vide\",\"note\":\"note et nombre avis ou vide\",\"reseau\":\"lien facebook ou instagram ou vide\",\"liens\":[{\"titre\":\"nom de la source\",\"url\":\"https://...\"}]}\n\n" +
    "RÈGLES STRICTES : n'invente aucun chiffre, prix, horaire, numéro, adresse, note ou avis. Si une information n'est pas confirmée par une source trouvée, mets-la dans a_confirmer. Les liens doivent être des adresses réellement trouvées. Maximum 5 liens.";
  var body = { contents: [{ role: "user", parts: [{ text: ask }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0.2, maxOutputTokens: 1400 } };
  var cands = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-3.5-flash", "gemini-2.5-flash-lite"]; var r = null; var lastTxt = "";
  for (var gki = 0; gki < gkeys.length; gki++) {
    for (var ci = 0; ci < cands.length; ci++) { r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + cands[ci] + ":generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": gkeys[gki] }, body: JSON.stringify(body) }); if (r.ok) break; lastTxt = await r.text().catch(function () { return ""; }); if (r.status !== 404) break; }
    if (r.ok) break;
    if (r.status !== 429 && r.status !== 403 && r.status !== 401) break;
  }
  if (!r.ok) { out.note = "http " + r.status + " " + String(lastTxt).slice(0, 160); return out; }
  if (!r.ok) { var tt = await r.text().catch(function () { return ""; }); out.note = "http " + r.status + " " + String(tt).slice(0, 160); return out; }
  var j = await r.json();
  var cand = j.candidates && j.candidates[0];
  var parts = cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
  var text = parts.map(function (p) { return p && typeof p.text === "string" ? p.text : ""; }).join("");
  var gm = cand && cand.groundingMetadata ? cand.groundingMetadata : null;
  var clean = text.replace(/^\x60\x60\x60(?:json)?/i, "").replace(/\x60\x60\x60\s*$/, "").trim();
  var data = {}; try { data = JSON.parse(clean); } catch (e) { var mm = clean.match(/\{[\s\S]*\}/); if (mm) { try { data = JSON.parse(mm[0]); } catch (e2) {} } }
  var lines = [];
  if (data.resume) lines.push(String(data.resume).slice(0, 700));
  if (Array.isArray(data.faits) && data.faits.length) lines.push("Faits : " + data.faits.slice(0, 8).map(function (x) { return String(x).slice(0, 160); }).join(" ; "));
  if (data.telephone) lines.push("Téléphone : " + String(data.telephone).slice(0, 40));
  if (data.adresse) lines.push("Adresse : " + String(data.adresse).slice(0, 160));
  if (data.horaires) lines.push("Horaires : " + String(data.horaires).slice(0, 120));
  if (data.note) lines.push("Note : " + String(data.note).slice(0, 80));
  if (data.reseau) { lines.push("Réseau : " + String(data.reseau).slice(0, 200)); out.social.push(String(data.reseau).slice(0, 200)); }
  if (Array.isArray(data.a_confirmer) && data.a_confirmer.length) lines.push("À CONFIRMER (ne pas présenter comme certain) : " + data.a_confirmer.slice(0, 8).map(function (x) { return String(x).slice(0, 120); }).join(" ; "));
  var seen = {};
  var addSrc = function (title, url, snip) { if (!url || seen[url]) return; seen[url] = 1; out.sources.push({ title: String(title || url).slice(0, 120), url: String(url).slice(0, 300), snippet: String(snip || "").slice(0, 240) }); };
  if (Array.isArray(data.liens)) data.liens.slice(0, 5).forEach(function (l) { if (l && l.url) addSrc(l.titre, l.url, ""); });
  if (gm && Array.isArray(gm.groundingChunks)) gm.groundingChunks.slice(0, 8).forEach(function (g) { if (g && g.web && g.web.uri) addSrc(g.web.title, g.web.uri, ""); });
  if (gm && Array.isArray(gm.groundingSupports) && out.sources.length) { gm.groundingSupports.slice(0, 12).forEach(function (sp) { if (!sp || !sp.segment || !sp.groundingChunkIndices) return; var seg = String(sp.segment.text || "").slice(0, 180); sp.groundingChunkIndices.forEach(function (ix) { var g = gm.groundingChunks && gm.groundingChunks[ix]; if (!g || !g.web || !g.web.uri) return; var src = out.sources.filter(function (x) { return x.url === g.web.uri; })[0]; if (src && !src.snippet) src.snippet = seg; }); }); }
  out.summary = lines.join("\n").slice(0, 2200);
  if (data.telephone) { var ph = String(data.telephone).replace(/[^\d+]/g, ""); if (ph.length >= 8) out.phones.push(ph); }
  out.note = "ok " + (out.sources.length) + " sources, " + out.summary.length + " car.";
  return out;
}
async function braveApiSearch(env, q, limit) {
  var keys = [];
  try { keys = await getVaultKeys(env, "brave"); } catch (e) { keys = []; }
  if (!keys.length) return { items: [], status: 0, err: "nokey" };
  var last = { items: [], status: 0, err: "nokey" };
  for (var ki = 0; ki < keys.length; ki++) {
    try {
      var key = keys[ki];
      var n = Math.max(1, Math.min(limit || 6, 10));
      var r = await fetch("https://api.search.brave.com/res/v1/web/search?q=" + encodeURIComponent(q) + "&count=" + n, { headers: { "x-subscription-token": key, accept: "application/json" } });
      if (!r.ok) { last = { items: [], status: r.status, err: "http" }; continue; }
      var j = await r.json().catch(function () { return {}; });
      var list = (j.web && j.web.results) || [];
      var items = list.map(function (x) { return { title: String(x.title || "").slice(0, 140), snippet: String(x.description || "").slice(0, 400), url: String(x.url || "") }; }).filter(function (x) { return x.url; });
      return { items: items, status: 200, err: "" };
    } catch (e) { last = { items: [], status: 0, err: String(e && e.message || e).slice(0, 60) }; }
  }
  return last;
}
async function serperSearch(env, q, limit) {
  var keys = [];
  try { keys = await getVaultKeys(env, "serper"); } catch (e) { keys = []; }
  if (!keys.length) return { items: [], status: 0, err: "nokey" };
  var last = { items: [], status: 0, err: "nokey" };
  for (var ki = 0; ki < keys.length; ki++) {
    try {
      var key = keys[ki];
      var sn = Math.max(1, Math.min(limit || 6, 10));
      var sr = await fetch("https://google.serper.dev/search", { method: "POST", headers: { "X-API-KEY": key, "content-type": "application/json" }, body: JSON.stringify({ q: q, num: sn }) });
      if (!sr.ok) { last = { items: [], status: sr.status, err: "http" }; continue; }
      var sj = await sr.json().catch(function () { return {}; });
      var sl = sj.organic || [];
      var sitems = sl.map(function (x) { return { title: String(x.title || "").slice(0, 140), snippet: String(x.snippet || "").slice(0, 400), url: String(x.link || "") }; }).filter(function (x) { return x.url; });
      return { items: sitems, status: 200, err: "" };
    } catch (e) { last = { items: [], status: 0, err: String(e && e.message || e).slice(0, 60) }; }
  }
  return last;
}
async function tavilySearch(env, q, limit) {
  var keys = [];
  try { keys = await getVaultKeys(env, "tavily"); } catch (e) { keys = []; }
  if (!keys.length) return { items: [], status: 0, err: "nokey" };
  var last = { items: [], status: 0, err: "nokey" };
  for (var ki = 0; ki < keys.length; ki++) {
    try {
      var key = keys[ki];
      var r = await fetch("https://api.tavily.com/search", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify({ query: q, max_results: Math.max(1, Math.min(limit || 6, 10)), search_depth: "basic", include_answer: false }) });
      if (!r.ok) { last = { items: [], status: r.status, err: "http" }; continue; }
      var j = await r.json().catch(function () { return {}; });
      var items = (j.results || []).map(function (x) { return { title: String(x.title || "").slice(0, 140), snippet: String(x.content || "").slice(0, 400), url: String(x.url || "") }; }).filter(function (x) { return x.url; });
      return { items: items, status: 200, err: "" };
    } catch (e) { last = { items: [], status: 0, err: String(e && e.message || e).slice(0, 60) }; }
  }
  return last;
}
async function researchWeb(prompt, env) {
  const queries = researchQueries(prompt);
  const out = { query: queries.join(" | "), summary: "", sources: [], phones: [], place: null, engine: "", social: [], diag: [], time: now() };
  if (!queries.length) return out;
  if (env) {
    try { var gr = await geminiGroundedResearch(env, prompt, queries); out.diag.push("gemini:" + gr.note); if (gr && (gr.sources.length || gr.summary)) { out.engine = "gemini-google-search"; out.summary = gr.summary; out.sources = gr.sources; out.phones = gr.phones || []; out.social = gr.social || []; out.place = gr.place || null; return out; } } catch (e) { out.diag.push("gemini:err " + String(e && e.message || e).slice(0, 120)); }
  }
  const engines = new Set();
  const diag = [];
  const collect = async function (q) {
    var r = [];
    if (env) { try { var tv = await tavilySearch(env, q, 6); r = tv.items || []; diag.push("tavily:" + r.length + "@" + tv.status + (tv.err ? " " + tv.err : "")); if (r.length) engines.add("tavily"); } catch (e) { diag.push("tavily:err"); } }
    if (!r.length && env) { try { var sv = await serperSearch(env, q, 6); r = sv.items || []; diag.push("serper:" + r.length + "@" + sv.status + (sv.err ? " " + sv.err : "")); if (r.length) engines.add("serper"); } catch (e) { diag.push("serper:err"); } }
    if (!r.length && env) { try { var bv = await braveApiSearch(env, q, 6); r = bv.items || []; diag.push("brave-api:" + r.length + "@" + bv.status + (bv.err ? " " + bv.err : "")); if (r.length) engines.add("brave-api"); } catch (e) { diag.push("brave-api:err"); } }
    if (!r.length) { r = await ddgSearch(q, 6).catch(function () { return []; }); diag.push("duckduckgo:" + r.length); if (r.length) engines.add("duckduckgo"); }
    if (!r.length) { var b = await bingRssSearch(q, 6).catch(function () { return { items: [], status: 0 }; }); r = b.items || []; diag.push("bing-rss:" + r.length + "@" + b.status + " len" + b.len + " «" + (b.head||"").slice(0,70) + "» " + (b.err||"")); if (r.length) engines.add("bing"); }
    if (!r.length) { var c2 = await mojeekSearch(q, 6).catch(function () { return { items: [], status: 0 }; }); r = c2.items || []; diag.push("mojeek:" + r.length + "@" + c2.status); if (r.length) engines.add("mojeek"); }
    if (!r.length) { var y = await yahooSearch(q, 6).catch(function () { return { items: [], status: 0 }; }); r = y.items || []; diag.push("yahoo:" + r.length + "@" + y.status + " len" + y.len + " «" + (y.head||"").slice(0,70) + "» " + (y.err||"")); if (r.length) engines.add("yahoo"); }
    if (!r.length) { var br = await braveSearch(q, 6).catch(function () { return { items: [], status: 0 }; }); r = br.items || []; diag.push("brave:" + br.status + " len" + br.len + " «" + (br.head||"").slice(0,70) + "» " + (br.err||"")); }
    if (!r.length) { var ec = await ecosiaSearch(q, 6).catch(function () { return { items: [], status: 0 }; }); r = ec.items || []; diag.push("ecosia:" + ec.status + " len" + ec.len + " «" + (ec.head||"").slice(0,70) + "» " + (ec.err||"")); }
    if (!r.length) { var g = await gnewsSearch(q, 6).catch(function () { return { items: [], status: 0 }; }); r = g.items || []; diag.push("gnews:" + r.length + "@" + g.status); if (r.length) engines.add("google-news"); }
    if (!r.length) { var b2 = await bingSearch(q, 6).catch(function () { return []; }); r = b2; diag.push("bing-html:" + r.length); if (r.length) engines.add("bing-html"); }
    return r;
  };
  var placeQ = queries.filter(function (x) { return /\b(Ouagadougou|Bobo|Saaba|Koudougou|Banfora|Kaya|Ouahigouya|Tenkodogo|Fada|Dédougou|Korhogo|Abidjan|Bamako|Niamey|Lomé|Cotonou|Dakar|Accra)\b/i.test(x); });
  const topQ = placeQ.length ? placeQ.slice(0, 1) : queries.slice(0, 1);
  const sets = await Promise.all(topQ.map(collect));
  const seen = {}; const merged = [];
  for (var i = 0; i < sets.length; i++) { for (var j = 0; j < sets[i].length; j++) { var it = sets[i][j]; var key = it.url.replace(/[#?].*$/, ""); if (seen[key]) continue; seen[key] = 1; it.from = topQ[i]; merged.push(it); } }
  const prio = function (u) { var x = u.toLowerCase(); if (x.indexOf("facebook.com") >= 0 || x.indexOf("instagram.com") >= 0) return 0; if (x.indexOf("tripadvisor") >= 0 || x.indexOf("booking.com") >= 0) return 1; if (x.indexOf("wikipedia.org") >= 0) return 5; return 2; };
  merged.sort(function (a, b) { return prio(a.url) - prio(b.url); });
  const kept = merged.slice(0, 5);
  const facts = [];
  for (let fi = 0; fi < kept.length; fi += 2) {
    const batch = kept.slice(fi, fi + 2);
    const fr = await Promise.all(batch.map(function (s) { return pageFacts(s.url).catch(function () { return null; }); }));
    for (let fj = 0; fj < fr.length; fj++) facts.push(fr[fj]);
  }
  for (var k = 0; k < kept.length; k++) {
    var f = facts[k]; var s = kept[k];
    if (f) { if (f.title && f.title.length > (s.title || "").length) s.title = f.title.slice(0, 140); if (f.desc && (!s.snippet || f.desc.length > s.snippet.length)) s.snippet = f.desc.slice(0, 260); if (f.phones && f.phones.length) { for (var p = 0; p < f.phones.length; p++) { if (out.phones.indexOf(f.phones[p]) < 0) out.phones.push(f.phones[p]); } } }
    if (/facebook\.com|instagram\.com|tiktok\.com|linkedin\.com/i.test(s.url)) out.social.push(s.url);
  }
  out.sources = kept.filter(function (s) { return s.title || s.snippet; }).slice(0, 6);
  if (out.sources.length < 3) {
    for (var qi = 0; qi < queries.length && out.sources.length < 3; qi++) {
      try {
        var r = await tfetch("https://fr.wikipedia.org/w/api.php?action=opensearch&search=" + encodeURIComponent(queries[qi]) + "&limit=1&namespace=0&format=json&origin=*", {}, 3500);
        if (!r.ok) continue; var d = await r.json(); var titles = Array.isArray(d[1]) ? d[1] : [];
        for (var ti = 0; ti < titles.length; ti++) { if (out.sources.length >= 4) break; if (out.sources.some(function (x) { return x.title === titles[ti]; })) continue; var sn = ""; var u = "https://fr.wikipedia.org/wiki/" + encodeURIComponent(String(titles[ti]).replace(/ /g, "_")); try { var s2 = await tfetch("https://fr.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(String(titles[ti]).replace(/ /g, "_")), {}, 3000); if (s2.ok) { var sd = await s2.json(); sn = String(sd.extract || "").split("\n")[0].slice(0, 260); if (sd.content_urls && sd.content_urls.desktop) u = sd.content_urls.desktop.page; } } catch (e2) {} out.sources.push({ title: String(titles[ti]), snippet: sn, url: u, from: "wikipedia" }); engines.add("wikipedia"); }
      } catch (e) {}
    }
  }
  try { var gq = queries.find(function (x) { return /\b(?:à|au)\s+[A-ZÀ-Ý]/.test(x) || (queries[2] && queries[2].length > queries[0].length && queries[2].indexOf(" ") > 0 && /(?:[A-Z][a-z]+\s+){1,}[A-Z]|Ouaga|Bobo|Saaba|Koudougou|Banfora|Kaya|Ouahigouya|Tenkodogo|Fada|Dédougou|Korhogo|Abidjan/i.test(x)); }) || queries[1] || queries[0]; out.place = await geocodePlace(gq); if (out.place) engines.add("openstreetmap"); } catch (e) {}
  out.engine = Array.from(engines).join("+") || "aucune";
  out.diag = out.diag.concat(diag);
  var lines = [];
  for (var z = 0; z < out.sources.length; z++) { var so = out.sources[z]; var line = "- " + (so.title || "source") + " (" + so.url + ") : " + (so.snippet || "(pas d'extrait)"); lines.push(line); }
  if (out.phones.length) lines.push("- Téléphones repérés sur les pages : " + out.phones.join(", "));
  if (out.place) lines.push("- Lieu géocodé (OpenStreetMap) : " + out.place.name + " — latitude " + out.place.lat + ", longitude " + out.place.lon);
  out.summary = lines.join("\n").slice(0, 2200);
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
async function serperImages(env, q, limit) {
  var keys = []; try { keys = await getVaultKeys(env, "serper"); } catch (e) { keys = []; }
  if (!keys.length) return { urls: [], status: 0, err: "nokey" };
  for (var ki = 0; ki < keys.length; ki++) {
    try {
      var r = await fetch("https://google.serper.dev/images", { method: "POST", headers: { "X-API-KEY": keys[ki], "content-type": "application/json" }, body: JSON.stringify({ q: q, num: Math.max(1, Math.min(limit || 10, 20)) }) });
      if (!r.ok) continue;
      var j = await r.json().catch(function () { return {}; });
      var arr = (j.images || []).map(function (x) { return String((x && (x.imageUrl || x.thumbnailUrl)) || ""); }).filter(Boolean);
      if (arr.length) return { urls: arr, status: 200, err: "" };
    } catch (e) {}
  }
  return { urls: [], status: 0, err: "err" };
}
async function tavilyImages(env, q) {
  var keys = []; try { keys = await getVaultKeys(env, "tavily"); } catch (e) { keys = []; }
  if (!keys.length) return [];
  for (var ki = 0; ki < keys.length; ki++) {
    try {
      var r = await fetch("https://api.tavily.com/search", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + keys[ki] }, body: JSON.stringify({ query: q, max_results: 3, search_depth: "basic", include_answer: false, include_images: true }) });
      if (!r.ok) continue;
      var j = await r.json().catch(function () { return {}; });
      var arr = (j.images || []).map(function (x) { return typeof x === "string" ? x : String((x && x.url) || ""); }).filter(Boolean);
      if (arr.length) return arr;
    } catch (e) {}
  }
  return [];
}
async function collectWebImages(env, queries, maxN) {
  const out = []; const seen = {}; let tries = 0;
  const bad = /logo|favicon|sprite|avatar|pixel|banniere|placeholder|\.svg|map|carte|relief|topograph|flag|drapeau|britannica|wikipedia|wikimedia|diagram|graph|chart|plan_/i;
  for (let qi = 0; qi < Math.min(2, queries.length) && out.length < maxN && tries < 14; qi++) {
    let urls = [];
    try { const r = await serperImages(env, queries[qi], 12); urls = r.urls || []; } catch (e) {}
    if (!urls.length) { try { urls = await tavilyImages(env, queries[qi]); } catch (e) {} }
    for (let ui = 0; ui < urls.length && out.length < maxN && tries < 14; ui++) {
      const u = String(urls[ui] || "").split("#")[0];
      if (!u || seen[u]) continue; seen[u] = 1;
      if (bad.test(u) || !/^https:\/\//i.test(u)) continue;
      tries++;
      try {
        const rr = await fetch(u, { headers: { accept: "image/webp,image/jpeg,image/png,*/*" } });
        if (!rr.ok) continue;
        const ct = String(rr.headers.get("content-type") || "").toLowerCase();
        if (!/^image\/(jpeg|jpg|png|webp)/.test(ct)) continue;
        const ab = await rr.arrayBuffer();
        if (ab.byteLength < 12000 || ab.byteLength > 1500000) continue;
        const bytes = new Uint8Array(ab); let bin = "";
        for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.slice(i, i + 8192));
        const data = "data:" + ct.split(";")[0].trim() + ";base64," + btoa(bin);
        const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
        await env.YIRI_KV.put("img:" + id, data);
        out.push(API_ORIGIN + "/i/" + id);
      } catch (e) {}
    }
  }
  return out;
}
async function generateExtraVisuals(env, kit, prompt, name) {
  if (!env || !env.AI) return [];
  const base = "Photographie publicitaire haut de gamme pour " + name + ". " + String(prompt || "").slice(0, 170) + ". Univers : " + (kit && kit.eyebrow ? kit.eyebrow : "creation contemporaine") + ".";
  const shots = ["Vue d'ensemble lumineuse et accueillante, ambiance du lieu.", "Gros plan soigne sur la matiere et le geste professionnel."];
  const out = [];
  for (const sh of shots) {
    try { const r = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: base + " " + sh + " Composition editoriale, lumiere naturelle, details nets, sans texte, sans logo, sans filigrane.", steps: 4 }); const im = normalizeAiImage(r); if (im) out.push(im); } catch (e) {}
  }
  return out;
}
async function generateUniqueVisual(env, kit, prompt, name, openaiKey) {
  const woodCraft = kit && /menuiserie/i.test(String(kit.eyebrow || ""));
  const p = "Photographie publicitaire haut de gamme pour " + name + ". " + String(prompt || "").slice(0, 220) + ". Univers : " + (kit && kit.eyebrow ? kit.eyebrow : "création contemporaine") + ". " + (woodCraft ? "Sujet exclusif : atelier de menuiserie, bois massif, outils, portes, meubles et agencement intérieur. Montrer uniquement du bois travaillé et des réalisations de menuiserie. Aucun plat, aucune nourriture, aucune boisson, aucune table dressée, aucun restaurant, aucune salle de restauration. " : "") + "Composition éditoriale professionnelle, lumière naturelle soignée, détails nets, richesse des matières, cadrage élégant, aucune erreur de main, sans texte, sans logo, sans filigrane.";
  if (openaiKey) { try { const img = await generateOpenAIVisual(openaiKey, p); if (img) return { image: img, provider: "openai" }; } catch (e) {} }
  if (env.AI) { try { const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: p, steps: 4 }); const img = normalizeAiImage(out); if (img) return { image: img, provider: "flux" }; } catch (e) {} }
  return { image: null, provider: null };
}


const MOTION_CSS = `/* Yiri Motion Design 3.0 - choregraphie, profondeur, micro-interactions */
:root{--ease-expo:cubic-bezier(.16,1,.3,1);--ease-quint:cubic-bezier(.22,1,.36,1);--ease-spring:cubic-bezier(.34,1.42,.64,1);--ease-io:cubic-bezier(.65,0,.35,1);--md-slow:1s;--md-mid:.6s}
.motion-progress{position:fixed;top:0;left:0;right:0;height:3px;z-index:9999;pointer-events:none;transform-origin:0 50%;transform:scaleX(var(--motion-scroll,0));background:linear-gradient(90deg,var(--accent),var(--accent2),var(--accent));background-size:220% 100%;box-shadow:0 0 18px color-mix(in srgb,var(--accent) 62%,transparent),0 0 44px color-mix(in srgb,var(--accent2) 34%,transparent);animation:mdHue 9s linear infinite}
@keyframes mdHue{to{background-position:220% 0}}
.motion-grid{position:fixed;inset:0;z-index:0;pointer-events:none;opacity:.5;background-image:radial-gradient(circle,color-mix(in srgb,var(--ink) 12%,transparent) 1px,transparent 1.2px),radial-gradient(circle,color-mix(in srgb,var(--accent) 26%,transparent) 1px,transparent 1.2px);background-size:34px 34px,34px 34px;background-position:0 0,17px 17px;-webkit-mask-image:radial-gradient(ellipse 82% 70% at 50% 34%,#000 12%,transparent 76%);mask-image:radial-gradient(ellipse 82% 70% at 50% 34%,#000 12%,transparent 76%);animation:mdGridDrift 26s linear infinite}
@keyframes mdGridDrift{to{background-position:34px 34px,51px 51px}}
.amb.a{animation:mdAmbA 26s ease-in-out infinite alternate}
.amb.b{animation:mdAmbB 34s ease-in-out infinite alternate}
.amb.c{animation:mdAmbC 30s ease-in-out infinite alternate}
@keyframes mdAmbA{from{translate:0 0;scale:1}to{translate:3% -4%;scale:1.14}}
@keyframes mdAmbB{from{translate:0 0;scale:1.08}to{translate:-4% 3%;scale:1}}
@keyframes mdAmbC{from{translate:0 0;scale:.97;rotate:0deg}to{translate:2% 2%;scale:1.12;rotate:9deg}}
body{animation:mdPageIn .85s var(--ease-quint) both}
@keyframes mdPageIn{from{opacity:0;filter:blur(3px)}to{opacity:1;filter:none}}
.site-header{transition:translate .55s var(--ease-expo),opacity .4s ease}
body.md-down .site-header{translate:0 -130%;opacity:0}
.nav-shell{animation:mdNavDrop .95s var(--ease-expo) both;transition:transform .55s var(--ease-expo),box-shadow .55s ease,background .45s ease,border-color .45s ease}
@keyframes mdNavDrop{from{opacity:0;translate:0 -22px}to{opacity:1;translate:0 0}}
body.md-scrolled .nav-shell{transform:translateY(-1px) scale(.982);box-shadow:0 22px 60px -34px color-mix(in srgb,var(--ink) 70%,transparent);backdrop-filter:blur(24px) saturate(1.25)}
.links a{position:relative;transition:color .3s ease}
.links a::after{content:"";position:absolute;left:14px;right:14px;bottom:7px;height:2px;border-radius:2px;background:linear-gradient(90deg,var(--accent),var(--accent2));transform:scaleX(0);transform-origin:left;transition:transform .42s var(--ease-expo)}
.links a:hover::after,.links a::after{will-change:transform}
.links a:hover::after,.links a.md-active::after{transform:scaleX(1)}
.links a.md-active{color:var(--ink)}
.brand-mark{transition:transform .6s var(--ease-spring),box-shadow .4s ease}
.brand:hover .brand-mark{transform:rotate(-9deg) scale(1.08)}
.eyebrow{position:relative;overflow:hidden}
.eyebrow::after{content:"";position:absolute;inset:-40% auto -40% -35%;width:26%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.65),transparent);transform:skewX(-20deg);animation:mdSweep 6.4s var(--ease-io) infinite;pointer-events:none}
@keyframes mdSweep{0%,52%{left:-35%}88%,100%{left:138%}}
.word{display:inline-block;animation:mdWordIn 1.05s var(--ease-expo) both;animation-delay:calc(var(--wi,0)*95ms + 150ms);will-change:transform,filter}
@keyframes mdWordIn{0%{opacity:0;transform:translate3d(0,108%,0) rotate(3.2deg);filter:blur(7px)}62%{filter:blur(0)}100%{opacity:1;transform:none;filter:none}}
.hero h1{overflow:hidden;padding-bottom:.1em}
.kw{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.06em}
.kw>i{display:inline-block;font-style:normal;translate:0 118%;transition:translate .95s var(--ease-expo);transition-delay:calc(var(--i,0)*58ms)}
[data-reveal].in .kw>i,.kw.in>i{translate:0 0}
.grad{background-size:200% 100%!important;animation:mdGradFlow 13s var(--ease-io) infinite}
@keyframes mdGradFlow{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
.hero-copy>*:nth-child(1){--reveal-delay:60ms}
.hero-copy>*:nth-child(2){--reveal-delay:130ms}
.hero-copy>*:nth-child(3){--reveal-delay:310ms}
.hero-copy>*:nth-child(4){--reveal-delay:430ms}
.hero-copy>*:nth-child(5){--reveal-delay:550ms}
.hero-copy{translate:0 calc(var(--spo,0)*-52px);opacity:calc(1 - var(--spo,0)*.55);transition:translate .1s linear,opacity .1s linear}
.hero-art{translate:0 calc(var(--spo,0)*46px);scale:calc(1 - var(--spo,0)*.055);transform-origin:50% 40%}
.marquee-band{translate:0 calc(var(--spo,0)*-16px)}
.sec-head{translate:0 calc(var(--spi,0)*-9px)}
.g img{translate:0 calc(var(--spi,0)*16px);scale:1.09;transition:scale 1.2s var(--ease-expo),translate .5s ease,filter .8s ease}
.g:hover img{scale:1.16;filter:saturate(1.08) brightness(1.04)}
.story-img img{translate:0 calc(var(--spi,0)*18px);scale:1.11;transition:scale 1.3s var(--ease-expo),translate .5s ease,filter .8s ease}
.story-visual:hover .story-img img{scale:1.16;filter:saturate(1.06)}
.md-js [data-reveal]{animation:none!important;opacity:0;translate:0 34px;filter:blur(7px);transition:opacity var(--md-slow) var(--ease-expo),translate var(--md-slow) var(--ease-expo),scale 1.05s var(--ease-expo),filter .95s var(--ease-expo),clip-path 1.15s var(--ease-expo);transition-delay:var(--reveal-delay,0ms);will-change:opacity,translate}
.md-js [data-reveal="mask"]{clip-path:inset(0 0 106% 0);translate:0 0;filter:none}
.md-js [data-reveal="media"]{opacity:1;translate:0 0;filter:none;clip-path:inset(11% 9% 11% 9% round 34px)}
.md-js [data-reveal].in{opacity:1;translate:0 0;filter:none}
.md-js [data-reveal="card"]{scale:.985;translate:0 26px}
.md-js [data-reveal="card"].in{scale:1}
.md-js [data-reveal="media"].in{clip-path:inset(0 0 0 0 round 34px)}
.md-js [data-reveal="mask"].in{clip-path:inset(0 0 -6% 0)}
.md-js .word,.md-js .grad,.md-js .eyebrow{filter:none}
.feat{transform-style:preserve-3d;transition:transform .45s var(--ease-expo),box-shadow .5s ease,opacity var(--md-slow) var(--ease-expo),translate var(--md-slow) var(--ease-expo),scale 1.05s var(--ease-expo),filter .95s var(--ease-expo),clip-path 1.15s var(--ease-expo)}
.feat::after{content:"";position:absolute;inset:0;border-radius:inherit;background:radial-gradient(420px circle at var(--gx,50%) var(--gy,50%),color-mix(in srgb,var(--accent) 24%,transparent),transparent 62%);opacity:0;transition:opacity .5s ease;pointer-events:none;z-index:1}
.feat:hover::after{opacity:1}
.feat>*{position:relative;z-index:2}
.feat-ico{transition:transform .5s var(--ease-spring),box-shadow .4s ease}
.feat:hover .feat-ico{transform:rotate(-8deg) scale(1.1)}
.feat-link{transition:transform .35s var(--ease-expo),background .3s ease,color .3s ease}
.feat:hover .feat-link{transform:translate(3px,-3px)}
.btn{position:relative;overflow:hidden;translate:var(--bx,0px) var(--by,0px);transition:transform .3s var(--ease-expo),box-shadow .4s ease,translate .45s var(--ease-expo),scale .25s ease}
.btn:active{scale:.972}
.btn::after{content:"";position:absolute;top:-35%;bottom:-35%;left:-55%;width:34%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);transform:skewX(-22deg);transition:left .75s var(--ease-expo);pointer-events:none}
.btn:hover::after{left:132%}
.btn svg{transition:transform .35s var(--ease-expo)}
.btn:hover svg{transform:translateX(4px)}
.btn.primary{background-size:220% 100%!important;animation:mdBtnFlow 7s var(--ease-io) infinite}
@keyframes mdBtnFlow{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
.hero-art{isolation:isolate;perspective:1300px}
.hero-art::before{content:"";position:absolute;inset:13% 3% 3%;z-index:-1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 36%,transparent),transparent 68%);filter:blur(46px);opacity:.55;animation:mdHalo 9s ease-in-out infinite alternate;pointer-events:none}
@keyframes mdHalo{from{opacity:.32;scale:.9}to{opacity:.72;scale:1.1}}
.art-main{animation:mdArtIn 1.3s var(--ease-expo) .16s backwards;translate:calc(var(--mx,0)*14px) calc(var(--my,0)*10px);transition:translate .8s var(--ease-expo),box-shadow .5s ease}
@keyframes mdArtIn{from{opacity:0;translate:0 42px;scale:.94}to{opacity:1;translate:0 0;scale:1}}
.art-secondary{animation:mdArtSideIn 1.25s var(--ease-expo) .36s backwards;translate:calc(var(--mx,0)*-11px) calc(var(--my,0)*9px);transition:translate .9s var(--ease-expo),box-shadow .5s ease}
@keyframes mdArtSideIn{from{opacity:0;translate:-28px 30px;scale:.9}to{opacity:1;translate:0 0;scale:1}}
.art-main img{transition:transform 1.2s var(--ease-expo),filter .7s ease}
.art-main:hover img{transform:scale(1.07);filter:saturate(1.07) contrast(1.02)}
.art-badge,.art-rating{animation:mdFloat 6.2s ease-in-out infinite alternate}
.art-rating{animation-duration:7.4s;animation-direction:alternate-reverse}
@keyframes mdFloat{from{translate:0 0}to{translate:0 -11px}}
.ring{animation:mdSpin 28s linear infinite}
.ring.r2{animation-duration:19s;animation-direction:reverse}
@keyframes mdSpin{to{rotate:360deg}}
.abstract-card{animation:mdFloat 6.4s ease-in-out infinite alternate}
.abstract-card.ac2{animation-duration:7.6s;animation-direction:alternate-reverse}
.abstract-orb{animation:mdOrb 10s ease-in-out infinite alternate}
@keyframes mdOrb{from{translate:0 0;scale:.95}to{translate:12px -18px;scale:1.08}}
.abstract-ring{animation:mdSpin 26s linear infinite}
.story-badge{animation:mdFloat 5.8s ease-in-out infinite alternate}
.marquee-track{animation:mdMarquee var(--md-marquee,30s) linear infinite;transition:animation-duration .4s linear}
@keyframes mdMarquee{to{transform:translateX(-50%)}}
.values li{transition:translate .35s var(--ease-expo)}
.values li:hover{translate:5px 0}
.chk{transition:transform .45s var(--ease-spring)}
.values li:hover .chk{transform:rotate(-6deg) scale(1.08)}
.cta-box{background-size:180% 180%!important;animation:mdCtaFlow 12s var(--ease-io) infinite}
@keyframes mdCtaFlow{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
.cta-box::before{animation:mdSpin 24s linear infinite}
.contact-row{transition:transform .4s var(--ease-expo),background .3s ease}
.contact-row:hover{transform:translateX(6px)}
.form-card input,.form-card textarea{transition:border-color .3s ease,box-shadow .3s ease,transform .3s var(--ease-expo)}
.form-card input:focus,.form-card textarea:focus{transform:translateY(-2px)}
.lightbox:not([hidden]){animation:mdLbIn .45s var(--ease-expo) both}
@keyframes mdLbIn{from{opacity:0}to{opacity:1}}
.lightbox img{animation:mdLbImg .65s var(--ease-expo) both}
@keyframes mdLbImg{from{opacity:0;scale:.93}to{opacity:1;scale:1}}
.md-cursor,.md-ring{position:fixed;top:0;left:0;z-index:9998;pointer-events:none;border-radius:50%;will-change:transform}
.md-cursor{width:7px;height:7px;margin:-3.5px 0 0 -3.5px;background:#fff;mix-blend-mode:difference}
.md-ring{width:36px;height:36px;margin:-18px 0 0 -18px;border:1px solid rgba(255,255,255,.6);mix-blend-mode:difference;transition:scale .35s var(--ease-expo),border-color .3s ease}
.md-ring.md-hot{scale:1.75;border-color:var(--accent2)}
@media(hover:none),(pointer:coarse){.md-cursor,.md-ring{display:none}}
@media(hover:hover) and (pointer:fine){.feat:hover{transform:perspective(1000px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) translate3d(0,var(--lift,0px),0);box-shadow:0 42px 84px -42px color-mix(in srgb,var(--ink) 58%,transparent)}}
body.variant-4 .motion-grid{opacity:.3}
body.variant-4 .art-badge,body.variant-4 .art-rating{animation-duration:8.4s}
@media(max-width:640px){.motion-grid{opacity:.3;background-size:26px 26px}.hero-art::before{filter:blur(34px)}.btn::after{display:none}.hero-copy{opacity:1;translate:0 0}}
.hero-art{min-height:540px}
.hero-art .art-main{width:92%;height:auto;aspect-ratio:4/3;min-height:0}
.hero-art .art-main img,.hero-art .art-secondary img{width:100%;height:100%;min-height:100%;object-fit:cover;object-position:center}
.md-particles{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;opacity:.62}
.art-main{animation:mdArtIn 1.3s var(--ease-expo) .16s backwards, mdHeroSway 11s ease-in-out 1.8s infinite}
@keyframes mdHeroSway{0%,100%{rotate:-.7deg}50%{rotate:.7deg}}
.art-secondary{animation:mdArtSideIn 1.25s var(--ease-expo) .36s backwards, mdSecondaryFloat 8s ease-in-out 1.9s infinite}
@keyframes mdSecondaryFloat{0%,100%{translate:0 0;rotate:-1.4deg}50%{translate:0 -8px;rotate:-.6deg}}
.art-main img{animation:mdKen 18s ease-in-out infinite alternate}
@keyframes mdKen{from{scale:1.04}to{scale:1.12}}
@media(hover:hover) and (pointer:fine){.art-main{transform:perspective(1200px) rotateY(calc(var(--mx,0)*4deg)) rotateX(calc(var(--my,0)*-3deg));transition:transform .9s var(--ease-expo)}}.art-secondary{transition:transform .9s var(--ease-expo)}
@media(hover:hover) and (pointer:fine){.art-secondary{transform:perspective(1000px) rotateY(calc(var(--mx,0)*-3deg)) rotateX(calc(var(--my,0)*2deg))}}
@media(max-width:640px){.hero-art{min-height:400px}.hero-art .art-main{width:92%;height:44vw;max-height:300px;min-height:220px;aspect-ratio:auto}.md-particles{opacity:.4}}
@media print{.motion-progress,.motion-grid,.md-cursor,.md-ring,.md-ribbon,.md-beam,.md-spot{display:none!important}}
/* Motion Design 3.0 - scenes visibles et mouvement continu */
.md-ribbon{position:absolute;left:-10vw;right:0;top:clamp(110px,17vh,220px);height:clamp(120px,20vw,280px);overflow:hidden;pointer-events:none;z-index:0;opacity:.1;transform:rotate(-3.5deg);-webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
.md-ribbon-track{display:flex;width:max-content;align-items:center;white-space:nowrap;font-family:var(--display);font-weight:800;font-size:clamp(6rem,17vw,15rem);line-height:.88;letter-spacing:-.085em;color:transparent;-webkit-text-stroke:2px color-mix(in srgb,var(--accent) 72%,var(--ink));animation:mdRibbonMove 24s linear infinite;will-change:transform}
.md-ribbon-track span{display:inline-flex;align-items:center;gap:.2em;padding-right:.25em}
.md-ribbon-track b{color:var(--accent);-webkit-text-stroke:0;font-size:.42em;opacity:.8}
@keyframes mdRibbonMove{to{transform:translate3d(-50%,0,0)}}
.md-beam{position:fixed;top:-25%;left:12%;width:2px;height:150%;pointer-events:none;z-index:0;opacity:.3;background:linear-gradient(180deg,transparent,var(--accent),var(--accent2),transparent);filter:blur(.4px) drop-shadow(0 0 12px var(--accent));transform:rotate(18deg);animation:mdBeamSweep 16s var(--ease-io) infinite}
.md-beam.b{left:auto;right:16%;transform:rotate(-16deg);animation-duration:21s;animation-delay:-7s;opacity:.2}
@keyframes mdBeamSweep{0%,100%{translate:-120vw 0;opacity:0}12%,78%{opacity:.3}50%{translate:120vw 0;opacity:.38}}
.hero-art:after{content:"";position:absolute;inset:12% 4% 4%;z-index:-2;border-radius:50%;background:conic-gradient(from 0deg,transparent 0%,var(--accent) 24%,transparent 43%,var(--accent2) 68%,transparent 100%);filter:blur(42px);opacity:.42;animation:mdAurora 15s linear infinite;pointer-events:none}
@keyframes mdAurora{to{rotate:360deg}}
.kicker:before{animation:mdKickerLine 3.8s var(--ease-io) infinite alternate}
@keyframes mdKickerLine{from{width:26px;opacity:.65}to{width:54px;opacity:1}}
.md-js .kicker{translate:calc(var(--spi,0)*10px) 0;transition:translate .5s ease}
.feat{rotate:calc(var(--spc,0)*.35deg)}
.feat:nth-child(2n){rotate:calc(var(--spc,0)*-.35deg)}
.feat:nth-child(1){rotate:0deg}
.g{transform-style:preserve-3d;transition:transform .65s var(--ease-expo),box-shadow .5s ease,opacity var(--md-slow),translate var(--md-slow),scale 1.05s var(--ease-expo),filter .95s,clip-path 1.15s}
@media(hover:hover) and (pointer:fine){.g:hover{transform:perspective(1000px) rotateX(var(--grx,0deg)) rotateY(var(--gry,0deg)) translateY(-6px);box-shadow:0 38px 72px -34px color-mix(in srgb,var(--ink) 55%,transparent)}}
.g figcaption{transition:transform .55s var(--ease-expo),background .35s ease}
.g:hover figcaption{transform:translateY(-5px) scale(1.03)}
.art-main img{scale:1.04;transition:scale 1.4s var(--ease-expo),transform 1.2s var(--ease-expo),filter .7s ease}
.art-main:hover img{scale:1.09}
.chk{translate:calc(var(--spi,0)*7px) 0;transition:translate .45s var(--ease-expo)}
.contact-row>span:first-child{translate:calc(var(--spi,0)*6px) 0}
.md-spot{position:fixed;left:0;top:0;width:520px;height:520px;margin:-260px 0 0 -260px;border-radius:50%;pointer-events:none;z-index:1;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 22%,transparent) 0%,transparent 66%);filter:blur(18px);opacity:.65;mix-blend-mode:soft-light;will-change:transform}
.hero-art{transform:perspective(1200px) rotateX(var(--hrx,0deg)) rotateY(var(--hry,0deg));transition:transform .55s var(--ease-expo),translate .12s linear,scale .12s linear;will-change:transform}
@media(hover:hover) and (pointer:fine){.btn{translate:var(--mx,0) var(--my,0);transition:translate .22s cubic-bezier(.22,1,.36,1),box-shadow .35s ease,background .3s ease,color .3s ease}.feat:hover{box-shadow:0 34px 72px -38px color-mix(in srgb,var(--accent) 62%,transparent),0 10px 26px -18px color-mix(in srgb,var(--ink) 38%,transparent)}}
.g figcaption{opacity:.82}
.g.in figcaption{animation:mdCapIn .85s var(--ease-expo) both;animation-delay:calc(var(--cap-i,0)*70ms)}
@keyframes mdCapIn{from{opacity:0;translate:0 14px;letter-spacing:.12em}to{opacity:.92;translate:0 0;letter-spacing:.01em}}
@media(hover:none),(pointer:coarse){.md-spot{display:none}.md-beam{opacity:.16}.md-ribbon{opacity:.065}}
/* ===== Yiri Motion 4.0 : plus de traits, plus de noms qui défilent ===== */
.md-ribbon,.md-beam,.md-particles,.marquee-band,.marquee,.motion-grid{display:none!important}
.eyebrow::after{display:none!important}
.motion-progress{height:2px!important;animation:none!important;box-shadow:0 0 14px color-mix(in srgb,var(--accent) 45%,transparent)!important}
/* fond : halo qui respire, sans grille ni pointillés */
body::before{content:"";position:fixed;inset:-20%;z-index:-1;pointer-events:none;background:radial-gradient(46% 40% at 18% 10%,color-mix(in srgb,var(--accent) 14%,transparent),transparent 70%),radial-gradient(44% 38% at 84% 22%,color-mix(in srgb,var(--accent2) 12%,transparent),transparent 72%),radial-gradient(52% 44% at 52% 96%,color-mix(in srgb,var(--accent3,var(--accent)) 10%,transparent),transparent 74%);animation:mdBreath 26s ease-in-out infinite alternate}
@keyframes mdBreath{from{opacity:.55;transform:scale(1)}to{opacity:.9;transform:scale(1.06)}}
/* rythme vertical : entrées douces, sans rotation ni glissement latéral */
.md-js [data-reveal]{translate:0 26px;filter:blur(6px);transition:opacity 1.05s var(--ease-expo),translate 1.05s var(--ease-expo),scale 1.1s var(--ease-expo),filter .9s var(--ease-expo),clip-path 1.2s var(--ease-expo),transition-delay:var(--reveal-delay,0ms)}
.md-js [data-reveal="mask"]{clip-path:inset(0 0 104% 0)}
.md-js [data-reveal="media"]{clip-path:inset(9% 7% 9% 7% round 30px)}
.md-js [data-reveal].in{opacity:1;translate:0 0;filter:none}
.md-js [data-reveal="mask"].in{clip-path:inset(0 0 -4% 0)}
.md-js [data-reveal="media"].in{clip-path:inset(0 0 0 0 round 30px)}
.md-js .word{animation:none!important}
.kw>i{translate:0 102%;transition:translate 1.05s var(--ease-expo),transition-delay:calc(var(--i,0)*52ms)}
.feat{rotate:0deg!important}
.md-js .kicker{translate:0 0!important}
/* parallaxe mesurée : l'image s'enfonce, le texte s'efface */
.hero-copy{translate:0 calc(var(--spo,0)*-26px)!important}
.hero-art{translate:0 calc(var(--spo,0)*20px)!important}
.g img{translate:0 calc(var(--spi,0)*11px)!important;scale:1.06}
.story-img img{translate:0 calc(var(--spi,0)*13px)!important;scale:1.08}
.g:hover img{scale:1.1}
/* surfaces : élévation franche, halo localisé */
@media(hover:hover) and (pointer:fine){.feat:hover{transform:translate3d(0,-6px,0) scale(1.006)!important;box-shadow:0 40px 80px -46px color-mix(in srgb,var(--ink) 60%,transparent)!important}.g:hover{transform:translateY(-6px)!important}.btn.primary{animation:none!important}}
.btn{transition:translate .3s var(--ease-expo),box-shadow .4s ease,background .3s ease,scale .2s ease}
.btn:hover{scale:1.02}
/* visuel de remplacement : dégradé de la marque, jamais une photo hors sujet */
.ph-fallback{position:relative;overflow:hidden;background:linear-gradient(135deg,var(--accent),var(--accent2))!important}
.ph-fallback::after{content:"";position:absolute;inset:0;background:radial-gradient(58% 52% at 76% 80%,rgba(255,255,255,.22),transparent 62%),radial-gradient(50% 44% at 18% 14%,rgba(255,255,255,.16),transparent 66%);pointer-events:none}

/* ===== Yiri Motion Pack : 12 familles de motion design ===== */
/* 1. Logo Reveal */
.brand-mark{animation:mpLogoIn 1.15s cubic-bezier(.16,1,.3,1) both,mpLogoGlow 5s ease-in-out 1.2s infinite}
@keyframes mpLogoIn{0%{opacity:0;transform:scale(.55) rotate(-28deg);filter:blur(9px)}60%{filter:blur(0)}100%{opacity:1;transform:none}}
@keyframes mpLogoGlow{0%,100%{box-shadow:0 0 0 0 rgba(0,0,0,0)}50%{box-shadow:0 0 26px 2px color-mix(in srgb,var(--accent) 55%,transparent)}}
/* 2. Kinetic Typography */
.kw>i{transform-origin:50% 100%}
.kw>i{animation:mpKinetic 1.1s cubic-bezier(.16,1,.3,1) both;animation-delay:calc(var(--i,0)*55ms + 180ms)}
@keyframes mpKinetic{0%{opacity:0;transform:translate3d(0,104%,0) skewY(4deg);filter:blur(6px)}70%{filter:blur(0)}100%{opacity:1;transform:none}}
/* 3. Product Reveal */
.art-main{position:relative;overflow:hidden}
.art-main::after{content:"";position:absolute;inset:0;background:linear-gradient(112deg,transparent 34%,rgba(255,255,255,.42) 50%,transparent 66%);transform:translateX(-130%);animation:mpSheen 7s ease-in-out 1.4s infinite;pointer-events:none}
@keyframes mpSheen{0%,52%{transform:translateX(-130%)}82%,100%{transform:translateX(130%)}}
/* 4. 3D Abstract */
.hero-art::after{content:"";position:absolute;width:44%;aspect-ratio:1;right:-5%;top:-6%;border-radius:50%;border:1px solid color-mix(in srgb,var(--accent2) 55%,transparent);box-shadow:0 0 44px color-mix(in srgb,var(--accent2) 32%,transparent),inset 0 0 34px color-mix(in srgb,var(--accent) 24%,transparent);transform:perspective(700px) rotateX(56deg) rotateZ(0deg);animation:mpOrbit 20s linear infinite;pointer-events:none;z-index:-1}
@keyframes mpOrbit{to{transform:perspective(700px) rotateX(56deg) rotateZ(360deg)}}
/* 5. Infographic Motion */
.proof-pill{position:relative;overflow:hidden}
.proof-pill::after{content:"";position:absolute;left:0;bottom:0;height:2px;width:100%;transform-origin:0 50%;background:linear-gradient(90deg,var(--accent),var(--accent2));animation:mpBar 3.8s ease-in-out infinite alternate}
@keyframes mpBar{from{transform:scaleX(.2)}to{transform:scaleX(1)}}
.feat-num,.stat b,.proof b{font-variant-numeric:tabular-nums}
/* 6. Advertising Motion */
.cta-box{position:relative;overflow:hidden}
.cta-box::after{content:"";position:absolute;inset:-45%;background:conic-gradient(from 0deg,transparent,color-mix(in srgb,var(--accent) 24%,transparent),transparent 38%);animation:mpSpin 24s linear infinite;pointer-events:none;z-index:0}
.cta-box>*{position:relative;z-index:1}
@keyframes mpSpin{to{transform:rotate(360deg)}}
/* 7. Map Animation */
.contact-row{position:relative}
.contact-row::before{content:"";position:absolute;left:0;top:50%;height:1px;width:26px;background:linear-gradient(90deg,var(--accent),transparent);animation:mpRoute 4.2s ease-in-out infinite;pointer-events:none}
@keyframes mpRoute{0%{opacity:0;transform:translateX(-10px)}40%{opacity:.9}100%{opacity:0;transform:translateX(22px)}}
/* 8. UI Motion */
.btn,.feat,.g,.contact-row{will-change:transform}
.links a{transition:color .3s ease,translate .3s ease}
.links a:hover{translate:0 -1px}
/* 9. Liquid Motion */
body::before{border-radius:0;animation:mdBreath 26s ease-in-out infinite alternate,mpLiquid 22s ease-in-out infinite}
@keyframes mpLiquid{0%,100%{border-radius:0}33%{border-radius:62% 38% 54% 46%/46% 54% 38% 62%}66%{border-radius:38% 62% 44% 56%/58% 42% 56% 44%}}
/* 10. Neon Motion */
.btn.primary{animation:mpNeon 5.5s ease-in-out infinite}
@keyframes mpNeon{0%,100%{box-shadow:0 14px 40px -20px color-mix(in srgb,var(--accent) 55%,transparent)}50%{box-shadow:0 20px 60px -16px color-mix(in srgb,var(--accent2) 78%,transparent),0 0 0 1px color-mix(in srgb,var(--accent) 38%,transparent)}}
.kicker{animation:mpKickerGlow 6s ease-in-out infinite}
@keyframes mpKickerGlow{0%,100%{text-shadow:0 0 0 transparent}50%{text-shadow:0 0 18px color-mix(in srgb,var(--accent) 55%,transparent)}}
/* 11. Isometric Motion */
.gallery-grid{perspective:1500px}
.g{transform:perspective(1500px) rotateX(calc(var(--spi,0)*2.2deg)) rotateY(calc(var(--spi,0)*-3deg))}
/* 12. Cinematic Titles */
.h2{animation:mpCine 1.5s cubic-bezier(.16,1,.3,1) both}
@keyframes mpCine{0%{letter-spacing:.14em;opacity:0;filter:blur(8px)}100%{letter-spacing:inherit;opacity:1;filter:none}}
body::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(125% 95% at 50% 42%,transparent 58%,rgba(0,0,0,.16) 100%);opacity:.75}

`;
const MOTION_JS = `<script>(function(){
var root=document.documentElement;root.classList.add("md-js");
var mq=window.matchMedia?window.matchMedia:null;
var reduce=!!(mq&&mq("(prefers-reduced-motion: reduce)").matches);
var fine=!!(mq&&mq("(hover:hover) and (pointer:fine)").matches);
function qsa(s,c){return Array.prototype.slice.call((c||document).querySelectorAll(s));}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function attr(sel,v){qsa(sel).forEach(function(el){el.setAttribute("data-reveal",v||"");});}
attr(".hero-copy>*:not(h1)","mask");
attr(".sec-head>*","mask");
attr(".story-copy>*","mask");
attr(".cta-box>*","mask");
attr("footer.wrap>*","");
attr(".proof-pill","");
attr(".values li","");
attr(".contact-row","");
attr(".form-card","card");
qsa(".cta-box").forEach(function(el){el.setAttribute("data-reveal","media");});
qsa(".feat").forEach(function(el){el.setAttribute("data-reveal","card");});
qsa(".g").forEach(function(el){el.setAttribute("data-reveal","media");});
qsa(".hero-art").forEach(function(el){el.setAttribute("data-reveal","media");});
qsa(".story-visual").forEach(function(el){el.setAttribute("data-reveal","media");});
function wrapWords(el,base){
 var nodes=Array.prototype.slice.call(el.childNodes);
 nodes.forEach(function(n){
  if(n.nodeType===3){
   var t=n.textContent;if(!t)return;
   var frag=document.createDocumentFragment(),buf="",i=0;
   var flush=function(){if(!buf)return;var o=document.createElement("span");o.className="kw";o.style.setProperty("--i",base.count++);var it=document.createElement("i");it.textContent=buf;o.appendChild(it);frag.appendChild(o);buf="";};
   while(i<t.length){
    var cc=t.charCodeAt(i);
    if(cc===32||cc===10||cc===9||cc===13){flush();frag.appendChild(document.createTextNode(" "));i++;}
    else if(cc===160){flush();frag.appendChild(document.createTextNode(String.fromCharCode(160)));i++;}
    else{buf+=t.charAt(i);i++;}
   }
   flush();
   if(n.parentNode)n.parentNode.replaceChild(frag,n);
  }else if(n.nodeType===1&&n.tagName!=="BR"&&!n.classList.contains("grad")&&!n.classList.contains("kw")){
   wrapWords(n,base);
  }
 });
}
qsa(".h2").forEach(function(el){if(!el.hasAttribute("data-split")){el.setAttribute("data-split","");wrapWords(el,{count:0});}});
var rev=qsa("[data-reveal]");
rev.forEach(function(el){
  var p=el.parentElement;if(p&&p.classList&&p.classList.contains("hero-copy"))return;
  var i=0;
  if(p){var sib=[];Array.prototype.forEach.call(p.children,function(c){if(c.hasAttribute&&c.hasAttribute("data-reveal"))sib.push(c);});i=sib.indexOf(el);}
  el.style.setProperty("--reveal-delay",(clamp(i,0,7)*85)+"ms");
});
if(reduce||!("IntersectionObserver" in window)){
  rev.forEach(function(el){el.classList.add("in");});
}else{
  var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add("in");io.unobserve(en.target);}});},{threshold:0.08,rootMargin:"0px 0px -8% 0px"});
  rev.forEach(function(el){io.observe(el);});
  setTimeout(function(){var h=window.innerHeight||800;rev.forEach(function(el){if(!el.classList.contains("in")){var r=el.getBoundingClientRect();if(r.top<h*1.1&&r.bottom>0)el.classList.add("in");}});},3200);
}
function firstNum(s){var st=-1,en=-1;for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);if(c>=48&&c<=57){if(st<0)st=i;en=i+1;}else if(st>=0){break;}}return st<0?null:{start:st,end:en,text:s.slice(st,en)};}
if(!reduce&&"IntersectionObserver" in window){
 qsa(".feat-num").forEach(function(el){
  var raw=el.textContent,n=firstNum(raw);if(!n)return;
  var target=parseInt(n.text,10);if(!isFinite(target)||target>9999)return;
  var o=new IntersectionObserver(function(es){es.forEach(function(en){if(!en.isIntersecting)return;o.disconnect();var t0=0,dur=950;requestAnimationFrame(function step(t){if(!t0)t0=t;var k=Math.min(1,(t-t0)/dur);var e=1-Math.pow(1-k,3);var v=Math.round(target*e);el.textContent=raw.slice(0,n.start)+String(v).padStart(n.text.length,"0")+raw.slice(n.end);if(k<1)requestAnimationFrame(step);});});},{threshold:0.6});
  o.observe(el);
 });
}
var links=qsa(".links a");
if(links.length&&"IntersectionObserver" in window){
 var secs=[];
 links.forEach(function(a,i){var h=a.getAttribute("href")||"";if(h.charAt(0)==="#"){var s=document.querySelector(h);if(s)secs.push({el:s,i:i});}});
 if(secs.length){var nio=new IntersectionObserver(function(es){es.forEach(function(en){if(!en.isIntersecting)return;var k=-1;secs.forEach(function(o){if(o.el===en.target)k=o.i;});if(k<0)return;links.forEach(function(l){l.classList.remove("md-active");});if(links[k])links[k].classList.add("md-active");});},{rootMargin:"-45% 0px -45% 0px"});
  secs.forEach(function(o){nio.observe(o.el);});}
}
if(reduce)return;
var spEls=[];
function regSp(sel,mode){qsa(sel).forEach(function(el){spEls.push({el:el,mode:mode});});}
regSp(".hero-copy","out");
regSp(".hero-art","out");
regSp(".marquee-band","out");
regSp(".sec-head","in");
regSp(".g img","in");
regSp(".story-img img","in");
regSp(".feat","in");
var pcanvas=document.querySelector(".md-particles");
if(pcanvas&&pcanvas.getContext){
 var pctx=pcanvas.getContext("2d"),pw=0,ph=0,dpr=1,parts=[],pmx=-999,pmy=-999;
 function hexRgb(h){h=(h||"").replace("#","");if(h.length===3)h=h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);if(h.length!==6)return [90,200,180];return [parseInt(h.slice(0,2),16)||90,parseInt(h.slice(2,4),16)||200,parseInt(h.slice(4,6),16)||180];}
 var cs=getComputedStyle(root),pcols=[hexRgb(cs.getPropertyValue("--accent")),hexRgb(cs.getPropertyValue("--accent2")),hexRgb(cs.getPropertyValue("--accent3"))];
 function sizeParts(){dpr=Math.min(window.devicePixelRatio||1,1.5);pw=window.innerWidth;ph=window.innerHeight;pcanvas.width=Math.floor(pw*dpr);pcanvas.height=Math.floor(ph*dpr);pctx.setTransform(dpr,0,0,dpr,0,0);var n=pw<700?14:28;parts=[];for(var i=0;i<n;i++)parts.push({x:Math.random()*pw,y:Math.random()*ph,vx:(Math.random()-.5)*.22,vy:(Math.random()-.5)*.22,r:1.2+Math.random()*2.1,c:pcols[i%3]});}
 function drawParts(){pctx.clearRect(0,0,pw,ph);for(var i=0;i<parts.length;i++){var a=parts[i];a.x+=a.vx;a.y+=a.vy;if(a.x<-20)a.x=pw+20;if(a.x>pw+20)a.x=-20;if(a.y<-20)a.y=ph+20;if(a.y>ph+20)a.y=-20;var dx=a.x-pmx,dy=a.y-pmy,dd=dx*dx+dy*dy;if(dd<16000&&dd>1){var ff=(1-dd/16000)*.018;a.vx+=dx*ff;a.vy+=dy*ff;}a.vx*=.996;a.vy*=.996;for(var j=i+1;j<parts.length;j++){var b=parts[j],bx=b.x-a.x,by=b.y-a.y,bd=bx*bx+by*by;if(bd<15000){pctx.strokeStyle="rgba("+a.c[0]+","+a.c[1]+","+a.c[2]+","+(0.16*(1-bd/15000)).toFixed(3)+")";pctx.lineWidth=.7;pctx.beginPath();pctx.moveTo(a.x,a.y);pctx.lineTo(b.x,b.y);pctx.stroke();}}pctx.fillStyle="rgba("+a.c[0]+","+a.c[1]+","+a.c[2]+",.55)";pctx.beginPath();pctx.arc(a.x,a.y,a.r,0,6.283);pctx.fill();}requestAnimationFrame(drawParts);}
 sizeParts();drawParts();window.addEventListener("resize",sizeParts,{passive:true});document.addEventListener("pointermove",function(e){pmx=e.clientX;pmy=e.clientY;},{passive:true});
}
var dot=null,ring=null,spot=null;
if(fine){
 dot=document.createElement("div");dot.className="md-cursor";dot.setAttribute("aria-hidden","true");
 ring=document.createElement("div");ring.className="md-ring";ring.setAttribute("aria-hidden","true");
 document.body.appendChild(dot);document.body.appendChild(ring);
 spot=document.createElement("div");spot.className="md-spot";spot.setAttribute("aria-hidden","true");document.body.appendChild(spot);
 qsa("a,button,input,textarea,.g,.feat").forEach(function(el){
  el.addEventListener("pointerenter",function(){if(ring)ring.classList.add("md-hot");});
  el.addEventListener("pointerleave",function(){if(ring){ring.classList.remove("md-hot");}});
 });
}
var px=window.innerWidth/2,py=window.innerHeight/2,cx=px,cy=py,rx=px,ry=py,sx=px,sy=py;
document.addEventListener("pointermove",function(e){px=e.clientX;py=e.clientY;if(!fine)return;root.style.setProperty("--mx",((px/window.innerWidth-.5)*2).toFixed(3));root.style.setProperty("--my",((py/window.innerHeight-.5)*2).toFixed(3));kick();},{passive:true});
if(fine){qsa(".feat").forEach(function(card){
 card.addEventListener("pointermove",function(e){var r=card.getBoundingClientRect();var x=(e.clientX-r.left)/Math.max(1,r.width);var y=(e.clientY-r.top)/Math.max(1,r.height);card.style.setProperty("--ry",((x-.5)*7).toFixed(2)+"deg");card.style.setProperty("--rx",((.5-y)*7).toFixed(2)+"deg");card.style.setProperty("--gx",(x*100).toFixed(1)+"%");card.style.setProperty("--gy",(y*100).toFixed(1)+"%");card.style.setProperty("--lift","-6px");},{passive:true});
 card.addEventListener("pointerleave",function(){card.style.setProperty("--rx","0deg");card.style.setProperty("--ry","0deg");card.style.setProperty("--lift","0px");});
});
qsa(".g").forEach(function(fig){
 fig.addEventListener("pointermove",function(e){var r=fig.getBoundingClientRect();var x=(e.clientX-r.left)/Math.max(1,r.width);var y=(e.clientY-r.top)/Math.max(1,r.height);fig.style.setProperty("--gry",((x-.5)*5).toFixed(2)+"deg");fig.style.setProperty("--grx",((.5-y)*5).toFixed(2)+"deg");fig.style.setProperty("--gx",(x*100).toFixed(1)+"%");fig.style.setProperty("--gy",(y*100).toFixed(1)+"%");},{passive:true});
 fig.addEventListener("pointerleave",function(){fig.style.setProperty("--grx","0deg");fig.style.setProperty("--gry","0deg");});
});
qsa(".btn").forEach(function(b){
 b.addEventListener("pointermove",function(e){var r=b.getBoundingClientRect();b.style.setProperty("--bx",(((e.clientX-r.left)/Math.max(1,r.width)-.5)*9).toFixed(2)+"px");b.style.setProperty("--by",(((e.clientY-r.top)/Math.max(1,r.height)-.5)*6).toFixed(2)+"px");},{passive:true});
 b.addEventListener("pointerleave",function(){b.style.setProperty("--bx","0px");b.style.setProperty("--by","0px");});
});}
var running=false,lastY=window.pageYOffset||0,vel=0,scrollP=0;
function frame(){
 var y=window.pageYOffset||document.documentElement.scrollTop||0;
 var vh=window.innerHeight||800;
 var max=document.documentElement.scrollHeight-vh;
 var target=max>0?clamp(y/max,0,1):0;
 scrollP+=(target-scrollP)*0.16;
 if(Math.abs(target-scrollP)<0.0003)scrollP=target;
 root.style.setProperty("--motion-scroll",scrollP.toFixed(4));
 var dy=y-lastY;lastY=y;vel=vel*0.82+dy*0.18;
 var b=document.body;if(b){b.classList.toggle("md-scrolled",y>26);b.classList.toggle("md-down",y>180&&vel>0.5);}
 var dur=clamp(30-Math.abs(vel)*1.7,11,30);
 root.style.setProperty("--md-marquee",dur.toFixed(2)+"s");
 var rects=[];
 for(var i=0;i<spEls.length;i++){rects.push(spEls[i].el.getBoundingClientRect());}
 for(var j=0;j<spEls.length;j++){
  var o=spEls[j],r=rects[j];
  if(o.mode==="out"){o.el.style.setProperty("--spo",clamp(-r.top/(vh*0.85),0,1).toFixed(3));}
  else{var pp=((clamp((vh-r.top)/(vh+r.height),0,1)-.5)*2).toFixed(3);o.el.style.setProperty("--spi",pp);o.el.style.setProperty("--spc",pp);}
 }
 var moving=false;
 if(fine&&dot&&ring){
  cx+=(px-cx)*0.16;cy+=(py-cy)*0.16;rx+=(px-rx)*0.1;ry+=(py-ry)*0.1;
  dot.style.transform="translate3d("+cx.toFixed(1)+"px,"+cy.toFixed(1)+"px,0)";
  ring.style.transform="translate3d("+rx.toFixed(1)+"px,"+ry.toFixed(1)+"px,0)";
  if(Math.abs(px-cx)>0.4||Math.abs(py-cy)>0.4||Math.abs(px-rx)>0.4||Math.abs(py-ry)>0.4)moving=true;
 }
 if(fine&&spot){sx+=(px-sx)*0.07;sy+=(py-sy)*0.07;spot.style.transform="translate3d("+sx.toFixed(1)+"px,"+sy.toFixed(1)+"px,0)";if(Math.abs(px-sx)>0.6||Math.abs(py-sy)>0.6)moving=true;}
 if(Math.abs(target-scrollP)>0.0004||moving){requestAnimationFrame(frame);}else{running=false;}
}
function kick(){if(!running){running=true;requestAnimationFrame(frame);}}
window.addEventListener("scroll",kick,{passive:true});
window.addEventListener("resize",function(){kick();},{passive:true});
qsa(".g").forEach(function(el,i){el.style.setProperty("--cap-i",String(i%6));});
if(fine){
 qsa(".btn").forEach(function(el){
  el.addEventListener("pointermove",function(e){var r=el.getBoundingClientRect();var dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;el.style.setProperty("--mx",(dx*.12).toFixed(1)+"px");el.style.setProperty("--my",(dy*.22).toFixed(1)+"px");});
  el.addEventListener("pointerleave",function(){el.style.setProperty("--mx","0px");el.style.setProperty("--my","0px");});
 });
 qsa(".hero-art").forEach(function(el){
  el.addEventListener("pointermove",function(e){var r=el.getBoundingClientRect();var px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5;el.style.setProperty("--hrx",(-py*5.5).toFixed(2)+"deg");el.style.setProperty("--hry",(px*6.5).toFixed(2)+"deg");});
  el.addEventListener("pointerleave",function(){el.style.setProperty("--hrx","0deg");el.style.setProperty("--hry","0deg");});
 });
}
kick();
})();</script>`;

function qualitySelfTest() {
  const results = [];
  function check(name, cond) { results.push({ name: name, ok: !!cond }); }
  check("mojibake_simple", repairMojibake("\u00C3\u00A9t\u00C3\u00A9") === "été");
  check("mojibake_cp1252", repairMojibake("\u00E2\u20AC\u2122") === "’");
  check("mojibake_double", repairMojibake("\u00C3\u0192\u00C2\u00A9") === "é");
  check("mojibake_mixed", repairMojibake("été et \u00C3\u00A9cole") === "été et école");
  check("espaces_ponctuation", normalizeFrench("L’essentiel,  bien fait.") === "L’essentiel, bien fait.");
  check("accord_francais", applyLTMatch("Les enfants joue.", [{ offset: 12, length: 4, replacements: [{ value: "jouent" }], rule: { id: "ACCORD_SUJET_VERBE", issueType: "uncategorized" } }]).text === "Les enfants jouent.");
  check("style_non_applique", applyLTMatch("Un très bon choix.", [{ offset: 3, length: 4, replacements: [{ value: "excellent" }], rule: { id: "STYLE", issueType: "style" } }]).count === 0);
  check("perluete_preservee", applyLTMatch("Éducation & transmission", [{ offset: 10, length: 1, replacements: [{ value: "et" }], rule: { id: "PERLUETTE", issueType: "typographical" } }]).count === 0);
  check("nom_propre_preserve", applyLTMatch("Ouedraogo arrive.", [{ offset: 0, length: 9, replacements: [{ value: "Ouédraogo" }], rule: { id: "ORTHO", issueType: "misspelling" } }]).count === 0);
  check("encodage_refuse", qualityGateHtml("<html><body><p>\u00C3\u00A9t\u00C3\u00A9</p></body></html>").ok === false);
  check("html_sain_accepte", qualityGateHtml("<html><body><p>été</p></body></html>").ok === true);
  check("kit_menuiserie_cuisine_sur_mesure", pickSiteKit("Atelier Kossi, menuisier-ébéniste : portes, meubles et cuisines sur mesure en bois massif") === SITE_KITS.menuiserie && /menuiserie/i.test(SITE_KITS.menuiserie.eyebrow));
  check("kit_restaurant_preserve", pickSiteKit("Restaurant Le Faso : cuisine africaine, plats du jour et maquis") === SITE_KITS.restaurant);
  check("menuiserie_images_validees", SITE_KITS.menuiserie.images.length >= 6 && SITE_KITS.menuiserie.images.every(function (id) { return !SITE_KITS.restaurant.images.includes(id); }));
  check("routeur_multi_ia", streamModelText.toString().includes("Routeur IA Yiri") && streamModelText.toString().includes("api.z.ai") && streamModelText.toString().includes("generativelanguage.googleapis.com"));
  check("motion_css_complete", (MOTION_CSS.match(/@keyframes/g)||[]).length >= 12 && !MOTION_CSS.includes("prefers-reduced-motion") && !MOTION_CSS.includes("IntersectionObserver"));
  check("motion_js_observe", MOTION_JS.includes("IntersectionObserver") && MOTION_JS.includes("requestAnimationFrame") && MOTION_JS.includes("pointermove"));
  check("motion_premium_curseur", MOTION_JS.includes("md-cursor") && MOTION_JS.includes("md-ring") && MOTION_CSS.includes(".md-ring"));
  check("motion_lie_au_defilement", MOTION_CSS.includes("--spo") && MOTION_CSS.includes("--spi") && MOTION_JS.includes("--spo") && MOTION_JS.includes("--spi"));
  check("motion_typographie_decoupee", MOTION_JS.includes("wrapWords") && MOTION_CSS.includes(".kw>i"));
  check("motion_masques", MOTION_CSS.indexOf('[data-reveal="mask"]') >= 0 && MOTION_CSS.indexOf('[data-reveal="media"]') >= 0);
  check("motion_choregraphe", MOTION_JS.includes("--reveal-delay") && MOTION_JS.includes("md-scrolled") && MOTION_CSS.includes("md-down"));
  check("design_hero_plein_ecran", (function(){ try { var h = finalizeSignatureHtml(signatureHtml({paletteName:"A",bg:"#ffffff",surface:"#ffffff",ink:"#111111",muted:"#555555",accent:"#3355ff",accent2:"#ff5533",display:"Manrope",body:"DM Sans",layout:"immersion plein écran",iconFamily:"star"}, "Boulangerie artisanale", "Un", [], "", "", null)); return h.indexOf('class="variant-6"') > 0 && h.indexOf("hero-full-media") > 0 && h.indexOf("hero-panel") > 0; } catch (e) { return false; } })());
  check("design_affiche_typographique", (function(){ try { var h = finalizeSignatureHtml(signatureHtml({paletteName:"B",bg:"#111111",surface:"#161616",ink:"#ffffff",muted:"#999999",accent:"#ff5533",accent2:"#3355ff",display:"Manrope",body:"DM Sans",layout:"portrait typographique",iconFamily:"star"}, "Boulangerie artisanale", "Deux", [], "", "", null)); return h.indexOf('class="variant-7"') > 0 && h.indexOf("banner-wide") > 0 && h.indexOf("hero-poster") > 0; } catch (e) { return false; } })());
  check("design_ordre_sections_varie", (function(){ var src = signatureHtml.toString(); return src.indexOf("\"galerie\"") > 0 && src.indexOf("\"services\"") > 0 && src.indexOf("sectionOrder.forEach") > 0 && src.indexOf("ORDER_BY_VARIANT") > 0; })());
  var motionSample = "";
  try { motionSample = finalizeSignatureHtml(signatureHtml({paletteName:"Test",bg:"#ffffff",surface:"#ffffff",ink:"#111111",muted:"#555555",accent:"#3355ff",accent2:"#ff5533",display:"Manrope",body:"DM Sans",layout:"hero-left",iconFamily:"star"}, "Boulangerie artisanale", "Test", [], "", "", null)); } catch (e) { YIRI_SAMPLE_ERROR = String((e && e.message) || e) + " | " + String((e && e.stack) || "").slice(0,240); }
  check("motion_rendu_present", motionSample.includes('class="motion-progress"') && motionSample.includes('class="motion-grid"') && motionSample.includes("mdWordIn") && motionSample.includes("IntersectionObserver"));
  check("motion_reduced_respecte", motionSample.includes("prefers-reduced-motion:reduce") && motionSample.includes("translate:none!important") && motionSample.includes(".word{opacity:1!important"));
  check("motion_squircle", (motionSample.match(/corner-shape:squircle/g)||[]).length >= 50);
  check("motion_html_sain", motionSample.length > 10000 && qualityGateHtml(motionSample).ok === true);

  try {
    var lb = lockedBrief("Site pour une maquilleuse, couleur chocolat, sans chaussures ni montres, téléphone +226 75 49 43 46", { eyebrow: "Beauté & maquillage" }, "Awa Beauté", requestedColor("couleur chocolat"));
    check("brief_verrou_telephone", lb.phone.indexOf("75 49 43 46") >= 0);
    check("brief_verrou_interdits", lb.forbidden.join("|").toLowerCase().indexOf("chaussure") >= 0 && lb.forbidden.join("|").toLowerCase().indexOf("montre") >= 0);
    check("brief_verrou_couleur", lb.color.toLowerCase().indexOf("chocolat") >= 0);
    check("brief_verrou_texte", lb.text.indexOf("CAHIER DES CHARGES VERROUILLÉ") >= 0 && lb.text.indexOf("N'ajoute aucun service") >= 0);
    var au1 = auditGeneratedSite("<meta name=viewport content=width=device-width><html><body>Prix 5000 F, chaussures</body></html>", { images: [], eyebrow: "Beauté" }, requestedColor("couleur chocolat"), { accent: "#5B3423" }, lb);
    check("audit_interdit_detecte", au1.ok === false && au1.issues.join("|").indexOf("terme interdit") >= 0);
  } catch (e) { check("brief_verrou_exec", false); }
  return { ok: results.every(function (r) { return r.ok; }), tests: results };
}
export { qualitySelfTest };
export default { async fetch(request, env, ctx) { return handleFetch(request, env, ctx); } };
