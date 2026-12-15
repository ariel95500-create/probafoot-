// Produit la page ProbaFoot publiée dans Claude (artefact) à partir de index.html, la page du site :
//   node outils/page-claude.mjs            → écrit dist/page-claude.html
// Une seule source pour les deux versions. Différences, toutes ici :
//  - police : chargée chez Google Fonts (seule source de styles admise dans Claude) au lieu des fichiers du site ;
//  - balises propres au site installable retirées (manifeste, icônes, robots, couleur de thème, service worker) ;
//  - description → claude:search ; bandeau du haut en <claude-header> (la page garde ses propres boutons).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");

const GOOGLE = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
  '<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700&display=swap" rel="stylesheet">\n';

// Remplace exactement une occurrence, sinon s'arrête : une page du site qui a changé de forme doit faire échouer la
// construction plutôt que produire une page Claude à moitié adaptée.
function une(texte, motif, rempl, nom) {
  const n = typeof motif === "string" ? texte.split(motif).length - 1 : (texte.match(new RegExp(motif.source, motif.flags.includes("g") ? motif.flags : motif.flags + "g")) || []).length;
  if (n !== 1) throw new Error(`page-claude : « ${nom} » trouvé ${n} fois au lieu d'une`);
  return texte.replace(motif, rempl);
}

export function pageClaude(html) {
  let s = html;
  s = une(s, /<!-- Police Schibsted Grotesk[^\n]*-->\n<style id="police">[\s\S]*?<\/style>\n/, GOOGLE, "police du site");
  s = une(s, '<meta name="description" content=', '<meta name="claude:search" content=', "description");
  for (const l of ['<meta name="robots" content="noindex, nofollow">\n', '<meta name="theme-color" content="#1a1714">\n', '<link rel="manifest" href="manifest.webmanifest">\n',
    '<link rel="icon" href="icons/favicon-48.png" type="image/png">\n', '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n', '<meta name="apple-mobile-web-app-title" content="ProbaFoot">\n'])
    s = une(s, l, "", l.trim());
  s = une(s, "\nheader.top{", "\nclaude-header.top{", "style du bandeau");
  s = une(s, /<header class="top">([\s\S]*?)<\/header>/, '<claude-header class="top">$1</claude-header>', "bandeau");
  s = une(s, /<style>\.maj\{[\s\S]*?<\/script>\n/, "", "service worker");
  return s;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = pageClaude(readFileSync(join(racine, "index.html"), "utf8"));
  mkdirSync(join(racine, "dist"), { recursive: true });
  writeFileSync(join(racine, "dist", "page-claude.html"), out);
  console.log(`dist/page-claude.html : ${out.length.toLocaleString("fr-FR")} caractères`);
}
