/* HBCL · Version test : bandeau bien visible, pour ne jamais la confondre avec le vrai site */
if (/^\/dev(\/|$)/.test(location.pathname)){
  document.title = "[TEST] " + document.title;
  document.documentElement.classList.add("is-dev");
  document.addEventListener("DOMContentLoaded", () => { const b = document.createElement("div"); b.className = "devbar"; b.innerHTML = "🧪 <b>VERSION TEST</b> · données de test, rien ici n'apparaît sur le vrai site · <a href=\"/\">aller au vrai site</a>"; document.body.prepend(b); });
}
