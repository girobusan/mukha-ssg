import { Feed } from "feed";
import { md } from "./markdown";
import postprocess from "./postprocess";
import { getLogger } from "./logging";
var log = getLogger("feeds");

export function makeFeed(lst, config, feeds) {
  let cleanURL = config.url.replace(/\/$/, "");

  let TheFeed = new Feed({
    title: config.title || "My feed",
    description: config.description || config.motto || "Nondescript site",
    id: cleanURL,
    link: cleanURL,
    image: config.image ? cleanURL + (config.image || "") : "",
    author: config.author || "",
  });

  // Neither limit set would mean "all pages" via slice(0, undefined);
  // a conservative default keeps large sites from dumping everything.
  const limit = config.feed_length || config.rss_length || 20;
  // The Atom renderer requires every item to have a date. Pages without a
  // date (for example generated tag pages) are skipped for both feed formats.
  let posts = lst
    .unwrap()
    .filter((p) => p.meta.date)
    .slice(0, limit);
  posts.forEach((p) => {
    // :TODO: — remove ↓
    // console.log(p);
    let finalUrl = cleanURL + p.file.path.replace(/\.[^.]+$/, ".html");
    let txt = md.renderInline(p.meta.excerpt || "");
    txt = postprocess(txt, "", lst, cleanURL);
    TheFeed.addItem({
      title: p.meta.title,
      id: finalUrl,
      link: finalUrl,
      description: txt,
      image: p.meta.image ? config.url + p.meta.image : "",
      date: p.meta.date,
    });
  });
  if (feeds) {
    log.debug("Return feeds");
    return feeds.map((e) => TheFeed[e]());
  }
  log.debug("Feeds: Return one feed");

  return TheFeed.rss2();
}
