/* HBCL overlay · Scène 1920×1080 mise à l'échelle du widget, options de l'adresse (?scene=, &pos=, &scale=, &bg=) */
"use strict";
const stage = document.getElementById("stage");
// recalage immédiat quand la fenêtre du widget change (rotation du téléphone, redimensionnement) :
// événements resize / orientationchange / visualViewport + ResizeObserver + vérification toutes les 250 ms (certaines applis ne préviennent pas)
let lastWH = "";
function fit(){
  const W = innerWidth, H = innerHeight;   // taille de la fenêtre du widget (comme la version du 30/11, fiable dans les applis de stream)
  const key = W + "x" + H; if (key === lastWH) return; lastWH = key;
  const s = Math.min(W / 1920, H / 1080);
  stage.style.transform = `translate(${(W - 1920 * s) / 2}px,${(H - 1080 * s) / 2}px) scale(${s})`;
  dispatchEvent(new Event("hbcl-fit"));
}
addEventListener("resize", fit); addEventListener("orientationchange", () => { lastWH = ""; fit(); setTimeout(fit, 100); setTimeout(fit, 400); });
if (window.visualViewport) visualViewport.addEventListener("resize", fit);
try { new ResizeObserver(fit).observe(document.documentElement); } catch(e){}
setInterval(fit, 250); fit();
const q = new URLSearchParams(location.search);
if (q.get("bg")) document.body.classList.add("test");
const wrap = document.getElementById("wrap");
if (q.get("pos")) wrap.classList.add(q.get("pos"));
wrap.style.transform = `scale(${1.2 * +(q.get("scale") || 1)})`;   // le bandeau du score, un peu plus grand que la base 1920
