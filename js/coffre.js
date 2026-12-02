// Vue Coffre : aide au Mastermind (4 pastilles, 6 types, doublons permis, 8 essais).
"use strict";

const Coffre = (() => {
  const NCOL = 6, NPEG = 4, MAXTRY = 8;
  const PEGS = [
    { name: "Plante",     color: "rgb(63, 166, 74)",  d: "M20 8c-7 5-10 12-8 19 1 3 3 5 6 5 0-6 2-12 7-17-3 6-4 11-4 17 6-1 10-6 9-13-1-5-4-8-10-11z" },
    { name: "Feu",        color: "rgb(238, 106, 28)", d: "M21 7c1 6-5 8-6 14-1 4 1 9 5 11-1-3 0-6 3-8 0 3 2 5 3 8 3-2 5-5 5-9 0-6-5-10-10-16z" },
    { name: "Eau",        color: "rgb(63, 127, 232)", d: "M20 7c-5 8-9 12-9 18a9 9 0 0 0 18 0c0-6-4-10-9-18z" },
    { name: "Électrique", color: "rgb(224, 176, 0)",  d: "M23 6 12 22h7l-3 12 12-17h-7l2-11z" },
    { name: "Psy",        color: "rgb(155, 69, 176)", d: "M20 12c-6 0-10 4-12 8 2 4 6 8 12 8s10-4 12-8c-2-4-6-8-12-8zm0 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z" },
    { name: "Combat",     color: "rgb(181, 97, 42)",  d: "M13 14h12a3 3 0 0 1 3 3v8a6 6 0 0 1-6 6h-5a6 6 0 0 1-6-6v-8a3 3 0 0 1 2-3zm1-5h3v6h-3zm5 0h3v6h-3zm5 1h3v5h-3z" }
  ];

  // <algo> — logique du solveur (testée par simulation sur les 1296 codes : 5 essais au pire, 4,45 en moyenne)
  const ALL = [];
  for (let i = 0; i < NCOL ** NPEG; i++) ALL.push([(i / 216) | 0, ((i / 36) | 0) % 6, ((i / 6) | 0) % 6, i % 6]);
  const codeIdx = c => ((c[0] * 6 + c[1]) * 6 + c[2]) * 6 + c[3];

  // Indice = bien placés * 5 + mal placés (bonne couleur, mauvaise place). Les doublons sont comptés une seule fois.
  function feedback(secret, guess) {
    let exact = 0; const cs = [0, 0, 0, 0, 0, 0], cg = [0, 0, 0, 0, 0, 0];
    for (let k = 0; k < NPEG; k++) {
      if (secret[k] === guess[k]) exact++; else { cs[secret[k]]++; cg[guess[k]]++; }
    }
    let mis = 0;
    for (let c = 0; c < NCOL; c++) mis += Math.min(cs[c], cg[c]);
    return exact * 5 + mis;
  }
  const fbKey = (g, y) => g * 5 + y;
  const candidatesFor = history => ALL.filter(c => history.every(h => feedback(c, h.code) === fbKey(h.g, h.y)));

  // Meilleur essai : minimax de Knuth (on teste les 1296 essais, y compris impossibles, et on garde celui qui laisse
  // le moins de codes en moyenne, puis préfère un code encore possible, puis la plus petite classe). Départ AABB.
  function bestGuess(cands, historyLen) {
    if (historyLen === 0) return [0, 0, 1, 1];
    if (cands.length <= 2) return cands[0];
    const isCand = new Uint8Array(ALL.length);
    cands.forEach(c => { isCand[codeIdx(c)] = 1; });
    let best = null, bs = null;
    for (const guess of ALL) {
      const counts = new Uint16Array(25);
      for (const c of cands) counts[feedback(c, guess)]++;
      let max = 0, sq = 0;
      for (let i = 0; i < 25; i++) { if (counts[i] > max) max = counts[i]; sq += counts[i] * counts[i]; }
      const s = [sq, isCand[codeIdx(guess)] ? 0 : 1, max];
      if (!bs || s[0] < bs[0] || (s[0] === bs[0] && (s[1] < bs[1] || (s[1] === bs[1] && s[2] < bs[2])))) { best = guess; bs = s; }
    }
    return best;
  }
  // </algo>

  const peg = (i, size, extra) => i == null
    ? `<span class="peg empty" style="--peg:${size}px"></span>`
    : `<span class="peg ${extra || ""}" title="${PEGS[i].name}" style="--peg:${size}px;background-image:${solid(PEGS[i].color)},linear-gradient(#111,#111)"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="${PEGS[i].d}" fill="#fff"></path></svg></span>`;

  let history = [], cands = ALL.slice(), cur = null, sugg = null, active = 0, over = null, msg = "";

  function newRow() {
    sugg = bestGuess(cands, history.length).slice();
    cur = { code: sugg.slice(), g: 0, y: 0 };
    active = 0;
  }
  function newGame() {
    history = []; cands = ALL.slice(); over = null; msg = "";
    newRow(); render();
  }

  // Centrage optique du chiffre : on mesure le dessin réel du chiffre avec la police de l'appareil
  // et on corrige son décalage par rapport au centre de la ligne de texte (varie selon la police).
  const digitShift = {};
  function fbn(d) {
    if (!digitShift[d]) {
      let dx = 0, vy = 0;
      try {
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = "800 14px " + getComputedStyle(document.body).fontFamily;
        const m = ctx.measureText(String(d));
        dx = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 - m.width / 2;
        vy = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
        if (!isFinite(dx) || !isFinite(vy)) dx = vy = 0;
      } catch (e) {}
      digitShift[d] = [dx, vy];
    }
    const [dx, vy] = digitShift[d];
    return `<span class="c-fbn" style="transform:translate(${(-dx).toFixed(2)}px,${(-vy).toFixed(2)}px)">${d}</span>`;
  }
  const big = () => matchMedia("(max-width:760px)").matches ? 36 : 40;
  function rowHtml(h, isCur, n) {
    const slots = h.code.map((v, k) => isCur
      ? `<button type="button" class="c-slot${k === active ? " active" : ""}" data-slot="${k}" aria-label="Pastille ${k + 1}">${peg(v, big())}</button>`
      : `<span class="c-slot">${peg(v, big())}</span>`).join("");
    const fb = isCur
      ? `<button type="button" class="c-fb g${h.g ? " on" : ""}" data-fb="g" aria-label="Bien placés : ${h.g}">${fbn(h.g)}</button>
         <button type="button" class="c-fb y${h.y ? " on" : ""}" data-fb="y" aria-label="Mal placés : ${h.y}">${fbn(h.y)}</button>`
      : `<span class="c-fb g${h.g ? " on" : ""}">${fbn(h.g)}</span><span class="c-fb y${h.y ? " on" : ""}">${fbn(h.y)}</span>`;
    return `<div class="c-row${isCur ? " current" : ""}"><span class="c-n">${n}</span><div class="c-slots">${slots}</div><div class="c-fbs">${fb}</div></div>`;
  }

  function render() {
    let h = history.map((r, i) => rowHtml(r, false, i + 1)).join("");
    if (!over) h += rowHtml(cur, true, history.length + 1);
    $("cRows").innerHTML = h;

    $("cPalette").innerHTML = PEGS.map((p, i) =>
      `<button type="button" class="c-pal" data-peg="${i}"${over ? " disabled" : ""}>${peg(i, 44)}<span class="c-lab">${p.name}</span><kbd class="c-kbd">${i + 1}</kbd></button>`).join("");

    const left = MAXTRY - history.length;
    let info;
    if (over === "won") info = `<b>Coffre ouvert en ${history.length} essai${history.length > 1 ? "s" : ""} !</b>`;
    else if (over === "lost") info = `<b>Les ${MAXTRY} essais sont utilisés.</b> Vérifiez les indices saisis, ou lancez une nouvelle partie.`;
    else info = `${left} essai${left > 1 ? "s" : ""} · ${cands.length} code${cands.length > 1 ? "s" : ""} possible${cands.length > 1 ? "s" : ""}`
      + (cands.length === 1 ? " — c’est le bon code" : "");
    $("cInfo").innerHTML = (msg ? `<span class="c-err">${msg}</span><br>` : "") + info;

    $("cValidate").disabled = !!over;
    $("cSuggest").disabled = !!over;
    $("cUndo").disabled = !history.length;
  }

  function validate() {
    if (over) return;
    if (cur.code.some(v => v == null)) { msg = "Complétez les 4 pastilles."; render(); return; }
    if (cur.g === 3 && cur.y === 1) { msg = "Indice impossible : 3 bien placés et 1 mal placé."; render(); return; }
    const key = fbKey(cur.g, cur.y), code = cur.code.slice();
    const next = cands.filter(c => feedback(c, code) === key);
    if (!next.length) { msg = "Ces indices sont incompatibles avec les essais précédents. Vérifiez la saisie."; render(); return; }
    msg = "";
    history.push({ code, g: cur.g, y: cur.y });
    cands = next;
    if (cur.g === NPEG) over = "won";
    else if (history.length >= MAXTRY) over = "lost";
    else newRow();
    render();
  }
  function undo() {
    if (!history.length) return;
    const last = history.pop();
    cands = candidatesFor(history); over = null; msg = "";
    sugg = bestGuess(cands, history.length).slice();
    cur = { code: last.code.slice(), g: last.g, y: last.y }; // on reprend l’essai pour corriger l’indice
    active = 0; render();
  }
  function place(i) {
    if (over) return;
    cur.code[active] = i; msg = "";
    if (active < NPEG - 1) active++;
    render();
  }

  $("cRows").addEventListener("click", e => {
    if (over) return;
    const s = e.target.closest("[data-slot]");
    if (s) { active = +s.dataset.slot; render(); return; }
    const f = e.target.closest("[data-fb]");
    if (f) {
      const k = f.dataset.fb, other = k === "g" ? cur.y : cur.g;
      let v = cur[k] + 1;
      if (v > NPEG - other) v = 0; // bien placés + mal placés ne dépassent jamais 4
      cur[k] = v; msg = ""; render();
    }
  });
  $("cPalette").addEventListener("click", e => {
    const p = e.target.closest("[data-peg]");
    if (p) place(+p.dataset.peg);
  });
  $("cValidate").onclick = validate;
  $("cUndo").onclick = undo;
  $("cNew").onclick = newGame;
  $("cSuggest").onclick = () => { if (!over && sugg) { cur.code = sugg.slice(); msg = ""; render(); } };

  document.addEventListener("keydown", e => {
    if (document.body.dataset.view !== "coffre" || over) return;
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (e.key >= "1" && e.key <= "6") { place(+e.key - 1); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { active = Math.max(0, active - 1); render(); }
    else if (e.key === "ArrowRight") { active = Math.min(NPEG - 1, active + 1); render(); }
    else if (e.key === "Enter" && e.target === document.body) validate();
  });
  matchMedia("(max-width:760px)").addEventListener("change", () => render());

  newGame();
  return { ALL, feedback, fbKey, candidatesFor, bestGuess, state: () => ({ history, cands, cur, over }) };
})();
