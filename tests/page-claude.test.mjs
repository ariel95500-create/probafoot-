// La page publiée dans Claude est produite depuis index.html (outils/page-claude.mjs) : même code, mêmes calculs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lire, codeDuMoteur } from "./charger-moteur.mjs";
import { pageClaude } from "../outils/page-claude.mjs";

const site = lire("index.html");
const claude = pageClaude(site);

test("page Claude : bandeau, recherche et police adaptés, rien du site installable", () => {
  assert.ok(claude.includes('<claude-header class="top">') && claude.includes("</claude-header>"));
  assert.ok(claude.includes("claude-header.top{"));
  assert.ok(claude.includes('<meta name="claude:search"') && !claude.includes('<meta name="description"'));
  assert.ok(claude.includes("fonts.googleapis.com/css2?family=Schibsted+Grotesk") && !claude.includes('id="police"'));
  for (const x of ["serviceWorker", 'rel="manifest"', "apple-touch-icon", 'name="robots"', 'name="theme-color"']) assert.ok(!claude.includes(x), x);
});

test("page Claude : même moteur et même interface que le site", () => {
  assert.equal(codeDuMoteur(claude), codeDuMoteur(site));
  const scripts = (h) => [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.deepEqual(scripts(claude), scripts(site).filter((s) => !s.includes("serviceWorker")));
});

test("site : police servie avec le site, rien chez Google", () => {
  assert.ok(!site.includes("fonts.googleapis.com") && !site.includes("fonts.gstatic.com"));
  for (const m of site.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)) assert.ok(lire(m[1]).length > 1000, m[1]);
  const sw = lire("sw.js");
  assert.ok(sw.includes("fonts/schibsted-grotesk-"), "police gardée hors ligne");
});

test("mentions légales : hébergement et données propres à chaque version, message de mise en garde à jour", () => {
  for (const h of [site, claude]) {
    assert.ok(h.includes('id="mentions"') && h.includes("<b>Éditeur</b>"));
    assert.ok(h.includes("peuvent être dangereux : pertes d'argent, conflits familiaux, addiction"), "message de mise en garde");
    assert.ok(h.includes("joueurs-info-service.fr") && h.includes("09 74 75 13 13"));
    assert.ok(!h.includes("Jouer comporte des risques"), "ancien message retiré");
  }
  assert.ok(site.includes("GitHub, Inc.") && site.includes("ne charge rien depuis un autre site"));
  assert.ok(!claude.includes("GitHub, Inc.") && !claude.includes("ne charge rien depuis un autre site"));
  assert.ok(claude.includes("publiée dans Claude") && claude.includes("chargée chez Google Fonts"));
  // Le site ne charge vraiment rien d'ailleurs : aucune ressource (src, href de feuille, url(), fetch) hors du site.
  const externes = [...site.matchAll(/(?:src=|url\(|fetch\(|rel="stylesheet" href=)["']?(https?:)?\/\//g)];
  assert.equal(externes.length, 0);
});
