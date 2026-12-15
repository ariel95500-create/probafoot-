// Charge le moteur de calcul directement depuis index.html : les tests vérifient le code réellement servi,
// sans copie à tenir à jour. Le moteur est le premier <script> de la page (il s'exporte aussi pour Node).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

export const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
export const lire = (nom) => readFileSync(join(racine, nom), "utf8");
export const lireJSON = (nom) => JSON.parse(lire(nom));

export function codeDuMoteur(html = lire("index.html")) {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const moteur = scripts.find((s) => s.includes("moteur de calcul Loto Foot"));
  if (!moteur) throw new Error("Moteur introuvable dans index.html");
  return moteur;
}

export function chargerMoteur(html) {
  const module = { exports: {} };
  vm.runInNewContext(codeDuMoteur(html), { module, Buffer, atob, Math, Float64Array, Uint8Array, Int8Array, Int16Array, Int32Array, Uint32Array, Float32Array, Map, Set, Array, Object, Number, String, JSON, Error }, { filename: "index.html#moteur" });
  return module.exports;
}
