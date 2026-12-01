// Configuration Firebase du site HBCL Stats.
// Colle ici l'objet affiché par Firebase (Paramètres du projet > Vos applications > Configuration).
// Ces valeurs ne sont pas secrètes : la sécurité vient des règles Firestore (firestore.rules).
// Version de test (hbclille.github.io/dev/) : base de données séparée, pour ne jamais toucher aux vraies données
export const IS_DEV = /^\/dev(\/|$)/.test(location.pathname);
const devConfig = {
  apiKey: "AIzaSyBAdMXXkjBYesZ9-Ih_Az9m3b4vgko6Jog",
  authDomain: "hbcl-stats-dev.firebaseapp.com",
  projectId: "hbcl-stats-dev",
  storageBucket: "hbcl-stats-dev.firebasestorage.app",
  messagingSenderId: "1019519087797",
  appId: "1:1019519087797:web:e05f6303cb813e2b8a7afc"
};
export const prodConfig = {
  apiKey: "AIzaSyCgU-GXx7gzyfPbihNqZNjAfKeM2Oiu67Q",
  authDomain: "hbcl-stats.firebaseapp.com",
  projectId: "hbcl-stats",
  storageBucket: "hbcl-stats.firebasestorage.app",
  messagingSenderId: "269971592307",
  appId: "1:269971592307:web:c32bf2e21386891b730606"
};
export const firebaseConfig = IS_DEV ? devConfig : prodConfig;

// Le compte administrateur : lui seul peut donner ou retirer les accès de saisie.
export const ADMIN_EMAIL = "jules.letombe@gmail.com";
