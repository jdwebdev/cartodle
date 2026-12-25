// Vue Voisins.
"use strict";

const Voisins = (() => {
  const VTYPES = [
    ["normal", "Normal"], ["fire", "Feu"], ["water", "Eau"], ["grass", "Plante"], ["electric", "Électrik"],
    ["ice", "Glace"], ["fighting", "Combat"], ["poison", "Poison"], ["ground", "Sol"], ["flying", "Vol"],
    ["psychic", "Psy"], ["bug", "Insecte"], ["rock", "Roche"], ["ghost", "Spectre"], ["dragon", "Dragon"],
    ["dark", "Ténèbres"], ["steel", "Acier"], ["fairy", "Fée"]
  ];
  const LABEL = Object.fromEntries(VTYPES);

  const genOf = n => n <= 151 ? 1 : n <= 251 ? 2 : n <= 386 ? 3 : n <= 493 ? 4 : n <= 649 ? 5 : n <= 721 ? 6 : n <= 809 ? 7 : n <= 905 ? 8 : 9;

  // Index des noms (1082 entrées : espèces + formes régionales).
  const byName = new Map();
  const baseName = new Map();
  POKEDEX.forEach(r => {
    byName.set(normName(r[1]), r);
    if (!baseName.has(r[0]) || r[1].length < baseName.get(r[0]).length) baseName.set(r[0], r[1]);
  });
  const names = [...byName.keys()];
  const prefixOfOther = new Set(names.filter(n => names.some(m => m !== n && m.startsWith(n))));

  const rowsEl = $("vRows");
  const genOpts = '<option value="">—</option>' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(g => `<option>${g}</option>`).join("");

  for (let i = 0; i < 9; i++) {
    rowsEl.insertAdjacentHTML("beforeend", `<div class="v-row">
      <input class="v-in" data-f="name" placeholder="Carte ${i+1}" autocomplete="off" spellcheck="false" autocorrect="off" autocapitalize="off" aria-label="Nom de la carte ${i+1}">
      <div class="v-types"></div>
      <span class="v-lab" aria-hidden="true">Gén.</span>
      <select class="v-in" data-f="gen" aria-label="Génération">${genOpts}</select>
      <span class="v-lab" aria-hidden="true">Lignée</span>
      <input class="v-in" data-f="lin" placeholder="Lignée" autocomplete="off" spellcheck="false" autocorrect="off" autocapitalize="off" aria-label="Lignée">
      <span class="v-deg">–</span></div>`);
  }
  $("vNames").innerHTML = POKEDEX.map(r => `<option value="${esc(r[1])}"></option>`).join("");

  // ----- Sélecteur de types : emplacements + palette (desktop), pastilles + bouton (mobile) -----
  const rowTypes = Array.from({ length: 9 }, () => [null, null]);
  let picker = null; // { row, slot } quand une palette est ouverte
  const mq = window.matchMedia("(max-width:760px)");

  function pill(id, cls, label) {
    const bg = GAME_COLORS[id] || "#888", fg = textOn(bg);
    const b = document.createElement("button");
    b.type = "button"; b.className = "v-pill " + (cls || "");
    b.style.backgroundImage = solid(bg); b.style.backgroundSize = "100% 100%";
    b.style.color = ink(fg).color; b.style.textShadow = ink(fg).shadow; b.textContent = LABEL[id] || id;
    if (label) b.setAttribute("aria-label", label);
    return b;
  }
  function xBtn(i, s) {
    const x = document.createElement("button");
    x.type = "button"; x.className = "v-x"; x.textContent = "×";
    x.setAttribute("aria-label", "Retirer " + LABEL[rowTypes[i][s]]);
    x.onclick = e => { e.stopPropagation(); rowTypes[i][s] = null; if (picker && picker.row === i) picker = null; renderTypes(i); updateDeg(); };
    return x;
  }
  function togglePicker(i, s) {
    const prev = picker;
    picker = prev && prev.row === i && prev.slot === s ? null : { row: i, slot: s };
    if (prev && prev.row !== i) renderTypes(prev.row);
    renderTypes(i);
  }
  function choose(i, s, id) {
    const o = 1 - s;
    if (rowTypes[i][o] === id) rowTypes[i][o] = null; // un même type ne peut pas occuper les deux emplacements
    rowTypes[i][s] = id; picker = null;
    renderTypes(i); updateDeg();
  }
  function renderTypes(i) {
    const box = rowsEl.children[i].querySelector(".v-types");
    box.innerHTML = "";
    const slots = rowTypes[i], mobile = mq.matches, open = picker && picker.row === i;
    if (!mobile) { // B : deux emplacements
      [0, 1].forEach(s => {
        const el = document.createElement("div");
        el.className = "v-slot" + (slots[s] ? " filled" : "") + (open && picker.slot === s ? " active" : "");
        if (slots[s]) {
          const p = pill(slots[s], "on", "Changer le type " + (s + 1));
          p.onclick = () => togglePicker(i, s);
          el.append(p, xBtn(i, s));
        } else {
          const b = document.createElement("button");
          b.type = "button"; b.className = "v-slot-empty"; b.textContent = "+ Type " + (s + 1);
          b.onclick = () => togglePicker(i, s);
          el.appendChild(b);
        }
        box.appendChild(el);
      });
    } else { // C : pastilles + bouton d'ajout
      slots.forEach((id, s) => {
        if (!id) return;
        const el = document.createElement("div"); el.className = "v-slot filled";
        const p = pill(id, "on", "Changer le type"); p.onclick = () => togglePicker(i, s);
        el.append(p, xBtn(i, s)); box.appendChild(el);
      });
      const free = slots.findIndex(v => !v);
      if (free >= 0) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "v-add"; b.textContent = "+ Type";
        b.onclick = () => togglePicker(i, free);
        box.appendChild(b);
      }
    }
    if (open) {
      const pal = document.createElement("div");
      pal.className = "v-palette" + (!mobile && i >= 6 ? " up" : "");
      VTYPES.forEach(([id]) => {
        if (mobile && slots.includes(id) && slots[picker.slot] !== id) return;
        pal.appendChild(pill(id, slots.includes(id) ? "on" : "", null)).onclick = () => choose(i, picker.slot, id);
      });
      box.appendChild(pal);
    }
  }
  document.addEventListener("click", e => {
    // composedPath : la cible a pu être retirée du DOM par un re-rendu pendant le clic
    const inside = e.composedPath().some(el => el.classList && el.classList.contains("v-types"));
    if (picker && !inside) { const r = picker.row; picker = null; renderTypes(r); }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && picker) { const r = picker.row; picker = null; renderTypes(r); }
  });
  mq.addEventListener("change", () => { picker = null; rowTypes.forEach((_, i) => renderTypes(i)); });

  const field = (row, f) => row.querySelector(`[data-f="${f}"]`);
  const setRow = (row, d) => {
    field(row, "name").value = d.name || "";
    const i = [...rowsEl.children].indexOf(row);
    rowTypes[i] = [d.types?.[0] || null, d.types?.[1] || null];
    if (picker && picker.row === i) picker = null;
    renderTypes(i);
    field(row, "gen").value = d.gen ? String(d.gen) : "";
    field(row, "lin").value = d.lin || "";
  };
  const fromEntry = r => ({
    name: r[1], types: r[2], gen: genOf(r[0]), lin: baseName.get(LINEAGE[r[0] - 1])
  });

  // Remplit une carte dès que le nom saisi correspond exactement à un Pokémon.
  function autofill(row, onInput) {
    const key = normName(field(row, "name").value);
    const r = byName.get(key);
    if (!r) return;
    if (onInput && prefixOfOther.has(key)) return; // ex. « Sabelette » : on attend la suite
    setRow(row, fromEntry(r));
    updateDeg();
  }
  rowsEl.addEventListener("input", e => {
    const row = e.target.closest(".v-row");
    if (e.target.dataset.f === "name") autofill(row, true);
    updateDeg();
  });
  rowsEl.addEventListener("change", e => {
    if (e.target.dataset.f === "name") autofill(e.target.closest(".v-row"), false);
    updateDeg();
  });

  function readCards() {
    return [...rowsEl.children].map((row, i) => {
      const g = f => field(row, f).value;
      const types = [...new Set(rowTypes[i].filter(Boolean))];
      return { name: g("name").trim() || `Carte ${i+1}`, types, gen: g("gen"),
               lin: normName(g("lin")), linRaw: g("lin").trim() };
    });
  }

  // Points communs entre deux cartes (liste lisible).
  function shared(a, b) {
    const r = [];
    a.types.forEach(t => { if (b.types.includes(t)) r.push(LABEL[t]); });
    if (a.gen && a.gen === b.gen) r.push("Gén. " + a.gen);
    if (a.lin && a.lin === b.lin) r.push("lignée " + a.linRaw);
    return r;
  }
  const cardsLinks = cards =>
    cards.map((a, i) => cards.reduce((n, b, j) => n + (i !== j && shared(a, b).length ? 1 : 0), 0));

  function updateDeg() {
    const cards = readCards(), deg = cardsLinks(cards);
    [...rowsEl.children].forEach((row, i) => {
      const el = row.querySelector(".v-deg");
      const blank = !field(row, "name").value.trim() && !cards[i].types.length && !cards[i].gen && !cards[i].lin;
      el.textContent = blank ? "–" : deg[i]; // carte vide : pas de décompte
      el.classList.toggle("low", !blank && deg[i] < 2);
    });
  }

  // Voisinage dans la grille 3x3 (côtés uniquement, pas de diagonales).
  function neighbours() {
    const nb = [];
    for (let c = 0; c < 9; c++) {
      const r = c / 3 | 0, k = c % 3, l = [];
      for (let d = 0; d < 9; d++) {
        if (d === c) continue;
        const dr = Math.abs((d / 3 | 0) - r), dk = Math.abs(d % 3 - k);
        if (dr + dk === 1) l.push(d);
      }
      nb.push(l);
    }
    return nb;
  }
  // 8 symétries du carré.
  const SYMS = (() => {
    const id = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const rot = p => [6, 3, 0, 7, 4, 1, 8, 5, 2].map(i => p[i]);
    const flip = p => [2, 1, 0, 5, 4, 3, 8, 7, 6].map(i => p[i]);
    const out = []; let p = id;
    for (let i = 0; i < 4; i++) { out.push(p); out.push(flip(p)); p = rot(p); }
    return out;
  })();

  let solutions = [], idx = 0, curCards = [], curNb = [];

  // Retourne toutes les dispositions valides (avec ou sans doublons de symétrie).
  function solveCards(cards, hideSym) {
    const nb = neighbours(), n = cards.length, ok = [];
    for (let i = 0; i < n; i++) {
      ok.push([]);
      for (let j = 0; j < n; j++) ok[i][j] = i !== j && shared(cards[i], cards[j]).length > 0;
    }
    const grid = new Array(9).fill(-1), used = new Array(9).fill(false), all = [];
    (function dfs(c) {
      if (c === 9) { all.push(grid.slice()); return; }
      for (let k = 0; k < 9; k++) {
        if (used[k]) continue;
        let good = true;
        for (const d of nb[c]) { if (d < c && !ok[k][grid[d]]) { good = false; break; } }
        if (!good) continue;
        used[k] = true; grid[c] = k; dfs(c + 1); used[k] = false; grid[c] = -1;
      }
    })(0);
    if (!hideSym) return all;
    return all.filter(g => {
      const s = g.join("");
      return SYMS.every(p => p.map(i => g[i]).join("") >= s);
    });
  }

  function badge(id) {
    const bg = GAME_COLORS[id] || "#888", fg = textOn(bg);
    return `<span class="type-badge" style="${bgStyle(bg)};${inkStyle(fg)}">${LABEL[id] || id}</span>`;
  }

  function show() {
    const out = $("vOut"), cnt = $("vCount");
    document.querySelector(".v-result-panel").classList.toggle("empty", !solutions.length);
    if (!solutions.length) {
      cnt.innerHTML = '<span class="v-none">Aucune disposition possible – vérifiez la saisie.</span>';
      out.innerHTML = ""; return;
    }
    cnt.textContent = ""; // une seule solution affichée, pas de compteur
    const g = solutions[idx];
    let h = '<div class="v-grid">';
    g.forEach(k => {
      const c = curCards[k];
      h += `<div class="v-cell"><b>${esc(c.name)}</b>
        <span class="tags">${c.types.map(badge).join("") || "—"}</span>
        <small>${c.gen ? "Gén. " + c.gen : ""}${c.linRaw ? " · " + esc(c.linRaw) : ""}</small></div>`;
    });
    h += '</div><ul class="v-links">';
    for (let c = 0; c < 9; c++) for (const d of curNb[c]) {
      if (d < c) continue;
      h += `<li>${esc(curCards[g[c]].name)} – ${esc(curCards[g[d]].name)} : <em>${esc(shared(curCards[g[c]], curCards[g[d]]).join(", "))}</em></li>`;
    }
    out.innerHTML = h + "</ul>";
  }

  function solve() {
    curCards = readCards(); curNb = neighbours();
    solutions = solveCards(curCards, true); // une seule disposition par groupe de symétries
    idx = 0;
    show();
    $("vSummary").textContent = solutions.length ? "solution trouvée" : "aucune solution";
    setOpen(false); // mobile : referme la saisie et affiche les solutions
    setModal(true); // desktop : solution en fenêtre modale
  }

  // La classe n’a d’effet qu’en desktop (voir voisins.css).
  function setModal(on) {
    document.body.classList.toggle("v-modal", on);
    if (on) $("vClose").focus();
  }
  const closeModal = () => { setModal(false); $("vGo").focus(); };
  $("vClose").onclick = closeModal;
  $("vBackdrop").onclick = closeModal;
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("v-modal") && document.body.dataset.view === "voisins") closeModal();
  });

  function clearResults() {
    setModal(false);
    solutions = []; idx = 0;
    $("vOut").innerHTML = ""; $("vCount").textContent = "Pas encore résolu.";
    document.querySelector(".v-result-panel").classList.add("empty");
    $("vSummary").textContent = "";
  }

  function setOpen(open) {
    document.body.classList.toggle("v-open", open);
    $("vToggle").setAttribute("aria-expanded", open ? "true" : "false");
  }
  $("vToggle").onclick = () => setOpen(!document.body.classList.contains("v-open"));
  $("vGo").onclick = solve;
  $("vGo").addEventListener("keydown", e => { // Maj+Tab : retour à la dernière carte (pas aux boutons de type)
    if (e.key === "Tab" && e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault(); field(rowsEl.children[8], "name").focus();
    }
  });
  // Retour à l'état d'arrivée : 9 cartes vides, aucune solution, saisie ouverte (mobile).
  function resetAll() {
    picker = null;
    [...rowsEl.children].forEach(r => setRow(r, {}));
    updateDeg(); clearResults(); setOpen(true);
  }
  $("vReset").onclick = () => { resetAll(); field(rowsEl.children[0], "name").focus(); };

  // Import du code HTML des 9 cartes : chaque carte porte un libellé
  // « Nom : Type, Type, génération N, lignée X ». DOMParser ne lance aucun script et ne charge aucune image.
  const typeId = new Map(VTYPES.map(([id, label]) => [normName(label), id]));
  typeId.set(normName("Électrique"), "electric");
  function parseCards(text) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    const cards = [];
    doc.querySelectorAll("[aria-label]").forEach(el => {
      const m = el.getAttribute("aria-label").match(/^(.+?) : (.+), génération (\d), lignée (.+)$/);
      if (!m) return;
      const types = m[2].split(",").map(t => typeId.get(normName(t.trim()))).filter(Boolean);
      cards.push({ name: m[1].trim(), types, gen: +m[3], lin: m[4].trim() });
    });
    return cards.length === 9 ? cards : null;
  }
  function importCards(text) {
    const cards = parseCards(text);
    if (!cards) return false;
    picker = null;
    cards.forEach((c, i) => setRow(rowsEl.children[i], c));
    clearResults(); updateDeg(); setOpen(true);
    $("vPaste").value = "";
    $("vPaste").placeholder = "Ou collez ici le code des 9 cartes";
    $("vGo").focus();
    return true;
  }
  // Message d'échec dans le champ : le panneau « Solution » est masqué sur desktop.
  function pasteCards(text) {
    if (importCards(text)) return;
    $("vPaste").value = "";
    $("vPaste").placeholder = "Code non reconnu : il faut les 9 cartes";
  }
  $("vPaste").addEventListener("paste", e => { e.preventDefault(); pasteCards(e.clipboardData.getData("text/plain")); });
  $("vPaste").addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); pasteCards($("vPaste").value); }
  });

  rowTypes.forEach((_, i) => renderTypes(i)); // emplacements / bouton « + Type » dès l'arrivée
  updateDeg(); // les 9 cartes démarrent vides
  setOpen(true);
  return { readCards, shared, solveCards, genOf, fromEntry, byName, baseName, reset: resetAll };
})();
