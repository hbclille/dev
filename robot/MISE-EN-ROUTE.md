# Robot YouTube : mise en route (en attente)

Fait le 02/12/2026 (compte de Jules, projet `hbcl-stats-dev`) :
- API YouTube Data v3 activée.
- Appli OAuth « Robot HBCL » configurée et publiée (en production, non vérifiée : normal pour un usage club).
- Client OAuth « Robot YouTube » (application Web, redirection `https://developers.google.com/oauthplayground`).
- Règle Firebase `ytjobs` publiée en test ; bouton 🎬 sur le site test ; robot testé à blanc sur Vaselille – Roubaix.

Reste à faire (avec le téléphone qui valide la connexion au compte Google du club) :
1. **ID client et code secret** : console Google Cloud > Google Auth Platform > Clients > « Robot YouTube ».
   L'ID s'affiche toujours ; si le code secret n'a pas été copié, « Ajouter un code secret » en crée un nouveau.
2. **Autorisation de la chaîne** (fenêtre privée, compte du club) : https://developers.google.com/oauthplayground/
   roue dentée > « Use your own OAuth credentials » (ID + secret) > champ du bas :
   `https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube` > Authorize APIs >
   compte du club, chaîne HBC Lille > « Paramètres avancés » > « Accéder à Robot HBCL » >
   « Exchange authorization code for tokens » > copier le **Refresh token**.
3. **Clé Firebase** (compte de Jules) : console Firebase `hbcl-stats-dev` > Paramètres > Comptes de service > « Générer une nouvelle clé privée ».
4. **Secrets GitHub** (https://github.com/hbclille/dev/settings/secrets/actions) : `FIREBASE_SA` (contenu du JSON Firebase),
   `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`. Puis supprimer les fichiers JSON téléchargés.
5. **Test** : site test > match Vaselille – Roubaix > « Replay et vidéos » > 🎬 Publier sur YouTube, puis lancer le robot
   (GitHub > Actions > Robot YouTube > Run workflow, mode essai décoché) ou le demander à Claude.
   ⚠️ Twitch efface l'archive au bout de 7 jours : celle du 01/12 disparaît vers le 08/12.

## Ce que fait le robot, dans l'ordre (le protocole)
Déclenché par le bouton 🎬 sur un match terminé (ou à la main depuis GitHub Actions) :
1. Retrouve le replay Twitch du match (chaîne hbclille) et le télécharge.
2. Monte le **match complet** (coupé au coup d'envoi et au coup de sifflet) avec ses chapitres (tous les buts).
3. Monte le **résumé** façon Mons : écran titre ~11 s, tous les buts, feuille de stats 15 s, musique du club,
   le son du live qui remonte quand ça s'anime.
4. Fabrique les deux miniatures, les titres (« Vaselille - Roubaix », « … - Résumé ») et les descriptions.
5. Publie les deux vidéos sur YouTube (en privé : Jules les passe en public) et relie leurs descriptions entre elles.
6. **Ajoute les deux vidéos dans le match terminé, sur le site** (rubrique « Replay et vidéos ») :
   « Match complet » et « Résumé / capsule ». S'il y avait déjà un match complet ou un résumé dans le match
   (ajouté à la main), le robot le remplace par les liens YouTube ; les autres vidéos (actions…) restent.
   Plus besoin de les ajouter à la main.
7. Marque la demande « terminée » sur le site (le bouton 🎬 affiche les deux liens).
