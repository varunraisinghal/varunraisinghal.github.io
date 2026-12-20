const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const N = `(?:\\d+|${WORDS.slice(1).join("|")})`;
const STRONG = new RegExp(`^(?:(?:season|series) ${N}|limited series|miniseries)$`, "i");
const WEAK = new RegExp(`^(?:part|volume|vol\\.?|book|chapter|collection) ${N}$`, "i");
const PREVIEW = /\((?:season \d+ )?(?:official |final |teaser )*(?:trailer|teaser|clip|recap|preview|promo)(?: \d+)?\)$|^(?:season \d+ )?(?:official |final )?(?:trailer|teaser|clip|recap|preview|promo)(?: \d+)?:\s/i;

/** "Show: Season 2: Episode" gives "Show". Null when it isn't clearly a series. */
export function showName(title) {
  const p = title.split(/:\s+/);
  for (let i = 1; i < p.length; i++) if (STRONG.test(p[i])) return p.slice(0, i).join(": ");
  for (let i = 1; i < p.length - 1; i++) if (WEAK.test(p[i]) || new RegExp("^" + p[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \\d+$", "i").test(p[i])) return p.slice(0, i).join(": ");
  return null;
}

/** Netflix dates follow the account's region; pick the order that reads newest-first. */
export function parseDays(raw) {
  const split = raw.map((d) => (d || "").split(/[/.-]/).map(Number));
  const make = (p, order) => {
    if (p.length !== 3) return null;
    let [y, m, d] = p[0] > 999 ? p : order === "mdy" ? [p[2], p[0], p[1]] : [p[2], p[1], p[0]];
    if (y < 100) y += 2000;
    const t = new Date(y, m - 1, d, 12);
    return t.getMonth() === m - 1 && t.getDate() === d ? t.getTime() : null;
  };
  const tries = ["mdy", "dmy"].map((order) => {
    const days = split.map((p) => make(p, order));
    let bad = 0;
    days.forEach((t, i) => { if (t === null) bad += 1000; else if (i && days[i - 1] !== null && t > days[i - 1]) bad++; });
    return { days, bad };
  });
  return tries[1].bad < tries[0].bad ? tries[1].days : tries[0].days;
}

/** YouTube groups history under "Today", "Monday", "Dec 3" or "Nov 30, 2025". */
export function parseHeading(text, now = new Date()) {
  const noon = (d) => { d.setHours(12, 0, 0, 0); return d.getTime(); };
  const t = (text || "").trim();
  const ago = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return noon(d); };
  if (/^today$/i.test(t)) return ago(0);
  if (/^yesterday$/i.test(t)) return ago(1);
  const w = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(t.toLowerCase());
  if (w >= 0) return ago((now.getDay() - w + 7) % 7 || 7);
  if (!/^[a-z]{3,9}\.? \d{1,2}(, \d{4})?$/i.test(t)) return null;
  const hasYear = /\b\d{4}\b/.test(t);
  const d = new Date(hasYear ? t : `${t}, ${now.getFullYear()}`);
  if (Number.isNaN(d.getTime())) return null;
  if (!hasYear && d > now) d.setFullYear(d.getFullYear() - 1);
  return noon(d);
}

/** Remove previews and repeats, and fill in the show name. */
export function clean(events) {
  const seen = new Set();
  return events.filter((e) => e.title && !PREVIEW.test(e.title)).map((e) => ({ ...e, series: e.series || showName(e.title) })).filter((e) => {
    const k = [e.series, e.title, e.date ? new Date(e.date).toDateString() : "", e.date ? e.id : ""].join("|");
    return !seen.has(k) && seen.add(k);
  });
}

/** How many titles turn up on more than one day, so were watched again. */
export function rewatched(events) {
  const days = new Map();
  for (const e of events) if (e.date) { const k = String(e.id || [e.series, e.title].join("|")); days.set(k, (days.get(k) || new Set()).add(new Date(e.date).toDateString())); }
  return [...days.values()].filter((d) => d.size > 1).length;
}

const tally = (list, key) => { const m = new Map(); for (const e of list) { const k = key(e); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
const dayOf = (e) => new Date(e.date).toDateString();

/** Numbers for things with dates. year null means every year. */
export function recap(events, year) {
  const list = events.filter((e) => e.date && (!year || new Date(e.date).getFullYear() === year));
  const day = tally(list, dayOf)[0];
  return {
    total: list.length,
    list,
    episodes: list.filter((e) => e.series).length,
    shows: new Set(list.map((e) => e.series).filter(Boolean)).size,
    films: new Set(list.filter((e) => !e.series).map((e) => e.title)).size,
    days: new Set(list.map(dayOf)).size,
    top: tally(list, (e) => e.series),
    bigDay: day ? { date: new Date(day[0]), count: day[1], show: tally(list.filter((e) => dayOf(e) === day[0]), (e) => e.series)[0]?.[0] } : null,
    bars: year
      ? Array.from({ length: 12 }, (_, m) => [new Date(year, m, 1).toLocaleString(undefined, { month: "short" }), list.filter((e) => new Date(e.date).getMonth() === m).length])
      : (() => { const c = new Map(tally(list, (e) => String(new Date(e.date).getFullYear()))); const y = [...c.keys()].map(Number); return y.length ? Array.from({ length: Math.max(...y) - Math.min(...y) + 1 }, (_, i) => String(Math.min(...y) + i)).map((k) => [k, c.get(k) || 0]) : []; })(),
    people: tally(list, (e) => e.profile),
    services: tally(list, (e) => e.service),
    since: list.length ? list.reduce((m, e) => Math.min(m, e.date), Infinity) : null,
  };
}

const countable = (e) => e.episode || e.mins || (!e.series && e.service === "Hulu");
/** One year, plus what undated services contribute when they're counted in it. Those only add to totals, never to charts of when. */
export function thisYear(events, year) {
  const r = recap(events, year), seen = new Set();
  const more = events.filter((e) => { if (e.date || !e.counts || !countable(e)) return false; const k = [e.service, e.profile, e.series, e.title].join("|"); return !seen.has(k) && seen.add(k); });
  const list = [...r.list, ...more];
  return { ...r, list, total: list.length, dated: r.total, extra: [...new Set(more.map((e) => e.service))],
    episodes: list.filter((e) => e.series).length, shows: new Set(list.map((e) => e.series?.toLowerCase()).filter(Boolean)).size, films: new Set(list.filter((e) => !e.series).map((e) => e.title)).size, people: tally(list, (e) => e.profile) };
}

/** All time doesn't need dates, so it counts everything: the dated history plus what services only say you've seen. */
export function allTime(events) {
  const r = recap(events, null), seen = new Set();
  const more = events.filter((e) => { if (e.date) return false; const k = [e.service, e.profile, e.series, e.title].join("|"); return !seen.has(k) && seen.add(k); })
    // A bare name without a length could be a show or a movie, so it isn't counted as either.
    .filter((e) => e.series || e.mins || e.service === "Hulu");
  const list = [...r.list, ...more];
  return { ...r, list, total: list.length, dated: r.total, extra: [...new Set(more.map((e) => e.service))],
    episodes: list.filter((e) => e.series && (e.date || e.episode)).length,
    shows: new Set(list.map((e) => e.series?.toLowerCase()).filter(Boolean)).size,
    films: new Set(list.filter((e) => !e.series).map((e) => e.title)).size };
}

/** Numbers for things a service says you watched, but not when. One per show or film, per person. */
export function undated(events) {
  const seen = new Set(), list = [];
  for (const e of events) {
    if (e.date) continue;
    const name = e.series || e.title, k = [e.service, e.profile, name].join("|");
    if (!seen.has(k)) { seen.add(k); list.push({ ...e, name }); }
  }
  // Only shows where the service said which episodes.
  const eps = [...new Map(events.filter((e) => !e.date && e.series && e.series !== e.title).map((e) => [[e.service, e.series, e.id || e.title].join("|"), e])).values()];
  const watchers = new Map();
  for (const e of list) if (e.profile) watchers.set(e.name, new Set([...(watchers.get(e.name) || []), e.profile]));
  return {
    total: new Set(list.map((e) => e.service + e.name)).size,
    episodes: tally(eps, (e) => e.series),
    services: tally([...new Map(list.map((e) => [e.service + e.name, e])).values()], (e) => e.service),
    people: tally(list, (e) => e.profile),
    shared: [...watchers].filter(([, w]) => w.size > 1).sort((a, b) => b[1].size - a[1].size).map(([n, w]) => [n, [...w]]),
    titles: (service) => [...new Set(list.filter((e) => e.service === service).map((e) => e.name))].sort((a, b) => a.localeCompare(b)),
  };
}

const SEASON = /\s*[-–:,]?\s*\(?((?:season|series|part|volume) \d+)\)?$/i;
/** Same show name across seasons and services, and an episode name without the show in front. */
export function tidyShow(e) {
  let series = e.series, season = e.season ? `Season ${e.season}` : null, title = e.title;
  if (series) {
    const m = SEASON.exec(series);
    if (m && m.index > 2 && /season|series/i.test(m[1])) { season ||= m[1][0].toUpperCase() + m[1].slice(1); series = series.slice(0, m.index); }
    for (const p of [e.series, series]) if (title !== p && title.toLowerCase().startsWith(p.toLowerCase() + ":")) { title = title.slice(p.length + 1).trim(); break; }
  }
  const known = series && title !== series && title !== e.series;
  return { ...e, series, title, episode: known ? (season && !/^(season|series|limited|part|volume|book|chapter)\b/i.test(title) ? `${season}: ${title}` : title) : null };
}

/** Everything grouped by show: name, episodes newest first, and how many different ones. */
export function byShow(events) {
  const m = new Map();
  for (const e of events) if (e.series) { const k = e.series.toLowerCase(); if (!m.has(k)) m.set(k, { name: e.series, list: [] }); m.get(k).list.push(e); }
  return [...m.values()].map((s) => ({ ...s, count: s.list.filter((e) => e.date || e.episode).length, episodes: s.list.filter((e) => e.episode).sort((a, b) => (b.date || 0) - (a.date || 0) || a.episode.localeCompare(b.episode, undefined, { numeric: true })) })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const HOUR = (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
/** Some services only give the day. Those land exactly on an hour, and say nothing about when. */
const timed = (e) => { const d = new Date(e.date); return !(d.getMinutes() === 0 && d.getSeconds() === 0); };
const sum = (list) => list.reduce((a, e) => a + (e.mins || 0), 0);
const midnight = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
// A show watched at 1 AM belongs to the night before.
const tvDay = (t) => midnight(t - 5 * 3600e3);

/** Everything the story and the charts need for one year. Anything that can't be known comes back null. */
export function insights(events, year, now = new Date()) {
  const inYear = (y) => (e) => e.date && new Date(e.date).getFullYear() === y;
  // Everything that counts this year, and the part of it that has a date.
  const every = thisYear(events, year).list, list = events.filter(inYear(year)).sort((a, b) => a.date - b.date);
  if (!every.length) return null;
  const known = every.filter((e) => e.mins > 0), minutes = Math.round(sum(known));
  const firstOf = (l) => l.reduce((m, e) => (e.date && (!m || e.date < m) ? e.date : m), null);
  const shows = byShow(every).map((s) => ({ ...s, mins: Math.round(sum(s.list)), first: firstOf(s.list), on: [...new Set(s.list.map((e) => e.service))], dated: s.list.every((e) => e.date) }));
  const films = [...new Map(every.filter((e) => !e.series).map((e) => [e.title.toLowerCase(), e])).values()];

  // When
  const t = list.filter(timed), hours = Array(24).fill(0), week = Array(7).fill(0);
  for (const e of t) hours[new Date(e.date).getHours()]++;
  for (const e of list) week[new Date(timed(e) ? tvDay(e.date) : e.date).getDay()]++;
  const share = (from, to) => hours.reduce((a, c, h) => a + ((from < to ? h >= from && h < to : h >= from || h < to) ? c : 0), 0) / (t.length || 1);
  const clock = t.length >= 20 && t.length / (list.length || 1) > 0.3 ? { hours, peak: hours.indexOf(Math.max(...hours)), count: t.length } : null;
  const weekday = { counts: week, peak: week.indexOf(Math.max(...week)), weekend: (week[0] + week[6]) / (list.length || 1) };

  // Days, binges and streaks
  const days = new Map();
  for (const e of list) { const d = timed(e) ? tvDay(e.date) : midnight(e.date); if (!days.has(d)) days.set(d, []); days.get(d).push(e); }
  let binge = null;
  for (const [d, l] of days) for (const s of byShow(l)) if (!binge || s.count > binge.count) binge = { date: d, show: s.name, count: s.count, mins: Math.round(sum(s.list)) };
  if (binge && binge.count < 3) binge = null;
  const sorted = [...days.keys()].sort((a, b) => a - b);
  let streak = null, run = null;
  for (const d of sorted) { run = run && Math.round((d - run.to) / 864e5) === 1 ? { from: run.from, to: d, days: run.days + 1 } : { from: d, to: d, days: 1 }; if (!streak || run.days > streak.days) streak = run; }
  if (streak && streak.days < 3) streak = null;

  // This year against the same stretch of last year
  const cut = new Date(now); cut.setFullYear(year - 1);
  const before = events.filter((e) => inYear(year - 1)(e) && (year < now.getFullYear() || e.date <= cut.getTime()));
  const change = before.length >= 20 ? { was: before.length, pct: Math.round((list.length / before.length - 1) * 100), top: byShow(before)[0]?.name || null } : null;
  const older = new Set(events.filter((e) => e.date && new Date(e.date).getFullYear() < year && e.series).map((e) => e.series.toLowerCase()));
  const fresh = older.size ? shows.filter((s) => s.dated && !older.has(s.name.toLowerCase())) : [];

  // Your slot in the schedule
  const perDay = list.filter((e) => e.series).length / (days.size || 1), pct = (x) => Math.round(x * 100) + "%";
  let slot;
  if (perDay >= 4 && weekday.weekend > 0.45) slot = { name: "Weekend Marathon", why: `${pct(weekday.weekend)} of it was on a Saturday or Sunday, about ${Math.round(perDay)} episodes at a time.` };
  else if (clock) {
    const s = [["Late Night", share(22, 5), "after 10 PM"], ["Prime Time", share(18, 22), "between 6 and 10 PM"], ["The Matinee", share(12, 18), "between noon and 6 PM"], ["Breakfast TV", share(5, 12), "before noon"]].sort((a, b) => b[1] - a[1])[0];
    slot = { name: s[0], why: `${pct(s[1])} of what you watched was ${s[2]}.` };
  } else if (films.length / every.length > 0.35) slot = { name: "Movie Night", why: `${pct(films.length / every.length)} of what you watched was a movie or a special.` };
  else if (!list.length) slot = { name: "On Demand", why: "You watch on your own schedule, and your apps don't say when." };
  else if (perDay >= 3) slot = { name: "The Marathon", why: `When the TV was on, you got through about ${Math.round(perDay)} episodes.` };
  else slot = { name: "Appointment TV", why: `${days.size} ${days.size === 1 ? "day" : "days"} with something on, about ${Math.max(1, Math.round(perDay))} episode${Math.round(perDay) > 1 ? "s" : ""} at a time.` };

  return { year, total: every.length, minutes: known.length ? minutes : null, known: known.length / every.length, episodes: every.filter((e) => e.series).length, shows, films, clock, weekday, days, binge, streak, change, fresh, slot, first: list[0] || null, undated: [...new Set(every.filter((e) => !e.date).map((e) => e.service))] };
}

/** Genres by how much of them you watched, from what each service says about its titles. */
export function genres(list, info) {
  const m = new Map();
  for (const e of list) for (const g of info[(e.series || e.title).toLowerCase()]?.genres || []) m.set(g, (m.get(g) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}
export { HOUR };
