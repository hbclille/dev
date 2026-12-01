/* HBCL · Kit live et régie de l'overlay */
"use strict";
/* ---- kit live : tout ce qu'il faut pour lancer un stream (liveurs, capitaines, admins) ---- */
const SITE_URL = () => location.origin + location.pathname.replace(/index\.html$/, "");
async function loadKit(force){
  if (PUB || (S.kit && !force)) return;
  S.kit = {loading:true};
  try {
    if (Store.fb){ const {fs, db} = Store.fb; const d = await fs.getDoc(fs.doc(db, "private", "live")); S.kit = d.exists() ? d.data() : {}; }
    else S.kit = (Store.local.private || {}).live || {};
  } catch(e){ S.kit = {err:true}; }
  safeRender();
}
/* régie : choisit l'écran affiché par l'overlay du stream (adresse en scene=auto) */
const SCENES = [["auto","Auto"],["wait","Attente"],["pre","Avant-match"],["live","Score"],["half","Mi-temps"],["tmo","Temps mort"],["recap","Résumé stats"],["post","Fin"],["none","Rien"]];
function regieBar(m){
  const cur = m.scene || "auto";
  return `<div class="regie"><span class="eyebrow">Écran du stream</span><div class="seg">${SCENES.map(([k, l]) => `<button data-act="scene" data-mid="${m.id}" data-scene="${k}" aria-pressed="${cur === k}">${l}</button>`).join("")}</div>
    <span class="muted" style="font-size:12px">Auto : avant-match avant le coup d'envoi, score pendant le jeu, stats + décompte pendant un temps mort, mi-temps à la pause, fin après le match.</span></div>`;
}
const copyBtn = (v, lab) => `<button type="button" class="btn small" data-act="copy" data-v="${esc(v)}">${lab || "Copier"}</button>`;
const kitLine = (label, v, extra) => `<div class="kit-l"><span class="l">${label}</span><code>${esc(v)}</code>${copyBtn(v)}${extra || ""}</div>`;
function viewKit(){
  if (PUB) return `<div class="eyebrow">Kit live</div><h1>Kit live</h1><div class="empty" style="margin-top:16px"><b>Réservé aux liveurs, capitaines et admins</b><span>Connecte-toi avec un compte qui a les droits de saisie.</span><a class="btn primary" href="#connexion">Connexion</a></div>`;
  loadKit();
  const K = S.kit || {}, ch = twitchChan() || "hbclille", ov = SITE_URL() + "overlay.html";
  const next = [...liveMatches(), ...upcomingMatches()][0];
  const edit = isAdmin() && S.ui.kitEdit;
  const key = K.streamKey || "";
  return `<div class="eyebrow">Réservé aux liveurs, capitaines et admins</div><h1>Kit live</h1>
  <p class="muted" style="max-width:70ch">Tout ce qu'il faut pour lancer le direct d'un match sans avoir besoin de Jules. Garde cette page pour toi : la clé de stream permet de diffuser sur la chaîne du club.</p>

  ${next ? `<div class="section"><h3>Le prochain match</h3>
    <div class="kit-card"><b>${esc(mTeamName(next))} – ${esc(next.opponent || "?")}</b><span class="muted"> · ${esc(fmtDate(next.date))}${next.time ? " · " + esc(next.time.replace(":", "h")) : ""}${next.place ? " · " + esc(next.place) : ""}</span>
    <div class="row" style="margin-top:10px"><a class="btn small primary" href="#live-${next.id}">Ouvrir la saisie</a><a class="btn small" href="#compo-${next.id}">Compo</a><a class="btn small" href="#direct-${next.id}">Page Direct</a>${copyBtn(ov + "?m=" + next.id, "Copier l'overlay de ce match")}</div>
    ${regieBar(next)}</div></div>` : ""}

  <div class="section"><h3>1 · Le matériel</h3>
    <ul class="kit-list">
      <li>Un téléphone pour filmer (chargé à 100 %), sur un trépied en hauteur, à l'horizontale, centré sur le terrain.</li>
      <li><b>Le stabilisateur Hohem</b> du club (chargé à fond) : vissé sur le trépied par le pas de vis sous la poignée, téléphone dessus. Pas besoin d'appli pendant le live, la stabilisation marche toute seule avec Streamlabs.
        <ul>
          <li>Allumage / extinction : appui long sur le bouton rouge. Ne pas appuyer dessus pendant le match.</li>
          <li><b>Mode PF</b> (bouton MODE, voyant PF) : le réglage conseillé. On suit le jeu de gauche à droite avec le joystick ou en tournant doucement le trépied, l'image reste droite et fluide.</li>
          <li><b>Mode L</b> (tout bloqué) : si personne ne s'occupe de la caméra, cadrer tout le terrain en plan large et ne plus y toucher.</li>
          <li>La glissière T/W (zoom) et le suivi de visage ne marchent pas dans Streamlabs : on zoome à l'écran dans l'appli si besoin.</li>
          <li>Ne pas le tenir à la main tout le match : c'est épuisant et l'image bouge quand même.</li>
          <li>Si l'image penche ou dérive : l'éteindre, poser le téléphone bien centré, le rallumer. Mise à jour ou calibrage : appli Hohem Joy, à faire à la maison, pas le jour du match.</li>
        </ul></li>
      <li>Une batterie externe et un câble : un live d'une heure vide vite la batterie.</li>
      <li>De la 4G/5G ou le Wi-Fi de la salle (voir les infos pratiques plus bas).</li>
      <li>Un 2ᵉ téléphone pour la saisie des stats (ou une 2ᵉ personne) : on ne peut pas filmer et saisir sur le même.</li>
      <li>L'appli <b>Streamlabs</b> (« Streamlabs: Live Streaming App ») installée sur le téléphone qui filme (gratuite, iPhone et Android), avec un compte Streamlabs créé.</li>
    </ul></div>

  <div class="section"><h3>2 · Twitch : où on diffuse</h3>
    ${kitLine("Chaîne", "https://www.twitch.tv/" + ch)}
    ${kitLine("Serveur (URL RTMP)", K.server || "rtmp://live.twitch.tv/app")}
    <div class="kit-l"><span class="l">Clé de stream</span>${K.loading ? `<span class="muted">chargement…</span>` : K.err ? `<span class="muted">Illisible : la règle de sécurité « private » n'est pas encore publiée dans Firebase.</span>` : key ? `<code>${S.ui.showKey ? esc(key) : "••••••••••••••••"}</code><button type="button" class="btn small" data-act="kit-show">${S.ui.showKey ? "Masquer" : "Afficher"}</button>${copyBtn(key)}` : `<span class="muted">Pas encore renseignée${isAdmin() ? " : clique sur « Modifier » en bas de page." : " : demande à un admin."}</span>`}</div>
    <p class="muted" style="font-size:13px">La clé se trouve sur Twitch : tableau de bord créateur → Paramètres → Stream → « Clé de stream principale ». Ne la partage jamais en dehors de cette page. Si elle a fuité, réinitialise-la sur Twitch et colle la nouvelle ici.</p></div>

  <div class="section"><h3>3 · Lancer le live dans Streamlabs</h3>
    <p class="muted" style="font-size:13px;max-width:80ch">On utilise l'appli gratuite <b>Streamlabs</b> (pas de filigrane, contrairement à PRISM en version gratuite). La première fois, il faut créer un compte Streamlabs gratuit avec ton e-mail : pas besoin d'y relier le Twitch du club, on passe par la clé de stream.</p>
    <ol class="kit-list">
      <li><b>Destination</b> : dans les plateformes de diffusion, choisis <b>RTMP personnalisé</b> (« Custom RTMP »). Colle le <b>serveur</b> et la <b>clé de stream</b> ci-dessus (boutons « Copier »). À faire une seule fois, l'appli s'en souvient.</li>
      <li><b>Overlay</b> : dans l'éditeur de scène, ajoute un <b>widget Web</b> (« Web widget » / source web) → colle l'adresse de l'overlay (étape 4) → étire-le sur tout l'écran. Une seule fois aussi. <b>Pour vérifier qu'il couvre bien tout l'écran</b> : mets d'abord l'adresse <code>${esc(ov)}?calib=1</code>, un cadre rouge apparaît avec 4 coins jaunes : étire le widget jusqu'à ce que les 4 coins touchent les bords de l'image, puis remets l'adresse normale.</li>
      <li><b>Titre du live</b> : il se règle côté Twitch (appli Twitch → Gestionnaire de stream, ou tableau de bord créateur). Conseillé : <code>${esc(next ? `${mTeamName(next)} – ${next.opponent || ""} · ${fmtDate(next.date)}` : "HBCL – Adversaire · date")}</code>.</li>
      <li>Passe le téléphone à l'horizontale, vérifie le cadrage, puis appuie sur <b>Go Live</b>.</li>
      <li>Vérifie sur <a href="https://www.twitch.tv/${ch}" target="_blank" rel="noopener">twitch.tv/${ch}</a> (ou sur la page Direct du site) que l'image arrive : 10 à 20 s de décalage, c'est normal.</li>
    </ol>
    <p class="muted" style="font-size:13px">Astuce : crée dans Streamlabs une scène par écran (une avec l'overlay normal, une avec l'adresse « Attente »…) pour basculer en un geste. Sinon, les boutons « Écran du stream » de la saisie suffisent.<br>Sur ordinateur (OBS ou Streamlabs Desktop) : Paramètres → Stream → Service « Personnalisé », même serveur et même clé. L'overlay s'ajoute en source « Navigateur », 1920 × 1080.</p></div>

  <div class="section"><h3>Autres plateformes (YouTube, Instagram)</h3>
    <p class="muted" style="font-size:13px;max-width:80ch">Streamlabs gratuit diffuse vers <b>une seule plateforme à la fois</b> : choisis Twitch, YouTube ou Instagram avant de lancer. Le multistream (plusieurs à la fois) est payant. L'overlay et les écrans marchent pareil partout.</p>
    <h4 class="kit-h">YouTube</h4>
    ${kitLine("Serveur (URL RTMP)", K.ytServer || "rtmp://a.rtmp.youtube.com/live2")}
    <div class="kit-l"><span class="l">Clé de stream YouTube</span>${K.ytKey ? `<code>${S.ui.showKey ? esc(K.ytKey) : "••••••••••••••••"}</code><button type="button" class="btn small" data-act="kit-show">${S.ui.showKey ? "Masquer" : "Afficher"}</button>${copyBtn(K.ytKey)}` : `<span class="muted">Pas encore renseignée${isAdmin() ? " : « Modifier » en bas de page." : "."}</span>`}</div>
    <p class="muted" style="font-size:13px">Où la trouver : YouTube Studio (ordinateur) → <b>Créer</b> → <b>Passer au direct</b> → onglet <b>Diffusion</b> → « Clé de flux ». La toute première fois, YouTube demande de vérifier la chaîne et peut mettre <b>24 h</b> à activer le direct : à faire bien avant le match. Garde « Clé de flux par défaut » pour qu'elle ne change pas. Dans Streamlabs : destination <b>RTMP personnalisé</b> avec ce serveur et cette clé (ou connecte directement le compte YouTube du club).</p>
    <h4 class="kit-h">Instagram</h4>
    <p class="muted" style="font-size:13px;max-width:80ch">Instagram donne une <b>adresse et une clé différentes à chaque live</b>, il n'y a donc rien à enregistrer ici. Sur ordinateur, connecté au compte Instagram du club : <b>Créer</b> (+) → <b>Live</b> → choisis l'audience et le titre → Instagram affiche « URL du flux » et « Clé du flux » : copie-les dans Streamlabs (RTMP personnalisé), lance le stream dans Streamlabs, puis clique <b>Passer en live</b> sur Instagram. Attention : un live Instagram dure au maximum 4 h, et il vaut mieux cadrer en vertical (format téléphone) si tu vises surtout Instagram.</p>
  </div>

  <div class="section"><h3>4 · L'incrustation du score (overlay)</h3>
    ${kitLine("Adresse", ov)}
    <p class="muted" style="font-size:13px">Elle suit toute seule le match en cours. Fond transparent : score, chrono, buts, cartons, 2 minutes, temps morts, puis l'écran de fin du match.</p>
    <p style="max-width:80ch"><b>Un seul widget suffit</b> : avec cette adresse, l'écran change tout seul (avant-match → score → mi-temps → fin). Pour forcer un écran (attente, résumé stats…), utilise les boutons <b>« Écran du stream »</b> sur la page de saisie du match.</p>
    <h4 class="kit-h">Les écrans</h4>
    <div class="kit-scenes">${[
      ["live", "Score (direct)", "Bandeau en haut à gauche : score, chrono, mi-temps. S'animent tout seuls : buts, arrêts, cartons, 2 minutes avec décompte, temps morts avec décompte. Animations en plus, tirées au hasard (ballon, confettis, feu d'artifice, serpentins sur nos buts ; « Série de 3 buts » ; « Double arrêt » en flammes quand le gardien enchaîne ; « Au frigo 2 minutes ! », cartons…) : ajoute <code>&amp;fun=0</code> à l'adresse pour les couper. Fond transparent, la caméra reste visible.", "Pendant tout le jeu."],
      ["wait", "Attente", "Écran plein et opaque qui <b>cache la caméra</b> : logo, les deux équipes, le score s'il y en a un (sinon la date et l'heure) et un message (« Le match commence bientôt », « Le direct reprend dans un instant », « Merci d'avoir suivi le match ! »). Message personnalisé : ajouter <code>&amp;msg=ton texte</code> à l'adresse.", "Avant le début du live, pendant un problème technique, quand on ne veut pas diffuser l'image."],
      ["pre", "Avant-match", "Encadré en bas de l'écran : les deux équipes, l'heure du coup d'envoi, le lieu, les arbitres (à domicile) et la liste des convoqués.", "Pendant l'échauffement, avant le coup d'envoi."],
      ["half", "Mi-temps", "Encadré en bas de l'écran avec le bandeau du score : score de la 1re mi-temps, réussite au tir, arrêts, meilleur buteur, exclusions.", "Pendant la pause."],
      ["tmo", "Temps mort", "Le résumé stats plein écran, avec en haut un bandeau jaune : l'équipe qui a pris le temps mort, le <b>décompte d'1 minute</b> et le score. En mode Auto, il s'affiche tout seul quand on appuie sur « Temps mort » dans la saisie, puis on revient au score à la reprise.", "Pendant un temps mort (automatique)."],
      ["recap", "Résumé stats", "Plein écran : score, score à la mi-temps, réussite au tir, arrêts, jets de 7 m, exclusions, buts encaissés, top 5 des buteurs, gardiens, courbe du score. Grande fenêtre transparente au centre : on y voit le milieu de l'image de la caméra, donc le jeu.", "À la mi-temps ou après le match, quelques dizaines de secondes."],
      ["post", "Fin du match", "Plein écran : score final, victoire / défaite, mi-temps, réussite au tir, arrêts, 7 m, exclusions, top 3 des buteurs et gardien, avec une <b>fenêtre « Le terrain »</b> où l'on voit l'image de la caméra. Reste affiché 2 h après « Fin du match ».", "Après le coup de sifflet final, avant de couper le live."],
      ["none", "Rien", "N'affiche aucune incrustation, seulement la caméra.", "Pour une image propre (célébration, interview…)."]
    ].map(([k, n, d, w]) => `<div class="kit-scene"><div class="kit-scene-h"><b>${n}</b>${k === "none" ? "" : `<span class="muted" style="font-size:12px">bouton « ${(SCENES.find(x => x[0] === k) || [,""])[1]} »</span>`}</div>
        <p>${d}</p><p class="muted" style="font-size:13px"><b>Quand :</b> ${w}</p>
        ${k === "none" ? "" : kitLine("Adresse seule", ov + "?scene=" + k)}</div>`).join("")}</div>
    <p class="muted" style="font-size:13px">« Adresse seule » : affiche toujours cet écran-là, quoi qu'il arrive. Pratique pour en faire des widgets séparés qu'on allume et éteint soi-même dans Streamlabs, au lieu de passer par les boutons « Écran du stream ».</p>
    <div class="kit-opts">
      ${kitLine("Score en haut à droite", ov + "?pos=tr")}
      ${kitLine("Score plus gros", ov + "?scale=1.3")}
      ${kitLine("Sans écran de fin", ov + "?end=0")}
      ${kitLine("Test (fond vert)", ov + "?bg=1", `<a class="btn small" href="overlay.html?bg=1" target="_blank">Ouvrir</a>`)}
    </div>
    <p class="muted" style="font-size:13px">Les options se combinent avec « & » : <code>${esc(ov)}?pos=tr&amp;scale=1.3</code></p></div>

  <div class="section"><h3>5 · Pendant le match</h3>
    <ol class="kit-list">
      <li>Sur le 2ᵉ téléphone : <a href="#accueil">Calendrier</a> → le match → <b>Saisir</b>. Vérifie la feuille de match (présents, gardiens).</li>
      <li>Au coup d'envoi : <b>Démarrer</b> le chrono. À chaque arrêt de jeu long, <b>Pause</b> / <b>Reprendre</b>.</li>
      <li>Touche un joueur pour un but, un tir raté ou une sanction. Défense : Arrêt / But encaissé.</li>
      <li>Temps mort : bouton <b>Temps mort</b> (le chrono se met en pause, décompte d'1 min), puis <b>Reprise du jeu</b>.</li>
      <li>À la pause : <b>Mi-temps</b>. À la fin : <b>Fin du match</b>, cela crée le résumé et l'écran de fin du stream.</li>
      <li>Après : coupe le live dans Streamlabs, puis colle le <b>débrief</b> depuis la page du match.</li>
    </ol></div>

  <div class="section"><h3>Après le match : le replay</h3>
    <ol class="kit-list">
      <li><b>Une fois pour toutes</b> : sur Twitch (ordinateur), tableau de bord créateur → Paramètres → Stream → active « Enregistrer les anciennes diffusions ». Sans ça, Twitch ne garde rien.</li>
      <li>Twitch efface les replays au bout de <b>7 jours</b>. Pour les garder : tableau de bord → Contenu → Producteur de vidéos → « ⋯ » sur la vidéo → <b>Exporter</b> vers la chaîne YouTube du club (à relier une fois dans Paramètres → Connexions), ou <b>Télécharger</b>. Autre option : créer un « Temps fort » (Highlight) qui couvre tout le match, il reste sur Twitch sans limite de durée.</li>
      <li>Sur le site : page <b>Stats du match</b> → « Replay et vidéos » → colle le lien (YouTube de préférence, ou Twitch en attendant). La vidéo s'affiche directement sur la page, et un bouton « ▶ Replay » apparaît dans la Saison.</li>
      <li>Capsules (résumé de 5 min, plus belles actions) : même endroit, type « Résumé / capsule ».</li>
    </ol></div>

  <div class="section"><h3>Droit à l'image (à lire avant chaque live)</h3>
    <ul class="kit-list">
      <li>Avant le coup d'envoi, <b>préviens l'équipe adverse et l'arbitre</b> que le match est filmé et diffusé sur Twitch.</li>
      <li>Si quelqu'un refuse d'être filmé : cadre de façon à ne pas le montrer, ou passe sur l'écran <b>« Attente »</b> (il cache la caméra) le temps nécessaire.</li>
      <li>Pas de gros plan sur le public, et <b>aucun mineur</b> filmé sans l'accord de ses parents.</li>
      <li>Si quelqu'un demande après coup le retrait d'une vidéo : retire-la de la page du match et préviens Jules (suppression sur Twitch / YouTube).</li>
    </ul></div>

  <div class="section"><h3>6 · Si ça coince</h3>
    <ul class="kit-list">
      <li><b>L'overlay n'affiche rien</b> : le chrono du match n'est pas démarré, ou le match n'est pas daté d'aujourd'hui. Utilise l'adresse « overlay de ce match » en haut de page.</li>
      <li><b>Le site semble figé</b> : recharge la page, rien n'est perdu (tout est enregistré à chaque action).</li>
      <li><b>Connexion refusée / clé invalide</b> dans Streamlabs : la clé a changé, demande à un admin de mettre la nouvelle ici.</li>
      <li><b>Image saccadée</b> : baisse la qualité dans Streamlabs (720p, 30 i/s), coupe le Wi-Fi s'il est faible et passe en 4G.</li>
      <li><b>Erreur de saisie</b> : onglet Journal de la saisie → Supprimer.</li>
    </ul></div>

  <div class="section"><h3>Infos pratiques</h3>
    ${edit ? `<form class="form" id="kitform" style="max-width:720px">
      <label class="f">Clé de stream Twitch<input id="kit-key" value="${esc(key)}" autocomplete="off" placeholder="live_xxxxxxxx…"></label>
      <label class="f">Serveur RTMP<input id="kit-server" value="${esc(K.server || "rtmp://live.twitch.tv/app")}"></label>
      <label class="f">Clé de stream YouTube (facultatif)<input id="kit-ytkey" value="${esc(K.ytKey || "")}" autocomplete="off" placeholder="xxxx-xxxx-xxxx-xxxx"></label>
      <label class="f">Infos pratiques (Wi-Fi de la salle, où se placer, contacts…)<textarea id="kit-notes" rows="7" style="font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--surface)">${esc(K.notes || "")}</textarea></label>
      <div class="row"><button class="btn primary" type="submit">Enregistrer</button><button type="button" class="btn" data-act="kit-cancel">Annuler</button></div>
    </form>` : `${K.notes ? `<div class="kit-card">${debriefHtml(K.notes)}</div>` : `<p class="muted">Rien pour l'instant.</p>`}
    <p class="muted" style="font-size:13px">Une question : ${esc((Store.fb && Store.fb.ADMIN_EMAIL) || "Jules")}</p>
    ${isAdmin() ? `<button class="btn" data-act="kit-edit">Modifier les clés et les infos pratiques</button>` : ""}`}
  </div>`;
}
