# Consignes pour travailler sur HBCL Stats

Site de stats de handball du HBCL (équipes Vaselille / Lill'icoptère). HTML, CSS et JavaScript sans framework, données Firebase.
Lis d'abord `README.md` (architecture) et `LOTS.md` (ce qui est en test, ce qui est en prod).

## Les deux sites
- **Test** : https://hbclille.github.io/dev/ (dépôt `hbclille/dev`, base Firebase `hbcl-stats-dev`, bandeau violet).
- **Prod** : https://hbclille.github.io/ (dépôt `hbclille/hbclille.github.io`), intégré dans https://handballclublille.fr/hbcl-stats/ (base `hbcl-stats`).
- Branches locales : `dev` → pousser sur `hbclille/dev` (`git push <dépôt dev> dev:main`) ; `main` → pousser sur `hbclille/hbclille.github.io`.

## Règles du jeu
1. **Tout part d'abord en test.** La prod ne bouge qu'avec le feu vert explicite de Jules (« go prod »).
2. **Chaque nouveauté a un interrupteur** dans `js/features.js` (`LOTS`) : en test tout est allumé, en prod seulement les lots à `true`.
   Livrer un lot = passer sa ligne à `true` sur `main` (+ publier ses règles Firebase s'il en a). Tenir `LOTS.md` à jour.
3. **Après chaque modification**, lancer `./bump.sh` (met à jour les numéros de version pour vider les caches).
4. **Règles Firebase** (`firestore.rules`) : ne les publier, en test comme en prod, qu'après accord explicite de Jules.
5. **Jamais de mots de passe, clés ou codes** saisis à la place de quelqu'un : c'est la personne concernée qui les tape.
6. Seuls Jules et les personnes qu'il choisit saisissent les stats ; seul Jules nomme les admins.
7. Ne pas modifier en même temps que l'autre la même partie : se répartir les lots, récupérer la dernière version avant de commencer.

## Style
- Français partout (textes, commentaires), tutoiement des utilisateurs, ton léger et convivial.
- Code dans le style existant : scripts classiques dans l'ordre d'`index.html`, rendu par chaînes HTML, `esc()` pour tout texte venant de la base.
- Tester sur un serveur local (`python3 -m http.server`) avant de pousser, téléphone (420 px) et ordinateur.
