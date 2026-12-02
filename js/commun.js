// Outils communs : types, couleurs (résistantes au mode nuit de Brave) et raccourci $.
"use strict";

const TCG = [
  "Plante", "Feu", "Eau", "Électrique", "Psy", "Combat",
  "Incolore", "Obscurité", "Métal", "Dragon", "Fée"
];
const STAGES = ["Base", "Niveau 1", "Niveau 2", "Autre"];

// Couleurs des énergies du JCC Pokémon (filtres).
const TCG_COLORS = {
  "Plante": "#5FB946",
  "Feu": "#E8432B",
  "Eau": "#2D9CDB",
  "Électrique": "#F7C913",
  "Psy": "#A8479F",
  "Combat": "#B5651D",
  "Incolore": "#D4D0C8",
  "Obscurité": "#2F3A4A",
  "Métal": "#9AA5AE",
  "Dragon": "#C8A12A",
  "Fée": "#F29DC4"
};

// Couleurs officielles des types des jeux (badges du listing).
const GAME_COLORS = {
  normal: "#9FA19F", fire: "#E62829", water: "#2980EF", electric: "#FAC000",
  grass: "#3FA129", ice: "#3DD9FF", fighting: "#FF8000", poison: "#9141CB",
  ground: "#915121", flying: "#81B9EF", psychic: "#EF4179", bug: "#91A119",
  rock: "#AFA981", ghost: "#704170", dragon: "#5060E1", dark: "#50413F",
  steel: "#60A1B8", fairy: "#EF70EF", stellar: "#40B5A5"
};

// Couleur unie = image SVG (non recolorée par un mode nuit forcé) ; dégradé horizontal idem.
const _enc = s => encodeURIComponent(s).replace(/'/g, "%27").replace(/\(/g, "%28").replace(/\)/g, "%29"); // url() sans guillemets
const _solidCache = {};
function solid(c) {
  return _solidCache[c] || (_solidCache[c] = "url(data:image/svg+xml," + _enc(
    "<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' viewBox='0 0 1 1' preserveAspectRatio='none'><rect width='1' height='1' fill='" + c + "'/></svg>") + ")");
}
function gradImg(stops) {
  const s = stops.map((c, i) => "<stop offset='" + (i / (stops.length - 1)) + "' stop-color='" + c + "'/>").join("");
  return "url(data:image/svg+xml," + _enc(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1' preserveAspectRatio='none'><defs><linearGradient id='g' x1='0' x2='1' y1='0' y2='0'>" + s +
    "</linearGradient></defs><rect width='1' height='1' fill='url(#g)'/></svg>") + ")";
}
// Texte sombre = ombre de texte (conservée en mode nuit) ; texte blanc = couleur normale.
function ink(fg) { return /^#f{3}(f{3})?$/i.test(fg) ? { color: "#ffffff", shadow: "none" } : { color: "transparent", shadow: "0 0 0 " + fg }; }
const inkStyle = fg => { const k = ink(fg); return "color:" + k.color + ";text-shadow:" + k.shadow; };
const bgStyle = c => "background-image:" + solid(c) + ";background-size:100% 100%";
function textOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#1a1a1a" : "#ffffff";
}

const TYPE_FR = {
  grass: "Plante", fire: "Feu", water: "Eau", electric: "Électrique",
  psychic: "Psy", ghost: "Spectre", poison: "Poison", fairy: "Fée",
  fighting: "Combat", rock: "Roche", ground: "Sol", normal: "Normal",
  flying: "Vol", dragon: "Dragon", dark: "Ténèbres", steel: "Acier",
  ice: "Glace", bug: "Insecte", stellar: "Stellaire"
};

const $ = id => document.getElementById(id);
// Texte sûr à insérer dans du HTML.
const esc = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
// Nom ramené à une forme simple pour les recherches : sans accents, apostrophes droites, minuscules.
const normName = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'").toLowerCase().trim();
