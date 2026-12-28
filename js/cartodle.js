// Vue Cartodle : filtres, liste des Pokémon, cartes, copie du nom et historique des tours.
"use strict";

const state = {
  ref: 511, lo: 1, hi: 1025, direction: "lower",
  selectedTypes: new Set(TCG), selectedStages: new Set(STAGES),
  showOthers: false, pokemon: [], loaded: false,
  illus: 0, illusOut: new Set(), // illustrateur juste (rang dans ILLUSTRATORS, à partir de 1) ou illustrateurs écartés
  found: 0 // n° du Pokémon confirmé avec « C'est le bon » (0 : pas encore trouvé)
};
// Les extensions du jeu mobile Pokémon Pocket ne font pas partie de Cartodle : ni listes, ni cartes.
const POCKET = EXT_SERIES.indexOf("Pokémon Pocket");
const inGame = i => EXTENSIONS[i][1] !== POCKET;
const EXT_GAME = EXTENSIONS.map((_, i) => i).filter(inGame);
const EXT_FIRST = EXT_GAME[0], EXT_LAST = EXT_GAME[EXT_GAME.length - 1];
// Extension Min / Max en deux listes : l'année, puis les extensions de cette année.
// La valeur de la seconde liste reste l'index dans EXTENSIONS.
const EXT_YEARS = [...new Set(EXT_GAME.map(i => EXTENSIONS[i][2]))];
// Bornes des listes (index dans EXTENSIONS), resserrées à chaque tour validé.
let extLo = EXT_FIRST, extHi = EXT_LAST;
// Extensions proposées pour l'année y, dans les bornes.
const ofYear = y => EXT_GAME.filter(i => EXTENSIONS[i][2] === y && i >= extLo && i <= extHi);
const firstOfYear = y => ofYear(y)[0];
const lastOfYear = y => ofYear(y).pop();
// Choisit l'extension k : cale l'année et ne propose que les extensions de cette année, dans les bornes.
function setExt(id, k) {
  const sel = $(id), year = EXTENSIONS[k][2];
  $(id + "Year").value = year;
  sel.innerHTML = "";
  ofYear(year).forEach(i => sel.add(new Option(EXTENSIONS[i][0], i)));
  sel.value = k;
}
// Ne propose plus que les années et les extensions de lo à hi (à faire suivre de setExt).
function setExtBounds(lo, hi) {
  extLo = lo; extHi = hi;
  const years = EXT_YEARS.filter(y => y >= EXTENSIONS[lo][2] && y <= EXTENSIONS[hi][2]);
  ["extMin", "extMax"].forEach(id => {
    const sel = $(id + "Year");
    sel.innerHTML = "";
    years.forEach(y => sel.add(new Option(y, y)));
  });
}
function resetExt() {
  setExtBounds(EXT_FIRST, EXT_LAST);
  setExt("extMin", EXT_FIRST); setExt("extMax", EXT_LAST);
}
resetExt();
// PV (filtre actif) : de 30 à 380 par pas de 10.
const HP_FIRST = 30, HP_LAST = 380;
const CARDS = (() => {
  const v = {}; for (let i = 0; i < 64; i++) v[CARD_B64[i]] = i;
  const dec = (s, i, n) => { let x = 0; for (let k = 0; k < n; k++) x = x * 64 + v[s[i + k]]; return x; };
  return CARDS_RAW.map(s => { const a = []; for (let i = 0; i < s.length; i += 7) a.push(dec(s, i, 5), dec(s, i + 5, 2)); return a; });
})();
// Une carte décodée : { set (index dans EXTENSIONS), hp, types (masque), stage (0-11), tpl (modèle de nom) }.
function cardOf(key, tpl, rar) {
  const stage = key % 16, q = (key - stage) / 16, types = q % 2048, r = (q - types) / 2048, hp10 = r % 40;
  return { set: (r - hp10) / 40, hp: hp10 * 10, types, stage, tpl, rar };
}
// Nom d'illustrateur ramené à une clé : sans casse, accents, espaces ni ponctuation.
const illusKey = s => normName(s).replace(/[^a-z0-9]/g, "");
const illusId = name => ILLUSTRATORS.findIndex(n => illusKey(n) === illusKey(name)) + 1;
// Cartes de l'espèce dans les extensions lo..hi (index), l'intervalle de PV hpLo..hpHi, dont un des types est dans typeMask
// et dont le stade (classe 0 Base, 1 Niveau 1, 2 Niveau 2, 3 Autre) est dans stageMask. Moins de 30 PV compte comme 30, 380 et plus comme 380.
// Rareté (rarLo..rarHi, niveaux de RARITIES) : garde les cartes dont le niveau est dans l'intervalle. Les cartes hors échelle
// (Promo, Sans Rareté : niveau 0) s'affichent toujours.
function cardsOf(num, lo, hi, hpLo, hpHi, typeMask, stageMask, rarLo = 1, rarHi = 7) {
  const a = CARDS[num - 1], out = []; if (!a) return out;
  const bl = (hpLo - HP_FIRST) / 10, bh = (hpHi - HP_FIRST) / 10;
  for (let i = 0; i < a.length; i += 2) {
    const k = a[i], stage = k % 16, q = (k - stage) / 16, tm = q % 2048, r = (q - tm) / 2048, h = r % 40, e = (r - h) / 40;
    const b = Math.max(0, Math.min(35, h - 3));
    if (e >= lo && e <= hi && inGame(e) && b >= bl && b <= bh && (tm & typeMask) && (stageMask >> CARD_STAGE_CLASS[stage] & 1)) {
      const rar = CARD_B64.indexOf(CARD_RARITY[num - 1][i / 2]), tier = RARITY_TIER[rar];
      if (tier && (tier < rarLo || tier > rarHi)) continue;
      // Illustrateur : une carte sans illustrateur connu (0) reste toujours visible.
      const il = CARD_B64.indexOf(CARD_ILLUS[num - 1][i]) * 64 + CARD_B64.indexOf(CARD_ILLUS[num - 1][i + 1]);
      if (il && ((state.illus && il !== state.illus) || state.illusOut.has(il))) continue;
      out.push(cardOf(k, a[i + 1], rar));
    }
  }
  return out;
}
// Masque des types JCC cochés (même ordre que TCG).
const typeMaskNow = () => TCG.reduce((m, t, i) => state.selectedTypes.has(t) ? m | (1 << i) : m, 0);
// Masque des stades cochés (même ordre que STAGES).
const stageMaskNow = () => STAGES.reduce((m, s, i) => state.selectedStages.has(s) ? m | (1 << i) : m, 0);
// Logo « deux cartes penchées » (contour, couleur du texte courant) affiché à droite du nombre de cartes.
const CARDS_ICON = '<img class="cards-ico" width="13" height="13" alt="" src="data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%238d93a6%27%20stroke-width%3D%272%27%20stroke-linejoin%3D%27round%27%3E%3Cdefs%3E%3CclipPath%20id%3D%27c%27%3E%3Cpath%20clip-rule%3D%27evenodd%27%20d%3D%27M-5-5H30V30H-5Z%20M9.62%202.44L22.43%204.7L19.3%2022.43L6.5%2020.17Z%27%2F%3E%3C%2FclipPath%3E%3C%2Fdefs%3E%3Cg%20clip-path%3D%27url(%23c)%27%3E%3Cg%20transform%3D%27rotate(-14%2012%2012)%27%3E%3Crect%20x%3D%274%27%20y%3D%274%27%20width%3D%2711%27%20height%3D%2716%27%20rx%3D%272%27%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3Cg%20transform%3D%27rotate(10%2012%2012)%27%3E%3Crect%20x%3D%279%27%20y%3D%274%27%20width%3D%2711%27%20height%3D%2716%27%20rx%3D%272%27%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E">';
const cardsListNow = num => cardsOf(num, Number($("extMin").value), Number($("extMax").value),
  Number($("hpMin").value), Number($("hpMax").value), typeMaskNow(), stageMaskNow(),
  Number($("rarityMin").value), Number($("rarityMax").value));
const cardsNow = num => cardsListNow(num).length;
["hpMin", "hpMax"].forEach(id => {
  const sel = $(id);
  for (let v = HP_FIRST; v <= HP_LAST; v += 10) sel.add(new Option(v, v));
});
function resetHp() {
  $("hpMin").value = HP_FIRST; $("hpMax").value = HP_LAST;
}
resetHp();
$("hpMin").onchange = () => {
  if (Number($("hpMax").value) < Number($("hpMin").value))
    $("hpMax").value = $("hpMin").value;
  render();
};
$("hpMax").onchange = () => {
  if (Number($("hpMin").value) > Number($("hpMax").value))
    $("hpMin").value = $("hpMax").value;
  render();
};

// Raretés simplifiées (filtre Min / Max sur la liste des cartes).
const RARITIES = [
  { label: "● Commune",               bg: "#d9d9de" },
  { label: "◆ Peu commune",           bg: "#4ade80" },
  { label: "★ Rare",                  bg: "#38bdf8" },
  { label: "★ Rare Holo",             bg: "#c084fc" },
  { label: "★★ Double rare",          bg: "#c084fc" },
  { label: "★★ Double rare brillante", bg: "#fcd34d" },
  { label: "★★★ Ultra rares",         bg: "linear-gradient(90deg,#f9a8d4,#a5b4fc,#99f6e4,#fde68a)", stops: ["#f9a8d4", "#a5b4fc", "#99f6e4", "#fde68a"] }
];
function paintRarity(sel) {
  const r = RARITIES[Number(sel.value) - 1];
  sel.parentNode.style.backgroundImage = r.stops ? gradImg(r.stops) : solid(r.bg); // le fond est porté par le conteneur
  sel.style.fontWeight = "700"; sel.title = r.label;
}
["rarityMin", "rarityMax"].forEach(id => {
  const sel = $(id);
  RARITIES.forEach((r, i) => {
    const o = new Option(r.label, i + 1);
    o.style.background = r.bg.startsWith("#") ? r.bg : "#c4b5fd"; o.style.color = "#14161f";
    sel.add(o);
  });
  const w = document.createElement("div"); w.className = "rar-wrap";
  sel.parentNode.insertBefore(w, sel); w.appendChild(sel);
});
function resetRarity() {
  $("rarityMin").value = 1; $("rarityMax").value = RARITIES.length;
  paintRarity($("rarityMin")); paintRarity($("rarityMax"));
}
resetRarity();
// Garde-fou rareté : max >= min.
$("rarityMin").onchange = () => {
  if (Number($("rarityMax").value) < Number($("rarityMin").value))
    $("rarityMax").value = $("rarityMin").value;
  paintRarity($("rarityMin")); paintRarity($("rarityMax"));
  render();
};
$("rarityMax").onchange = () => {
  if (Number($("rarityMin").value) > Number($("rarityMax").value))
    $("rarityMin").value = $("rarityMax").value;
  paintRarity($("rarityMin")); paintRarity($("rarityMax"));
  render();
};
// Garde-fou : l'extension max reste toujours >= à l'extension min ; la liste se met à jour tout de suite.
// Changer l'année prend la première extension de l'année (Min) ou la dernière (Max).
$("extMinYear").onchange = () => {
  const y = Number($("extMinYear").value);
  setExt("extMin", firstOfYear(y));
  if (Number($("extMax").value) < Number($("extMin").value)) setExt("extMax", lastOfYear(y));
  render();
};
$("extMaxYear").onchange = () => {
  const y = Number($("extMaxYear").value);
  setExt("extMax", lastOfYear(y));
  if (Number($("extMin").value) > Number($("extMax").value)) setExt("extMin", firstOfYear(y));
  render();
};
$("extMin").onchange = () => {
  const k = Number($("extMin").value);
  if (Number($("extMax").value) < k) setExt("extMax", k);
  render();
};
$("extMax").onchange = () => {
  const k = Number($("extMax").value);
  if (Number($("extMin").value) > k) setExt("extMin", k);
  render();
};
function matches(p) {
  return p.num >= state.lo && p.num <= state.hi &&
    cardsNow(p.num) > 0; // au moins une carte d'un type et d'un stade cochés, dans les extensions ET dans l'intervalle de PV choisis
}

function renderTypeFilter() {
  const paste = $("tryPaste"); // reste dans la grille, après les types
  $("typeFilters").querySelectorAll(".type-chip").forEach(b => b.remove());
  TCG.forEach(t => {
    const b = document.createElement("button");
    b.className = "type-chip" + (state.selectedTypes.has(t) ? " active" : "");
    const bg = TCG_COLORS[t], fg = textOn(bg);
    const k = ink(fg);
    b.style.backgroundImage = solid(bg); b.style.setProperty("--tf", k.color); b.style.setProperty("--ts", k.shadow);
    b.textContent = t;
    b.setAttribute("aria-pressed", state.selectedTypes.has(t) ? "true" : "false");
    b.onclick = () => {
      if (state.selectedTypes.has(t)) state.selectedTypes.delete(t);
      else state.selectedTypes.add(t);
      renderTypeFilter(); render();
    };
    $("typeFilters").insertBefore(b, paste);
  });
}

function renderStageFilter() {
  $("stageFilters").innerHTML = "";
  STAGES.forEach(s => {
    const b = document.createElement("button");
    b.className = "stage-chip" + (state.selectedStages.has(s) ? " active" : "");
    b.textContent = s;
    b.setAttribute("aria-pressed", state.selectedStages.has(s) ? "true" : "false");
    b.onclick = () => {
      if (state.selectedStages.has(s)) state.selectedStages.delete(s);
      else state.selectedStages.add(s);
      renderStageFilter(); render();
    };
    $("stageFilters").appendChild(b);
  });
}

function badgeFor(gameType) {
  const fr = TYPE_FR[gameType] || gameType;
  const bg = GAME_COLORS[gameType] || "#888888", fg = textOn(bg);
  const span = document.createElement("span");
  span.className = "type-badge";
  span.style.backgroundImage = solid(bg); span.style.backgroundSize = "100% 100%"; span.style.color = ink(fg).color; span.style.textShadow = ink(fg).shadow;
  span.textContent = fr;
  span.title = "Type des jeux : " + fr;
  return span;
}

function appendTypes(container, p) {
  if (!p.gameTypes.length) {
    const a = document.createElement("span");
    a.className = "type-badge"; a.style.backgroundImage = solid("#eeeeee"); a.style.backgroundSize = "100% 100%";
    a.style.color = "transparent"; a.style.textShadow = "0 0 0 #555555";
    a.textContent = "—"; container.appendChild(a); return;
  }
  p.gameTypes.forEach(t => container.appendChild(badgeFor(t)));
}

function render() {
  $("refNumber").textContent = String(state.ref).padStart(3, "0");
  $("interval").textContent = "N° " + state.lo + " – " + state.hi;
  const refP = state.pokemon.find(p => p.num === state.ref), refName = refP ? refP.name : "";
  $("filtersSummary").textContent =
    refName;
  if (refP) {
    // Fond = couleur du type ; double type = deux moitiés (gauche / droite), image SVG pour résister au mode nuit.
    const cs = refP.gameTypes.map(t => GAME_COLORS[t] || "#888888"), a = cs[0], b = cs[1] || cs[0];
    const mix = h => [h.slice(1, 3), h.slice(3, 5), h.slice(5, 7)].map(x => parseInt(x, 16));
    const m = mix(a).map((v, i) => Math.round((v + mix(b)[i]) / 2));
    const fg = textOn("#" + m.map(v => v.toString(16).padStart(2, "0")).join(""));
    const tg = $("filtersToggle"), sm = $("filtersSummary");
    tg.style.backgroundImage = cs.length > 1
      ? "url(data:image/svg+xml," + _enc("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 1' preserveAspectRatio='none'><rect width='1' height='1' fill='" + a + "'/><rect x='1' width='1' height='1' fill='" + b + "'/></svg>") + ")"
      : solid(a);
    tg.style.backgroundSize = "100% 100%"; tg.style.backgroundRepeat = "no-repeat";
    // Flèche en image : le mode nuit de Brave recolore un SVG intégré, pas une <img>.
    $("filtersArrow").src = "data:image/svg+xml," + _enc("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='" + fg + "' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='M6 9l6 6 6-6'/></svg>");
    tg.style.color = fg; tg.style.borderColor = fg === "#ffffff" ? "rgba(255,255,255,.35)" : "rgba(0,0,0,.3)";
    const k = ink(fg); sm.style.color = k.color; sm.style.textShadow = k.shadow;
  }
  $("illusLine").hidden = !state.illus && !state.illusOut.size;
  $("illusText").textContent = state.illus ? "Illustrateur : " + ILLUSTRATORS[state.illus - 1]
    : "Illustrateurs écartés : " + state.illusOut.size;
  $("illusText").title = [...state.illusOut].map(i => ILLUSTRATORS[i - 1]).join(", ");
  const rows = $("rows"); rows.innerHTML = "";
  if (!state.loaded) {
    $("count").textContent = "Chargement…";
    return;
  }

  // Pokémon confirmé : seules ses lignes restent, cartes dépliées ; « Valider le tour » est inactif.
  $("foundBtn").classList.toggle("selected", !!state.found);
  $("foundBtn").setAttribute("aria-pressed", state.found ? "true" : "false");
  $("validateBtn").disabled = !!state.found; updateUndo();
  $("results").classList.toggle("found", !!state.found); // cartes sur toute la hauteur
  const candidates = state.pokemon.filter(p => p.num >= state.lo && p.num <= state.hi);
  const matching = candidates.filter(matches);
  const visible = state.found ? state.pokemon.filter(p => p.num === state.found) : state.showOthers ? candidates : matching;
  $("count").textContent = state.found
    ? visible.reduce((n, p) => n + cardsNow(p.num), 0) + " carte(s)"
    : matching.length + " résultat(s) · " + visible.length + " affiché(s)";

  visible.sort((a, b) => a.num - b.num || a.displayName.localeCompare(b.displayName, "fr"));
  const rowEls = [];
  visible.forEach((p, i) => {
    const row = document.createElement("div");
    row.className = "pokemon-row";
    if (!matches(p)) row.classList.add("outside");
    if (p.num === state.ref) row.classList.add("reference");
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    row.setAttribute("aria-label", p.displayName + ", numéro " + p.num);
    const n = document.createElement("span"); n.className = "dexnum";
    n.textContent = String(p.num).padStart(3, "0");
    const name = document.createElement("span"); name.className = "pokemon-name";
    name.textContent = p.displayName; name.title = p.displayName;
    const types = document.createElement("span"); types.className = "pokemon-types";
    appendTypes(types, p);
    const nCards = cardsNow(p.num);
    const cards = document.createElement(nCards ? "button" : "span"); cards.className = "pokemon-cards";
    cards.innerHTML = `<span>${nCards}</span>${CARDS_ICON}`;
    if (nCards) {
      cards.type = "button";
      cards.title = "Voir les cartes";
      cards.setAttribute("aria-expanded", expanded.has(p.id) ? "true" : "false");
      cards.onclick = e => {
        e.stopPropagation(); // ne sélectionne pas la ligne
        const open = !expanded.has(p.id);
        if (open) expanded.add(p.id); else expanded.delete(p.id);
        cards.setAttribute("aria-expanded", open ? "true" : "false");
        row.classList.toggle("open", open);
        const next = row.nextElementSibling;
        if (next && next.classList.contains("card-sub")) next.remove();
        if (open) row.after(buildCardSub(p));
      };
      cards.onkeydown = e => e.stopPropagation(); // Entrée / Espace : ouvrent la sous-liste, pas la ligne
    }
    const stage = document.createElement("span"); stage.className = "pokemon-stage";
    stage.textContent = p.stage;
    row.append(n, name, types, cards, stage);
    const choose = () => {
      // Garde la liste où elle est (pas de recentrage sur le candidat médian après un clic).
      const box = $("results"), top = box.scrollTop;
      state.ref = p.num;
      copyName(p.displayName);
      keepScroll = true; startCenter = false;
      render();
      keepScroll = false;
      box.scrollTop = top;
    };
    row.onclick = choose;
    row.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } };
    rows.appendChild(row);
    rowEls.push(row);
    if (nCards && expanded.has(p.id)) { row.classList.add("open"); rows.appendChild(buildCardSub(p)); }
  });

  // Centrer le candidat médian dans la zone de résultats.
  if (state.found) { if (!keepScroll) $("results").scrollTop = 0; }
  else if (!keepScroll && (startCenter || (!state.showOthers && matching.length))) {
    // À l'arrivée et à la réinitialisation : le n° de départ (511) au centre ; ensuite : le candidat médian.
    let index = startCenter ? visible.findIndex(p => p.num === state.ref) : -1;
    if (index < 0 && !state.showOthers && matching.length) {
      const median = matching[Math.floor(matching.length / 2)];
      index = visible.findIndex(p => p.id === median.id);
    }
    const target = rowEls[index];
    if (target) {
      const center = () => {
        const box = $("results");
        if (!box.clientHeight || !target.isConnected) return; // listing masqué
        const headerH = box.querySelector(".dex-header").offsetHeight;
        const mid = (box.clientHeight + headerH) / 2;
        box.scrollTop = Math.max(0, target.offsetTop + target.offsetHeight / 2 - mid);
      };
      // Plusieurs passes : sur mobile la mise en page (affichage du listing,
      // barre d'adresse) peut ne pas être stabilisée au premier rendu.
      const token = ++centerToken;
      requestAnimationFrame(() => {
        center();
        requestAnimationFrame(center);
        setTimeout(() => { if (token === centerToken) center(); }, 120);
      });
    }
  }
}
let centerToken = 0, keepScroll = false, startCenter = true;
// Lignes dont la sous-liste des cartes est dépliée (par id de ligne).
const expanded = new Set();
const frBaseName = new Map();
function frNameOf(num) {
  if (!frBaseName.size) state.pokemon.forEach(p => { if (!frBaseName.has(p.num)) frBaseName.set(p.num, p.displayName); });
  return frBaseName.get(num) || "";
}
function tcgBadge(t) {
  const bg = TCG_COLORS[t], fg = textOn(bg);
  return `<span class="type-badge" style="${bgStyle(bg)};${inkStyle(fg)}">${t}</span>`;
}
// Sous-liste : les cartes de l'espèce qui passent les filtres actuels (nom, type, PV, extension ; stade s'il diffère de celui du Pokémon).
function buildCardSub(p) {
  const list = cardsListNow(p.num), base = frNameOf(p.num), normal = STAGES.indexOf(p.stage);
  const div = document.createElement("div");
  div.className = "card-sub";
  div.innerHTML = '<div class="cs-row cs-head"><span>Nom</span><span>Type</span><span>PV</span><span class="cs-rar-h">Rar.</span><span>Extension</span></div>' +
    list.map(c => {
      const name = CARD_TPL[c.tpl].replace("@", base);
      const tag = CARD_STAGE_CLASS[c.stage] !== normal ? `<em class="cs-stage">${CARD_STAGE_LABEL[c.stage]}</em>` : "";
      const types = TCG.filter((_, i) => c.types & (1 << i)).map(tcgBadge).join("");
      const ext = EXTENSIONS[c.set];
      return `<div class="cs-row cs-card" role="button" tabindex="0" title="Copier le nom et l’année" data-copy="${esc(base)} ${ext[2]}"><span class="cs-name"><span class="cs-n" title="${esc(name)}">${esc(name)}</span>${tag}</span><span class="cs-types">${types}</span><span class="cs-hp">${c.hp}</span><span class="cs-rar" title="${esc(RARITY_NAMES[c.rar])}" role="img" aria-label="${esc(RARITY_NAMES[c.rar])}">${rarityIcon(RARITY_TIER[c.rar])}</span><span class="cs-ext" title="${ext[2]} - ${esc(ext[0])}">${ext[2]} - ${esc(ext[0])}</span></div>`;
    }).join("");
  // Toucher une carte copie « nom année » ; le symbole de rareté garde son propre toucher.
  const copyRow = e => {
    const row = e.target.closest(".cs-card");
    if (!row || e.target.closest(".cs-rar")) return false;
    copyName(row.dataset.copy);
    return true;
  };
  div.onclick = copyRow;
  div.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && copyRow(e)) e.preventDefault(); };
  return div;
}

// Symbole de rareté d'une carte : même forme et même couleur que le filtre de rareté, en image SVG.
const _rarCache = [];
function rarityIcon(tier) {
  if (_rarCache[tier]) return _rarCache[tier];
  const star = x => "<path transform='translate(" + x + " 0)' d='M5 0l1.35 3.3 3.55.27-2.72 2.3.85 3.46L5 7.45 1.97 9.33l.85-3.46L.1 3.57l3.55-.27z'/>";
  const count = [1, 1, 1, 1, 1, 2, 2, 3][tier];
  const color = ["#8d93a6", "#d9d9de", "#4ade80", "#38bdf8", "#c084fc", "#c084fc", "#fcd34d", "url(#g)"][tier];
  let shape;
  if (tier === 0) shape = "<path fill='none' stroke='" + color + "' stroke-width='1.8' d='M2.5 10V1h3a2.6 2.6 0 010 5.2h-3'/>";
  else if (tier === 1) shape = "<circle cx='5' cy='5' r='3.8'/>";
  else if (tier === 2) shape = "<path d='M5 .3L9.2 5 5 9.7.8 5z'/>";
  else shape = Array.from({ length: count }, (_, i) => star(i * 9)).join("");
  const w = 10 + (count - 1) * 9;
  const grad = tier === 7 ? "<defs><linearGradient id='g' gradientUnits='userSpaceOnUse' x1='0' x2='" + w + "' y1='0' y2='0'><stop offset='0' stop-color='#f9a8d4'/><stop offset='.33' stop-color='#a5b4fc'/><stop offset='.66' stop-color='#99f6e4'/><stop offset='1' stop-color='#fde68a'/></linearGradient></defs>" : "";
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='10' viewBox='0 0 " + w + " 10'>" + grad + "<g fill='" + color + "'>" + shape + "</g></svg>";
  return _rarCache[tier] = '<img alt="" width="' + w + '" height="10" src="data:image/svg+xml,' + _enc(svg) + '">';
}
// Toucher un symbole affiche le nom exact de la rareté (pas de survol sur téléphone).
document.addEventListener("click", e => {
  const hit = e.target.closest(".cs-rar");
  document.querySelectorAll(".cs-rar.show").forEach(el => { if (el !== hit) el.classList.remove("show"); });
  if (hit) hit.classList.toggle("show");
});

// Copie dans le presse-papier : à appeler pendant un toucher ou un clic (exigence d'iOS).
// execCommand d'abord : navigator.clipboard n'existe pas en HTTP (accès par l'adresse du réseau local).
function copyText(text) {
  const previous = document.activeElement;
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true; // évite l'ouverture du clavier
  area.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
  document.body.appendChild(area);
  area.focus({ preventScroll: true });
  area.select();
  area.setSelectionRange(0, text.length);
  let done = false;
  try { done = document.execCommand("copy"); } catch (e) {}
  area.remove();
  if (previous && previous !== document.body && previous.isConnected) previous.focus({ preventScroll: true });
  if (done) return Promise.resolve(true);
  return navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false);
}
let toastTimer = 0;
function copyName(name) {
  copyText(name).then(ok => showToast(ok ? name + " copié" : "Copie impossible"));
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1400);
}

// Historique des tours : l'état (intervalle, n°, direction, filtres) tel qu'il était à chaque validation.
const turns = [];
const FILTER_SELECTS = ["extMin", "extMax", "hpMin", "hpMax", "rarityMin", "rarityMax"];
function snapshot() {
  return { ref: state.ref, lo: state.lo, hi: state.hi, direction: state.direction, showOthers: state.showOthers,
    illus: state.illus, illusOut: [...state.illusOut],
    types: [...state.selectedTypes], stages: [...state.selectedStages], extBounds: [extLo, extHi], selects: FILTER_SELECTS.map(id => $(id).value) };
}
function updateUndo() {
  $("undoBtn").disabled = !turns.length && !state.found;
}
function undoTurn() {
  if (state.found) { state.found = 0; startCenter = true; render(); return; } // annule d'abord « C'est le bon »
  const s = turns.pop();
  if (!s) return;
  state.ref = s.ref; state.lo = s.lo; state.hi = s.hi; state.direction = s.direction;
  state.showOthers = s.showOthers; $("showOthers").checked = s.showOthers;
  state.illus = s.illus; state.illusOut = new Set(s.illusOut);
  state.selectedTypes = new Set(s.types); state.selectedStages = new Set(s.stages);
  setExtBounds(...s.extBounds);
  FILTER_SELECTS.forEach((id, i) => {
    if (id === "extMin" || id === "extMax") setExt(id, Number(s.selects[i]));
    else $(id).value = s.selects[i];
  });
  paintRarity($("rarityMin")); paintRarity($("rarityMax"));
  $("lowerBtn").classList.toggle("selected", s.direction === "lower");
  $("higherBtn").classList.toggle("selected", s.direction === "higher");
  startCenter = true; // recentre le listing sur le n° rétabli
  updateUndo(); renderTypeFilter(); renderStageFilter(); render();
}

function validateTurn() {
  const n = state.ref;
  let lo = state.lo, hi = state.hi;
  if (state.direction === "lower") hi = Math.min(hi, n - 1);
  else lo = Math.max(lo, n + 1);
  if (lo > hi) {
    alert("Il n’y a plus de Pokémon dans cette direction.");
    return;
  }
  turns.push(snapshot()); updateUndo();
  // Les listes d'extensions se limitent à l'intervalle choisi pour ce tour.
  const kMin = Number($("extMin").value), kMax = Number($("extMax").value);
  setExtBounds(kMin, kMax);
  setExt("extMin", kMin); setExt("extMax", kMax);
  state.lo = lo; state.hi = hi;
  // Sélectionne automatiquement la ligne du milieu des résultats (comme un clic).
  const matching = state.pokemon.filter(matches)
    .sort((a, b) => a.num - b.num || a.displayName.localeCompare(b.displayName, "fr"));
  if (matching.length) {
    const chosen = matching[Math.floor(matching.length / 2)];
    state.ref = chosen.num;
    copyName(chosen.displayName);
  }
  setFiltersOpen(false); // mobile : referme les filtres et affiche le listing
  render();
}

// Import d'un essai copié sur le jeu : il règle les filtres (sans valider le tour). Deux formats :
// le code HTML (complet, avec les couleurs) ou le texte seul (moins détaillé, voir parseTryText).
// Une case verte (#4ade80) est juste, une case au fond neutre (bg-panel-2) est fausse, une case orange
// (≈) est « presque » juste : même série d'extensions, un type en commun, PV à 20 près, même niveau
// de rareté. La flèche « (plus) » ou « (moins) » resserre encore. L'illustrateur vert ou faux filtre aussi les cartes.
function parseTryHtml(text) {
  const doc = new DOMParser().parseFromString(text, "text/html"), out = {};
  doc.querySelectorAll("[title]").forEach(el => {
    const m = el.title.match(/^(Pokémon|Type|Stade|PV|Rareté|Extension|Illustrateur) : ([^·]+)/);
    if (!m) return;
    const arrow = (el.querySelector(".sr-only")?.textContent || "").match(/plus|moins/);
    out[m[1]] = { value: m[2].trim(), dir: arrow ? arrow[0] : "", ok: el.classList.contains("bg-[#4ade80]"), close: el.classList.contains("bg-[#fbbf24]"), wrong: el.classList.contains("bg-panel-2"), text: el.textContent };
  });
  return out;
}
// Texte seul : un intitulé par case, puis sa valeur, avec « ≈ » et « (plus) » ou « (moins) » éventuels.
// Les couleurs sont perdues. N°, PV, rareté, extension : sans flèche ni ≈, la valeur est juste. Type et
// stade, illustrateur : sans ≈, on ne sait pas s'ils sont justes ou faux, on n'en tire rien.
const TRY_LABELS = ["Pokémon", "Type", "Stade", "PV", "Rareté", "Extension", "Illustrateur"];
function parseTryText(text) {
  const blocks = {}, out = {};
  let lines = null;
  text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => {
    // Safari (iOS) copie les intitulés en majuscules, comme ils sont affichés.
    const word = normName(l.replace("≈", "")), label = TRY_LABELS.find(n => normName(n) === word);
    if (label) { lines = blocks[label] = l.includes("≈") ? ["≈"] : []; }
    else lines?.push(l);
  });
  Object.entries(blocks).forEach(([key, list]) => {
    const all = list.join("\n"), dir = all.match(/\((plus|moins)\)/)?.[1] || "", close = all.includes("≈");
    const values = list.filter(l => !/^(≈|\((plus|moins)\))$/.test(l));
    const known = !["Type", "Stade", "Illustrateur"].includes(key) && !close;
    out[key] = { value: (key === "Type" ? values.join(",") : values[0]) || "", dir, close, ok: known && !dir, wrong: known && !!dir, text: all };
  });
  return out;
}
const parseTry = text => /<[a-z]+[\s>]/i.test(text) ? parseTryHtml(text) : parseTryText(text);
// Resserre [lo, hi] d'après un indice sur la valeur v (les valeurs sont espacées de step).
// near : la plage [min, max] des valeurs « presque » justes.
function narrow(lo, hi, hint, v, step = 1, near = [lo, hi]) {
  if (hint.ok) return [Math.max(lo, v), Math.min(hi, v)];
  if (hint.close) [lo, hi] = [Math.max(lo, near[0]), Math.min(hi, near[1])];
  if (hint.dir === "plus") return [Math.max(lo, v + step), hi];
  if (hint.dir === "moins") return [lo, Math.min(hi, v - step)];
  return [lo, hi];
}
// Applique l'essai aux filtres. Renvoie un message d'erreur, ou "" si tout est appliqué.
function importTry(text) {
  const t = parseTry(text), num = Number(t.Pokémon?.text.match(/n°\s*(\d+)/)?.[1]);
  if (!state.pokemon.some(p => p.num === num)) return "Essai non reconnu";
  let hp = [Number($("hpMin").value), Number($("hpMax").value)];
  let rar = [Number($("rarityMin").value), Number($("rarityMax").value)];
  let ext = [Number($("extMin").value), Number($("extMax").value)];
  if (t.PV) hp = narrow(...hp, t.PV, Number(t.PV.value), 10, [Number(t.PV.value) - 20, Number(t.PV.value) + 20]);
  if (t["Rareté"]) {
    const tier = RARITY_TIER[RARITY_NAMES.findIndex(n => normName(n) === normName(t["Rareté"].value))];
    // Commune (1) et Peu commune (2) sont sûres (presque : même niveau). Au-dessus, les raretés du jeu
    // sont trop ambiguës : on retient seulement Min = Rare (3), sauf si la cible est plus courante.
    // Promo (niveau 0) est hors échelle : rien à en tirer.
    const hint = t["Rareté"];
    if (tier === 1 || tier === 2) rar = narrow(...rar, { ...hint, ok: hint.ok || hint.close }, tier);
    else if (tier > 2 && (hint.ok || hint.close || hint.dir === "plus") && hint.dir !== "moins") rar = [Math.max(rar[0], 3), rar[1]];
  }
  if (t.Extension) {
    // La flèche porte sur la date de sortie : EXTENSIONS est rangé dans cet ordre.
    const k = EXTENSIONS.findIndex(e => normName(e[0]) === normName(t.Extension.value));
    if (k >= 0) {
      const serie = EXTENSIONS.map((e, i) => e[1] === EXTENSIONS[k][1] ? i : -1).filter(i => i >= 0);
      ext = narrow(...ext, t.Extension, k, 1, [serie[0], serie[serie.length - 1]]);
    }
  }
  // Type et stade : juste, on ne garde que lui ; faux, on le décoche. Type « presque » : un des types proposés.
  const sift = (set, hint, names) => {
    if (!hint || !(hint.ok || hint.wrong)) return set;
    const found = names.filter(Boolean);
    return new Set([...set].filter(x => found.includes(x) === hint.ok));
  };
  const types = sift(state.selectedTypes, t.Type && { ...t.Type, ok: t.Type.ok || t.Type.close },
    (t.Type?.value || "").split(/[,\/]/).map(v => TCG.find(n => normName(n) === normName(v))));
  const stage = normName(t.Stade?.value);
  const stages = sift(state.selectedStages, t.Stade,
    [STAGES.find(s => normName(s) === stage.replace(/^de /, "")) || "Autre"]);
  // Illustrateur : juste, on ne garde que ses cartes ; faux, on les écarte. Nom inconnu : rien à en tirer.
  let illus = state.illus;
  const illusOut = new Set(state.illusOut), artist = t.Illustrateur && illusId(t.Illustrateur.value);
  if (artist && t.Illustrateur.ok) {
    if ((illus && illus !== artist) || illusOut.has(artist)) return "Essai incompatible avec les filtres";
    illus = artist;
  } else if (artist && t.Illustrateur.wrong) {
    if (illus === artist) return "Essai incompatible avec les filtres";
    illusOut.add(artist);
  }
  // Une borne tombée sur une extension Pocket passe à la suivante (Min) ou à la précédente (Max).
  ext = [EXT_GAME.find(i => i >= ext[0]), EXT_GAME.filter(i => i <= ext[1]).pop()];
  if (hp[0] > hp[1] || rar[0] > rar[1] || ext[0] > ext[1] || !types.size || !stages.size)
    return "Essai incompatible avec les filtres";

  state.ref = num;
  if (t.Pokémon.dir) state.direction = t.Pokémon.dir === "plus" ? "higher" : "lower";
  if (t.Pokémon.ok) { state.found = num; state.pokemon.forEach(p => { if (p.num === num) expanded.add(p.id); }); }
  $("lowerBtn").classList.toggle("selected", state.direction === "lower");
  $("higherBtn").classList.toggle("selected", state.direction === "higher");
  state.selectedTypes = types; state.selectedStages = stages;
  state.illus = illus; state.illusOut = illusOut;
  [$("hpMin").value, $("hpMax").value] = hp;
  [$("rarityMin").value, $("rarityMax").value] = rar;
  paintRarity($("rarityMin")); paintRarity($("rarityMax"));
  setExt("extMin", ext[0]); setExt("extMax", ext[1]);
  startCenter = true; // centre le listing sur le Pokémon de l'essai
  renderTypeFilter(); renderStageFilter(); render();
  return "";
}
function submitTry(text) {
  const error = importTry(text);
  $("tryPaste").value = "";
  if (error) showToast(error);
  else $("validateBtn").focus({ preventScroll: true });
}
$("tryPaste").addEventListener("paste", e => { e.preventDefault(); submitTry(e.clipboardData.getData("text")); });
$("tryPaste").addEventListener("keydown", e => { if (e.key === "Enter") submitTry($("tryPaste").value); });

// Mobile : section des filtres enroulable / déroulable (sans effet sur desktop).
function setFiltersOpen(open) {
  document.body.classList.toggle("filters-open", open);
  $("filtersToggle").setAttribute("aria-expanded", open ? "true" : "false");
}
$("filtersToggle").onclick = () => {
  setFiltersOpen(!document.body.classList.contains("filters-open"));
  render(); // recentre le listing une fois visible
};
setFiltersOpen(true);

function reset() {
  startCenter = true;
  turns.length = 0; updateUndo();
  state.ref = 511; state.lo = 1; state.hi = 1025; state.direction = "lower"; state.found = 0;
  state.selectedTypes = new Set(TCG); state.selectedStages = new Set(STAGES);
  state.showOthers = false;
  $("showOthers").checked = false;
  state.illus = 0; state.illusOut = new Set();
  $("tryPaste").value = "";
  resetRarity(); resetHp();
  resetExt();
  $("lowerBtn").classList.add("selected");
  $("higherBtn").classList.remove("selected");
  renderTypeFilter(); renderStageFilter(); render();
}

$("lowerBtn").onclick = () => {
  state.direction = "lower";
  $("lowerBtn").classList.add("selected");
  $("higherBtn").classList.remove("selected");
};
$("higherBtn").onclick = () => {
  state.direction = "higher";
  $("higherBtn").classList.add("selected");
  $("lowerBtn").classList.remove("selected");
};
$("validateBtn").onclick = validateTurn;
$("illusClear").onclick = () => { state.illus = 0; state.illusOut = new Set(); render(); };
// « C'est le bon » : ne garde que le Pokémon sélectionné et déplie ses cartes ; un second appui rétablit la liste.
$("foundBtn").onclick = () => {
  state.found = state.found ? 0 : state.ref;
  if (state.found) state.pokemon.forEach(p => { if (p.num === state.found) expanded.add(p.id); });
  else startCenter = true; // recentre la liste sur le n° sélectionné
  render();
};
$("undoBtn").onclick = undoTurn;
$("resetBtn").onclick = reset;
// Toute action sur les filtres met fin au centrage sur le n° de départ (sauf l'ouverture / fermeture du panneau).
document.querySelector("aside").addEventListener("click", e => { if (!e.target.closest("#filtersToggle")) startCenter = false; }, true);
document.querySelector("aside").addEventListener("change", () => { startCenter = false; }, true);
$("allTypes").onclick = () => { state.selectedTypes = new Set(TCG); renderTypeFilter(); render(); };
$("noneTypes").onclick = () => { state.selectedTypes.clear(); renderTypeFilter(); render(); };
$("showOthers").onchange = e => { state.showOthers = e.target.checked; render(); };
function loadPokedex() {
  state.pokemon = POKEDEX.map((r, i) => ({
    id: "p" + i, num: r[0], name: r[1], displayName: r[1],
    gameTypes: r[2], stage: STAGES[r[3]]
  }));
  state.pokemon.sort((a, b) => a.num - b.num || a.displayName.localeCompare(b.displayName, "fr"));
  state.loaded = true;
  render();
}
