/* HBCL overlay · Scène 1920×1080 mise à l'échelle du widget, mode calibrage, options de l'adresse (?scene=, &pos=, &scale=, &bg=) */
"use strict";
const stage = document.getElementById("stage");
// recalage immédiat quand la fenêtre du widget change (rotation du téléphone, redimensionnement) :
// événements resize / orientationchange / visualViewport + ResizeObserver + vérification toutes les 250 ms (certaines applis ne préviennent pas)
let lastWH = "";
function fit(){
  const W = document.documentElement.clientWidth || innerWidth, H = document.documentElement.clientHeight || innerHeight;
  const key = W + "x" + H; if (key === lastWH) return; lastWH = key;
  const s = Math.min(W / 1920, H / 1080);
  stage.style.transform = `translate(${(W - 1920 * s) / 2}px,${(H - 1080 * s) / 2}px) scale(${s})`;
  dispatchEvent(new Event("hbcl-fit"));
}
addEventListener("resize", fit); addEventListener("orientationchange", () => { lastWH = ""; fit(); setTimeout(fit, 100); setTimeout(fit, 400); });
if (window.visualViewport) visualViewport.addEventListener("resize", fit);
try { new ResizeObserver(fit).observe(document.documentElement); } catch(e){}
setInterval(fit, 250); fit();
if (new URLSearchParams(location.search).get("calib")){
  const c = document.createElement("div"); c.className = "calib"; document.body.appendChild(c);
  const upd = () => { const r = innerWidth / innerHeight; c.innerHTML = `<i></i><i></i><i></i><i></i><div>Étire ce cadre rouge<br>jusqu'aux 4 coins de l'écran</div><small>Fenêtre du widget : ${innerWidth} × ${innerHeight} · format ${r.toFixed(2)} ${Math.abs(r - 16 / 9) < .03 ? "✅ 16/9" : "⚠️ pas en 16/9 (vise 1,78)"}</small><small>Les 4 coins jaunes doivent toucher les bords de l'image. Ensuite, enlève « calib=1 » de l'adresse.</small>`; };
  addEventListener("hbcl-fit", upd); addEventListener("resize", upd); upd();
}
const q = new URLSearchParams(location.search);
if (q.get("bg")) document.body.classList.add("test");
const wrap = document.getElementById("wrap");
if (q.get("pos")) wrap.classList.add(q.get("pos"));
wrap.style.transform = `scale(${1.2 * +(q.get("scale") || 1)})`;   // le bandeau du score, un peu plus grand que la base 1920
