// Plays a highlight reel that arrived inside the link. Nothing is sent anywhere.
import { fromLink, tidyLink } from "./reel.js";
import { cards, picture, play } from "./story.js";
import { thing } from "./tape.js";
const $ = (id) => document.getElementById(id);
$("cat").append(thing("cat"));
addEventListener("hashchange", () => location.reload());
try {
  const r = await fromLink(location.hash.slice(1)), c = r.cards;
  document.title = r.title;
  history.replaceState(null, "", tidyLink(location.hash.slice(1)));
  $("title").textContent = r.title;
  const share = async (b) => {
    const was = b.textContent;
    try {
      if (navigator.share) return await navigator.share({ title: r.title, url: location.href });
      await navigator.clipboard.writeText(location.href);
      b.textContent = "Link copied";
      setTimeout(() => { b.textContent = was; }, 2000);
    } catch {}
  };
  const start = async () => {
    await Promise.all([document.fonts.load("72px Hand"), document.fonts.load("72px Title"), document.fonts.load("800 72px Print")]).catch(() => {});
    $("after").hidden = true;
    await play(cards(c), { title: r.title, label: r.label, lead: ["Share it", share], last: "Done", share: () => picture({ x: c.x, title: r.headline, year: r.year, yt: c.yt, together: c.together, tapes: c.tapes }) });
    $("after").hidden = false;
  };
  $("again").onclick = start;
  $("share").onclick = () => share($("share"));
  await start();
} catch {
  $("title").textContent = location.hash.length > 1 ? "This link got cut off" : "Nothing in this link";
  $("say").textContent = "Open TV Wrapped on the computer, press Send to my phone, and scan the code again.";
  document.querySelector(".both").hidden = true;
  $("after").hidden = false;
}
