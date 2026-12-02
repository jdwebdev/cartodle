// Suggestions de noms et touches Entrée / Tab (Voisins et Connexions).
"use strict";

// ---------- Suggestions de noms (remplace la liste native <datalist>, qui fait planter Brave sur iPhone quand un nom complet
// est le début d'un autre : Pohm / Pohmotte, Draco / Dracolosse…) ----------
// Les listes #vNames et #xNames restent dans la page comme simples réservoirs de noms ; le menu est dessiné par l'application.
(function nameSuggest() {
  const nz = s => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘`]/g, "'").toLowerCase().trim();
  const esc = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const box = document.createElement("div"); box.className = "sug"; box.hidden = true; document.body.appendChild(box);
  let cur = null, group = null, listId = null, items = [], hi = -1;
  const names = id => [...document.querySelectorAll("#" + id + " option")].map(o => o.value);
  function hide() { box.hidden = true; cur = null; items = []; hi = -1; }
  function place() {
    if (!cur) return;
    const r = cur.getBoundingClientRect(), vv = window.visualViewport;
    const vh = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
    const below = top + vh - r.bottom, above = r.top - top;
    box.style.left = (r.left + window.scrollX) + "px"; box.style.width = r.width + "px";
    box.style.maxHeight = Math.max(90, Math.min(220, (below >= 130 || below >= above ? below : above) - 10)) + "px";
    const h = box.offsetHeight;
    box.style.top = ((below >= 130 || below >= above ? r.bottom + 2 : r.top - h - 2) + window.scrollY) + "px";
  }
  function render() {
    box.innerHTML = items.map((n, i) => `<div class="sug-i${i === hi ? " on" : ""}" data-i="${i}">${esc(n)}</div>`).join("");
    const on = box.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function update() {
    const key = nz(cur.value);
    items = key ? names(listId).filter(n => nz(n).includes(key)) : [];
    const rank = n => { const k = nz(n); return k === key ? 0 : k.startsWith(key) ? 1 : 2; };
    items.sort((x, y) => rank(x) - rank(y)); // exact, puis début de nom, puis le reste (ordre du Pokédex conservé)
    if (items.length === 1 && nz(items[0]) === key) items = []; // nom déjà complet et seul : rien à proposer
    hi = -1;
    if (!items.length) { hide(); return; }
    box.hidden = false; render(); place();
  }
  function choose(i, advance) {
    const inp = cur, g = group, name = items[i];
    hide();
    inp.value = name;
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    if (advance) { const next = g[g.indexOf(inp) + 1]; if (next) next.focus(); }
  }
  box.addEventListener("mousedown", e => e.preventDefault()); // garde le focus dans le champ
  box.addEventListener("click", e => { const it = e.target.closest(".sug-i"); if (it && cur) choose(+it.dataset.i, true); });
  document.addEventListener("scroll", place, true);
  window.addEventListener("resize", place);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", place);
  function attach(inputs, id) {
    inputs.forEach(inp => {
      inp.addEventListener("input", () => { cur = inp; group = inputs; listId = id; update(); });
      inp.addEventListener("blur", () => { if (cur === inp) hide(); });
      inp.addEventListener("keydown", e => {
        if (cur !== inp || box.hidden) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault(); e.stopImmediatePropagation();
          hi = e.key === "ArrowDown" ? Math.min(items.length - 1, hi + 1) : Math.max(0, hi - 1); render();
        } else if ((e.key === "Enter" || (id === "vNames" && e.key === "Tab" && !e.shiftKey)) && hi >= 0 && !e.isComposing) {
          e.preventDefault(); e.stopImmediatePropagation(); choose(hi, true);
        } else if (e.key === "Escape") { e.stopImmediatePropagation(); hide(); }
      });
    });
  }
  attach([...document.querySelectorAll('#vRows [data-f="name"]')], "vNames");
  attach([...document.querySelectorAll("#xGrid input")], "xNames");
})();

// ---------- Touches Entrée et Tab : complètent le nom avec le premier choix de la liste ----------
// S'applique aux champs « Nom » de Voisins et aux 16 champs de Connexions (même liste de suggestions que le navigateur).
(function enterToComplete() {
  const normName = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'").toLowerCase().trim();
  function attach(inputs, listId) {
    const read = () => [...document.querySelectorAll("#" + listId + " option")].map(o => ({ name: o.value, n: normName(o.value) }));
    const all = read(); // liste complète au chargement : sert à reconnaître un nom déjà complet
    const find = text => {
      const key = normName(text);
      if (!key) return null;
      const exact = all.find(i => i.n === key);
      if (exact) return exact; // nom déjà complet (ou choisi avec les flèches du menu)
      // Même filtre que le menu de suggestions (le nom contient la saisie), limité aux noms encore proposés : on prend le premier.
      const c = read().filter(i => i.n.includes(key));
      return c.find(i => i.n.startsWith(key)) || c[0] || null; // même ordre que le menu : début de nom d’abord
    };
    inputs.forEach((inp, k) => inp.addEventListener("keydown", e => {
      const isTab = e.key === "Tab" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey;
      if ((e.key !== "Enter" && !isTab) || e.isComposing) return;
      const next = inputs[k + 1];
      // Dans Voisins, Tab agit comme Entrée : champ du dessous (sinon il irait sur les boutons de type).
      const tabDown = isTab && listId === "vNames" && !!next;
      const item = find(inp.value);
      if (item) {
        inp.value = item.name;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true })); // déclenche le remplissage automatique
      } else if (!tabDown) return; // aucun choix : la touche garde son rôle habituel
      if (isTab && !tabDown) return; // Tab passe tout seul au champ suivant
      e.preventDefault();
      if (next) next.focus(); else inp.blur();
    }));
  }
  attach([...document.querySelectorAll('#vRows [data-f="name"]')], "vNames");
  attach([...document.querySelectorAll("#xGrid input")], "xNames");
})();
