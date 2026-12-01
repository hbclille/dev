/* HBCL overlay · Connexion à Firebase et abonnements (module) : charge la base (vrai site ou test) puis alimente les écrans */
const V = "10.12.2";
const { firebaseConfig, IS_DEV } = await import("../../firebase-config.js");
if (IS_DEV){ const t = document.createElement("div"); t.textContent = "TEST"; t.style.cssText = "position:fixed;top:6px;right:6px;z-index:99;background:#7C3AED;color:#fff;font:700 12px sans-serif;padding:3px 8px;border-radius:4px;opacity:.85"; document.body.appendChild(t); }
const appMod = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
const db = fs.getFirestore(appMod.initializeApp(firebaseConfig));
OV.fs = fs; OV.db = db;
OV.fs.onSnapshot(OV.fs.collection(OV.db, "matches"), s => { matches = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); draw(); });
OV.fs.onSnapshot(OV.fs.collection(OV.db, "players"), s => { players = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); ["card", "wait", "recap"].forEach(k => delete $(k).dataset.k); draw(); });
OV.fs.onSnapshot(OV.fs.doc(OV.db, "config", "teams"), d => { cfg = (d.exists() && d.data().seasons) || {}; draw(); });
setInterval(tick, 500); setInterval(draw, 30000);
