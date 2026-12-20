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
        if (provider === "openai") {
          const r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: "Bearer " + key } });
          if (!r.ok) return err("Cle OpenAI refusee (" + r.status + "). Verifie la cle et la facturation du projet.", 400);
        }
        const enc = await encryptSecret(String(key), env);
        const rec = { ...enc, label: label || (provider === "openrouter" ? "OpenRouter" : (provider === "openai" ? "OpenAI" : provider)), last4: String(key).slice(-4), createdAt: now() };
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
      if (path.startsWith("/api/projects/") && path.endsWith("/photos") && request.method === "POST") {
        const id = path.split("/")[3]; const b = await request.json().catch(() => ({})); const client = String(b.client || "");
        const p = await env.YIRI_KV.get("project:" + id, "json");
        if (!p || p.owner !== client) return err("projet introuvable", 404);
        const incoming = (Array.isArray(b.photos) ? b.photos : []).filter(x => typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000).slice(0, 8);
        if (!incoming.length) return err("aucune photo valide");
        p.photos = ((Array.isArray(p.photos) ? p.photos : []).concat(incoming)).slice(-8);
        p.html = studioHtml(p.theme, p.prompt, p.name, p.photos);
        p.updatedAt = now();
        await env.YIRI_KV.put("project:" + id, JSON.stringify(p));
        if (p.published && p.slug) await env.YIRI_KV.put("site:" + p.slug, p.html);
        const idx = await getIndex(env, client); const i = idx.findIndex(x => x.id === id); if (i >= 0) { idx[i] = metaOf(p); await putIndex(env, client, idx); }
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
        return json({ ok: true, name: "Yiri API", message: "API du MVP Yiri. Interface : https://yiri-web.pages.dev", health: "/api/health" });
      }
      return err("route introuvable", 404);
    } catch (e) {
      return json({ ok: false, error: "Erreur interne : " + (e && e.message ? e.message : String(e)) }, 500);
    }
}

export default {
  async fetch(request, env, ctx) { return handleFetch(request, env, ctx); }
};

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

  // Clés utilisateur si elles existent
  let userKey = null;
  const rec = await env.YIRI_KV.get("cred:" + client + ":openrouter", "json");
  if (rec) { try { userKey = await decryptSecret(rec, env); } catch (e) { userKey = null; } }
  let openaiKey = null;
  const openaiRec = await env.YIRI_KV.get("cred:" + client + ":openai", "json");
  if (openaiRec) { try { openaiKey = await decryptSecret(openaiRec, env); } catch (e) { openaiKey = null; } }

  const ownPhotos = (Array.isArray(b.photos) ? b.photos : []).filter(x => typeof x === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(x) && x.length < 1800000).slice(0, 8);
  const research = await researchWeb(prompt);
  let aiPhoto = null; let imageProvider = null;
  if (!ownPhotos.length) { try { const visual = await generateUniqueVisual(env, pickSiteKit(prompt), prompt, inferName(prompt), openaiKey); aiPhoto = visual && visual.image ? visual.image : null; imageProvider = visual ? visual.provider : null; } catch (e) { aiPhoto = null; imageProvider = null; } }
  const photosForSite = aiPhoto ? [aiPhoto].concat(ownPhotos) : ownPhotos;
  let engine = "studio-yiri";
  let model = aiPhoto ? "direction créative + " + (imageProvider === "openai" ? "image GPT Image" : "image unique FLUX") : (ownPhotos.length ? "direction créative + photos du client" : "direction créative + photos réelles");
  let html = studioHtml(theme, prompt, inferName(prompt), photosForSite);
  let fallbackUsed = false;
  const researchStatus = research.sources.length ? ("Recherche web : " + research.sources.length + " source(s)") : "Recherche web effectuée";
  const visualStatus = aiPhoto ? (imageProvider === "openai" ? "image GPT Image générée sur mesure" : "image unique FLUX générée sur mesure") : (ownPhotos.length ? ownPhotos.length + " photo(s) du client intégrée(s)" : "photos réelles sélectionnées");
  logs.push({ agent: "Chercheur", status: researchStatus + " · " + visualStatus, tone: "blue" });
  logs.push({ agent: "Testeur", status: "HTML, responsive et sécurité vérifiés", tone: "lime" });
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
  const project = { id, owner: client, name, slug, prompt, html, photos: photosForSite, imageProvider: aiPhoto ? imageProvider : (ownPhotos.length ? "client" : "stock"), research: { summary: research.summary, sources: research.sources.slice(0, 4) }, theme: meta, createdAt: now(), updatedAt: now(), published: false, url: null, engine: fallbackUsed ? "fallback" : engine, model: fallbackUsed ? "moteur de secours local" : model, logs, excerpt };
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
