// The highlight reel, small enough to fit in a link. Only what the cards say goes in: no episode lists, no dates beyond the ones shown.
// The link's data sits after the #, which a browser never sends to the website it opens.
const HOME = "https://varunraisinghal.com/tv/r/#", MOST = 620; // bytes
const cutTo = (t) => String(t ?? "").slice(0, 70);
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
/** Clock time as minutes into the year, so 2 AM stays 2 AM on a phone in another time zone. */
const DAY = 1440;
const toMin = (t, year) => { if (!t) return 0; const d = new Date(t); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) - Date.UTC(year, 0, 1)) / 6e4); };
/** Numbers and lists as a few bytes each, instead of as text. */
function write(v, out = []) {
  if (Array.isArray(v)) { v.length < 32 ? out.push(200 + v.length) : out.push(254, v.length); v.forEach((k) => write(k, out)); return out; }
  if (v < 0) { out.push(252); v = -v; }
  if (v < 200) out.push(v);
  else if (v < 3272) { v -= 200; out.push(232 + (v >> 8), v & 255); }
  else if (v < 527560) { v -= 3272; out.push(244 + (v >> 16), (v >> 8) & 255, v & 255); }
  else out.push(253, (v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
  return out;
}
function read(b, p) {
  const k = b[p.at++], next = () => b[p.at++], list = (n) => Array.from({ length: n }, () => read(b, p));
  if (k === undefined) throw new Error("Cut short");
  if (k < 200) return k;
  if (k < 232) return list(k - 200);
  if (k < 244) return ((k - 232) << 8) + next() + 200;
  if (k < 252) return ((k - 244) << 16) + (next() << 8) + next() + 3272;
  if (k === 252) return -read(b, p);
  if (k === 254) return list(next());
  return next() * 2 ** 24 + (next() << 16) + (next() << 8) + next();
}
const toDate = (m, year) => (m ? new Date(year, 0, 1, 0, m).getTime() : 0);

function shrink(c, o, keep) {
  const words = [], at = (t) => { t = cutTo(t); let i = words.indexOf(t); if (i < 0) i = words.push(t) - 1; return i; };
  const { x, year, more = {}, cozy, months, gone, genre = [], club, tapes, yt, un, best } = c, min = (t) => toMin(t, year), day = (t) => Math.floor(toMin(t, year) / DAY) + 1, r = Math.round;
  const X = x && [r(x.minutes), Math.floor(x.known * 1e4), x.undated.map(at), x.episodes, x.films.length, x.shows.length,
    x.shows.slice(0, 5).map((s) => [at(s.name), s.count, r(s.mins), s.on.map(at), s.dated ? day(s.first) : 0]),
    x.first ? [at(x.first.series || x.first.title), day(x.first.date)] : 0, x.change ? [x.change.pct, x.change.was, x.change.top ? at(x.change.top) : -1] : 0,
    x.clock ? [x.clock.peak, x.clock.hours.map((h) => r((h / Math.max(...x.clock.hours)) * 99))] : 0, x.weekday.peak, x.streak ? [x.streak.days, day(x.streak.from), day(x.streak.to)] : 0,
    x.binge ? [x.binge.count, day(x.binge.date), at(x.binge.show), r(x.binge.mins)] : 0, x.fresh.length];
  const sets = keep.map((i) => [tapes.sets[i], i]);
  const data = [1, year, at(o.title), at(o.label), at(o.headline), (c.together ? 1 : 0) | (c.netflix ? 2 : 0), X,
    [more.days, more.on, more.now, min(more.late), more.peak, more.binge ? more.binge.map(min) : 0, more.gap, more.films ? [r(more.films.mins), more.films.long ? [at(more.films.long.title), r(more.films.long.mins)] : 0] : 0].map((v) => v || 0),
    cozy ? [at(cozy.name), cozy.count, cozy.top ? 1 : 0, ...[0, 27].map((a) => Array.from({ length: 27 }, (_, i) => (cozy.weeks.has(a + i) ? 2 ** i : 0)).reduce((p, q) => p + q, 0))] : 0,
    months ? months.map((m) => (m.name ? [at(m.name), m.all, r(m.mins)] : 0)) : 0,
    genre.length >= 2 ? [genre.slice(0, 4).map((g) => at(g[0])), genre[0][1], genre.total, genre.most ? 1 : 0] : 0,
    gone ? [gone.length, gone.slice(0, 3).map((s) => [at(s.name), s.count, day(s.last)])] : 0,
    club ? [at(club.name), words.push(club.why) - 1, club.facts.flatMap((f) => f.map(at))] : 0, tapes ? [tapes.total, sets.flatMap(([s, i]) => [at(s.name), s.count * 2 + (s.slim ? 1 : 0), i])] : 0,
    yt ? [yt.total, r(yt.minutes), yt.top ? at(yt.top) : -1, x ? [] : yt.channels.map(([k, v]) => [at(k), v])] : 0,
    [un.total, un.services.map((s) => at(s[0]))], best ? [at(best.name), best.count, [...new Set(best.list.map((e) => e.service))].map(at)] : 0, c.nodates.map(at)];
  return [write(data), new TextEncoder().encode(words.join("\n")), words];
}
/**
 * The whole reel as a link. A very full shelf leaves its smallest tapes in the closet, so the code stays easy to scan.
 * In the code it's written as digits, which take up a quarter less room there. Copied, it's the shorter letters.
 */
export async function toLink(c, o) {
  const sets = c.tapes?.sets || [], known = new Set(shrink(c, o, [])[2]), pack = async (keep) => {
    const [head, text] = shrink(c, o, keep), small = await through(text, new CompressionStream("deflate-raw"));
    return Uint8Array.from([head.length >> 8, head.length & 255, ...head, ...small]);
  };
  // Names already on another card cost next to nothing, so those tapes always make it. The rest come along in order, as many as fit.
  const free = [], others = [];
  let tapes = 0;
  sets.slice(0, 199).forEach((s, i) => { if (known.has(cutTo(s.name))) { free.push(i); tapes += s.count; } });
  for (let i = 0; i < Math.min(sets.length, 199) && tapes < 60; i++) if (!free.includes(i)) { others.push(i); tapes += sets[i].count; }
  let all = await pack(free);
  for (let n = others.length; n > 0; n--) { const more = await pack([...free, ...others.slice(0, n)].sort((a, b) => a - b)); if (more.length <= MOST) { all = more; break; } }
  return { home: HOME, link: HOME + b64(all), digits: BigInt("0x01" + [...all].map((v) => v.toString(16).padStart(2, "0")).join("")).toString() };
}
const bytesOf = (code) => {
  if (!/^\d{60,}$/.test(code)) return Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (k) => k.charCodeAt(0));
  const hex = BigInt(code).toString(16).slice(1);
  if (hex.length % 2) throw new Error("Cut short");
  return Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16));
};
/** The short form of a scanned link, for passing on. */
export const tidyLink = (code) => "#" + b64(bytesOf(code));

/** And back again: the same shapes cards(), picture() and play() take. Throws if the link was cut short. */
export async function fromLink(code) {
  const raw = bytesOf(code), size = raw[0] * 256 + raw[1], p = { at: 0 };
  if (raw.length < size + 3) throw new Error("Cut short");
  const d = read(raw.subarray(2, 2 + size), p), text = new TextDecoder().decode(await through(raw.slice(2 + size), new DecompressionStream("deflate-raw")));
  if (d[0] !== 1) throw new Error("Newer link");
  const [, year, T1, T2, T3, flags, X, M, cozy, months, genre, gone, club, tapes, yt, un, best, nodates] = d;
  const words = text.split("\n"), w = (i) => words[i] ?? "", on = (m) => toDate(m, year), onDay = (k) => (k ? toDate((k - 1) * DAY + 1, year) : 0), some = (k) => Array(Math.min(Math.max(0, k | 0), 5000)), colors = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const x = X && (() => {
    const [minutes, known, undated, episodes, films, shows, five, first, change, clock, weekday, streak, binge, fresh] = X;
    const real = five.map(([name, count, mins, at, start]) => ({ name: w(name), count, mins, on: at.map(w), dated: !!start, first: onDay(start) }));
    return { year, minutes, known: known / 1e4, undated: undated.map(w), episodes, films: some(films).fill(0), shows: [...real, ...some(shows - real.length).fill({ name: "", count: 0, mins: 0, on: [] })],
      first: first ? { title: w(first[0]), date: onDay(first[1]) } : null, change: change ? { pct: change[0], was: change[1], top: change[2] < 0 ? null : w(change[2]) } : null,
      clock: clock ? { peak: clock[0], hours: clock[1] } : null, weekday: { peak: weekday }, streak: streak ? { days: streak[0], from: onDay(streak[1]), to: onDay(streak[2]) } : null,
      binge: binge ? { count: binge[0], date: onDay(binge[1]), show: w(binge[2]), mins: binge[3] } : null, fresh: some(fresh).fill(0) };
  })();
  const { LABELS } = await import("./tape.js");
  let left = 400;
  const sets = tapes ? Array.from({ length: tapes[1].length / 3 }, (_, k) => { const [name, c, i] = tapes[1].slice(k * 3, k * 3 + 3), count = Math.min(c >> 1, left); left -= count; return { name: w(name), count, slim: !!(c & 1), color: LABELS[i % colors.length], style: i % 3 }; }) : [], named = sets.reduce((a, s) => a + s.count, 0);
  if (tapes && tapes[0] > named) sets.push({ name: "", count: Math.min(tapes[0] - named, 5000), color: LABELS[0], style: 0 });
  const weeks = cozy ? [0, 1].flatMap((a) => Array.from({ length: 27 }, (_, i) => (Math.floor(cozy[3 + a] / 2 ** i) % 2 ? a * 27 + i : -1))).filter((i) => i >= 0) : [];
  const G = genre ? genre[0].map((g, i) => [w(g), i ? 0 : genre[1]]) : [];
  if (genre) { G.total = genre[2]; G.most = !!genre[3]; }
  return { title: w(T1), label: w(T2), headline: w(T3), year, cards: {
    x, year, together: !!(flags & 1), netflix: !!(flags & 2), info: {}, nodates: nodates.map(w),
    more: { days: M[0], on: M[1], now: M[2], late: on(M[3]), peak: M[4], binge: M[5] ? M[5].map(on) : null, gap: M[6], films: M[7] ? { mins: M[7][0], long: M[7][1] ? { title: w(M[7][1][0]), mins: M[7][1][1] } : null } : null },
    cozy: cozy ? { name: w(cozy[0]), count: cozy[1], top: !!cozy[2], weeks: new Set(weeks) } : null,
    months: months ? months.map((m, i) => ({ month: new Date(year, i, 1).toLocaleString(undefined, { month: "short" }), long: new Date(year, i, 1).toLocaleString(undefined, { month: "long" }), name: m ? w(m[0]) : null, all: m ? m[1] : 0, mins: m ? m[2] : 0 })) : null,
    genre: G, gone: gone ? [...gone[1].map(([name, count, last]) => ({ name: w(name), count, last: onDay(last) })), ...some(gone[0] - gone[1].length).fill({ name: "" })] : null,
    club: club ? { name: w(club[0]), why: w(club[1]), facts: Array.from({ length: club[2].length / 2 }, (_, i) => [w(club[2][i * 2]), w(club[2][i * 2 + 1])]), year } : null, tapes: tapes ? { total: tapes[0], sets, most: Math.min(60, named || 1) } : null,
    yt: yt ? { total: yt[0], minutes: yt[1], top: yt[2] < 0 ? null : w(yt[2]), channels: yt[3].map(([k, v]) => [w(k), v]) } : null,
    un: { total: un[0], services: un[1].map((i) => [w(i), 0]) }, best: best ? { name: w(best[0]), count: best[1], list: best[2].map((i) => ({ service: w(i) })) } : null } };
}
