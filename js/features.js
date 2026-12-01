/* HBCL · Interrupteurs des lots : chaque nouveauté se livre en prod indépendamment des autres.
   Version test (/dev/) : tout est activé. Vrai site : seulement les lots passés à true ci-dessous.
   Livrer un lot = passer sa ligne à true sur la prod (et publier ses règles Firebase s'il en a). */
"use strict";
const LOTS = {
  gamification: false,  // trophées du match, palmarès, cartes à collectionner, cadres photo, rétro du mois en stories
  prochain:     true,   // encart « prochain match » avec compte à rebours, ajout au calendrier du téléphone
  partage:      true,   // visuels à partager (story Instagram du résultat, carte joueur)
  records:      false,  // records du club, jalons de carrière, course au meilleur buteur
  pronos:       false,  // pronostics avant match et vote « MVP du public » (règles Firebase à publier)
};
const ON_TEST = /^\/dev(\/|$)/.test(location.pathname) || location.hostname === "localhost";   // localhost : tests automatiques
const feat = k => ON_TEST || !!LOTS[k];
