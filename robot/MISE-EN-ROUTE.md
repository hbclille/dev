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
