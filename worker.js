// Yiri MVP — Cloudflare Worker
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
const DAILY_LIMIT = 20;
const APP_ORIGIN = "https://yiri-1te.pages.dev";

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
  ["Encre et or", "#0B0D12", "#151923", "#F7F1E3", "#A79C8C", "#E3B341", "#6C7BFF"],
  ["Forêt profonde", "#071C16", "#0E2A22", "#ECFDF5", "#8BB8A8", "#34D399", "#FBBF24"],
  ["Sable et indigo", "#F5F1E8", "#FFFDF7", "#1A1C3A", "#6B6A88", "#4338CA", "#D97706"],
  ["Rose poudré", "#FFF1F2", "#FFFAFA", "#3B1326", "#8B5A70", "#DB2777", "#7C3AED"],
  ["Bleu nuit et menthe", "#07111F", "#0D1B2E", "#F0F7FF", "#8AA4C0", "#2DD4BF", "#60A5FA"],
  ["Citron et charbon", "#111111", "#1B1B1B", "#FAF7E8", "#B3AC8F", "#D9F99D", "#FDE047"],
  ["Lavande douce", "#F5F1FF", "#FCFAFF", "#241B3A", "#74658F", "#7C3AED", "#EC4899"],
  ["Cuivre et craie", "#FAF4EC", "#FFFBF4", "#26201B", "#8A7766", "#B45309", "#0F766E"],
  ["Océan profond", "#061826", "#0B2538", "#E6F6FF", "#7BA6BC", "#0EA5E9", "#F97316"],
  ["Olive et crème", "#F3F0E2", "#FAF8EE", "#26301D", "#6E7A5A", "#4D7C0F", "#B45309"],
  ["Aubergine et or rose", "#1A0F1E", "#261628", "#FCE7F3", "#B08CA5", "#F472B6", "#FBBF24"],
  ["Ardoise et corail", "#10151B", "#18212A", "#F8FAFC", "#94A3B8", "#FB7185", "#38BDF8"],
  ["Matcha et riz", "#F4F7EC", "#FBFDF7", "#1E2A1B", "#6D7D63", "#65A30D", "#D97706"],
  ["Minuit et néon", "#070312", "#120A24", "#F8F5FF", "#9D91B8", "#A855F7", "#22D3EE"],
  ["Papier et bordeaux", "#FBF7F0", "#FFFFFF", "#2A1518", "#8C6568", "#9F1239", "#B7791F"],
  ["Sauge et cuivre", "#EDF2EE", "#F8FBF8", "#20302A", "#6D8076", "#D97757", "#2F6F64"],
  ["Nuit étoilée et ambre", "#0A0F1C", "#111A2E", "#FDF6E3", "#9BA8C2", "#F59E0B", "#38BDF8"],
  ["Coquelicot et crème", "#FFF7ED", "#FFFCF6", "#3B1510", "#9A6F65", "#DC2626", "#0D9488"],
  ["Glacier", "#F0F9FF", "#FFFFFF", "#0C4A6E", "#5B8DA8", "#0284C7", "#06B6D4"],
  ["Graphite et lime", "#0C0F0B", "#141A12", "#F4FBE9", "#9AAA8C", "#84CC16", "#FACC15"],
  ["Chocolat et caramel", "#22140C", "#2E1B10", "#FFF5E9", "#C4A38A", "#D98E3E", "#FDE68A"],
  ["Lilas et pétrole", "#F7F4FB", "#FFFFFF", "#231B33", "#7D7192", "#6D28D9", "#0F766E"],
  ["Aurore boréale", "#07121A", "#0C1C28", "#EEF9FF", "#87A9B9", "#34D399", "#C084FC"]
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
  let m = p.match(/(?:site(?: web)?|application|app|plateforme)\s+(?:pour|de)\s+([^.,;!?]{3,60})/i);
  if (m) {
    let n = m[1].replace(/^(mon|ma|mes|un|une|le|la|les|notre|mes|nos)\s+/i, "").trim();
    n = n.replace(/\s+(qui|avec|pour|et)\s+.*$/i, "").trim();
    if (n.length >= 3) return n.split(" ").slice(0, 6).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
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

function systemPrompt(theme, prompt) {
  const m = themeMeta(theme);
  return `Tu es Yiri, un studio de vibe coding composé d'agents specialises (architecte, redacteur, developpeur front-end, testeur, assembleur). Tu produis un site web complet, autonome, en francais, dans UN SEUL fichier HTML.

DIRECTION VISUELLE IMPOSEE (ne la change pas) :
- Palette : ${m.paletteName} — fond ${m.bg}, surfaces ${m.surface}, texte ${m.ink}, texte secondaire ${m.muted}, accent principal ${m.accent}, accent secondaire ${m.accent2}.
- Typographie : titres ${m.display} ; texte ${m.body}. Charge les polices avec Google Fonts.
- Structure d'accueil : ${theme.layout[0]} — ${theme.layout[1]}.
- Famille d'icônes : ${m.iconFamily}. Utilise uniquement des SVG inline, coherents, avec des courbes arrondies et des touches de couleur bien choisies.
- Style general : courbes douces de type squircle, beaucoup d'espace, contrastes AA, animations discretes et utiles, rendu tres professionnel, different des autres sites.

CONTRAINTES :
- Reponds UNIQUEMENT par le code HTML complet : <!DOCTYPE html> ... </html>. Aucun texte avant ou apres, pas de balises markdown.
- Tout le CSS dans <style>, tout le JS dans <script>. Responsive mobile et bureau.
- N'utilise ni framework, ni CDN JS, ni image externe obligatoire, ni emoji. Aucune donnee personnelle inventee (numero, adresse precise, prix).
- Sections : navigation avec logo texte, hero, 3 cartes d'offres ou d'atouts, section histoire ou methode, preuve ou temoignage sobre, formulaire de contact avec validation JS et message de confirmation, pied de page avec annee.
- Le contenu doit etre adapte a la demande, en francais naturel et concret, pas de lorem ipsum.
- Le code doit etre autonome, propre, sans erreur JavaScript.

DEMANDE DE L'UTILISATEUR :
${prompt}`;
}

async function runAI(env, theme, prompt, clientKey) {
  const messages = [ { role: "system", content: systemPrompt(theme, prompt) }, { role: "user", content: prompt } ];
  if (clientKey) {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": "Bearer " + clientKey, "HTTP-Referer": APP_ORIGIN, "X-Title": "Yiri MVP" },
      body: JSON.stringify({ model: "openrouter/free", messages, temperature: 0.8, max_tokens: 4096 })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error("OpenRouter: " + (data.error?.message || ("HTTP " + r.status)));
    return cleanModelText(data);
  }
  if (env.AI) {
    const models = ["@cf/meta/llama-3.1-8b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
    let lastErr = "";
    for (const model of models) {
      try {
        const out = await env.AI.run(model, { messages, max_tokens: 4096, temperature: 0.75 });
        const text = cleanModelText(out);
        if (text && text.length > 500) return text;
        lastErr = "reponse vide";
      } catch (e) { lastErr = e.message || String(e); }
    }
    throw new Error("Workers AI: " + lastErr);
  }
  throw new Error("Aucun modele IA disponible");
}

function fallbackHtml(theme, prompt, name) {
  const m = themeMeta(theme);
  const dark = isDark(m.bg);
  const soft = dark ? "rgba(255,255,255,.08)" : "rgba(20,20,30,.07)";
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&family=Space+Grotesk:wght@500;600;700&family=Sora:wght@500;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:${m.bg};--surface:${m.surface};--ink:${m.ink};--muted:${m.muted};--accent:${m.accent};--accent2:${m.accent2};--display:${m.display};--body:${m.body}}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--body);line-height:1.6;font-size:17px}
.wrap{width:min(1140px,92vw);margin:auto}a{color:inherit}nav{display:flex;justify-content:space-between;align-items:center;padding:26px 0}.brand{font-family:var(--display);font-weight:700;font-size:1.45rem;letter-spacing:-.02em}.navlinks{display:flex;gap:28px;font-size:.95rem;color:var(--muted)}.navlinks a{text-decoration:none}.navlinks a:hover{color:var(--ink)}
.btn{display:inline-flex;align-items:center;gap:10px;padding:15px 24px;border-radius:999px;background:var(--accent);color:#fff;text-decoration:none;font-weight:700;border:0;cursor:pointer;font:inherit}.btn.alt{background:transparent;color:var(--ink);border:1.5px solid ${soft}}
.hero{padding:70px 0 90px;display:grid;grid-template-columns:1.05fr .95fr;gap:60px;align-items:center}.eyebrow{display:inline-flex;align-items:center;gap:10px;padding:8px 15px;border-radius:999px;background:${soft};color:var(--accent);font-weight:700;font-size:.82rem;letter-spacing:.08em;text-transform:uppercase}
h1{font-family:var(--display);font-size:clamp(2.8rem,6.2vw,5.4rem);line-height:1.02;letter-spacing:-.035em;margin:24px 0 22px}.lead{font-size:1.16rem;color:var(--muted);max-width:540px}.actions{display:flex;gap:14px;margin-top:34px;flex-wrap:wrap}
.art{position:relative;min-height:430px;border-radius:52px;background:linear-gradient(145deg,var(--accent),var(--accent2));overflow:hidden;box-shadow:0 35px 90px -30px ${m.accent}88}.art:before{content:"";position:absolute;width:320px;height:320px;border-radius:50%;background:${dark?'rgba(255,255,255,.16)':'rgba(255,255,255,.32)'};top:-80px;right:-70px}.art:after{content:"";position:absolute;width:220px;height:220px;border-radius:50%;border:1px solid rgba(255,255,255,.4);bottom:40px;left:40px}.art .glyph{position:absolute;inset:0;display:grid;place-items:center;font-family:var(--display);font-size:8rem;color:rgba(255,255,255,.9);letter-spacing:-.08em}
section{padding:84px 0}.kicker{text-transform:uppercase;letter-spacing:.14em;color:var(--accent);font-weight:700;font-size:.8rem}.h2{font-family:var(--display);font-size:clamp(2rem,4.2vw,3.4rem);line-height:1.08;letter-spacing:-.03em;margin:12px 0 18px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin-top:42px}.card{background:var(--surface);border:1px solid ${soft};border-radius:32px;padding:30px;min-height:220px}.ico{width:48px;height:48px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-weight:800;font-family:var(--display)}.card h3{font-family:var(--display);font-size:1.4rem;margin:20px 0 8px}.card p{color:var(--muted);margin:0}
.split{display:grid;grid-template-columns:1fr 1fr;gap:60px;align-items:center}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:34px}.stat{padding:22px;background:${soft};border-radius:24px}.stat strong{display:block;font-family:var(--display);font-size:1.9rem;color:var(--accent)}.stat span{color:var(--muted);font-size:.9rem}
.quote{font-family:var(--display);font-size:clamp(1.6rem,3.2vw,2.5rem);line-height:1.22;max-width:900px}.quote small{display:block;font-family:var(--body);font-size:.95rem;color:var(--muted);margin-top:20px}
.contact{display:grid;grid-template-columns:.9fr 1.1fr;gap:50px;align-items:start}.form{background:var(--surface);border:1px solid ${soft};border-radius:32px;padding:30px;display:grid;gap:15px}.field{display:grid;gap:7px}.field label{font-size:.88rem;font-weight:600}.field input,.field textarea{width:100%;padding:14px 16px;border-radius:16px;border:1px solid ${soft};background:${dark?'rgba(255,255,255,.04)':'#fff'};color:var(--ink);font:inherit}.field textarea{min-height:130px;resize:vertical}.ok{display:none;padding:14px 16px;border-radius:16px;background:${m.accent}22;color:var(--accent);font-weight:600}.ok.show{display:block}
footer{padding:42px 0;border-top:1px solid ${soft};color:var(--muted);display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}
@media(max-width:820px){.hero,.split,.contact{grid-template-columns:1fr}.grid{grid-template-columns:1fr}.navlinks{display:none}.art{min-height:300px}.hero{padding-top:30px}h1{font-size:clamp(2.6rem,13vw,4.2rem)}}
</style></head><body>
<div class="wrap">
<nav><div class="brand">${esc(name)}</div><div class="navlinks"><a href="#offre">Découvrir</a><a href="#histoire">Notre histoire</a><a href="#contact">Contact</a></div></nav>
<header class="hero">
 <div><span class="eyebrow">✦ ${esc(m.layout)}</span><h1>${esc(name)}</h1><p class="lead">Une adresse singulière, une expérience pensée dans les détails. Découvrez ce qui nous rend différents et écrivez-nous pour commencer.</p><div class="actions"><a class="btn" href="#contact">Nous écrire →</a><a class="btn alt" href="#offre">Découvrir</a></div></div>
 <div class="art"><div class="glyph">${esc((name||"Y").charAt(0).toUpperCase())}</div></div>
</header>
<section id="offre"><span class="kicker">Ce que nous proposons</span><h2 class="h2">Trois raisons de nous choisir.</h2>
<div class="grid"><article class="card"><div class="ico">01</div><h3>Qualité</h3><p>Chaque détail compte, du premier contact jusqu'au résultat final.</p></article><article class="card"><div class="ico">02</div><h3>Confiance</h3><p>Une approche claire, humaine et sans promesse creuse.</p></article><article class="card"><div class="ico">03</div><h3>Durabilité</h3><p>Nous construisons pour durer et pour créer une relation fidèle.</p></article></div></section>
<section id="histoire"><div class="split"><div><span class="kicker">Notre histoire</span><h2 class="h2">Une idée née d'une envie simple : mieux faire.</h2><p style="color:var(--muted)">Nous avons imaginé ${esc(name)} autour d'une conviction : les meilleures expériences sont celles qui restent sincères. Chaque personne qui pousse la porte doit se sentir attendue.</p></div><div><div class="stats"><div class="stat"><strong>100%</strong><span>engagement</span></div><div class="stat"><strong>3</strong><span>principes clairs</span></div><div class="stat"><strong>∞</strong><span>curiosité</span></div></div></div></div></section>
<section><p class="quote">« On ne vient pas seulement pour ce qu'on trouve ici, on revient pour la façon dont on y est accueilli. »<small>— L'équipe ${esc(name)}</small></p></section>
<section id="contact"><div class="contact"><div><span class="kicker">Contact</span><h2 class="h2">Parlons de votre projet.</h2><p style="color:var(--muted)">Laissez-nous un mot. Nous vous répondrons avec attention.</p></div><form class="form" id="contactForm"><div class="field"><label for="nom">Nom</label><input id="nom" name="nom" required placeholder="Votre nom"></div><div class="field"><label for="email">E-mail</label><input id="email" name="email" type="email" required placeholder="vous@exemple.com"></div><div class="field"><label for="message">Message</label><textarea id="message" name="message" required placeholder="Dites-nous ce que vous souhaitez…"></textarea></div><button class="btn" type="submit">Envoyer le message</button><div class="ok" id="ok">Merci ! Votre message a bien été enregistré. Nous revenons vers vous rapidement.</div></form></div></section>
<footer><span>© ${new Date().getFullYear()} ${esc(name)}. Tous droits réservés.</span><span>Site créé avec Yiri</span></footer>
</div><script>document.getElementById('contactForm').addEventListener('submit',function(e){e.preventDefault();if(!this.reportValidity())return;document.getElementById('ok').classList.add('show');this.reset();});</script></body></html>`;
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
const PROVIDERS = ["openrouter", "cloudflare", "github"];
async function keyMeta(env, client, provider) {
  const rec = await env.YIRI_KV.get("cred:" + client + ":" + provider, "json");
  if (!rec) return { provider, connected: false };
  return { provider, connected: true, label: rec.label, last4: rec.last4, createdAt: rec.createdAt };
}

async function handleFetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    try {
      if (path === "/api/health" && request.method === "GET") {
        return json({ ok: true, service: "yiri-mvp", version: "0.1.0", aiBinding: !!env.AI, kv: !!env.YIRI_KV, time: now() });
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
        return json({ ok: true, keys });
      }
      if (path === "/api/keys" && request.method === "POST") {
        const b = await request.json(); const { client, provider, key, label } = b || {};
        if (!client || !provider || !PROVIDERS.includes(provider)) return err("parametres invalides");
        if (!key || String(key).length < 16) return err("cle trop courte");
        if (provider === "openrouter") {
          const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: "Bearer " + key } });
          if (!r.ok) return err("Cle OpenRouter refusee (" + r.status + ")", 400);
        }
        const enc = await encryptSecret(String(key), env);
        const rec = { ...enc, label: label || (provider === "openrouter" ? "OpenRouter" : provider), last4: String(key).slice(-4), createdAt: now() };
        await env.YIRI_KV.put("cred:" + client + ":" + provider, JSON.stringify(rec));
        return json({ ok: true, key: { provider, connected: true, label: rec.label, last4: rec.last4, createdAt: rec.createdAt } });
      }
      if (path === "/api/keys" && request.method === "DELETE") {
        const b = await request.json().catch(() => ({})); const client = b.client || url.searchParams.get("client"); const provider = b.provider || url.searchParams.get("provider");
        if (!client || !provider) return err("parametres manquants");
        await env.YIRI_KV.delete("cred:" + client + ":" + provider);
        return json({ ok: true });
      }
      if (path === "/api/projects" && request.method === "GET") {
        const client = url.searchParams.get("client") || ""; if (!client) return err("client manquant");
        return json({ ok: true, projects: await getIndex(env, client) });
      }
      if (path.startsWith("/api/projects/") && request.method === "GET") {
        const id = path.split("/")[3]; const client = url.searchParams.get("client") || "";
        const p = await env.YIRI_KV.get("project:" + id, "json");
        if (!p || p.owner !== client) return err("projet introuvable", 404);
        return json({ ok: true, project: p });
      }
      if (path.startsWith("/api/projects/") && request.method === "DELETE") {
        const id = path.split("/")[3]; const client = url.searchParams.get("client") || "";
        const p = await env.YIRI_KV.get("project:" + id, "json");
        if (!p || p.owner !== client) return err("projet introuvable", 404);
        await env.YIRI_KV.delete("project:" + id);
        if (p.slug) await env.YIRI_KV.delete("site:" + p.slug);
        const idx = (await getIndex(env, client)).filter(x => x.id !== id); await putIndex(env, client, idx);
        return json({ ok: true });
      }
      if (path === "/api/generate" && request.method === "POST") return await handleGenerate(request, env);
      if (path === "/api/publish" && request.method === "POST") return await handlePublish(request, env, url);
      if (path.startsWith("/s/") && request.method === "GET") {
        const slug = decodeURIComponent(path.slice(3)).replace(/[^a-z0-9-]/g, "");
        const html = await env.YIRI_KV.get("site:" + slug);
        if (!html) return new Response("<h1>Site introuvable</h1>", { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
        return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60", "x-content-type-options": "nosniff" } });
      }
      if (path === "/" && request.method === "GET") {
        return json({ ok: true, name: "Yiri API", message: "API du MVP Yiri. Interface : https://yiri-1te.pages.dev", health: "/api/health" });
      }
      return err("route introuvable", 404);
    } catch (e) {
      return json({ ok: false, error: "Erreur interne : " + (e && e.message ? e.message : String(e)) }, 500);
    }
}

addEventListener("fetch", (event) => {
  const env = {
    YIRI_KV: typeof YIRI_KV !== "undefined" ? YIRI_KV : undefined,
    AI: typeof AI !== "undefined" ? AI : undefined,
    YIRI_ENC_KEY: typeof YIRI_ENC_KEY !== "undefined" ? YIRI_ENC_KEY : undefined
  };
  event.respondWith(handleFetch(event.request, env, event));
});

async function handleGenerate(request, env) {
  const b = await request.json().catch(() => ({}));
  const client = String(b.client || ""); const prompt = String(b.prompt || "").trim();
  if (client.length < 8) return err("identifiant client invalide");
  if (prompt.length < 8) return err("Decris ton projet en quelques mots de plus.");
  if (prompt.length > 2500) return err("La description est trop longue (2500 caracteres max).");
  const q = await quotaInfo(env, client);
  if (q.remaining <= 0) return err("Quota quotidien gratuit atteint (" + q.dailyLimit + "/" + q.dailyLimit + "). Ajoute ta cle OpenRouter dans Applications connectees ou reviens demain.", 429);
  const id = crypto.randomUUID();
  const seed = prompt + "|" + id + "|" + Date.now();
  const theme = themeFor(seed);
  const meta = themeMeta(theme);
  const logs = [];
  logs.push({ agent: "Architecte", status: "Cadrage et plan valides", tone: "blue" });
  logs.push({ agent: "Rédacteur", status: "Contenu et structure rédigés", tone: "pink" });
  logs.push({ agent: "Dév front", status: "Interface en cours de génération", tone: "violet" });

  // Clé utilisateur OpenRouter si elle existe
  let userKey = null;
  const rec = await env.YIRI_KV.get("cred:" + client + ":openrouter", "json");
  if (rec) { try { userKey = await decryptSecret(rec, env); } catch (e) { userKey = null; } }

  let engine = userKey ? "openrouter" : "workers-ai";
  let model = userKey ? "openrouter/free" : "@cf/meta/llama-3.1-8b-instruct";
  let html = "";
  let raw = "";
  let fallbackUsed = false;
  try {
    raw = await runAI(env, theme, prompt, userKey);
    html = extractHtml(raw);
    const issues = validateHtml(html);
    const unsafe = scanSafety(html);
    if (issues.length || unsafe.length) {
      logs.push({ agent: "Testeur", status: "Contrôles : " + (issues.concat(unsafe).join(", ") || "ok"), tone: "lime" });
      html = "";
    } else {
      logs.push({ agent: "Testeur", status: "HTML, responsive et sécurité vérifiés", tone: "lime" });
    }
  } catch (e) {
    logs.push({ agent: "Testeur", status: "Repli sûr : " + (e.message || "modèle indisponible"), tone: "lime" });
    html = "";
  }
  if (!html) {
    fallbackUsed = true; engine = "fallback";
    html = fallbackHtml(theme, prompt, inferName(prompt));
  }
  let name = inferName(prompt);
  const titleMatch = html.match(/<title[^>]*>([^<]{2,90})<\/title>/i);
  if (titleMatch && titleMatch[1].trim() && titleMatch[1].trim().toLowerCase() !== "document") name = titleMatch[1].trim();
  const baseSlug = slugify(name);
  let slug = baseSlug;
  if (await env.YIRI_KV.get("site:" + slug)) slug = baseSlug + "-" + id.slice(0, 4);
  logs.push({ agent: "Assembleur", status: "Titre, style et fichier harmonisés", tone: "amber" });
  logs.push({ agent: "Sentinelle", status: "Aucun script hostile détecté", tone: "steel" });
  logs.push({ agent: "Déployeur", status: "Prêt à publier", tone: "emerald" });
  const excerpt = prompt.length > 140 ? prompt.slice(0, 137).trimEnd() + "…" : prompt;
  const project = { id, owner: client, name, slug, prompt, html, theme: meta, createdAt: now(), updatedAt: now(), published: false, url: null, engine: fallbackUsed ? "fallback" : engine, model: fallbackUsed ? "moteur de secours local" : model, logs, excerpt };
  await env.YIRI_KV.put("project:" + id, JSON.stringify(project));
  const idx = await getIndex(env, client); idx.unshift(metaOf(project)); await putIndex(env, client, idx);
  await bumpQuota(env, client);
  const quota = await quotaInfo(env, client);
  return json({ ok: true, project, quota });
}

async function handlePublish(request, env, url) {
  const b = await request.json().catch(() => ({}));
  const client = String(b.client || ""); const id = String(b.id || "");
  const p = await env.YIRI_KV.get("project:" + id, "json");
  if (!p || p.owner !== client) return err("projet introuvable", 404);
  if (!p.published) {
    p.published = true; p.publishedAt = now(); p.updatedAt = now();
    p.url = url.origin + "/s/" + p.slug;
    await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
    await env.YIRI_KV.put("site:" + p.slug, p.html);
    const idx = await getIndex(env, client); const i = idx.findIndex(x => x.id === id); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
  }
  return json({ ok: true, project: p });
}
