// Vue Voltorbataille : aide à la résolution.
"use strict";

const Voltorb = (() => {
  // Configurations officielles : [nombre de 2, nombre de 3, nombre de Voltorbe] (8 niveaux × 5 configurations).
  const CONFIGS = [
    [3, 1, 6], [0, 3, 6], [5, 0, 6], [2, 2, 6], [4, 1, 6],
    [1, 3, 7], [6, 0, 7], [3, 2, 7], [0, 4, 7], [5, 1, 7],
    [2, 3, 8], [7, 0, 8], [4, 2, 8], [1, 4, 8], [6, 1, 8],
    [3, 3, 8], [0, 5, 8], [8, 0, 10], [5, 2, 10], [2, 4, 10],
    [7, 1, 10], [4, 3, 10], [1, 5, 10], [9, 0, 10], [6, 2, 10],
    [3, 4, 10], [0, 6, 10], [8, 1, 10], [5, 3, 10], [2, 5, 10],
    [7, 2, 10], [4, 4, 10], [1, 6, 13], [9, 1, 13], [6, 3, 10],
    [0, 7, 10], [8, 2, 10], [5, 4, 10], [2, 6, 10], [7, 3, 10]
  ];
  const FACT = [1]; for (let i = 1; i <= 25; i++) FACT[i] = FACT[i - 1] * i;
  // Poids d'un plateau = 1 / (nombre de placements possibles de sa configuration).
  const CFG = new Map(CONFIGS.map(([a, b, v]) =>
    [a + "," + b + "," + v, FACT[a] * FACT[b] * FACT[v] * FACT[25 - a - b - v] / FACT[25]]));

  // SOLVER-START
  // rp/rv : points et Voltorbe de chaque ligne ; cp/cv : idem pour les colonnes ; cells : 0 = cachée, 1..3 = retournée.
  function solveBoard(rp, rv, cp, cv, cells) {
    const sum = a => a.reduce((x, y) => x + y, 0);
    if (sum(rp) !== sum(cp) || sum(rv) !== sum(cv)) return { n: 0 };
    const cand = [];
    for (let r = 0; r < 5; r++) {
      const list = [];
      for (let m = 0; m < 1024; m++) {
        const vals = [m & 3, (m >> 2) & 3, (m >> 4) & 3, (m >> 6) & 3, (m >> 8) & 3];
        let s = 0, v = 0, ok = true;
        for (let c = 0; c < 5; c++) {
          const x = vals[c], k = cells[r * 5 + c];
          if (k && k !== x) { ok = false; break; }
          if (x === 0) v++; else s += x;
        }
        if (ok && s === rp[r] && v === rv[r]) list.push(vals);
      }
      if (!list.length) return { n: 0 };
      cand.push(list);
    }
    const ord = [0, 1, 2, 3, 4].sort((a, b) => cand[a].length - cand[b].length);
    const acc = new Float64Array(100), pick = [];
    const colS = [0, 0, 0, 0, 0], colV = [0, 0, 0, 0, 0], cnt = [0, 0, 0, 0];
    let total = 0, n = 0, steps = 0, aborted = false;
    const dfs = r => {
      if (aborted) return;
      if (r === 5) {
        for (let c = 0; c < 5; c++) if (colS[c] !== cp[c] || colV[c] !== cv[c]) return;
        const w = CFG.get(cnt[2] + "," + cnt[3] + "," + cnt[0]);
        if (!w) return;
        total += w; n++;
        for (let rr = 0; rr < 5; rr++) for (let cc = 0; cc < 5; cc++) acc[(rr * 5 + cc) * 4 + pick[rr][cc]] += w;
        return;
      }
      const rem = 4 - r;
      for (const vals of cand[ord[r]]) {
        if (++steps > 30000000) { aborted = true; return; }
        for (let c = 0; c < 5; c++) { colS[c] += vals[c]; if (vals[c] === 0) colV[c]++; cnt[vals[c]]++; }
        let ok = true;
        for (let c = 0; c < 5; c++)
          if (colS[c] > cp[c] || colS[c] + 3 * rem < cp[c] || colV[c] > cv[c] || colV[c] + rem < cv[c]) { ok = false; break; }
        if (ok) { pick[ord[r]] = vals; dfs(r + 1); }
        for (let c = 0; c < 5; c++) { colS[c] -= vals[c]; if (vals[c] === 0) colV[c]--; cnt[vals[c]]--; }
        if (aborted) return;
      }
    };
    dfs(0);
    return { n, total, acc, aborted };
  }
  // SOLVER-END

  const blank = () => ({ rp: Array(5).fill(null), rv: Array(5).fill(null), cp: Array(5).fill(null), cv: Array(5).fill(null),
    cells: Array(25).fill(0), mode: 1 });
  let S = blank(); // rien n’est mémorisé : un rechargement repart d’une grille vide

  const grid = $("fGrid"), adv = $("fAdvice"), order = [], cellEls = [];

  // ----- Visuel : toutes les couleurs sont dans des images SVG (le mode nuit de Brave ne les modifie pas) -----
  const svgData = s => "data:image/svg+xml," + encodeURIComponent(s).replace(/'/g, "%27");
  const svgUrl = s => 'url("' + svgData(s) + '")';
  const EDGE = "#14261c";
  const RAIL = ["#e5735d", "#3fa65a", "#e3a234", "#3a8bd6", "#a95fd0"];
  const TINT = ["#fdeee9", "#e9f6ec", "#fdf1dc", "#e6f0fb", "#f3e9fa"];
  const solid = c => svgUrl("<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' viewBox='0 0 1 1' preserveAspectRatio='none'><rect width='1' height='1' fill='" + c + "'/></svg>");
  const STRIPES = "M40 0L0 40M80 0L0 80M120 0L0 120M160 0L0 160M200 0L0 200";
  const tileSvg = (face, stripe, edge, ew) => svgData(
    "<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' viewBox='0 0 100 100' preserveAspectRatio='none'><defs><clipPath id='c'><rect x='3' y='3' width='94' height='88' rx='16'/></clipPath>" +
    (Array.isArray(face) ? "<linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='" + face[0] + "'/><stop offset='1' stop-color='" + face[1] + "'/></linearGradient>" : "") + "</defs>" +
    "<rect x='3' y='9' width='94' height='88' rx='16' fill='" + EDGE + "'/>" +
    "<rect x='3' y='3' width='94' height='88' rx='16' fill='" + (Array.isArray(face) ? "url(#g)" : face) + "'/>" +
    (stripe ? "<g clip-path='url(#c)'><path d='" + STRIPES + "' stroke='" + stripe + "' stroke-width='9' fill='none'/></g>" : "") +
    "<rect x='3' y='3' width='94' height='88' rx='16' fill='none' stroke='" + (edge || EDGE) + "' stroke-width='" + (ew || 4) + "'/></svg>");
  const clueSvg = i => svgUrl(
    "<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' viewBox='0 0 100 100' preserveAspectRatio='none'><defs><clipPath id='k'><rect x='3' y='3' width='94' height='88' rx='14'/></clipPath></defs>" +
    "<rect x='3' y='9' width='94' height='88' rx='14' fill='" + EDGE + "'/>" +
    "<g clip-path='url(#k)'><rect x='0' y='0' width='100' height='54' fill='" + TINT[i] + "'/><rect x='0' y='54' width='100' height='40' fill='" + RAIL[i] + "'/></g>" +
    "<rect x='3' y='3' width='94' height='88' rx='14' fill='none' stroke='" + EDGE + "' stroke-width='4'/></svg>");
  const VOLT = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><circle cx='20' cy='20' r='17' fill='#fff' stroke='#111' stroke-width='2.5'/><path d='M3 21a17 17 0 0 1 34 0z' fill='#e3350d' stroke='#111' stroke-width='2.5' stroke-linejoin='round'/><path d='M9.5 13.5 17.5 16.6 16.6 19.6 10 18.6z' fill='#fff' stroke='#111' stroke-width='1.6' stroke-linejoin='round'/><path d='M30.5 13.5 22.5 16.6 23.4 19.6 30 18.6z' fill='#fff' stroke='#111' stroke-width='1.6' stroke-linejoin='round'/><circle cx='14.6' cy='17.6' r='1.7' fill='#111'/><circle cx='25.4' cy='17.6' r='1.7' fill='#111'/><ellipse cx='12' cy='9' rx='4.2' ry='2' fill='#fff' opacity='0.6' transform='rotate(-30 12 9)'/></svg>").replace(/'/g, "%27");
  // classe de case : [face, rayures, texte, bord, épaisseur du bord]
  const TILE = {
    "": ["#3fa86a", "#49b777", "#0d3a22"],
    "f-safe": ["#5fd493", "#72e0a5", "#06351d"],
    "f-safe1": ["#37945e", "#3fa068", "#d3f1e0"],
    "f-lo": ["#d8d65c", "#e3e170", "#3a3608"],
    "f-mid": ["#f2a64c", "#f6b762", "#4a2606"],
    "f-hi": ["#e8645d", "#ef7973", "#ffffff"],
    "f-best": ["#5fd493", "#72e0a5", "#06351d", "#ffd24a", 7],
    "f-rev1": ["#f7eedb", null, "#2b2a26"],
    "f-rev2": [["#fbe28f", "#efb232"], null, "#5a3a06"]
  };
  const css = [".f-board{background-image:" + svgUrl("<svg xmlns='http://www.w3.org/2000/svg' width='14' height='14'><circle cx='3' cy='3' r='1.4' fill='#3aab69'/><circle cx='10' cy='10' r='1.4' fill='#3aab69'/></svg>") + "," + solid("#2e9c5c") + "," + solid(EDGE) + "}"];
  const TILEURL = {};
  Object.entries(TILE).forEach(([k, v]) => { TILEURL[k] = tileSvg(v[0], v[1], v[3], v[4]); css.push(".f-cell" + (k ? "." + k : "") + "{--tx:" + v[2] + "}"); });
  // Chiffres du nombre de Voltorbe (et « 0 » estompé d’un champ vide).
  const digit = (n, o) => svgUrl("<svg xmlns='http://www.w3.org/2000/svg' width='18' height='24'><text x='9' y='18' text-anchor='middle' font-family='-apple-system,system-ui,sans-serif' font-size='18' font-weight='800' fill='#fff' stroke='#111' stroke-width='3' stroke-linejoin='round' paint-order='stroke' opacity='" + o + "'>" + n + "</text></svg>");
  css.push(".f-in.v{background-image:" + digit(0, .55) + "}");
  for (let n = 0; n <= 5; n++) css.push(".f-in.v[data-d='" + n + "']{background-image:" + digit(n, 1) + "}");
  const styleEl = document.createElement("style"); styleEl.textContent = css.join("\n"); document.head.appendChild(styleEl);

  const focusNext = el => { const n = order[order.indexOf(el) + 1]; if (n) n.focus(); else el.blur(); };
  const mkIn = (key, i, kind, label) => {
    const el = document.createElement("input");
    el.className = "f-in " + kind; el.type = "text"; el.inputMode = "numeric"; el.maxLength = 2;
    el.autocomplete = "off"; el.enterKeyHint = "next"; el.placeholder = kind === "p" ? "00" : "0";
    el.setAttribute("aria-label", label);
    const pad = () => { if (kind === "p" && S[key][i] != null) el.value = String(S[key][i]).padStart(2, "0"); };
    if (S[key][i] != null) { el.value = S[key][i]; pad(); }
    el.addEventListener("input", () => {
      const t = el.value.replace(/\D/g, "");
      const v = t === "" ? null : Math.min(+t, kind === "p" ? 15 : 5);
      el.value = v == null ? "" : String(v);
      el.dataset.d = el.value; S[key][i] = v; refresh();
      if (v != null && (kind === "v" || t.length >= 2 || v >= 2 || t === "0")) focusNext(el);
    });
    el.addEventListener("blur", pad);
    el.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); focusNext(el); } });
    el.addEventListener("focus", () => el.select());
    return el;
  };
  const mkInd = (keyP, keyV, i, what) => {
    const d = document.createElement("div"); d.className = "f-clue"; d.style.backgroundImage = clueSvg(i);
    const p = mkIn(keyP, i, "p", "Total de points " + what), v = mkIn(keyV, i, "v", "Nombre de Voltorbe " + what);
    const b = document.createElement("div"); b.className = "f-clue-v";
    const ic = document.createElement("img"); ic.className = "f-vi"; ic.alt = ""; ic.src = VOLT;
    b.append(ic, v); d.append(p, b);
    return [d, p, v];
  };
  // Rails colorés (derrière les cases) : une couleur par ligne et par colonne.
  for (let i = 0; i < 5; i++) {
    const rr = document.createElement("span"); rr.className = "f-rail is-row";
    rr.style.gridArea = (i + 1) + " / 1 / " + (i + 2) + " / 7"; rr.style.backgroundImage = solid(RAIL[i]);
    const rc = document.createElement("span"); rc.className = "f-rail is-col";
    rc.style.gridArea = "1 / " + (i + 1) + " / 7 / " + (i + 2); rc.style.backgroundImage = solid(RAIL[i]);
    grid.append(rr, rc);
  }
  // Ordre de saisie : lignes (points puis Voltorbe), puis colonnes.
  for (let r = 0; r < 5; r++) {
    const x = mkInd("rp", "rv", r, "ligne " + (r + 1));
    x[0].style.gridArea = (r + 1) + " / 6"; order.push(x[1], x[2]); grid.appendChild(x[0]);
  }
  for (let c = 0; c < 5; c++) {
    const x = mkInd("cp", "cv", c, "colonne " + (c + 1));
    x[0].style.gridArea = "6 / " + (c + 1); order.push(x[1], x[2]); grid.appendChild(x[0]);
  }
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = document.createElement("button"), i = r * 5 + c;
      b.className = "f-cell"; b.type = "button"; b.style.gridArea = (r + 1) + " / " + (c + 1);
      b.setAttribute("aria-label", "Ligne " + (r + 1) + " colonne " + (c + 1));
      b.onclick = () => { S.cells[i] = (S.cells[i] + 1) % 4; refresh(); };
      const im = document.createElement("img"); im.className = "f-tl"; im.alt = ""; im.src = TILEURL[""];
      const tx = document.createElement("span"); tx.className = "f-tx";
      b.append(im, tx); b._im = im; b._tx = tx;
      cellEls.push(b); grid.appendChild(b);
    }
  }

  const pct = p => p <= 1e-9 ? "0 %" : p < 0.01 ? "<1 %" : Math.round(p * 100) + " %";
  // Chance que la case soit sûre (pas de Voltorbe) : jamais arrondie à 100 % tant qu'un risque existe.
  const safe = pv => pv <= 1e-9 ? "100 %" : pv >= 1 - 1e-9 ? "0 %" : (1 - pv) < 0.01 ? "<1 %" : Math.min(99, Math.round((1 - pv) * 100)) + " %";
  const name = i => "L" + (Math.floor(i / 5) + 1) + " C" + (i % 5 + 1);

  // Peint une case : la face est une vraie image <img> (le mode nuit de Brave retouche les fonds CSS clairs).
  const paint = (el, cls, html) => {
    el.className = "f-cell" + (cls ? " " + cls : "");
    const u = TILEURL[cls];
    if (el._im.getAttribute("src") !== u) el._im.src = u;
    el._tx.innerHTML = html;
  };
  function refresh() {
    const missing = [...S.rp, ...S.rv, ...S.cp, ...S.cv].filter(x => x == null).length;
    let res = null, html = "";
    if (!missing) {
      res = solveBoard(S.rp, S.rv, S.cp, S.cv, S.cells);
      if (res.aborted) { html = "Trop de plateaux possibles pour le calcul : vérifiez les indicateurs."; res = null; }
      else if (!res.n) { html = "Aucun plateau ne correspond : vérifiez les indicateurs et les cases retournées."; res = null; }
    }
    const info = []; let bestIdx = -1;
    if (res) {
      for (let i = 0; i < 25; i++) {
        if (S.cells[i]) continue;
        const a = res.acc, p = [0, 1, 2, 3].map(v => a[i * 4 + v] / res.total);
        info[i] = { i, pv: p[0], p23: p[2] + p[3], sure: p.findIndex((x, v) => v && x > 1 - 1e-9) };
      }
      const open = info.filter(Boolean);
      const best = open.slice().sort((x, y) => x.pv - y.pv || y.p23 - x.p23)[0];
      const gains = open.filter(x => x.p23 > 1e-9).length;
      if (!open.length) html = "Toutes les cases sont retournées.";
      else if (!gains) html = "<b>Plus rien à gagner :</b> il ne reste aucun 2 ni 3. Vous pouvez empocher.";
      else {
        const safeG = open.filter(x => x.pv <= 1e-9 && x.p23 > 1e-9).sort((x, y) => y.p23 - x.p23);
        if (safeG.length) {
          const b = safeG[0];
          bestIdx = b.i;
          html = "<b>À retourner : " + name(b.i) + "</b> (sûre, 2 ou 3 : " + pct(b.p23) + ")";
          if (safeG.length > 1) html += '<span class="small">Autres cases sûres à gain : ' +
            safeG.slice(1, 8).map(x => name(x.i) + " (" + pct(x.p23) + ")").join(", ") + (safeG.length > 8 ? "…" : "") + "</span>";
        } else {
          html = "<b>Aucune case sûre à gain.</b> La moins risquée : " + name(best.i) + " (sûre à " + safe(best.pv) + ", 2 ou 3 : " + pct(best.p23) + ")";
          const s1 = open.filter(x => x.pv <= 1e-9);
          if (s1.length) html += '<span class="small">Cases sûres sans gain (des 1) : ' + s1.slice(0, 8).map(x => name(x.i)).join(", ") +
            ". À retourner d’abord si vous risquez une case douteuse (cela limite la perte de niveau).</span>";
        }
      }
      html += '<span class="small">' + res.n + " plateau" + (res.n > 1 ? "x" : "") + " possible" + (res.n > 1 ? "s" : "") + ".</span>";
    }
    for (let i = 0; i < 25; i++) {
      const el = cellEls[i], x = info[i];
      if (S.cells[i]) { paint(el, S.cells[i] === 1 ? "f-rev1" : "f-rev2", '<span class="f-p f-big">' + S.cells[i] + "</span>"); continue; }
      if (!x) { paint(el, "", ""); continue; }
      let cls = x.pv <= 1e-9 ? (x.p23 > 1e-9 ? "f-safe" : "f-safe1") : x.pv < 0.15 ? "f-lo" : x.pv < 0.35 ? "f-mid" : "f-hi";
      if (i === bestIdx) cls = "f-best";
      const sub = x.sure > 0 ? "= " + x.sure : x.pv >= 1 - 1e-9 ? "Voltorbe" : "2/3 : " + pct(x.p23).replace(" ", "");
      paint(el, cls, '<span class="f-p">' + safe(x.pv) + '</span><span class="f-s">' + sub + "</span>" +
        (cls === "f-best" ? '<span class="f-star">★</span>' : ""));
    }
    adv.innerHTML = html;
  }

  // Import du code HTML d'une grille (classes vf-*) : indices des lignes et colonnes, cases retournées.
  // DOMParser ne lance aucun script et ne charge aucune ressource du code collé.
  function parseBoard(text) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    const b = blank();
    const num = (el, sel, max) => {
      const t = (el.querySelector(sel)?.textContent || "").trim();
      return /^\d+$/.test(t) && +t <= max ? +t : null;
    };
    doc.querySelectorAll(".vf-clue").forEach(el => {
      const m = (el.getAttribute("style") || "").match(/grid-area:\s*(\d)\s*\/\s*(\d)/);
      if (!m) return;
      const row = +m[1], col = +m[2], p = num(el, ".vf-clue-points", 15), v = num(el, ".vf-clue-voltorbs", 5);
      if (col === 6 && row >= 1 && row <= 5) { b.rp[row - 1] = p; b.rv[row - 1] = v; }
      else if (row === 6 && col >= 1 && col <= 5) { b.cp[col - 1] = p; b.cv[col - 1] = v; }
    });
    if ([...b.rp, ...b.rv, ...b.cp, ...b.cv].includes(null)) return null;
    doc.querySelectorAll(".vf-tile.is-up[data-tile]").forEach(el => {
      const i = +el.dataset.tile, x = num(el, ".vf-front", 3);
      if (i >= 0 && i < 25 && x) b.cells[i] = x;
    });
    return b;
  }
  function importBoard(text) {
    const b = parseBoard(text);
    if (!b) { adv.textContent = "Code non reconnu : les 10 indicateurs de la grille sont introuvables."; return; }
    S = b;
    // « order » : points puis Voltorbe de chaque ligne, puis de chaque colonne.
    [["rp", "rv"], ["cp", "cv"]].forEach(([kp, kv], side) => {
      for (let i = 0; i < 5; i++) {
        const p = order[side * 10 + i * 2], v = order[side * 10 + i * 2 + 1];
        p.value = String(S[kp][i]).padStart(2, "0");
        v.value = v.dataset.d = String(S[kv][i]);
      }
    });
    refresh();
  }
  $("fPaste").addEventListener("paste", e => { e.preventDefault(); importBoard(e.clipboardData.getData("text/plain")); });
  $("fPaste").addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    e.preventDefault(); importBoard($("fPaste").value); $("fPaste").value = "";
  });

  $("fClear").onclick = () => { S.cells.fill(0); refresh(); };
  const reset = () => { S = blank(); order.forEach(el => { el.value = ""; delete el.dataset.d; }); refresh(); order[0].focus(); };
  $("fNew").onclick = reset;
  refresh();
  return { reset, solveBoard };
})();
