# Lots dev → prod

Version de test : https://hbclille.github.io/dev/ (base Firebase « hbcl-stats-dev »)
Version réelle : https://hbclille.github.io/ (base Firebase « hbcl-stats »)

Chaque nouveauté = un lot. Elle part d'abord en dev ; Jules décide ce qui monte en prod.

| Lot | Statut | Date dev | Date prod | Notes |
|---|---|---|---|---|
| Socle dev/prod (bandeau test, base séparée) | prod | 2026-12-01 | 2026-12-01 | même code, la base est choisie selon l'adresse |
| Code rangé : css/ + js/ par partie, overlay séparé, README | prod | 2026-12-01 | 2026-12-01 | aucun changement visible ; à vérifier en test (toutes les pages, live, overlay) |
| Confidentialité : année de naissance seule (fiches publiques) | prod | 2026-12-01 | 2026-12-01 | nouvelles règles Firebase à publier ; les dates existantes sont réduites à l'année à la 1re visite d'un admin |
| App Check (anti-abus) | à faire | | | clé reCAPTCHA + activation dans la console, avec Jules |
| Overlay rangé en 6 fichiers + calcul des stats commun au site (js/shared.js) ; textes neutres en derby | prod | 2026-12-01 | 2026-12-01 | |
| Nettoyage : code mort retiré, commentaires en français, logo sorti du code (img/hbcl-96.png), doublons site/overlay supprimés | prod | 2026-12-01 | 2026-12-01 | |
| Gamification : trophées de chaque match (MVP, meilleur buteur, meilleure buteuse, meilleur gardien, bonnet d'âne), palmarès par saison sur la fiche joueur, cartes à collectionner (bronze / argent / or), rétro du mois en stories + pastilles des mois passés (Calendrier et Saison), cartes selon le poste, phrases par niveau, cadre photo bronze / argent / shiny selon la collection, « shiny d'âne » (5 bonnets), bonnet d'âne en 3 niveaux | dev | 2026-12-01 | | à tester par Jules ; rien n'est stocké en base, tout est calculé |
