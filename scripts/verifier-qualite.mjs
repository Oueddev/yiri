import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const errors = [];
const decoder = new TextDecoder("utf-8", { fatal: true });
const mojibake = /[\u00C2-\u00C5\u00E2\u00F0][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013-\u203A\u20AC\u2122]/;
function scan(file) {
  try {
    const bytes = fs.readFileSync(path.join(root, file));
    const text = decoder.decode(bytes);
    if (text.includes("\uFFFD")) errors.push(file + " contient un caractère de remplacement Unicode.");
    const m = text.match(mojibake);
    if (m) errors.push(file + " contient une séquence d’encodage UTF-8 corrompue autour de : " + text.slice(Math.max(0, m.index - 24), m.index + 36).replace(/\s+/g, " "));
    return text;
  } catch (e) { errors.push(file + " illisible en UTF-8 strict : " + e.message); return ""; }
}
const worker = scan("worker.js");
const index = scan("index.html");
if (!worker.includes("quality: \"strict\"") || !worker.includes("enforceProjectQuality")) errors.push("worker.js ne contient plus le verrou qualité strict.");
if ((index.match(/corner-shape\s*:\s*squircle/g) || []).length < 70) errors.push("index.html a perdu les bordures squircle.");
try { execFileSync(process.execPath, ["--check", path.join(root, "worker.js")], { stdio: "pipe" }); } catch (e) { errors.push("worker.js ne passe pas la vérification syntaxique : " + String(e.stderr || e.message)); }
try {
  const mod = await import(pathToFileURL(path.join(root, "worker.js")).href + "?quality=" + Date.now());
  const st = typeof mod.qualitySelfTest === "function" ? mod.qualitySelfTest() : { ok: false, tests: [] };
  if (!st.ok) errors.push("Tests de régression en échec : " + st.tests.filter(function (t) { return !t.ok; }).map(function (t) { return t.name; }).join(", "));
  if (process.env.YIRI_LIVE === "1") {
    const r = await fetch("https://yiri-api.ous-ouedraogo2.workers.dev/api/health", { headers: { "cache-control": "no-cache" } });
    if (!r.ok) errors.push("Contrôle de santé en ligne HTTP " + r.status);
    const h = await r.json();
    if (h.quality !== "strict" || !h.selftest || h.selftest.ok !== true) errors.push("Le service en ligne n’expose pas le verrou qualité strict ou ses tests échouent.");
    if (!h.version || !String(h.version).startsWith("0.8.")) errors.push("Version en ligne inattendue : " + h.version);
  }
} catch (e) { errors.push("Tests de qualité impossibles : " + e.message); }
if (errors.length) { console.error("ÉCHEC QUALITÉ YIRI\n- " + errors.join("\n- ")); process.exit(1); }
console.log("Qualité Yiri vérifiée : UTF-8 strict, aucun mojibake, syntaxe valide, tests de régression verts, verrou strict présent.");
