"use strict";
/* content.js: builds the list of card items for the chosen theme.
   Each item: { kind: "text" | "shape" | "swatch" | "img" | "emoji", show, say, alt? }
   "show" is what appears on the card, "say" is what the voice speaks (already in the game language).
   "alt" (optional): { kind, show } for the second card of the pair when the two cards look different:
   3 ↔ three dots or fingers (count=), A ↔ a (case=pair). Both cards say the same word. */

/* "shown|spoken" → item. Without "|", numbers and single letters are spoken as words (see spoken()). */
const parseItem = (raw, kind) => {
  const [show, say] = raw.split("|");
  return { kind, show: show.trim(), say: say !== undefined ? say.trim() : kind === "text" ? spoken(show) : show.trim() };
};

/* Picture set for the images theme: set=farm|wild|bugs|birds|sea|fruits|nature, or random (default).
   With random, a new set is chosen each time the child picks the pictures game (never the same
   twice in a row), and the voice names it: "Let's find pairs of fruits!". */
const SET_ALIASES = {
  animals: "farm", animales: "farm", granja: "farm", "farm animals": "farm",
  salvajes: "wild", safari: "wild", zoo: "wild", "wild animals": "wild",
  bichos: "bugs", insects: "bugs", insectos: "bugs", bug: "bugs",
  pajaros: "birds", "pájaros": "birds", aves: "birds", bird: "birds",
  mar: "sea", ocean: "sea", oceano: "sea", "océano": "sea", "sea animals": "sea",
  frutas: "fruits", fruta: "fruits", fruit: "fruits", naturaleza: "nature",
};
/* set= can name one set or several (set=farm,wild,sea); empty, "random" or "all" = every set. */
const SET_WANTED = [...new Set(list("set").map(v => SET_ALIASES[v.toLowerCase()] || v.toLowerCase()))].filter(k => W.sets[k]);
let chosenSet = null;
function chooseSet() {
  const pool = SET_WANTED.length ? SET_WANTED : Object.keys(W.sets);
  chosenSet = pool.length === 1 ? pool[0] : freshPick("set", pool);   // never the same set twice in a row
  return chosenSet;
}
const currentSet = () => chosenSet || chooseSet();

const THEMES = {
  numbers(n) {
    // count=dots|fingers: these go from 1 to 10, so the range is kept inside 1…10 (from=5&to=20 → 5 to 10).
    const fit = v => CFG.count ? Math.max(1, Math.min(QTY_MAX, v)) : v;
    const from = fit(Math.round(num("from", 1))), to = fit(Math.round(num("to", from + n - 1)));
    const lo = Math.min(from, to), hi = Math.max(from, to);
    const all = Array.from({ length: Math.min(hi - lo + 1, 1000) }, (_, i) => lo + i);
    const alt = v => CFG.count ? { kind: CFG.count, show: v } : undefined;
    return (all.length <= n ? all : pick(all, n)).map(v => ({ kind: "text", show: String(v), say: W.number(v), alt: alt(v) }));
  },

  letters(n) {
    const spec = (Q.get("letters") || "abc").toLowerCase();
    const abc = W.alphabet;
    let chars;
    if (["abc", "all", "a-z"].includes(spec)) chars = [...abc];
    else if (spec === "vowels" || spec === "vocales") chars = [..."aeiou"];
    else if (/^.-.$/u.test(spec)) { const a = abc.indexOf(spec[0]), b = abc.indexOf(spec[2]); chars = [...abc].slice(Math.min(a, b), Math.max(a, b) + 1); }
    else chars = [...new Set([...spec.replace(/[^\p{L}]/gu, "")])];
    // case=pair: the capital on one card, the small letter on the other (A ↔ a). Letters that look
    // alike in both cases (c, o, s …) stay in: the child learns they are one letter.
    return (chars.length <= n ? chars : pick(chars, n)).map(ch => ({
      kind: "text", show: CFG.upper || CFG.casePair ? ch.toUpperCase() : ch, say: letterSpeech(ch), letter: ch.toLowerCase(),
      alt: CFG.casePair ? { kind: "text", show: ch.toLowerCase() } : undefined,
    }));
  },

  shapes(n) {
    const want = list("shapes").map(s => s.toLowerCase()).filter(s => SHAPES[s]);
    return (want.length ? want.slice(0, n) : pick(Object.keys(SHAPES), n)).map(s => ({ kind: "shape", show: s, say: W.shapes[s] }));
  },

  /* Colour swatches, spoken as the colour's name. Every card keeps its own colour here. */
  colors(n) {
    return pick(Object.keys(W.colors), n).map(c => ({ kind: "swatch", show: c === "black" ? INK : NAMED[c], say: W.colors[c] }));
  },

  images(n) {
    // items= with emoji or image links (https://…, data:…, ./file.png); "shown|spoken" works here too.
    const custom = list("items").map(v => parseItem(v, /^(https?:|data:|\.{0,2}\/)/.test(v) ? "img" : "emoji"));
    if (custom.length) return pick(custom, n);
    return pick(W.sets[currentSet()].items.map(v => parseItem(v, "emoji")), n);
  },

  custom(n) {
    const items = list("items").map(v => parseItem(v, "text"));
    if (!items.length) return THEMES.numbers(n);
    return items.length <= n ? items : pick(items, n);
  },
};

function buildItems() {
  return (THEMES[CFG.theme] || THEMES.numbers)(CFG.pairs);
}
