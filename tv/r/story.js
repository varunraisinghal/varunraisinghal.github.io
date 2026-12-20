// The recap as a set of full-screen cards: tape labels, a tape counter, a shelf that fills up.
import { HOUR } from "./stats.js";
import { LABELS, flat, light, shelf, thing } from "./tape.js";
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const n = (x) => Math.round(x).toLocaleString();
const day = (t, o = { month: "long", day: "numeric" }) => new Date(t).toLocaleDateString(undefined, o);
const many = (x, w, ws = w + "s") => `${n(x)} ${x === 1 ? w : ws}`;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const hoursOf = (m) => (m >= 90 ? many(m / 60, "hour") : many(m, "minute"));

/** A number that counts up once, as its card opens. On the dark cards every digit sits on its own wheel. */
function counter(to, wheels) {
  const b = el("b", "huge" + (wheels ? " wheels" : "")), write = (v) => { const t = n(v); if (wheels) { if (b.textContent !== t) b.replaceChildren(...[...t].map((c) => el("i", /\d/.test(c) ? "" : "gap", c))); } else b.textContent = t; };
  b.style.setProperty("--len", n(to).length);
  write(to);
  b.start = () => {
    if (calm) return;
    const t0 = performance.now(), step = (t) => { const k = Math.min(1, (t - t0) / 1300); write(Math.round(to * (1 - (1 - k) ** 4))); if (k < 1 && b.isConnected) requestAnimationFrame(step); else write(to); };
    requestAnimationFrame(step);
  };
  return b;
}
/** One small tape for each episode, or one crossed-off day for each day. */
const blocks = (c, kind = "mini") => { const d = el("div", "blocks " + kind, ...Array.from({ length: Math.min(c, 60) }, () => el("i"))); d.setAttribute("aria-hidden", "true"); return d; };
const line = (...t) => el("p", "say", ...t);
const small = (t) => el("p", "aside", t);
/** The line that comes in a moment later and turns the number around. */
const extra = (...t) => (t = t.filter(Boolean)).length ? el("p", "extra", t.join(" ")) : null;
const pct = (a, b) => Math.round((a / b) * 100);
const clockAt = (t) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
/** "almost 2 days", "3 and a half days" */
const daysOf = (m) => { const d = m / 1440, w = Math.floor(d), f = d - w; return f < 0.2 ? `${n(w)} ${w === 1 ? "day" : "days"}` : f > 0.8 ? `almost ${n(w + 1)} days` : f > 0.35 && f < 0.65 ? `${w === 1 ? "a day" : n(w)} and a half${w === 1 ? "" : " days"}` : `more than ${n(w)} ${w === 1 ? "day" : "days"}`; };
/** How far the tape itself would reach. On the six-hour setting it runs at 11.12 millimeters a second, so this only counts what was watched. */
const reel = (m) => { const km = m * 60 * 11.12e-6, far = /US$/.test(navigator.language) ? km * 0.6214 : km; return far >= 1 ? `Unroll all that tape and it would stretch about ${far < 10 ? (Math.round(far * 10) / 10).toLocaleString() : n(far)} ${/US$/.test(navigator.language) ? (far < 1.05 ? "mile" : "miles") : "km"}.` : ""; };
const lengthOf = (m) => [m >= 60 ? `${Math.floor(m / 60)} hr` : "", m % 60 ? `${Math.round(m % 60)} min` : ""].filter(Boolean).join(" ");
const giant = (t) => { const h = el("h2", "giant", t); h.style.setProperty("--len", Math.max(6, Math.min(t.length, 26))); return h; };

/** A rental card for whoever this is. */
export function clubCard(m) {
  const d = el("div", "member", el("header", "", el("b", "", "TV Wrapped Video Club"), el("span", "", String(m.year))), el("div", "in", el("p", "who", el("b", "", "Member"), el("span", "", m.name)), ...m.facts.map(([k, v]) => el("p", "", el("b", "", k), el("span", "", v)))), el("footer"));
  d.querySelector(".who span").style.fontSize = Math.min(1, 16 / Math.max(1, m.name.length)) + "em";
  return d;
}
/** Twelve tapes, one a month. An empty month leaves a gap. */
export const yearShelf = (months, o = {}) => { const now = months.findLastIndex((m) => m.name); const s = shelf({ sets: months.slice(0, now + 1).map((m, i) => ({ name: m.name || "", count: 1, color: m.name ? LABELS[i % LABELS.length] : "#8a7b80", style: i % 3, month: m.month })) }, o); s.classList.add("months"); s.querySelectorAll(".spine").forEach((b, i) => { b.querySelector(".no").textContent = months[i].month; if (!months[i].name) b.classList.add("gap"); }); return s; };

/**
 * Which cards this person gets. Only ones with something true to say, in the order you'd find yourself out:
 * how much, then when, then what (a guess before the answer), then all of it on a shelf, then who that makes you.
 * Nothing before the guess names a show from this year, apart from the very first one you put on.
 */
export function cards({ x, best, nodates = [], yt, un, info, year, together, netflix, tapes, cozy, months, gone, club, genre = [], more = {} }) {
  const out = [], you = together ? "you all" : "you", your = together ? "Your household's" : "Your";
  const add = (color, name, ...kids) => out.push({ color, name, kids, look: "label" });
  const look = (l, color) => { const c = out.at(-1); c.look = l; if (color) c.paint = color; };
  const tint = (name) => tapes?.sets.find((t) => t.name === name)?.color;
  /** A show's name, with its picture beside it when there is one. A picture that won't load leaves no hole. */
  const titled = (name) => {
    const src = info[name.toLowerCase()]?.art, h = giant(name);
    if (!src) return h;
    const img = Object.assign(el("img", "still"), { alt: "" }), box = el("div", "duo", h, img);
    img.onerror = () => { img.remove(); box.className = "solo"; };
    img.src = src;
    return box;
  };
  if (x) {
    // How much
    if (x.minutes > 60) {
      const daysWorth = x.minutes / 1440;
      add(1, "Minutes", line(`In ${year}, ${you} watched TV for`), counter(x.minutes, true), line("minutes"), el("ul", "turn", el("li", "", el("b", "", n(x.minutes / 60)), el("span", "", "hours")), daysWorth >= 1 ? el("li", "", el("b", "", daysWorth < 10 ? (Math.round(daysWorth * 10) / 10).toLocaleString() : n(daysWorth)), el("span", "", "full days, no sleep")) : null, x.first && x.minutes / more.days >= 1 ? el("li", "", el("b", "", x.minutes / more.days >= 90 ? (Math.round(x.minutes / more.days / 6) / 10).toLocaleString() : n(x.minutes / more.days)), el("span", "", `${x.minutes / more.days >= 90 ? "hours" : "minutes"} a day, every day`)) : null), x.known < 0.95 || x.undated.length ? small([x.known < 0.95 ? `Counted from the ${n(x.known * 100)}% of titles with a known length, so the real number is higher.` : "", x.undated.length && !x.first ? `${x.undated.join(" and ")} ${x.undated.length > 1 ? "don't" : "doesn't"} say when you watched something, so this is everything.` : x.undated.length ? `Counts ${x.undated.join(" and ")} too, which ${x.undated.length > 1 ? "don't" : "doesn't"} say when you watched something.` : ""].filter(Boolean).join(" ")) : null);
      look("deck");
    }
    const c = x.episodes || x.films.length;
    add(2, "Episodes", counter(c), blocks(c), line(x.episodes ? `${x.episodes === 1 ? "episode" : "episodes"} of ${many(x.shows.length, "show")}` : x.films.length === 1 ? "movie" : "movies", x.episodes && x.films.length ? `, plus ${many(x.films.length, "movie or special", "movies and specials")}.` : "."), x.first ? small(`The first thing ${you} put on was ${x.first.series || x.first.title}, on ${day(x.first.date)}.`) : null);
    if (x.episodes >= 20 && !x.undated.length) { const each = (more.days * 24) / x.episodes; out.at(-1).kids.splice(3, 0, extra(each < 1.5 ? "That's one about every hour, day and night, all year." : each < 36 ? `That's a new one every ${n(each)} hours, all year long.` : `That's one every ${n(each / 24)} days, all year long.`)); }
    look("solid");
    if (x.change && Math.abs(x.change.pct) >= 5) add(4, "Last year", line(`Next to the same stretch of ${year - 1}, that's`), giant(`${Math.abs(x.change.pct)}% ${x.change.pct > 0 ? "more" : "less"}`), x.change.top ? line(`Back then it was all about ${x.change.top}.`) : null, extra(`${n(x.change.was)} things by this point last year. ${n(more.now)} this time.`), netflix ? small("Netflix only keeps the last time you watched something, so older years can run a little low.") : null);
    // When
    if (x.clock) {
      const max = Math.max(...x.clock.hours);
      const chart = el("div", "clock", ...Array.from({ length: 24 }, (_, i) => { const h = (i + 5) % 24, b = el("i", h === x.clock.peak ? "peak" : ""); b.style.setProperty("--h", x.clock.hours[h] / max); return el("div", "", b, el("span", "", i % 6 === 0 ? HOUR(h) : "")); }));
      chart.setAttribute("role", "img");
      chart.setAttribute("aria-label", `Busiest hour: ${HOUR(x.clock.peak)}`);
      add(6, "Time of day", line(`${your} busiest hour`), giant(HOUR(x.clock.peak)), chart, line(`Mostly on ${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][x.weekday.peak]}.`), extra(more.late ? `Latest night: still going at ${clockAt(more.late)} on ${day(more.late)}.` : more.peak > 4 ? `${n(more.peak)} different times, you hit play between ${HOUR(x.clock.peak)} and ${HOUR((x.clock.peak + 1) % 24)}.` : ""));
      look("deck");
    }
    if (x.streak?.days >= 4) { add(2, "Longest streak", line("Longest streak without a night off"), counter(x.streak.days), blocks(x.streak.days, "crosses"), line(`days in a row, ${day(x.streak.from)} to ${day(x.streak.to)}.`), extra(`In all, something was on ${n(more.on)} of ${n(more.days)} days. ${more.on / more.days >= 0.95 ? "That's basically every day." : more.on / more.days > 0.5 ? `That's ${pct(more.on, more.days)}% of the year.` : ""}`)); look("wall"); }
    // What. The guess comes first, so the answer lands.
    const top = x.shows[0];
    const clear = x.shows.length >= 3 && top.count > x.shows[1].count && x.shows[2].count > 1, said = { name: null };
    if (clear) {
      const three = x.shows.slice(0, 3).map((s, i) => [s, i]).sort((a, b) => a[0].name.localeCompare(b[0].name)), list = el("ol", "pile guess", ...three.map(([s, i], k) => {
        const b = flat("button", s.name, LABELS[k + 3]);
        b.onclick = (e) => { e.stopPropagation(); said.name = s.name; said.rank = i + 1; list.querySelectorAll("button").forEach((q) => q.setAttribute("aria-pressed", q === b)); b.dispatchEvent(new CustomEvent("onward", { bubbles: true })); };
        b.setAttribute("aria-pressed", "false");
        return el("li", "", b);
      }));
      add(0, "Your guess", line(`Before we show ${you}. Which of these did ${you} watch the most?`), list, small("Tap the one you think it is."));
      look("wall");
      Object.assign(out.at(-1), { ask: true, next: "Just tell me" });
    }
    if (top?.count > 1) {
      const verdict = el("p", "verdict");
      add(5, "Top show", verdict, line(`${your} show of the year`), titled(top.name), line(`${many(top.count, "episode")}${top.mins > 60 ? `, ${hoursOf(top.mins)}` : ""} on ${top.on.join(" and ")}${top.dated ? `, starting ${day(top.first)}` : ""}.`), extra(top.mins > 60 && x.known > 0.9 && pct(top.mins, x.minutes) >= 5 && pct(top.mins, x.minutes) < 100 ? `That's ${pct(top.mins, x.minutes)}% of everything you watched.` : "", top.mins >= 1440 ? `Back to back, it's ${daysOf(top.mins)} without getting up.` : ""), nodates.length ? small(`Goes by episodes watched in ${year}. ${nodates.join(" and ")} ${nodates.length > 1 ? "don't" : "doesn't"} say when you watched something, so ${nodates.length > 1 ? "they count" : "it counts"} toward all time instead.`) : null);
      look("label", tint(top.name));
      out.at(-1).enter = () => { verdict.hidden = !said.name; verdict.textContent = said.rank === 1 ? "You knew it." : `You said ${said.name}. That was number ${said.rank}.`; };
    }
    if (x.shows.length >= 3) {
      const five = x.shows.slice(0, 5);
      add(3, "Top shows", line(`${your} top ${five.length}`), el("ol", "pile five", ...five.map((s, i) => { const li = el("li", "", flat("span", s.name, tint(s.name) || LABELS[i], many(s.count, "episode"))); li.style.setProperty("--w", 0.62 + 0.38 * (s.count / five[0].count)); li.style.animationDelay = (five.length - 1 - i) * 130 + "ms"; return li; })), extra(x.shows.length > 7 && x.known > 0.9 && x.minutes > 60 ? `You watched ${n(x.shows.length)} shows, but these ${five.length} took ${pct(five.reduce((a, s) => a + s.mins, 0), x.minutes)}% of your time.` : ""), x.fresh.length ? small(`${many(x.fresh.length, "show")} ${x.fresh.length === 1 ? "was" : "were"} new to ${you} this year.`) : null);
      look("wall");
    }
    if (x.binge?.count >= 4) {
      add(5, "Biggest binge", line(`${day(x.binge.date, { weekday: "long", month: "long", day: "numeric" })}. One day,`), counter(x.binge.count), blocks(x.binge.count), line(`episodes of ${x.binge.show}${x.binge.mins > 60 ? `. That's ${hoursOf(x.binge.mins)}` : ""}.`), extra(more.binge && more.binge[1] - more.binge[0] > 36e5 ? `The first one was on at ${clockAt(more.binge[0])}. The last one was on at ${clockAt(more.binge[1])}.` : ""));
      look("solid", tint(x.binge.show));
    }
    if (cozy) {
      const cells = el("div", "weeks", ...Array.from({ length: 53 }, (_, i) => el("i", cozy.weeks.has(i) ? "y" : "")));
      cells.setAttribute("aria-hidden", "true");
      add(1, "Comfort show", line(`${your} comfort show${cozy.top && clear ? "? Same one." : ""}`), giant(cozy.name), line(together ? `It was on in ${cozy.count} different weeks.` : `You put it on in ${cozy.count} different weeks.`), cells, small("One square for every week of the year."), extra(more.gap > 0 && more.gap <= 28 ? `The longest you went without it was ${many(more.gap, "day")}.` : ""));
      look("label", tint(cozy.name));
    }
    if (x.films.length >= 4) {
      const f = more.films;
      add(4, "Movies", line(together ? "And the movies" : "And then, the movies"), counter(x.films.length), line(`movies and specials${f.mins > 90 ? `. That's ${hoursOf(f.mins)}` : ""}.`), extra(f.long?.mins >= 60 ? `The longest was ${f.long.title}, at ${lengthOf(f.long.mins)}.` : ""));
      look("solid", "#1c7c78");
    }
    if (months) { const big = [...months].sort((a, b) => b.mins - a.mins || b.all - a.all)[0]; add(3, "Month by month", line(`${your} year, one tape a month`), yearShelf(months, { drop: true }), small("Whatever was on the most that month."), extra(`${big.long} was your biggest, with ${many(big.all, "thing")}${big.mins > 90 ? ` and ${hoursOf(big.mins)}` : ""}.`)); look("wall"); }
    if (genre.length >= 2) { const all = genre.total, g = genre[0]; add(1, "Genres", line(`${your} kind of thing`), giant(g[0]), line(`Then ${genre.slice(1, 4).map((q) => q[0]).join(", ")}.`), extra(all && genre.most ? `${pct(g[1], all) >= 99 ? "Nearly all" : `${pct(g[1], all)}%`} of what you watched had some ${g[0].toLowerCase()} in it.` : "")); look("solid", "#6d2f5f"); }
    if (gone) {
      const few = gone.slice(0, 3);
      add(6, "Never went back", line("Started, then never went back to"), el("ol", "pile gone", ...few.map((s, i) => el("li", "", flat("span", s.name, LABELS[(i * 2 + 3) % LABELS.length], `${many(s.count, "episode")}, ${day(s.last, { month: "short", day: "numeric" })}`)))), line(gone.length > 3 ? `And ${n(gone.length - 3)} more. No judgment.` : "No judgment."));
      look("deck");
    }
    if (best?.count > (top?.count || 0) && ![top?.name, cozy?.name].some((t) => t?.toLowerCase() === best.name.toLowerCase())) {
      const on = [...new Set(best.list.map((e) => e.service))];
      add(4, "All time", line(`${your} most watched show of all time`), titled(best.name), line(`${many(best.count, "episode")} on ${on.join(" and ")}.`), el("p", "keep", "Do not tape over!"));
      look("label", "#8c1f38");
    }
  }
  if (un.total >= 3) add(3, "No dates", line(`All time on ${un.services.map((s) => s[0]).join(" and ")},`), counter(un.total), line(`shows and movies. ${un.services.length > 1 ? "Those apps don't" : "That app doesn't"} say when, so ${un.services.length > 1 ? "they're" : "it's"} not in your ${year}.`));
  if (yt?.total) { add(6, "YouTube", line("And then there's YouTube"), counter(yt.total), line(`${yt.total === 1 ? "video" : "videos"}${yt.minutes > 60 ? `, ${hoursOf(yt.minutes)}` : ""}${yt.top ? `, most of all from ${yt.top}` : ""}.`)); look("deck"); }
  if (!x && yt?.channels?.length >= 3) add(3, "Top channels", line(`The channels ${you} kept coming back to`), el("ol", "lineup", ...yt.channels.map(([name, c]) => { const li = el("li", "", el("b", "", name), el("span", "", many(c, "video"))); li.style.setProperty("--w", c / yt.channels[0][1]); return li; })));
  // All of it, on one shelf
  if (x?.minutes > 60 && tapes?.total) { add(1, "Tapes", line(`If ${you} had taped all of it, ${you} would fill`), el("h2", "fill", many(tapes.total, "tape")), shelf(tapes, { most: tapes.most || 60, drop: true }), extra(reel(x.minutes))); look("wall"); }
  // Who that makes you
  if (club) {
    const save = el("button", "keepcard", "Save this card");
    save.onclick = (e) => { e.stopPropagation(); download(clubPicture(club), "my-video-club-card.png"); };
    add(0, "Video club card", clubCard(club), el("div", "cardfoot", line(club.why), save));
    look("wall");
  }
  return out;
}
const download = (canvas, name) => canvas.toBlob((b) => {
  // A phone's share sheet is where "Save image" lives.
  const file = new File([b], name, { type: "image/png" });
  if (matchMedia("(pointer: coarse) and (hover: none)").matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = el("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });

/** The machine on the first card. Its clock was never set, obviously. */
function vcr(label, color) {
  const tape = flat("div", label, color), clock = el("b", "time", "12:00"), slot = el("div", "slot"), m = el("div", "vcr", el("div", "tv", tape), el("div", "machine", thing("cat"), slot, el("div", "face", clock, el("span", "keys", ...["back", "play", "next", "stop"].map((k) => el("i", k)))))) ;
  m.setAttribute("aria-hidden", "true");
  m.load = async () => {
    const a = tape.getBoundingClientRect(), b = slot.getBoundingClientRect(), dy = b.top + b.height / 2 - a.top - a.height / 2, k = (b.width - 12) / a.width;
    await tape.animate([{ transform: "none" }, { transform: `translateY(${dy}px) scale(${k})`, offset: 0.6 }, { transform: `translateY(${dy}px) scale(${k * 0.97})`, filter: "brightness(.35)", offset: 0.9 }, { transform: `translateY(${dy}px) scale(${k * 0.96})`, filter: "brightness(.05)" }], { duration: 900, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" }).finished;
    clock.textContent = "PLAY";
    clock.classList.add("on");
    await new Promise((r) => setTimeout(r, 420));
  };
  return m;
}

/** Show the cards. Resolves when the person is done. */
export function play(list, { title, share, label, color = LABELS[0], lead, also, last = "Look through it all" }) {
  return new Promise((done) => {
    const box = el("dialog", "story"), head = el("div", "ticks"), stage = el("div", "stage"), wipe = el("div", "wipe", ...[5, 2, 1].map((h) => { const i = el("i"); i.style.flexGrow = h; return i; }));
    const all = [{ opening: true }, ...list, { closing: true }];
    let at = -1, moving = false;
    const ticks = all.map((c, i) => { const b = el("button", ""); b.setAttribute("aria-label", c.opening ? "Start" : c.closing ? "Summary" : c.name); b.onclick = (e) => { e.stopPropagation(); go(i); }; head.append(b); return b; });
    const close = el("button", "shut", "Close");
    const next = el("button", "next", "Next"), back = el("button", "back", "Back");
    /** Whatever ends up on a card, it stays between the top bar and the buttons. */
    const fit = () => {
      const card = stage.querySelector(".card");
      if (!card) return;
      card.style.zoom = "";
      const top = parseFloat(getComputedStyle(stage).paddingTop), room = stage.clientHeight - top - (innerHeight - next.parentElement.getBoundingClientRect().top) - 10;
      for (let k = 1, i = 0; i < 4; i++) { const h = card.getBoundingClientRect().height; if (h <= room) break; k *= Math.max(0.5, (room / h) * 0.99); card.style.zoom = k; }
    };
    const draw = (i) => {
      const c = all[i];
      stage.replaceChildren();
      stage.className = "stage" + (c.opening ? " opening" : c.closing ? " closing" : "");
      box.className = "story " + (c.opening ? "wall start" : c.closing ? "wall" : c.look);
      box.style.setProperty("--c", c.paint || LABELS[c.color % LABELS.length] || color);
      box.classList.toggle("light", c.look === "solid" && light(c.paint || LABELS[c.color % LABELS.length]));
      if (c.opening) stage.append(el("h2", "name", title), vcr(label, color));
      else if (c.closing) {
        const canvas = share(), save = el("button", lead ? "" : "solid", "Save my shelf"), more = el("button", "", last);
        const one = ([text, go], cls) => { const b = el("button", cls, text); b.onclick = (e) => { e.stopPropagation(); go(b); }; return b; };
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", "Your recap as one picture");
        save.onclick = (e) => { e.stopPropagation(); download(canvas, "my-tv-wrapped.png"); };
        more.onclick = (e) => { e.stopPropagation(); box.close(); };
        stage.append(canvas, el("div", "end", thing("cat"), el("h2", "name", "Be kind, rewind."), el("div", "both", lead ? one(lead, "solid") : null, save, also ? one(also, "") : null, more)));
      } else { stage.append(el("div", "card", ...c.kids)); c.enter?.(); }
      fit();
      ticks.forEach((b, k) => { b.className = k < i ? "past" : k === i ? "now" : ""; });
      back.hidden = i === 0;
      next.hidden = i === all.length - 1;
      next.textContent = c.next || (i ? "Next" : "Press play");
      stage.querySelectorAll(".huge").forEach((b) => b.start?.());
    };
    const go = async (i) => {
      if (moving || i < 0 || i >= all.length || i === at) return;
      const first = at < 0;
      at = i;
      if (first || calm) return draw(i);
      moving = true;
      const c = all[i], paint = c.opening || c.closing ? color : c.paint || LABELS[c.color % LABELS.length] || color;
      // The tape goes in before anything plays.
      if (stage.firstChild && i === 1 && stage.classList.contains("opening")) await stage.querySelector(".vcr").load();
      [...wipe.children].forEach((b) => { b.style.background = paint; });
      const run = (from, to, origin) => Promise.all([...wipe.children].map((b, k) => { b.style.transformOrigin = origin; return b.animate([{ transform: `scaleX(${from})` }, { transform: `scaleX(${to})` }], { duration: 320, delay: k * 60, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" }).finished; }));
      await run(0, 1, "left");
      draw(i);
      await run(1, 0, "right");
      moving = false;
    };
    next.onclick = (e) => { e.stopPropagation(); go(at + 1); };
    back.onclick = (e) => { e.stopPropagation(); go(at - 1); };
    close.onclick = () => box.close();
    stage.addEventListener("onward", () => setTimeout(() => go(at + 1), calm ? 0 : 380));
    // A card with something to tap on doesn't turn when you miss it.
    stage.onclick = (e) => all[at].ask || go(at + (e.clientX < innerWidth * 0.3 ? -1 : 1));
    box.onkeydown = (e) => { if (["ArrowRight", "ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && e.target.tagName !== "BUTTON")) { e.preventDefault(); go(at + 1); } if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); go(at - 1); } };
    const watch = new ResizeObserver(fit);
    watch.observe(stage);
    box.onclose = () => { watch.disconnect(); box.remove(); document.body.style.overflow = ""; done(); };
    box.append(stage, wipe, head, close, el("div", "steer", back, next));
    document.body.append(box);
    document.body.style.overflow = "hidden";
    box.showModal();
    go(0);
    next.focus({ focusVisible: false });
  });
}

/** One picture to send to friends: your shelf, at phone-story size. */
export function picture({ x, title, year, yt, together, tapes }) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), W = (c.width = 1080), H = (c.height = 1920);
  const INK = "#2c0f1a", PAPER = "#fff9f0", hand = (z) => { g.fontStretch = "normal"; g.font = `${z}px Hand, Print, cursive`; }, print = (z, w = 800, s = "condensed") => { if (w === 800) { g.fontStretch = "normal"; g.font = `400 ${z * 0.86}px Title, serif`; return; } g.font = `${w} ${z}px Print, sans-serif`; g.fontStretch = s; };
  g.fillStyle = "#eebfc4"; g.fillRect(0, 0, W, H);
  const fit = (set, t, size, max) => { do set(size); while (g.measureText(t).width > max && (size -= 2) > 22); return size; };
  const cutTo = (t, max) => { if (g.measureText(t).width <= max) return t; while (t.length > 3 && g.measureText(t + "…").width > max) t = t.slice(0, -1); return t.trim() + "…"; };
  g.fillStyle = INK; g.textBaseline = "alphabetic";
  // The title on two lines when it's long.
  const words = title.split(" "); let lines = [title]; print(118);
  if (g.measureText(title).width > W - 140) { let best = 1, d = Infinity; for (let i = 1; i < words.length; i++) { const m = Math.max(g.measureText(words.slice(0, i).join(" ")).width, g.measureText(words.slice(i).join(" ")).width); if (m < d) { d = m; best = i; } } lines = [words.slice(0, best).join(" "), words.slice(best).join(" ")]; }
  const size = Math.min(...lines.map((l) => fit(print, l, 118, W - 140))); print(size);
  let y = 110; for (const l of lines) { y += size * 0.98; g.fillText(l, 70, y); }
  const board = (top) => { g.fillStyle = "#b87355"; g.fillRect(50, top, W - 100, 5); g.fillStyle = "#965440"; g.fillRect(50, top + 5, W - 100, 22); g.fillStyle = "#d9a5ac"; g.fillRect(50, top + 27, W - 100, 12); };
  y += 60;
  const all = (tapes?.sets || []).flatMap((s) => Array.from({ length: s.count }, (_, i) => [s, i]));
  if (all.length) {
    const named = all.filter(([s]) => s.name), rows = named.length > 40 ? 3 : named.length > 18 ? 2 : 1, room = rows * 22, shown = named.slice(0, Math.max(room, 22 * rows)), per = Math.ceil(shown.length / rows), w = Math.min(62, Math.floor((W - 140) / per)), h = rows === 1 ? 400 : rows === 2 ? 320 : 262;
    for (let r = 0; r < rows; r++) {
      shown.slice(r * per, (r + 1) * per).forEach(([s, i], k) => {
        const X = 70 + k * w, L = X + 5, lw = w - 12, top = y + h * 0.08, lh = h * 0.84;
        g.fillStyle = "#24141c"; g.fillRect(X, y, w - 2, h); g.fillStyle = "#4a3340"; g.fillRect(X, y, 2, h);
        g.fillStyle = PAPER; g.fillRect(L, top, lw, lh);
        g.fillStyle = s.color; let sy = top; for (const b of [[20, 8], [30], [9, 9, 9]][s.style]) { g.fillRect(L, sy, lw, b); sy += b + 6; }
        g.save(); g.translate(L + lw / 2, sy + 8); g.rotate(Math.PI / 2); g.fillStyle = INK; hand(Math.min(lw * 0.86, 40)); g.textBaseline = "middle"; g.fillText(cutTo(s.name, lh - (sy - top) - 48), 0, 1); g.restore();
        if (s.count > 1) { g.fillStyle = INK; hand(26); g.textAlign = "center"; g.fillText(String(i + 1), L + lw / 2, top + lh - 10); g.textAlign = "left"; }
      });
      y += h; board(y); y += 66;
    }
    if (all.length > shown.length) { g.fillStyle = INK; print(30, 500, "normal"); g.fillText(`And ${n(all.length - shown.length)} more in the closet`, 70, y + 6); y += 40; }
  }
  g.fillStyle = INK;
  if (x) {
    const five = x.shows.slice(0, 5), foot = 1830, step = Math.min(104, (foot - 130 - y) / Math.max(1, five.length));
    y += 14;
    five.forEach((s) => {
      const col = tapes?.sets.find((t) => t.name === s.name)?.color || "#8a7b80", m = step - 14;
      g.fillStyle = "#24141c"; g.fillRect(70, y, W - 140, m); g.fillStyle = PAPER; g.fillRect(82, y + 9, W - 164, m - 18); g.fillStyle = col; g.fillRect(82, y + 9, 22, m - 18); g.fillRect(110, y + 9, 7, m - 18);
      g.textBaseline = "middle"; g.fillStyle = INK; hand(m * 0.66); g.fillText(cutTo(s.name, W - 460), 140, y + m / 2 + 2); g.textAlign = "right"; hand(m * 0.46); g.fillStyle = "#125f5a"; g.fillText(many(s.count, "episode"), W - 106, y + m / 2 + 2); g.textAlign = "left"; g.textBaseline = "alphabetic";
      y += step;
    });
    g.fillStyle = INK; const t = [x.minutes > 60 ? `${n(x.minutes)} minutes` : "", x.episodes ? many(x.episodes, "episode") : "", x.films.length ? many(x.films.length, "movie") : ""].filter(Boolean).join(", "); fit((z) => print(z, 700, "normal"), t, 40, W - 140); g.fillText(t, 70, foot);
  } else if (yt?.total) { print(330); fit(print, n(yt.total), 330, W - 140); g.fillText(n(yt.total), 70, 900); print(44, 600, "normal"); g.fillText(`YouTube videos in ${year}`, 74, 970); }
  return c;
}

/** The club card as a picture. */
export function clubPicture(m) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), W = (c.width = 1200), H = (c.height = 1200), INK = "#2c0f1a";
  g.fillStyle = "#eebfc4"; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(-0.035); g.translate(-520, -330);
  const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  box(0, 0, 1040, 660, 30); g.fillStyle = "#fff9f0"; g.fill(); g.save(); g.clip();
  g.fillStyle = "#d6457a"; g.fillRect(0, 0, 1040, 120);
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.font = "400 46px Title, serif"; g.fillText("TV Wrapped Video Club", 48, 62); g.textAlign = "right"; g.font = "600 30px Print, sans-serif"; g.fillText(String(m.year), 992, 62); g.textAlign = "left";
  const put = (k, v, x, y, w, z, col) => { g.fillStyle = "#5a2f3e"; g.font = "600 22px Print, sans-serif"; g.fillText(k, x, y); g.fillStyle = col; do g.font = `${z}px Hand, Print, cursive`; while (g.measureText(v).width > w && (z -= 2) > 16); g.fillText(v, x, y + 44); g.fillStyle = "#dcc3b8"; g.fillRect(x, y + 70, w, 3); };
  put("Member", m.name, 48, 162, 944, 76, INK);
  m.facts.slice(0, 6).forEach(([k, v], i) => put(k, v, 48 + (i % 2) * 490, 274 + Math.floor(i / 2) * 98, 454, 50, "#125f5a"));
  g.fillStyle = INK; for (let x = 48, i = 0; x < 985; i++) { const w = 3 + ((i * 7) % 5); g.fillRect(x, 582, w, 44); x += w + 4 + ((i * 3) % 4); }
  g.restore(); box(0, 0, 1040, 660, 30); g.strokeStyle = "#24141c"; g.lineWidth = 6; g.stroke();
  return c;
}
