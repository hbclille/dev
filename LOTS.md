# Lots dev → prod

Version de test : https://hbclille.github.io/dev/ (base Firebase « hbcl-stats-dev »)
Version réelle : https://hbclille.github.io/ (base Firebase « hbcl-stats »)

Chaque nouveauté = un lot. Elle part d'abord en test ; Jules décide ce qui monte en prod.
Depuis le 01/12/2026, les nouveautés ont un interrupteur dans `js/features.js` : le code peut être en prod sans être visible,
et « livrer » un lot = passer sa ligne à `true` (et publier ses règles Firebase s'il en a).

## Lots en attente (tous visibles en test)

| Interrupteur | Contenu | Règles Firebase | Statut |
|---|---|---|---|
| `gamification` | trophées du match, palmarès, cartes (bronze/argent/or), cadres photo et shiny, rétro du mois en stories + pastilles | non | prêt |
| `prochain` | encart « prochain match » avec compte à rebours, ajout au calendrier (.ics avec rappel) | non | **en prod le 01/12/2026** |
| `partage` | visuels story 1080×1920 : résultat du match, stats de saison d'un joueur | non | **en prod le 01/12/2026** |
| `records` | records du club / de la saison, course au meilleur buteur et gardien, jalons de carrière | non | prêt |
| `pronos` | pronostics de score avant match + classement, vote « MVP du public » 48 h après | **oui** (pronos, votes) | prêt, règles à publier |
| `chat` | chat Twitch à côté du direct vidéo (page Direct), masquable, bouton « écrire dans une fenêtre Twitch » | non | **en prod le 01/12/2026** |

## Historique

| Lot | Statut | Date dev | Date prod | Notes |
|---|---|---|---|---|
| Socle dev/prod (bandeau test, base séparée) | prod | 2026-12-01 | 2026-12-01 | même code, la base est choisie selon l'adresse |
| Code rangé : css/ + js/ par partie, overlay séparé, README | prod | 2026-12-01 | 2026-12-01 | aucun changement visible ; à vérifier en test (toutes les pages, live, overlay) |
| Confidentialité : année de naissance seule (fiches publiques) | prod | 2026-12-01 | 2026-12-01 | nouvelles règles Firebase à publier ; les dates existantes sont réduites à l'année à la 1re visite d'un admin |
| App Check (anti-abus) | à faire | | | clé reCAPTCHA + activation dans la console, avec Jules |
| Overlay rangé en 6 fichiers + calcul des stats commun au site (js/shared.js) ; textes neutres en derby | prod | 2026-12-01 | 2026-12-01 | |
| Nettoyage : code mort retiré, commentaires en français, logo sorti du code (img/hbcl-96.png), doublons site/overlay supprimés | prod | 2026-12-01 | 2026-12-01 | |
| Gamification : trophées de chaque match (MVP, meilleur buteur, meilleure buteuse, meilleur gardien, bonnet d'âne), palmarès par saison sur la fiche joueur, cartes à collectionner (bronze / argent / or), rétro du mois en stories + pastilles des mois passés (Calendrier et Saison), cartes selon le poste, phrases par niveau, cadre photo bronze / argent / shiny selon la collection, « shiny d'âne » (5 bonnets), bonnet d'âne en 3 niveaux | dev | 2026-12-01 | | à tester par Jules ; rien n'est stocké en base, tout est calculé |
| Intégration au site du club (handballclublille.fr/hbcl-stats/) : adresse publique dans les visuels, l'agenda et les messages, lecteur Twitch autorisé dans l'iframe, adresse de la page transmise au site du club | prod | 2026-12-01 | 2026-12-01 | |
| Direct : le lecteur Twitch ne se recharge plus à chaque but saisi (bloc vidéo gardé entre deux affichages) | prod | 2026-12-01 | 2026-12-01 | correctif, sans interrupteur |
