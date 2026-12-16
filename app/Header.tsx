import type { Line, Language, Translate, Signup } from "./types";
import { useState } from "react";

const paths = {
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.5 15.5 21 21",
  favorites: "M12 21 3.8 12.6C-1 7.5 6 0 12 6.5 18 0 25 7.5 20.2 12.6Z",
  cart: "M4.5 8h15l1 13h-17ZM8 9V6a4 4 0 0 1 8 0v3",
  login: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M5 19 19 5",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
    >
      <path d={paths[name]} />
    </svg>
  );
}

const links = [
  ["Home", "#"],
  ["Shop", "#shop"],
  ["Collections", "#collections"],
  ["About", "#about"],
  ["Help", "#help"],
];

export default function Header({
  saleOnly,
  t,
  language,
  setLanguage,
  user,
  wish,
  cart,
  openPanel,
  resetSignup,
}: {
  saleOnly: boolean;
  t: Translate;
  language: Language;
  setLanguage: (lang: Language) => void;
  user: string;
  wish: number[];
  cart: Line[];
  openPanel: (panel: string) => void;
  resetSignup: (signup: Signup) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const english = language === "en";
  function toggleLanguage() {
    const next = english ? "mn" : "en";
    setLanguage(next);
    localStorage.setItem("sole-language", next);
  }
  const actions: [keyof typeof paths, string, number?][] = [
    ["search", english ? "Search" : "Хайх"],
    ["favorites", t("Favorites"), wish.length],
    ["cart", t("Bag"), cart.reduce((total, item) => total + item.qty, 0)],
    ["login", user || t("Login")],
  ];
  function activate(name: string) {
    setExpanded(false);
    if (name === "search") {
      document.getElementById("shop")?.scrollIntoView();
      document.getElementById("search")?.focus({ preventScroll: true });
      return;
    }
    if (name === "login") resetSignup(false);
    openPanel(name);
  }
  return (
    <header
      className="store-header"
      onKeyDown={(e) => {
        if (e.key === "Escape") setExpanded(false);
      }}
    >
      <a
        href={saleOnly ? "/" : "#"}
        className="wordmark"
        onClick={() => setExpanded(false)}
      >
        SOLE<span>.</span>
      </a>
      <nav id="store-links" className={expanded ? "expanded" : ""}>
        {links.map(([key, href]) => (
          <a
            key={key}
            href={saleOnly ? "/" + href : href}
            onClick={() => setExpanded(false)}
          >
            {t(key)}
          </a>
        ))}
      </nav>
      <button
        className="language-switch"
        role="switch"
        aria-checked={english}
        aria-label="English / Англи хэл"
        title={english ? "Монгол" : "English"}
        onClick={toggleLanguage}
      >
        <span>MN</span>
        <span>EN</span>
      </button>
      <button
        className="tool menu-button"
        aria-controls="store-links"
        aria-expanded={expanded}
        aria-label={english ? "Menu" : "Цэс"}
        onClick={() => setExpanded(!expanded)}
      >
        <Icon name={expanded ? "close" : "menu"} />
      </button>
      <div className="store-actions">
        {actions.map(([name, label, count]) => (
          <button
            key={name}
            className={"tool " + name}
            title={label}
            aria-label={count == null ? label : label + " (" + count + ")"}
            onClick={() => activate(name)}
          >
            <Icon name={name} />
            {count !== undefined && count > 0 && <small>{count}</small>}
            {name === "login" && (
              <span className="max-w-28 truncate">{label}</span>
            )}
          </button>
        ))}
      </div>
    </header>
  );
}
