/* HBCL · Connexion à Firebase (la base est choisie dans firebase-config.js selon l'adresse : vrai site ou version test) */
/* Firebase: config in firebase-config.js. Without config the site runs in demo mode. */
const V = "10.12.2";
try {
  const { firebaseConfig, ADMIN_EMAIL, IS_DEV, prodConfig } = await import("../firebase-config.js");
  if (!firebaseConfig || !firebaseConfig.apiKey || String(firebaseConfig.apiKey).startsWith("A_REMPLIR")){ window.HBCL_FB = null; }
  else {
    const appMod = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
    const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
    const au = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
    const app = appMod.initializeApp(firebaseConfig);
    const db = fs.initializeFirestore(app, {ignoreUndefinedProperties:true});
    const auth = au.getAuth(app);
    auth.languageCode = "fr";
    window.HBCL_FB = {db, auth, fs, au, ADMIN_EMAIL, IS_DEV:!!IS_DEV, prodConfig, config:firebaseConfig, initializeApp:appMod.initializeApp, deleteApp:appMod.deleteApp};
  }
} catch(e){ console.error(e); window.HBCL_FB = {error:String(e)}; }
window.dispatchEvent(new Event("hbcl-fb"));
