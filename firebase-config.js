// Configuration Firebase du site HBCL Stats.
// Colle ici l'objet affiché par Firebase (Paramètres du projet > Vos applications > Configuration).
// Ces valeurs ne sont pas secrètes : la sécurité vient des règles Firestore (firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyCgU-GXx7gzyfPbihNqZNjAfKeM2Oiu67Q",
  authDomain: "hbcl-stats.firebaseapp.com",
  projectId: "hbcl-stats",
  storageBucket: "hbcl-stats.firebasestorage.app",
  messagingSenderId: "269971592307",
  appId: "1:269971592307:web:c32bf2e21386891b730606"
};

// Le compte administrateur : lui seul peut donner ou retirer les accès de saisie.
export const ADMIN_EMAIL = "jules.letombe@gmail.com";
