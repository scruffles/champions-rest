import React from "react";
import { Link, NavLink } from "react-router-dom";
import Search from "./Search";
import { InkFilter, useHtmlClass } from "./shared";
import { ARTICLES, todayLabel } from "../lib/articles";

// Five links, the most that fit a phone. The title links home and About is in the dateline. New pages go in
// a group under one of these, not as a sixth link: see "Menu" in the CHANGELOG backlog.
const NAV = [
  ["/biography", "Biography"],
  ["/record", "Record"],
  ["/map", "Map"],
  ["/media", "Pictures"],
  ["/articles", "Articles"],
];

const NavLinks = ({ label }) => (
  <nav aria-label={label}>
    {NAV.map(([to, text]) => (
      <NavLink key={to} to={to}>
        {text}
      </NavLink>
    ))}
  </nav>
);

// Shows the compact bar as soon as the top of the full masthead's nav row is cut off by the viewport edge.
function useScrolledPast(ref) {
  const [past, setPast] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setPast(entry.intersectionRatio < 1 && entry.boundingClientRect.top < 0);
      },
      { threshold: [0, 1] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return past;
}

export default function Navbar() {
  const navRowRef = React.useRef(null);
  const scrolledPast = useScrolledPast(navRowRef);
  // The map's full-screen mode hides the page behind a fixed layer, so it keeps the compact bar showing.
  const fullMap = useHtmlClass("lm-full");
  const compact = scrolledPast || fullMap;

  return (
    <>
      <header className="masthead">
        <div className="dateline">
          <span>Vol. I · {ARTICLES.length.toLocaleString()} articles</span>
          <span className="dateline-date">St. Louis · {todayLabel()}</span>
          <NavLink to="/about">About this site</NavLink>
        </div>
        <div className="nameplate">
          <InkFilter />
          <Link to="/" className="nameplate-title">
            Champion's Rest
          </Link>
          <div className="nameplate-sub">The life and times of Tom Allen, champion pugilist of the world</div>
        </div>
        <div className="navrow" ref={navRowRef}>
          <NavLinks label="Main" />
          <Search />
        </div>
      </header>

      <div className={`compact-bar ${compact ? "shown" : ""}`} aria-hidden={!compact} {...(compact ? {} : { inert: "" })}>
        <div className="compact-inner">
          <Link to="/" className="compact-title" aria-label="Champion's Rest, front page">
            <span className="title-full">Champion's Rest</span>
            <span className="title-short">C.R.</span>
          </Link>
          <NavLinks label="Main (compact)" />
          <Search />
        </div>
      </div>
    </>
  );
}
