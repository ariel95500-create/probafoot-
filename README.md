# ProbaFoot — Loto Foot

Calculateur et réducteur de grilles Loto Foot (7, 8, 12 et 15), sous forme de site installable
sur téléphone (appli web progressive).

- **Chances** : probabilités tirées des cotes (marge retirée par la méthode de Shin, puis recalibrées :
  trois réglages, vérifiés sur 18 412 matchs de 2024 à 2026), chances de chaque rang calculées exactement.
  Sans cote, chances estimées d'après la répartition des joueurs.
- **Aide** : grille la plus probable pour une mise, « au moins un rang », « viser le gain »
  (issues délaissées par les joueurs) et « gain minimal ».
- **Systèmes réduits** : garanties N-1, N-2, N-3, partielles ou à budget fixe, vérifiées.
- **Gains estimés** (fourchettes qui tiennent compte de l'erreur habituelle de l'estimation, mesurée sur les
  grilles archivées), **le direct**, **mes grilles** (gardées sur l'appareil), **recopie** grille par grille.
- **Affichage simple** pour débuter (grille, mise, objectif, recopie), **complet** pour tous les réglages.

Tout le calcul se fait dans le navigateur. `grilles.json` contient les grilles FDJ ouvertes (cotes et
répartition des mises des joueurs, résultats du direct), mis à jour par des tâches automatiques ;
`archives.json` les grilles jouées, avec les rapports officiels de la FDJ.

## Développement

- Tests : `node --test tests/*.test.mjs` (Node 20 ou plus). Le moteur de calcul est chargé directement
  depuis `index.html` et ses calculs exacts sont comparés à une énumération sur de petits cas.
- Page publiée dans Claude : `node outils/page-claude.mjs` produit `dist/page-claude.html` depuis `index.html`
  (police chez Google Fonts, bandeau `<claude-header>`, sans service worker). Les deux versions ont le même code.
- Police : Schibsted Grotesk (licence OFL, `fonts/OFL.txt`), servie avec le site.
- Après un changement de la bibliothèque, des icônes ou de la police, changer `VERSION` dans `sw.js`.

Ce site est en phase de test : il n'est pas référencé par les moteurs de recherche.

ProbaFoot est un outil gratuit et indépendant, sans lien avec la FDJ. Loto Foot est une marque de la FDJ.
Aucun gain n'est garanti. Les jeux d'argent et de hasard peuvent être dangereux : pertes d'argent, conflits familiaux,
addiction… Retrouvez nos conseils sur joueurs-info-service.fr (09 74 75 13 13 - appel non surtaxé).
Les jeux d'argent sont interdits aux mineurs. Mentions légales et données personnelles : en bas de la page.
