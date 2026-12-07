// Démarrage : bouton Réinitialiser, sélecteur de vues et premier affichage.
"use strict";

// Le bouton « Réinitialiser » de l'en-tête agit sur la vue affichée (Cartodle, Voisins, Connexions ou Voltorbe).
$("resetBtn").onclick = () => {
  const v = document.body.dataset.view;
  if (v === "voisins") Voisins.reset(); else if (v === "connexions") Connexions.reset(); else if (v === "voltorb") Voltorb.reset(); else reset();
};

// Safari iOS ignore user-scalable=no : on bloque aussi les gestes de zoom (pincement) à la main.
["gesturestart", "gesturechange", "gestureend"].forEach(ev =>
  document.addEventListener(ev, e => e.preventDefault(), { passive: false }));

// ---------- Sélecteur de vues (Cartodle / Voisins / Coffre / Connexions / Voltorbe) ----------
function setView(view) {
  document.body.dataset.view = view;
  document.querySelectorAll(".tab").forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  try { history.replaceState(null, "", view === "cartodle" ? location.pathname + location.search : "#" + view); } catch (e) {}
  if (view === "cartodle") render(); // recentre le listing une fois visible
}
// Au clic sur un onglet, Voisins, Connexions et Voltorbe placent le curseur dans leur premier champ.
const FIRST_FIELD = { voisins: '#vRows [data-f="name"]', connexions: "#xGrid input", voltorb: "#fGrid input" };
document.querySelectorAll(".tab").forEach(b => {
  b.onclick = () => {
    setView(b.dataset.view);
    if (FIRST_FIELD[b.dataset.view]) document.querySelector(FIRST_FIELD[b.dataset.view]).focus();
  };
});
setView(["voisins", "coffre", "connexions", "voltorb"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "cartodle");

renderTypeFilter();
renderStageFilter();
render();
loadPokedex();
