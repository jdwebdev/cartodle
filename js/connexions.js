// Vue Connexions : 16 Pokémon, 4 groupes de 4 qui ont un point commun.
"use strict";

const Connexions = (() => {
  const { baseName, byName, genOf } = Voisins;
  // Couleurs des groupes proposés. Le vert (#3ddc84) est réservé aux groupes confirmés.
  const COLORS = ["#7b8cff", "#ffd60a", "#f95587", "#38bdf8"];

  // <algo> — logique du solveur (testée sur des grilles aléatoires : quelques ms par grille)
  // Pokémon : { gen, letter, len, family, place }  (place : 0 n'évolue pas, 1 premier, 2 au milieu, 3 dernière évolution)
  const PLACE_LABEL = ["N’évoluent pas", "Premiers de leur famille", "Au milieu de leur famille", "Dernières évolutions"];
  
  // Règles connues (clé -> libellé). famName(family) donne le nom de la famille.
  // Règles « rares » : sorte de carte, 300 PV, collection. Elles passent après les règles classiques.
  const isRareKey = k => k === "hp300" || k === "cardkind" || k === "collection" || k.startsWith("kind:");
  function criteriaOf(p) {
    const k = ["gen:" + p.gen, "letter:" + p.letter, "fam:" + p.family, "place:" + p.place];
    if (p.len <= 5) k.push("short");
    if (p.len >= 10) k.push("long");
    for (let b = 0; b < CTYPE_NAMES.length; b++) if (p.ctypes & (1 << b)) k.push("ctype:" + b);
    for (let b = 0; b < CKIND_NAMES.length; b++) if (p.ckinds & (1 << b)) k.push("kind:" + b);
    if (p.hp300) k.push("hp300");
    if (p.mega) k.push("mega");
    return k;
  }
  function labelOf(key, famName) {
    const [t, v] = key.split(":");
    if (t === "gen") return "Génération " + v;
    if (t === "letter") return "Commencent par " + v;
    if (t === "fam") return "Famille " + famName(+v);
    if (t === "place") return PLACE_LABEL[+v];
    if (t === "ctype") return "Type de carte : " + CTYPE_NAMES[+v];
    if (t === "kind") return "Carte " + CKIND_NAMES[+v];
    if (key === "hp300") return "300 PV ou plus";
    if (key === "mega") return "Ont une méga-évolution";
    if (key === "short") return "Noms de 5 lettres ou moins";
    return "Noms de 10 lettres ou plus";
  }
  function combos4(arr) {
    const out = [], n = arr.length;
    for (let a = 0; a < n - 3; a++) for (let b = a + 1; b < n - 2; b++)
      for (let c = b + 1; c < n - 1; c++) for (let d = c + 1; d < n; d++) out.push([arr[a], arr[b], arr[c], arr[d]]);
    return out;
  }
  
  // Tous les groupes de 4 qui respectent au moins une règle (un même groupe cumule ses règles).
  function candidateGroups(pokes, famName, exclude = new Set()) {
    const byKey = new Map();
    pokes.forEach((p, i) => criteriaOf(p).forEach(k => { (byKey.get(k) || byKey.set(k, []).get(k)).push(i); }));
    const groups = new Map();
    for (const [key, idx] of byKey) {
      if (idx.length < 4 || exclude.has(key)) continue;
      const lab = labelOf(key, famName);
      for (const m of combos4(idx)) {
        const mask = m.reduce((s, i) => s | (1 << i), 0);
        let g = groups.get(mask);
        if (!g) groups.set(mask, g = { mask, members: m, labels: [], keys: [] });
        g.labels.push(lab); g.keys.push(key);
      }
    }
    const out = [...groups.values()];
    out.forEach(g => { // dans un groupe, les règles classiques d'abord, les rares à la fin
      const o = g.keys.map((k, i) => [k, g.labels[i]]).sort((a, b) => isRareKey(a[0]) - isRareKey(b[0]));
      g.keys = o.map(x => x[0]); g.labels = o.map(x => x[1]);
    });
    return out;
  }
  
  // Cherche les découpages de la grille avec le plus de groupes connus : 4, sinon 3 (le dernier est « non identifié »), etc.
  // banned = groupes de 4 signalés faux (masques) ; fullGrid : les 4 Pokémon laissés de côté forment forcément un groupe.
  function solveGrid(pokes, famName, cap = 20000, exclude = new Set(), banned = new Set(), fullGrid = false) {
    const n = pokes.length, cands = candidateGroups(pokes, famName, exclude).filter(g => !banned.has(g.mask));
    const byMin = Array.from({ length: n }, () => []);
    cands.forEach(g => byMin[g.members[0]].push(g));
    for (let K = 4; K >= 1; K--) {
      const maxSkip = n - 4 * K, sols = []; let capped = false;
      const chosen = [];
      (function dfs(i, used, skipped) {
        if (capped) return;
        if (i === n) {
          if (chosen.length === K && !(fullGrid && banned.has(((1 << n) - 1) & ~used))) sols.push(chosen.slice());
          if (sols.length >= cap) capped = true;
          return;
        }
        if (used & (1 << i)) { dfs(i + 1, used, skipped); return; }
        if (chosen.length < K) {
          for (const g of byMin[i]) {
            if (g.mask & used) continue;
            chosen.push(g); dfs(i + 1, used | g.mask, skipped); chosen.pop();
            if (capped) return;
          }
        }
        if (skipped < maxSkip) dfs(i + 1, used, skipped + 1);
      })(0, 0, 0);
      if (sols.length) return { K, solutions: sols, capped, cands: cands.length };
    }
    return { K: 0, solutions: [], capped: false, cands: cands.length };
  }
  // </algo>

  const famName = f => baseName.get(f);
  // Taille du réservoir de chaque règle sur les 1025 espèces : plus il est petit, moins un groupe de 4 s'y trouve par hasard.
  const pool = new Map();
  for (let n = 1; n <= 1025; n++) {
    const f = featuresOf(n);
    criteriaOf(f).forEach(k => pool.set(k, (pool.get(k) || 0) + 1));
  }
  const logC4 = N => Math.log(N * (N - 1) * (N - 2) * (N - 3) / 24);
  // Vraisemblance d'un groupe : on retient la règle qui l'explique le mieux (réservoir le plus petit).
  // Une règle rare n'est retenue qu'en dernier recours : pénalité qui la place après toute règle classique.
  const RARE_PENALTY = 1000;
  const groupCost = g => Math.min(...g.keys.map(k => logC4(pool.get(k)) + (isRareKey(k) ? RARE_PENALTY : 0)));
  const solCost = s => s.reduce((c, g) => c + groupCost(g), 0);
  const gridEl = $("xGrid");
  const allNames = [...baseName.entries()].sort((a, b) => a[0] - b[0]).map(([num, n]) => ({ num, n }));
  const fillList = used => {
    $("xNames").innerHTML = allNames.filter(x => !used.has(x.num)).map(x => `<option value="${esc(x.n)}"></option>`).join("");
  };
  fillList(new Set());
  for (let i = 0; i < 16; i++) {
    gridEl.insertAdjacentHTML("beforeend", `<div class="x-cell">
      <input class="v-in" data-i="${i}" placeholder="Pokémon ${i + 1}" autocomplete="off" spellcheck="false" autocorrect="off" autocapitalize="off" aria-label="Pokémon ${i + 1}">
      <small class="x-info"></small></div>`);
  }
  const inputs = [...gridEl.querySelectorAll("input")];
  const infos = [...gridEl.querySelectorAll(".x-info")];

  // Les Pokémon déjà saisis ne sont plus proposés dans la liste de suggestions (mise à jour seulement si la liste change).
  let listSig = "";
  function refreshList() {
    const used = new Set();
    inputs.forEach(inp => { const num = speciesOf(inp.value); if (num) used.add(num); });
    const sig = [...used].sort((a, b) => a - b).join(",");
    if (sig !== listSig) { listSig = sig; fillList(used); }
  }

  // Caractéristiques d'une espèce (les formes régionales sont ramenées à leur espèce).
  function featuresOf(num) {
    const name = baseName.get(num);
    return { num, name, gen: genOf(num), letter: normName(name)[0].toUpperCase(),
             len: name.replace(/[-\s.'’]/g, "").length, family: LINEAGE[num - 1], place: +PLACE[num - 1],
             ctypes: CTYPES[num - 1], ckinds: CKINDS[num - 1], hp300: HP300[num - 1] === "1", mega: MEGA.has(num) };
  }
  const speciesOf = text => { const r = byName.get(normName(text)); return r ? r[0] : null; };

  // typing = true : on ne touche pas à la liste de suggestions pendant la frappe (la reconstruire alors qu'elle est ouverte
  // fait planter certains navigateurs mobiles) ; elle est mise à jour à la validation du champ.
  function refreshInfo(typing) {
    if (!typing) refreshList();
    const seen = new Map();
    inputs.forEach((inp, i) => {
      const num = speciesOf(inp.value);
      if (num) seen.set(num, (seen.get(num) || 0) + 1);
    });
    inputs.forEach((inp, i) => {
      const el = infos[i], v = inp.value.trim();
      el.classList.remove("err");
      if (!v) { el.textContent = ""; return; }
      const num = speciesOf(v);
      if (!num) { el.textContent = "Nom inconnu"; el.classList.add("err"); return; }
      if (seen.get(num) > 1) { el.textContent = "Déjà dans la grille"; el.classList.add("err"); return; }
      const f = featuresOf(num);
      const types = CTYPE_NAMES.filter((_, b) => f.ctypes & (1 << b)).join(", ");
      const kinds = [...CKIND_NAMES.filter((_, b) => f.ckinds & (1 << b)), ...(f.hp300 ? ["300 PV+"] : [])];
      el.innerHTML = `Gén. ${f.gen} · ${f.letter} · ${f.len} lettres${f.mega ? " · méga-évolution" : ""}<br>${esc(famName(f.family))} · ${PLACE_LABEL[f.place].toLowerCase()}` +
        `<br>Cartes : ${types}${kinds.length ? `<br>${kinds.join(", ")}` : ""}`;
    });
  }
  // Modifier un Pokémon retire seulement le groupe confirmé qui le contient ; les autres groupes confirmés restent.
  gridEl.addEventListener("input", e => {
    const i = inputs.indexOf(e.target);
    if (i >= 0) locked = locked.filter(l => !l.members.includes(i));
    if (i >= 0) rejected = rejected.filter(r => !r.includes(i));
    refreshInfo(true);
    updateLockNote();
  });
  gridEl.addEventListener("change", e => {
    // un nom reconnu est remplacé par le nom de l'espèce (ex. « Sabelette d'Alola » devient « Sabelette »)
    const num = speciesOf(e.target.value);
    if (num) e.target.value = baseName.get(num);
    refreshInfo();
  });

  // ----- Résultat -----
  let locked = [];        // groupes confirmés dans le jeu : { members (indices dans la grille de 16), labels, keys }
  let rejected = [];      // groupes signalés faux : tableaux de 4 indices (grille de 16)
  let registry = [];      // groupes proposés à l'écran, pour les boutons « Confirmer » et « Groupe incorrect »
  let lastRem = [];       // indices (dans la grille de 16) des Pokémon encore en jeu lors du dernier calcul
  let gridNames = [];     // les 16 noms
  let gridFeats = [];     // leurs caractéristiques
  let picked = new Set(); // sélection manuelle (indices dans la grille de 16)
  let solvedMode = false; // après « Résoudre », les champs deviennent des pastilles sélectionnables
  const inputPanel = document.querySelector(".x-input-panel");

  const chips = (idx, names) => idx.map(i => `<span class="x-chip">${esc(names[i])}</span>`).join("");
  // Une seule règle : un bouton. Plusieurs règles possibles : on choisit laquelle est la bonne.
  const lockBtn = g => {
    const id = registry.push(g) - 1;
    const ban = `<button type="button" class="x-act x-ban" data-ban="${id}">✕ Groupe incorrect</button>`;
    if (g.labels.length < 2) return `<div class="x-gp x-btns"><button type="button" class="x-act" data-lock="${id}">Confirmer ce groupe</button>${ban}</div>`;
    return `<div class="x-gp x-choose"><span class="x-hint">Confirmer avec la règle :</span>` +
      g.labels.map((l, k) => `<button type="button" class="x-act" data-lock="${id}" data-k="${k}">${esc(l)}</button>`).join("") +
      `</div><div class="x-gp x-btns">${ban}</div>`;
  };
  const rejectedCard = (r, k) => `<div class="x-group rejected"><i class="x-bar" style="background-image:${solid("#ff6b6b")}"></i>
    <div class="x-gp">${chips(r, gridNames)}</div>
    <button type="button" class="x-act" data-unban="${k}">Rétablir</button></div>`;
  const sameSet = (a, b) => a.length === b.length && a.every(i => b.includes(i));
  const groupCard = (g, color, names) => `<div class="x-group" style="--gc-tint:${color}2a"><i class="x-bar" style="background-image:${solid(color)}"></i>
    <div class="x-gt">${g.labels.map(esc).join(" · ")}</div>
    <div class="x-gp">${chips(g.members, names)}</div>${lockBtn(g)}</div>`;
  const unknownCard = (idx, names) => `<div class="x-group unknown"><i class="x-bar" style="background-image:${solid("#8d93a6")}"></i>
    <div class="x-gt">Non identifié${idx.length > 4 ? " (2 groupes)" : ""}</div>
    <div class="x-gp">${chips(idx, names)}</div>${idx.length === 4 ? lockBtn({ members: idx, labels: ["Règle non identifiée"] }) : ""}</div>`;
  const lockedCard = (l, k) => `<div class="x-group locked"><i class="x-bar" style="background-image:${solid("#3ddc84")}"></i>
    <div class="x-gt">✓ ${l.labels.map(esc).join(" · ")}</div>
    <div class="x-gp">${chips(l.members, gridNames)}</div>
    <button type="button" class="x-act" data-unlock="${k}">Retirer</button></div>`;

  // Règles du jeu que l'application ne peut pas vérifier (données de cartes manquantes) : on les choisit à la main.
  // rare = règle « plus rare » : au plus un groupe de ce genre par grille.
  const UNVERIFIED = [
    { key: "cardtype", label: "Un autre type de carte", rare: false },
    { key: "cardkind", label: "Une autre sorte de carte", rare: true },
    { key: "hp300", label: "300 PV ou plus", rare: true },
    { key: "collection", label: "Dans ta collection", rare: true }
  ];
  // Règles « plus rares » (sorte de carte, 300 PV, collection) : une seule par grille.
  const isRare = isRareKey;
  const catLabel = k => { const u = UNVERIFIED.find(x => x.key === k); return u ? u.label : labelOf(k, famName); };

  // Un critère vérifié par plus de 4 Pokémon de la grille ne peut pas être la règle d’un groupe
  // (génération, première lettre, longueur du nom, famille, place dans la famille, 300 PV ;
  // pas les types ni les sortes de cartes : un Pokémon en cumule souvent plusieurs).
  const STRICT = /^(gen:|letter:|fam:|place:|short$|long$|hp300$)/;
  function overfullKeys() {
    const count = new Map();
    gridFeats.forEach(f => { if (f) criteriaOf(f).forEach(k => { if (STRICT.test(k)) count.set(k, (count.get(k) || 0) + 1); }); });
    return [...count].filter(([, n]) => n > 4).map(([k]) => k);
  }

  // Pastilles : on touche 4 Pokémon, puis la règle du groupe. Un Pokémon déjà dans un groupe confirmé est grisé.
  function pillBlockHtml() {
    const sel = [...picked], taken = new Set(locked.flatMap(l => l.members));
    let h = `<div class="x-pillgrid">` + gridNames.map((nm, i) => !nm ? "" :
      `<button type="button" class="x-pill${picked.has(i) ? " on" : ""}" data-pill="${i}"${taken.has(i) ? " disabled" : ""}>${esc(nm)}</button>`).join("") +
      `</div>`;
    h += `<p class="x-sub">Confirmer un groupe vous-même : touchez 4 Pokémon${sel.length ? ` (${sel.length}/4)` : ""}.</p>`;
    if (sel.length === 4) {
      const used = new Set(locked.flatMap(l => l.keys || []));
      let shared = null;
      sel.forEach(i => { const ks = criteriaOf(gridFeats[i]); shared = shared ? shared.filter(k => ks.includes(k)) : ks; });
      // Règles du jeu non encore confirmées ; une seule règle « plus rare » par grille.
      const rareUsed = [...used].some(isRare);
      const over = new Set(overfullKeys());
      // une règle déjà utilisée par un groupe confirmé n'est plus proposée
      shared = shared.filter(k => !used.has(k) && !over.has(k) && !(isRare(k) && rareUsed));
      const manual = UNVERIFIED.filter(u => !used.has(u.key) && !(u.rare && rareUsed) && !over.has(u.key) && !shared.includes(u.key));
      h += `<p class="x-sub">Règles communes à ces 4 Pokémon (vérifiées) :</p><div class="x-gp">` +
        (shared.length ? shared.map(k => `<button type="button" class="x-act" data-cat="${esc(k)}">${esc(labelOf(k, famName))}</button>`).join("")
                       : `<span class="x-hint">Aucune règle vérifiable en commun.</span>`) + `</div>` +
        `<p class="x-sub">Autres règles du jeu (non vérifiables ici, à choisir vous-même) :</p><div class="x-gp">` +
        manual.map(u => `<button type="button" class="x-act x-act2" data-cat="${u.key}">${esc(u.label)}</button>`).join("") +
        `<button type="button" class="x-act x-act2" data-cat="other">Autre règle</button></div>` +
        `<p class="x-sub">Ces 4 Pokémon ne forment pas un groupe :</p><div class="x-gp">` +
        (rejected.some(r => sameSet(r, sel))
          ? `<span class="x-hint">Groupe déjà écarté.</span>`
          : `<button type="button" class="x-act x-ban" data-banpick>✕ Groupe incorrect</button>`) + `</div>`;
    }
    return h + `<button type="button" class="x-act x-edit" data-edit>← Retour à la saisie</button>`;
  }
  // Même bloc à deux endroits : à gauche à la place des champs (desktop), en haut du résultat (mobile).
  function renderPills() {
    const html = solvedMode ? pillBlockHtml() : "";
    $("xPillsLeft").innerHTML = html;
    $("xPillsTop").innerHTML = html;
    inputPanel.classList.toggle("solved", solvedMode);
    // résultat devenu obsolète quand on est revenu à la saisie
    document.querySelector(".x-result-panel").classList.toggle("stale", !solvedMode && !!$("xOut").querySelector(".x-group, .x-head, .x-err"));
    updateLockNote();
  }
  function updateLockNote() {
    $("xLockNote").textContent = !solvedMode && locked.length
      ? `${locked.length} groupe${locked.length > 1 ? "s" : ""} confirmé${locked.length > 1 ? "s" : ""} conservé${locked.length > 1 ? "s" : ""}. Modifier un Pokémon d'un groupe confirmé retire ce groupe.`
      : "";
  }
  // Retour à la saisie après « Résoudre » : on corrige un nom, puis on relance « Résoudre ».
  function backToInput() {
    solvedMode = false; picked = new Set(); renderPills(); setOpen(true);
    const first = inputs.find(inp => !locked.some(l => l.members.includes(inputs.indexOf(inp)))) || inputs[0];
    first.focus();
  }

  function showMessage(html, empty) {
    $("xOut").innerHTML = html;
    document.querySelector(".x-result-panel").classList.toggle("empty", !!empty);
    renderPills();
  }

  function solve() {
    const names = [], nums = [], errors = [];
    inputs.forEach((inp, i) => {
      const v = inp.value.trim(), num = speciesOf(v);
      if (!v) { nums.push(null); names.push(""); return; } // champ vide : grille partielle
      if (!num) errors.push(`Pokémon ${i + 1} : « ${esc(v)} » est inconnu`);
      else if (nums.includes(num)) errors.push(`Pokémon ${i + 1} : « ${esc(baseName.get(num))} » est déjà dans la grille`);
      nums.push(num); names.push(num ? baseName.get(num) : v);
    });
    const filled = nums.filter(Boolean).length;
    if (!errors.length && filled < 4) errors.push("Saisissez au moins 4 Pokémon.");
    if (errors.length) {
      $("xSummary").textContent = "grille incomplète";
      showMessage(`<p class="x-err">${errors.slice(0, 6).join("<br>")}${errors.length > 6 ? `<br>… et ${errors.length - 6} autre(s)` : ""}</p>`, true);
      return;
    }
    gridNames = names; gridFeats = nums.map(n => n ? featuresOf(n) : null); registry = []; picked = new Set(); solvedMode = true;

    // Seuls les Pokémon qui ne sont pas dans un groupe confirmé restent en jeu.
    const taken = new Set(locked.flatMap(l => l.members));
    const rem = [...Array(16).keys()].filter(i => nums[i] && !taken.has(i)); // seuls les champs remplis comptent
    lastRem = rem;
    const partial = filled < 16;
    const n = rem.length, left = Math.floor(n / 4);
    const remNames = rem.map(i => names[i]);
    const feats = rem.map(i => gridFeats[i]);
    let h = "";
    if (locked.length) h += `<p class="x-sub">Groupes confirmés (${locked.length} sur 4)</p>` + locked.map(lockedCard).join("");
    // Groupes écartés encore pertinents (leurs 4 Pokémon sont tous en jeu), traduits en masques sur les restants.
    const banned = new Set(rejected.filter(r => r.every(i => rem.includes(i))).map(r => r.reduce((s, i) => s | (1 << rem.indexOf(i)), 0)));
    // Liste des groupes écartés, toujours en bas, pour pouvoir en rétablir un.
    const bannedList = () => rejected.length ? `<p class="x-sub">Groupes écartés (${rejected.length})</p>` + rejected.map(rejectedCard).join("") : "";
    const done = () => { $("xSummary").textContent = `${locked.length} confirmé${locked.length > 1 ? "s" : ""}`; };

    if (!n) {
      h += `<p class="x-head">${partial ? "Tous les Pokémon saisis sont dans des groupes confirmés." : "Grille résolue : les 4 groupes sont confirmés."}</p>`;
      done(); showMessage(h + bannedList(), false); setOpen(false); return;
    }
    const used = new Set(locked.flatMap(l => l.keys || []));
    const res = solveGrid(feats, famName, undefined, new Set([...used, ...overfullKeys()]), banned, !partial);
    if (!res.K) {
      if (n === 4 && banned.has(15)) h += `<p class="x-err">Les 4 Pokémon restants sont dans vos groupes écartés : rétablissez-le ou retirez un groupe confirmé.</p>`;
      else if (n === 4) h += `<p class="x-sub">${partial ? "Aucune règle connue en commun pour ces 4 Pokémon :" : "Dernier groupe, par élimination :"}</p>` + unknownCard([0, 1, 2, 3], remNames);
      else h += `<p class="x-err">Aucun groupe de 4 ne partage une règle connue parmi les ${n} Pokémon restants. Vérifiez les noms${locked.length ? " ou retirez un groupe confirmé" : ""}${banned.size ? " ou rétablissez un groupe écarté" : ""}.</p>`;
      done(); showMessage(h + bannedList(), false); setOpen(false); return;
    }
    const sols = res.solutions.slice().sort((a, b) => solCost(a) - solCost(b)), total = sols.length; // la plus vraisemblable d'abord
    const count = new Map();
    sols.forEach(s => s.forEach(g => { const c = count.get(g.mask); if (c) c.n++; else count.set(g.mask, { g, n: 1 }); }));
    const sure = [...count.values()].filter(c => c.n === total).map(c => c.g).sort((a, b) => a.members[0] - b.members[0]);
    const sureMasks = new Set(sure.map(g => g.mask));
    const restOf = gs => { const m = gs.reduce((s, g) => s | g.mask, 0), r = []; for (let i = 0; i < n; i++) if (!(m & (1 << i))) r.push(i); return r; };

    h += `<p class="x-head">${res.K} groupe${res.K > 1 ? "s" : ""} identifié${res.K > 1 ? "s" : ""} sur ${left} · ${total}${res.capped ? "+" : ""} possibilité${total > 1 ? "s" : ""}</p>`;
    if (sure.length) {
      h += `<p class="x-sub">${total > 1 ? "Groupes sûrs (présents dans toutes les possibilités)" : "Groupes trouvés"}</p>`;
      h += sure.map((g, i) => groupCard(g, COLORS[(locked.length + i) % 4], remNames)).join("");
    }
    if (total === 1) {
      const rest = restOf(sols[0]);
      if (rest.length) h += unknownCard(rest, remNames);
    } else {
      const rest = restOf(sure);
      h += `<p class="x-sub">Il reste ${rest.length} Pokémon à répartir : ${rest.map(i => esc(remNames[i])).join(", ")}. Possibilités, de la plus vraisemblable à la moins vraisemblable :</p>`;
      sols.slice(0, 6).forEach((s, k) => {
        const own = s.filter(g => !sureMasks.has(g.mask)), un = restOf(s);
        h += `<div class="x-opt"><p class="x-sub">Possibilité ${k + 1}</p>` +
          own.map((g, i) => groupCard(g, COLORS[(locked.length + sure.length + i) % 4], remNames)).join("") +
          (un.length ? unknownCard(un, remNames) : "") + `</div>`;
      });
      if (total > 6) h += `<p class="x-sub">… et ${total - 6}${res.capped ? " ou plus" : ""} autre(s) possibilité(s).</p>`;
    }
    if (partial && n % 4) h += `<p class="x-sub">Vous avez saisi ${n} Pokémon : ce n’est pas un multiple de 4, certains resteront hors groupe.</p>`;
    if (res.K < left) h += `<p class="x-sub">Les groupes « collection » et « autre règle » ne sont pas gérés : ils restent non identifiés.</p>`;
    $("xSummary").textContent = `${locked.length ? locked.length + " confirmé" + (locked.length > 1 ? "s · " : " · ") : ""}${res.K} groupe${res.K > 1 ? "s" : ""} sur ${left}`;
    showMessage(h + bannedList(), false);
    setOpen(false); // mobile : referme la saisie et affiche le résultat
  }

  function rejectGroup(members) { // members : indices dans la grille de 16
    if (!rejected.some(r => sameSet(r, members))) rejected.push(members.slice());
    picked = new Set();
    solve();
  }
  function lockGroup(members, labels, keys = []) { // members : indices dans la grille de 16
    locked.push({ members, labels, keys });
    rejected = rejected.filter(r => !sameSet(r, members));
    solve(); // recalcul avec les Pokémon restants
  }
  $("viewConnexions").addEventListener("click", e => {
    const lock = e.target.closest("[data-lock]"), un = e.target.closest("[data-unlock]"),
          pill = e.target.closest("[data-pill]"), cat = e.target.closest("[data-cat]"), edit = e.target.closest("[data-edit]"),
          ban = e.target.closest("[data-ban]"), banPick = e.target.closest("[data-banpick]"), unban = e.target.closest("[data-unban]");
    if (!solvedMode && (lock || un || cat || ban || banPick || unban)) return; // résultat obsolète : il faut relancer « Résoudre »
    if (lock) {
      const g = registry[+lock.dataset.lock], k = lock.dataset.k, mem = g.members.map(i => lastRem[i]);
      if (k !== undefined) lockGroup(mem, [g.labels[+k]], [g.keys[+k]]); // règle choisie parmi plusieurs
      else lockGroup(mem, g.labels, g.keys || []);
    } else if (un) { locked.splice(+un.dataset.unlock, 1); solve(); }
    else if (ban) rejectGroup(registry[+ban.dataset.ban].members.map(i => lastRem[i]));
    else if (banPick) rejectGroup([...picked]);
    else if (unban) { rejected.splice(+unban.dataset.unban, 1); solve(); }
    else if (pill && !pill.disabled) {
      const i = +pill.dataset.pill;
      if (picked.has(i)) picked.delete(i); else if (picked.size < 4) picked.add(i);
      renderPills();
    } else if (cat) {
      const k = cat.dataset.cat;
      lockGroup([...picked], [k === "other" ? "Autre règle" : catLabel(k)], k === "other" ? [] : [k]);
    } else if (edit) backToInput();
  });

  function setOpen(open) {
    document.body.classList.toggle("x-open", open);
    $("xToggle").setAttribute("aria-expanded", open ? "true" : "false");
  }
  function clearResults() {
    $("xOut").innerHTML = '<p class="small">Pas encore résolu.</p>';
    document.querySelector(".x-result-panel").classList.add("empty");
    $("xSummary").textContent = "";
  }
  function resetAll() {
    inputs.forEach(inp => { inp.value = ""; });
    locked = []; rejected = []; solvedMode = false; picked = new Set(); refreshInfo(); clearResults(); renderPills(); setOpen(true);
  }
  $("xToggle").onclick = () => setOpen(!document.body.classList.contains("x-open"));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && solvedMode && document.body.dataset.view === "connexions" && !(e.target.closest && e.target.closest("input"))) backToInput();
  });
  // Liste collée : noms séparés par des espaces. Un nom à plusieurs mots (« Mime Jr. ») est reconnu en prenant
  // d'abord la suite de mots la plus longue qui correspond à un Pokémon.
  function splitNames(text) {
    const w = text.split(/[\s,;]+/).filter(Boolean), out = [];
    for (let i = 0; i < w.length;) {
      let n = Math.min(3, w.length - i);
      while (n > 1 && !speciesOf(w.slice(i, i + n).join(" "))) n--;
      out.push(w.slice(i, i + n).join(" ")); i += n;
    }
    return out;
  }
  function fillFromList() {
    const names = splitNames($("xPaste").value);
    if (!names.length) return;
    inputs.forEach((inp, i) => { const num = names[i] && speciesOf(names[i]); inp.value = names[i] ? (num ? baseName.get(num) : names[i]) : ""; });
    locked = []; rejected = []; $("xPaste").value = "";
    if (solvedMode) backToInput();
    refreshInfo(); updateLockNote();
    $("xGo").focus();
  }
  $("xPaste").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); fillFromList(); } });
  $("xPaste").addEventListener("change", fillFromList);
  $("xGo").onclick = solve;
  $("xReset").onclick = () => { resetAll(); $("xPaste").focus(); };

  clearResults();
  setOpen(true);
  return { reset: resetAll, solveGrid, featuresOf, speciesOf };
})();
