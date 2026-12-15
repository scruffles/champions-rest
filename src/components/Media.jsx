import React from "react";
import { Link } from "react-router-dom";
import { media } from "../../data/media";
import { BY_ID, formatDate } from "../lib/articles";

// Pictures are made by scripts/build-media.cjs.
const BASE = "/images/pictures/media";
const GROUPS = [
  ["allen", "Tom Allen"],
  ["fight", "His fights"],
  ["saloon", "Champion's Rest"],
];
const featured = media.filter((m) => m.featured);

// The paper and date it was printed in. A year alone (the 1894 book) is shown as it is.
function printedIn(m) {
  const a = m.article && BY_ID.get(m.article);
  if (!a) return m.source || "";
  const date = /^\d{4}$/.test(String(a.sourceDate)) ? a.sourceDate : formatDate(a.sourceDate);
  return `${a.publication}, ${date}`;
}

function Featured({ m }) {
  return (
    <figure className="media-feature">
      <a href={`${BASE}/${m.id}.jpg`} aria-label={`${m.title}: see the full-size picture`}>
        <img className="ink" src={`${BASE}/${m.id}.jpg`} alt={m.title} loading="lazy" />
      </a>
      <figcaption>
        <strong>{m.title}</strong>
        <span>{m.caption}</span>
        <small>{printedIn(m)}</small>
        {m.article && <Link to={`/articles/${m.article}`}>Read the article</Link>}
      </figcaption>
    </figure>
  );
}

function Thumbnail({ m }) {
  const body = (
    <>
      <span className="media-thumb-img">
        <img className="ink" src={`${BASE}/${m.id}-thumb.jpg`} alt="" loading="lazy" />
      </span>
      <span className="media-thumb-title">{m.title}</span>
      <small>{printedIn(m)}</small>
    </>
  );
  if (m.article) return <li><Link to={`/articles/${m.article}`}>{body}</Link></li>;
  if (m.url) return <li><a href={m.url} target="_blank" rel="noopener noreferrer">{body}</a></li>;
  return <li><div>{body}</div></li>;
}

export default function Media() {
  return (
    <div className="media">
      <div className="page-head">
        <div className="kicker">The picture pages</div>
        <h1>Tom Allen in Pictures</h1>
        <div className="deck">Photographs, engravings and sketches of the champion, his fights and his saloon</div>
      </div>

      <section className="media-features" aria-label="Featured pictures">
        {featured.map((m) => (
          <Featured key={m.id} m={m} />
        ))}
      </section>

      {GROUPS.map(([key, title]) => (
        <section key={key} className="media-group">
          <h2>{title}</h2>
          <ul className="media-thumbs">
            {media
              .filter((m) => m.group === key && !m.featured)
              .map((m) => (
                <Thumbnail key={m.id} m={m} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
