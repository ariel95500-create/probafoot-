// Tests du moteur ProbaFoot : node --test tests/
// Chaque calcul « exact » est comparé à une énumération directe sur de petits cas ; les grilles conseillées
// doivent respecter la mise et les limites FDJ ; les données publiées doivent être lisibles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chargerMoteur, lireJSON } from "./charger-moteur.mjs";

const PF = chargerMoteur();
const F7 = PF.FORMULAS.LF7, F15 = PF.FORMULAS.LF15;
const proche = (a, b, eps = 1e-9, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ""} ${a} ≠ ${b}`);

// Générateur fixe : les mêmes cas à chaque passage.
let graine = 12345;
const alea = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648);
const coteAuHasard = () => { const p = [0.2 + alea(), 0.15 + 0.3 * alea(), 0.2 + alea()]; const s = p[0] + p[1] + p[2]; return p.map((x) => +(1 / ((x / s) * 1.08)).toFixed(2)); };
const probsAuHasard = (n) => Array.from({ length: n }, () => PF.probsFromOdds(coteAuHasard()));

// Toutes les issues de n matchs, avec leur probabilité.
function* issues(probs) {
  const n = probs.length, r = new Array(n).fill(0);
  for (;;) {
    yield { r: r.slice(), p: r.reduce((t, k, i) => t * probs[i][k], 1) };
    let i = n - 1;
    while (i >= 0 && r[i] === 2) r[i--] = 0;
    if (i < 0) return;
    r[i]++;
  }
}

test("cotes → probabilités : somme 1, marge retirée, ordre conservé", () => {
  for (let t = 0; t < 200; t++) {
    const c = coteAuHasard(), p = PF.probsFromOdds(c);
    proche(p[0] + p[1] + p[2], 1, 1e-12);
    // L'ordre des cotes est conservé dès que deux issues ne sont pas presque à égalité (le recalibrage ajuste un peu
    // le nul et la victoire à domicile).
    const nettes = [[0, 1], [0, 2], [1, 2]].every(([a, b]) => Math.abs(c[a] / c[b] - 1) > 0.08);
    const ordre = (x) => [0, 1, 2].sort((a, b) => x[a] - x[b]).join("");
    if (nettes) assert.equal(ordre(p), ordre(c.map((o) => -o)));
  }
  const p = PF.probsFromOdds([1.06, 8.2, 15]);
  proche(p[0], 0.892, 0.002); proche(p[1], 0.077, 0.002); proche(p[2], 0.03, 0.002);
  assert.equal(PF.probsFromOdds([1.5, 3, null]), null);
  assert.equal(PF.probsFromOdds([1, 3, 4]), null);
});

test("loi des bons résultats (Poisson-binomiale) : égale à l'énumération", () => {
  for (let t = 0; t < 20; t++) {
    const q = Array.from({ length: 6 }, () => alea());
    const d = PF.poissonBinomial(q), ref = new Array(7).fill(0);
    for (let m = 0; m < 64; m++) { let p = 1, k = 0; for (let i = 0; i < 6; i++) if (m >> i & 1) { p *= q[i]; k++; } else p *= 1 - q[i]; ref[k] += p; }
    ref.forEach((x, k) => proche(d[k], x, 1e-12));
  }
});

test("grille multiple : chances exactes (énumération)", () => {
  const probs = probsAuHasard(7);
  const choices = [[0], [0, 1], [2], [0, 1, 2], [1, 2], [0], [0, 2]];
  const st = PF.multipleStats(probs, choices), best = new Array(8).fill(0);
  for (const { r, p } of issues(probs)) best[r.filter((k, i) => choices[i].includes(k)).length] += p;
  best.forEach((x, k) => proche(st.best[k], x, 1e-12));
  assert.equal(st.nGrids, 1 * 2 * 1 * 3 * 2 * 1 * 2);
});

test("système de grilles simples : chances exactes (énumération)", () => {
  const probs = probsAuHasard(6);
  const grids = [[0, 0, 1, 2, 0, 1], [0, 1, 1, 2, 2, 1], [0, 0, 0, 2, 0, 0], [2, 1, 1, 0, 0, 1], [0, 2, 1, 2, 1, 1]];
  const st = PF.systemStats(probs, grids), best = new Array(7).fill(0);
  for (const { r, p } of issues(probs)) best[Math.max(...grids.map((g) => g.filter((x, i) => x === r[i]).length))] += p;
  best.forEach((x, k) => proche(st.best[k], x, 1e-12, `rang ${k}`));
});

test("grille conseillée « rang 1 » : la meilleure possible, dans la mise et les limites FDJ", () => {
  for (let t = 0; t < 12; t++) {
    const probs = probsAuHasard(7), budget = [1, 2, 4, 6, 9, 16, 24, 36, 54, 100, 200, 400][t];
    const r = PF.suggestGrid(F7, probs, budget, "rang1");
    assert.ok(r.cost <= Math.min(budget, PF.multipleCap(F7)), "mise dépassée");
    assert.ok(r.doubles <= F7.maxD && r.triples <= F7.maxT, "limites FDJ");
    // énumération : pour chaque match, simple (favori), double (deux plus probables) ou triple
    let best = 0;
    const tailles = new Array(7).fill(1);
    const q = probs.map((p) => { const s = p.slice().sort((a, b) => b - a); return [s[0], s[0] + s[1], 1]; });
    for (let code = 0; code < 3 ** 7; code++) {
      let c = code, cost = 1, d = 0, tr = 0, v = 1;
      for (let i = 0; i < 7; i++) { tailles[i] = (c % 3) + 1; c = Math.floor(c / 3); cost *= tailles[i]; if (tailles[i] === 2) d++; if (tailles[i] === 3) tr++; v *= q[i][tailles[i] - 1]; }
      if (cost <= Math.min(budget, PF.multipleCap(F7)) && d <= F7.maxD && tr <= F7.maxT) best = Math.max(best, v);
    }
    proche(PF.pAtLeast(r.stats, F7, 1), best, 1e-12, `budget ${budget}`);
  }
});

test("grille « viser le gain » : chances perdues bornées, mise respectée", () => {
  for (let t = 0; t < 8; t++) {
    const probs = probsAuHasard(15);
    const crowd = probs.map((p) => { const w = p.map((x) => x ** 1.4); const s = w[0] + w[1] + w[2]; return w.map((x) => Math.round((100 * x) / s)); });
    const shares = PF.crowdShares(crowd), budget = [1, 8, 16, 32, 48, 64, 96, 128][t];
    for (const loss of [0.1, 0.25]) {
      const g = PF.suggestGain(F15, probs, shares, budget, loss);
      assert.ok(g.cost <= budget, "mise dépassée");
      assert.ok(g.chanceRatio >= 1 - loss - 1e-9, "trop de chances perdues");
    }
  }
});

test("regroupement en grilles multiples : chaque combinaison une fois et une seule", () => {
  const probs = probsAuHasard(8);
  const { combos } = PF.topCombos(probs, 60);
  for (const cap of [4, 16, 1e9]) {
    const packs = PF.packGrids(combos, PF.FORMULAS.LF8, cap);
    const vus = new Map();
    for (const u of packs) {
      assert.ok(u.reduce((t, c) => t * c.length, 1) <= cap, "prix maximal dépassé");
      const dev = (i, g) => (i === u.length ? [g] : u[i].flatMap((k) => dev(i + 1, g.concat(k))));
      for (const g of dev(0, [])) { const k = g.join(""); vus.set(k, (vus.get(k) || 0) + 1); }
    }
    assert.equal(vus.size, combos.length);
    for (const g of combos) assert.equal(vus.get(g.join("")), 1);
  }
});

test("gains estimés : fourchettes ordonnées, probabilités cohérentes", () => {
  const probs = probsAuHasard(15);
  const crowd = probs.map((p) => p.map((x) => Math.round(100 * x)));
  const choices = probs.map((p, i) => (i < 3 ? [0, 1] : [p.indexOf(Math.max(...p))]));
  const e = PF.estimateGains(F15, probs, crowd, choices, { stakes: 400000, pactole: 0, samples: 400 });
  let somme = 0;
  for (const r of e.rows) { if (!(r.prob > 0)) continue; somme += r.prob; assert.ok(r.p10 <= r.median + 1e-9 && r.median <= r.p90 + 1e-9); }
  assert.ok(somme <= 1 + 1e-9);
});

test("résultats d'un tirage", () => {
  const r = PF.checkResults(F7, [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 1]], [0, 0, 0, 0, 0, 0, 1]);
  assert.equal(r.best, 7); assert.equal(r.rank, 1); assert.deepEqual(Array.from(r.winners), [1, 1]);
  const a = PF.checkResults(F7, [[1, 1, 1, 1, 1, 1, 1]], [-1, 1, 1, 1, 1, 1, 0]);
  assert.equal(a.best, 6); assert.equal(a.rank, 2);
});

test("données publiées : JSON valides et cohérents", () => {
  const grilles = lireJSON("grilles.json"), archives = lireJSON("archives.json");
  for (const g of grilles.concat(archives)) {
    assert.ok(PF.FORMULAS[g.formule], g.id);
    assert.equal(g.matchs.length, PF.FORMULAS[g.formule].n, g.id);
    assert.ok(!isNaN(Date.parse(g.cloture)), g.id);
  }
  for (const a of archives) {
    const c = PF.archiveCheck(PF.FORMULAS[a.formule], a);
    assert.equal(c.n, a.matchs.length, a.id);
    for (const r of c.ranks) if (r.predWinners != null) assert.ok(Number.isFinite(r.predWinners) && r.predWinners >= 0);
  }
  const f = lireJSON("fiabilite.json");
  assert.equal(f.calibration.reduce((t, b) => t + b.n, 0), 3 * f.matchs);
  assert.ok(lireJSON("bibliotheque.json").length > 100);
  lireJSON("manifest.webmanifest");
});

// ---------------------------------------------------------------- corrections de décembre 2026
// LF15 n°103 relevé le lundi 14/12 à 9 h 48 : quatre matchs de Coupe du Roi sans cote (null).
const LF15_103 = {
  c: [[1.06, 8.2, 15], [1.42, 4.05, 5.1], [6.3, 4.65, 1.3], [6, 4.45, 1.32], [3.25, 3.3, 1.86], [6.4, 4.65, 1.3], [12, 7.6, 1.09], null, null, null, null, [1.84, 3.3, 3.25], [1.67, 3.7, 3.7], [1.63, 3.7, 3.8], [1.06, 9.8, 19]],
  r: [[88, 8, 4], [86, 8, 6], [6, 5, 89], [6, 4, 90], [13, 25, 62], [12, 5, 83], [3, 6, 91], [47, 32, 21], [49, 30, 21], [11, 21, 68], [8, 8, 84], [70, 22, 8], [68, 25, 7], [86, 5, 9], [95, 3, 2]],
};

test("sans cote : chances tirées de la répartition des joueurs, aplaties", () => {
  const p = PF.probsFromCrowd([8, 8, 84]);
  proche(p[0] + p[1] + p[2], 1, 1e-12);
  assert.ok(p[2] > p[0] && p[2] < 0.84 && p[0] > 0.08, "le favori reste favori, en moins écrasant");
  assert.equal(PF.probsFromCrowd(null), null);
  assert.equal(PF.probsFromCrowd([10, null, 90]), null);
  assert.equal(PF.probsFromCrowd([0, 0, 0]), null);
});

test("matchs sans cote : « viser le gain » ne mise pas sur un écart artificiel", () => {
  const probs = LF15_103.c.map((c, i) => PF.probsFromOdds(c) || PF.probsFromCrowd(LF15_103.r[i]));
  // Comme la page : la répartition ne sert à chercher des issues délaissées que sur les matchs qui ont des cotes.
  const shares = PF.crowdShares(LF15_103.r.map((r, i) => (LF15_103.c[i] ? r : null)));
  for (const budget of [16, 54]) {
    const g = PF.suggestGain(F15, probs, shares, budget, 0.25);
    assert.ok(g.choices[10].includes(2), `Sant Andreu – Valence : ${g.choices[10]}`);
    assert.ok(g.choices[9].includes(2), `Mirandes – La Corogne : ${g.choices[9]}`);
    const r1 = PF.suggestGrid(F15, probs, budget, "rang1");
    assert.ok(r1.choices[10].includes(2));
  }
});

test("gains estimés : l'erreur de l'estimation élargit les fourchettes", () => {
  const probs = probsAuHasard(15);
  const crowd = probs.map((p) => p.map((x) => Math.round(100 * x)));
  const choices = probs.map((p) => [p.indexOf(Math.max(...p))]);
  const a = PF.estimateGains(F15, probs, crowd, choices, { stakes: 400000, pactole: 0, samples: 600, sigma: 0 });
  const b = PF.estimateGains(F15, probs, crowd, choices, { stakes: 400000, pactole: 0, samples: 600, sigma: 0.8 });
  const large = (e) => e.rows.filter((r) => r.prob > 0 && r.p10 > 0).map((r) => r.p90 / r.p10);
  const la = large(a), lb = large(b);
  assert.ok(la.length && lb.length);
  assert.ok(lb.reduce((t, x) => t + Math.log(x), 0) > la.reduce((t, x) => t + Math.log(x), 0), "fourchettes plus larges");
});

test("archives : erreur des gagnants prévus et matchs comptés une fois", () => {
  const archives = lireJSON("archives.json");
  const e = PF.gainErrorSigma(archives);
  assert.ok(e.sigma >= 0.3 && e.sigma <= 1.2);
  const s = PF.archiveSummary(archives);
  const distincts = new Set(archives.flatMap((a) => a.matchs.map((m) => `${m.d}|${m.e}`)));
  assert.equal(s.matches, distincts.size);
  assert.ok(s.favCorrect <= s.matches && s.favExpected > 0 && s.favSd > 0);
  const total = archives.reduce((t, a) => t + a.matchs.length, 0);
  assert.ok(s.matches < total, "des matchs figurent dans plusieurs grilles");
});

// Grille conseillée avec réglages : nombre de cases 1, N, 2 cochées et surprises (matchs où une autre issue que la plus
// probable est cochée). Énumération de toutes les façons de cocher n matchs, dans la mise et les limites FDJ.
function meilleureReglee(F, probs, budget, bounds) {
  const n = probs.length, cap = Math.min(budget, PF.multipleCap(F)), fav = probs.map((p) => p.indexOf(Math.max(...p)));
  const [l0, h0] = bounds[0], [l1, h1] = bounds[1], [l2, h2] = bounds[2], [ls, hs] = bounds[3];
  let best = 0;
  const rec = (i, cost, d, t, c0, c1, c2, su, q) => {
    if (c0 > h0 || c1 > h1 || c2 > h2 || su > hs) return;
    if (i === n) { if (c0 >= l0 && c1 >= l1 && c2 >= l2 && su >= ls) best = Math.max(best, q); return; }
    for (const c of PF.OPTS) {
      const cost2 = cost * c.length, d2 = d + (c.length === 2), t2 = t + (c.length === 3);
      if (cost2 > cap || d2 > F.maxD || t2 > F.maxT) continue;
      rec(i + 1, cost2, d2, t2, c0 + c.includes(0), c1 + c.includes(1), c2 + c.includes(2), su + c.some((k) => k !== fav[i]), q * c.reduce((s, k) => s + probs[i][k], 0));
    }
  };
  rec(0, 1, 0, 0, 0, 0, 0, 0, 1);
  return best;
}
const surprisesDe = (probs, choices) => choices.filter((c, i) => c.some((k) => k !== probs[i].indexOf(Math.max(...probs[i])))).length;
const chanceRang1 = (probs, choices) => choices.reduce((t, c, i) => t * c.reduce((s, k) => s + probs[i][k], 0), 1);

test("grille conseillée avec surprises : la meilleure parmi celles qui respectent les fourchettes", () => {
  const cas = [
    [1, [[0, 7], [0, 7], [0, 7], [1, 4]]], [1, [[0, 7], [0, 7], [0, 7], [3, 3]]], [4, [[0, 7], [0, 7], [0, 7], [1, 2]]],
    [6, [[0, 7], [1, 3], [0, 7], [2, 5]]], [12, [[2, 7], [0, 7], [1, 7], [0, 2]]], [27, [[0, 7], [0, 7], [0, 7], [4, 7]]],
    [8, [[0, 7], [0, 7], [0, 7], [0, 0]]], [16, [[0, 5], [0, 3], [0, 7], [1, 7]]],
  ];
  for (const [budget, bounds] of cas) {
    const probs = probsAuHasard(7);
    const r = PF.suggestConstrained(F7, probs, null, budget, "rang1", bounds);
    const best = meilleureReglee(F7, probs, budget, bounds);
    if (best === 0) { assert.ok(r.impossible, `budget ${budget} : impossible attendu`); continue; }
    assert.ok(!r.impossible, `budget ${budget} : une grille existe`);
    const su = surprisesDe(probs, r.choices);
    assert.ok(su >= bounds[3][0] && su <= bounds[3][1], `surprises ${su} hors de ${bounds[3]}`);
    proche(chanceRang1(probs, r.choices), best, 1e-12, `budget ${budget}, réglages ${JSON.stringify(bounds)}`);
  }
});

test("LF7 n°156 à 1 € avec 1 à 4 surprises : une surprise, la plus probable (et aucune sans réglage)", () => {
  const cotes = [[1.11, 9, 15], [1.58, 3.65, 4.6], [6.3, 4.45, 1.34], [4.6, 4, 1.51], [2.85, 3.3, 2.1], [6.6, 4.45, 1.33], [18, 11, 1.07]];
  const probs = cotes.map((c) => PF.probsFromOdds(c));
  const libre = PF.suggestGrid(F7, probs, 1, "rang1");
  assert.equal(surprisesDe(probs, libre.choices), 0);
  const r = PF.suggestConstrained(F7, probs, null, 1, "rang1", [[0, 7], [0, 7], [0, 7], [1, 4]]);
  assert.deepEqual(Array.from(r.choices, (c) => Array.from(c)), [[0], [0], [2], [2], [0], [2], [2]]);
  assert.equal(r.cost, 1);
});

test("surprises réglées : respectées par « viser le gain », « gain minimal » et « au moins un rang »", () => {
  for (let t = 0; t < 4; t++) {
    const probs = probsAuHasard(15), n = 15;
    const crowd = probs.map((p) => { const w = p.map((x) => x ** 1.4); const s = w[0] + w[1] + w[2]; return w.map((x) => Math.round((100 * x) / s)); });
    const shares = PF.crowdShares(crowd), budget = [1, 8, 24, 64][t];
    const bounds = [[0, n], [0, n], [0, n], [[1, 4], [2, 6], [3, 3], [0, 2]][t]];
    for (const goal of ["un-rang", "gain", "min-gain"]) {
      const r = PF.suggestConstrained(F15, probs, shares, budget, goal, bounds, { maxLoss: 0.25, target: 20000 });
      if (r.impossible) { assert.equal(goal, "min-gain"); continue; }
      const su = surprisesDe(probs, r.choices);
      assert.ok(su >= bounds[3][0] && su <= bounds[3][1], `${goal} ${budget} € : surprises ${su} hors de ${bounds[3]}`);
      assert.ok(r.cost <= budget, "mise dépassée");
      if (goal === "gain") assert.ok(r.chanceRatio >= 0.75 - 1e-9, "trop de chances perdues");
    }
  }
});
