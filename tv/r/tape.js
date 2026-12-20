// Tapes: the spines on the shelf, the flat ones in a pile, and how many of them a year fills.
// Only drawing. Nothing here reads a service or changes a number.
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };

export const LABELS = ["#d6457a", "#1c7c78", "#8c1f38", "#e3a21a", "#2f6db3", "#6d2f5f", "#e2574c", "#3d8b5f", "#7d5fc0"];
const PLAIN = "#8a7b80";
/** Dark words on light colors, light words on dark ones. */
export const light = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 > 145; };
export const COLOR = { netflix: "#8c1f38", prime: "#2f6db3", hulu: "#3d8b5f", disney: "#1c7c78", hbomax: "#7d5fc0", paramount: "#6d2f5f", peacock: "#e3a21a", apple: "#4a3340", youtube: "#e2574c" };
export const colorOf = (id) => COLOR[id] || LABELS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % LABELS.length];
const cut = (t, most) => (t.length > most ? t.slice(0, most - 1).trim() + "…" : t);

/**
 * A year as tapes. Every show and every movie gets its own, with its name on it, however short it was.
 * A long show takes one for every six hours, which is what a real tape held on its slow setting. The size is the same
 * for everybody, so two people's shelves can be compared: more watched is always more tapes.
 * Anything under two and a half hours gets a skinny one.
 */
export function plan(x) {
  if (!x) return null;
  const color = (i) => LABELS[i % LABELS.length];
  if (!(x.minutes > 60)) return x.shows.length ? { total: 0, sets: x.shows.slice(0, 40).map((s, i) => ({ name: s.name, count: 1, color: color(i), style: i % 3, show: s })) } : null;
  const size = 360;
  // Some titles come without a length. Their tapes are sized by that show's usual episode, or yours. Only the tapes: minutes never include a guess.
  const usual = (l, or) => { const k = l.filter((e) => e.mins > 0); return k.length ? k.reduce((a, e) => a + e.mins, 0) / k.length : or; };
  const mine = usual(x.shows.flatMap((s) => s.list), 40);
  const length = (s) => s.mins + s.list.filter((e) => !(e.mins > 0) && (e.episode || e.date)).length * usual(s.list, mine);
  const all = [...x.shows.map((s) => ({ name: s.name, mins: length(s), real: s.mins, show: s })), ...x.films.map((f) => ({ name: f.title, mins: f.mins || 100, real: f.mins || 0, film: f }))].sort((a, b) => b.mins - a.mins || !!a.film - !!b.film || a.name.localeCompare(b.name));
  const sets = all.map((s, i) => ({ ...s, count: Math.max(1, Math.ceil(s.mins / size)), slim: s.mins < 150, color: color(i), style: i % 3 }));
  return { total: sets.reduce((a, s) => a + s.count, 0), sets };
}

const stripes = (style) => [[2.6, 1], [5], [1.2, 1.2, 1.2]][style].map((h) => { const i = el("i"); i.style.height = h * 0.22 + "em"; return i; });
function spine(set, i, tag) {
  const b = el(tag, "spine" + (set.slim ? " slim" : ""), el("span", "lab", el("span", "cap", ...stripes(set.style)), el("span", "t", cut(set.name, 22)), el("span", "no", set.count > 1 ? String(i + 1) : "")));
  b.style.setProperty("--c", set.color);
  b.querySelector(".t").style.fontSize = set.name.length <= 9 ? "1.06em" : set.name.length <= 14 ? ".9em" : set.name.length <= 20 ? ".74em" : ".62em";
  return b;
}
/** Shelves full of tapes. With `pull`, a tape can be taken out, and a long shelf opens up to show the rest. */
export function shelf(p, { pull, most = 96, drop, things = [] } = {}) {
  const box = el("div", "shelf"), all = p.sets.flatMap((s) => Array.from({ length: s.count }, (_, i) => [s, i])), shown = all.slice(0, most);
  const one = ([s, i], at) => {
    const b = spine(s, i, pull ? "button" : "span");
    if (drop) b.style.animationDelay = Math.round(at * Math.min(45, 1500 / shown.length)) + "ms";
    if (pull) {
      b.set = s;
      b.setAttribute("aria-label", `${s.name}, ${s.count} ${s.count === 1 ? "tape" : "tapes"}`);
      b.setAttribute("aria-expanded", "false");
      if (i) b.tabIndex = -1;
      b.onclick = () => pull(s, box);
    }
    return b;
  };
  box.append(...shown.map(one));
  tidy(box, things.map(thing));
  if (drop) box.classList.add("drop");
  if (!pull) box.setAttribute("aria-hidden", "true");
  const over = all.length - shown.length;
  if (over <= 0) return box;
  if (!pull) return el("div", "", box, el("p", "closet", `And ${over.toLocaleString()} more in the closet.`));
  const rest = el("button", "small closet", `Show the other ${over.toLocaleString()} tapes`), wrap = el("div", "", box, rest);
  rest.onclick = () => { const next = box.querySelector(".thing"), list = all.slice(shown.length).map(one); list.forEach((b) => box.insertBefore(b, next)); rest.remove(); list[0].focus({ preventScroll: true }); };
  return wrap;
}
/** Small things that live on the shelf next to the tapes. */
const THINGS = {
  plant: '<svg viewBox="0 0 130 190"><g fill="none" stroke="#2c6b45" stroke-width="7" stroke-linecap="round"><path d="M65 122C64 90 62 66 58 34M66 122c4-32 14-52 32-70M64 122C56 96 44 82 24 74"/></g><g fill="#3d8a5b"><path d="M58 40C40 34 36 16 46 2c16 8 22 24 12 38zM96 56c-4-18 6-32 24-36 4 18-6 34-24 36zM28 78C12 82 2 72 0 56c16-2 28 6 28 22z"/><path d="M64 92c-18-2-26-14-24-28 16 0 26 12 24 28zM68 100c2-16 14-24 30-22 0 16-12 26-30 22z" fill="#2c6b45"/></g><path d="M28 118h74l-9 66a6 6 0 0 1-6 6H43a6 6 0 0 1-6-6z" fill="#d9531e"/><path d="M22 110h86v20H22z" fill="#b94413"/></svg>',
  mug: '<svg viewBox="0 0 130 110"><path d="M88 34h14c18 0 22 12 22 22 0 16-12 26-36 26" fill="none" stroke="#1f7f74" stroke-width="11"/><path d="M8 16h86v72a22 22 0 0 1-22 22H30A22 22 0 0 1 8 88z" fill="#1f7f74"/><path d="M8 16h86v12H8z" fill="#17635a"/><path d="M8 48h86v7H8zM8 62h86v7H8z" fill="#fff9f0"/></svg>',
  candles: '<svg viewBox="0 0 130 200"><path d="M58 196V120M22 112v8a18 18 0 0 0 18 18h50a18 18 0 0 0 18-18v-8" fill="none" stroke="#2b2b2f" stroke-width="9"/><path d="M30 186h70v14H30z" fill="#2b2b2f"/><path d="M65 196V120" stroke="#2b2b2f" stroke-width="9"/><g fill="#8f1d2c"><path d="M13 52h18v62H13zM56 32h18v86H56zM99 60h18v54H99z"/></g><path d="M13 52h18v10c-4 10-8 2-10 12-4-6-8-4-8-12zM56 32h18v14c-6 8-6 18-9 18s-3-10-9-12z" fill="#b3344a"/><g fill="#f2b233"><path d="M22 22c8 12 8 24 0 26-8-2-8-14 0-26zM65 0c9 13 9 26 0 29-9-3-9-16 0-29zM108 30c8 12 8 24 0 26-8-2-8-14 0-26z"/></g></svg>',
  gem: '<svg viewBox="0 0 110 96"><path d="M26 10h58l24 30-53 54L2 40z" fill="#e4799f"/><path d="M26 10l-24 30h30zM84 10l24 30H78z" fill="#f09db9"/><path d="M26 10h58l-6 30H32z" fill="#f7c3d4"/><path d="M32 40h46L55 94z" fill="#d45c87"/></svg>',
};
THINGS.cat = '<svg viewBox="0 0 250 120"><path class="tail" d="M214 92c22 2 30-8 26-22-3-10-14-10-14-2" fill="none" stroke="#e08a3c" stroke-width="13" stroke-linecap="round"/><path d="M40 112C30 70 74 34 130 34c58 0 96 30 94 78z" fill="#e89a4c"/><path d="M128 34c4 12 4 22 0 32M152 37c6 11 7 20 5 30M176 45c7 9 10 18 10 27" fill="none" stroke="#c9702a" stroke-width="7" stroke-linecap="round"/><path d="M16 60l4-30 20 14h24l20-14 4 30c6 34-10 52-36 52S10 94 16 60z" fill="#e89a4c"/><path d="M44 44v12M56 44v12" stroke="#c9702a" stroke-width="6" stroke-linecap="round"/><path class="shuteye" d="M26 76c4 5 11 5 15 0M62 76c4 5 11 5 15 0" fill="none" stroke="#3a1a12" stroke-width="4" stroke-linecap="round"/><g class="open" fill="#3a1a12"><circle cx="33" cy="76" r="6.5"/><circle cx="70" cy="76" r="6.5"/><g fill="#fff"><circle cx="35" cy="73.500" r="2.200"/><circle cx="72" cy="73.500" r="2.200"/></g></g><path d="M47 84h9l-4 5z" fill="#c2475a"/><path d="M36 92c-6 0-8 8-2 12h34c6-4 4-12-2-12-5 0-8 3-14 3s-11-3-16-3z" fill="#fbe9d3"/></svg><b class="z">z</b><b class="z">z</b>';
const SIZE = { cat: 0.36, plant: 0.74, mug: 0.4, candles: 0.8, gem: 0.34 };
/** Things share the last row with the tapes. If only one or none would fit, they get a row to themselves. */
function tidy(box, extra) {
  box.append(...extra);
  const fit = () => {
    const last = [...box.querySelectorAll(".spine")].at(-1);
    for (const t of extra) t.hidden = false;
    if (!last || !box.clientWidth) return;
    const here = extra.filter((t) => t.offsetTop === last.offsetTop);
    if (here.length > 1) for (const t of extra) t.hidden = !here.includes(t);
  };
  new ResizeObserver(fit).observe(box);
}
export function thing(name) { const t = el("span", "thing"); t.setAttribute("aria-hidden", "true"); t.innerHTML = THINGS[name] || ""; t.classList.add(name); t.style.setProperty("--s", SIZE[name] || 0.4);
  if (name === "cat") { let nap; t.addEventListener("click", () => { t.classList.add("awake"); clearTimeout(nap); nap = setTimeout(() => t.classList.remove("awake"), 2600); }); }
  return t; }

/** One tape lying down, label facing you. */
export function flat(tag, name, color, note = "") {
  const b = el(tag, "flat", el("span", "lab", el("i", "s1"), el("i", "s2"), el("span", "t", name), note ? el("span", "n", note) : null));
  b.style.setProperty("--c", color);
  return b;
}
/** The tape in the machine while everything is being read. */
export function cassette() {
  const box = el("div", "cass");
  box.setAttribute("aria-hidden", "true");
  const reel = (x, id) => `<g clip-path="url(#w${id})"><circle class="wound ${id}" cx="${x}" cy="190" r="60"/><g class="hub" style="transform-origin:${x}px 190px"><circle cx="${x}" cy="190" r="44" fill="#fff9f0"/><circle cx="${x}" cy="190" r="34" fill="#24141c"/>${[0, 60, 120, 180, 240, 300].map((a) => `<rect x="${x - 5}" y="156" width="10" height="13" fill="#fff9f0" transform="rotate(${a} ${x} 190)"/>`).join("")}</g></g>`;
  box.innerHTML = `<svg viewBox="0 0 720 400"><defs><clipPath id="wl"><rect x="62" y="104" width="150" height="172" rx="4"/></clipPath><clipPath id="wr"><rect x="508" y="104" width="150" height="172" rx="4"/></clipPath></defs><rect width="720" height="400" rx="10" fill="#24141c"/><rect x="6" y="6" width="708" height="3" fill="#4a3340"/><rect y="352" width="720" height="2" fill="#12080d"/><rect y="356" width="720" height="1.5" fill="#4a3340"/><rect x="62" y="104" width="150" height="172" rx="4" fill="#8b6a78"/><rect x="508" y="104" width="150" height="172" rx="4" fill="#8b6a78"/>${reel(137, "l")}${reel(583, "r")}<rect x="232" y="84" width="256" height="212" fill="#fff9f0"/><rect class="c" x="232" y="84" width="256" height="20"/><rect class="c" x="232" y="109" width="256" height="6"/><path d="M250 206H470M250 251H470" stroke="#dcc3b8" stroke-width="1.5"/><text class="a" x="250" y="188"/><text class="b" x="250" y="241"/><text class="b" x="250" y="285"/></svg>`;
  const [name, one, two] = box.querySelectorAll("text");
  return { box, set({ title, color, line1 = "", line2 = "", done = 0 }) {
    box.style.setProperty("--c", color);
    if (name.textContent !== title) { name.textContent = title; name.style.fontSize = Math.min(72, 560 / Math.max(6, title.length)) + "px"; }
    if (one.textContent !== line1) one.textContent = line1;
    if (two.textContent !== line2) two.textContent = line2;
    box.querySelector(".l").setAttribute("r", 100 - 42 * done);
    box.querySelector(".r").setAttribute("r", 58 + 42 * done);
  } };
}

/** A string of lights over the shelf. */
export function lights() {
  const box = el("div", "lights"), bulbs = [], n = 22, colors = ["#ffd36b", "#ff8fb0", "#7fe0cf", "#ffd36b", "#c9a6ff"];
  let wire = "M0 6";
  for (let i = 0; i < 4; i++) wire += `Q${i * 300 + 150} 44 ${(i + 1) * 300} 6`;
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * 1200, t = (x % 300) / 300, y = 6 + 76 * t * (1 - t); bulbs.push(`<g style="--d:${(i * 0.37) % 2.4}s"><path d="M${x} ${y}v7" stroke="#3a1a26" stroke-width="5"/><ellipse cx="${x}" cy="${y + 15}" rx="6.5" ry="9.5" fill="${colors[i % colors.length]}"/></g>`); }
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = `<svg viewBox="0 0 1200 56"><path d="${wire}" fill="none" stroke="#3a1a26" stroke-width="2.5"/>${bulbs.join("")}</svg>`;
  return box;
}
