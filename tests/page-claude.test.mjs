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
