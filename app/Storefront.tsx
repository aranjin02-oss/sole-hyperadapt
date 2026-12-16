"use client";
import type { Item, Store, Line, Signup, Language, Translate } from "./types";

import { useState, useEffect, useRef } from "react";
import { sizes, footCm } from "./sizing";
import { deliveryFields } from "./types";
import translations from "./mn.json";
import {
  salePercent,
  withListPrice,
  shades,
  featured,
  shoeTone,
  heroSequence,
} from "./catalog";
import { initial, checkout } from "./store";
import CloudAccount from "./CloudAccount";
import { cloud, supabase, snapshot, saveAdmin, placeOrder } from "./supabase";
import MyOrders from "./MyOrders";
import { Account, Admin, Flow } from "./Studio";
import ProductView from "./ProductView";
import Header from "./Header";
import dynamic from "next/dynamic";

const mn: Record<string, string> = translations;
const Shoe = dynamic(() => import("./Shoe"), { ssr: false });
function ProductPhoto({ product, t }: { product: Item; t: Translate }) {
  return (
    <Shoe
      src={"/" + product.image + ".webp"}
      alt={product.name + " — " + t(product.colorName || "Original")}
      palette={product.palette}
      id={product.id}
    />
  );
}
const btn =
  "rounded-full bg-(--cherry) px-6 py-3 font-bold text-white hover:bg-(--wine) transition";
export default function Storefront({ saleOnly = false }) {
  const [db, setDb] = useState(initial);
  const [failure, fail] = useState("");
  const [recovery, recover] = useState(false);
  const [sending, send] = useState(false);
  const revision = useRef(0);
  async function refresh() {
    const id = ++revision.current;
    try {
      const next = await snapshot();
      if (id !== revision.current) return;
      setDb(next);
      C((previous) =>
        previous.flatMap((line) => {
          const item = next.items.find((p) => p.id === line.id);
          return item
            ? [
                {
                  ...line,
                  name: item.name,
                  price: item.price,
                  image: item.image,
                },
              ]
            : [];
        }),
      );
      Limit((old) =>
        old === 250 ? Math.max(250, ...next.items.map((p) => p.price)) : old,
      );
      fail("");
      return next;
    } catch {
      if (id === revision.current) fail("Supabase unavailable");
    }
  }
  const products = db.items;
  const maxPrice = Math.max(250, ...products.map((p) => p.price));
  const largestDiscount = Math.max(0, ...products.map(salePercent));
  const listing = saleOnly
    ? products.filter((p) => salePercent(p) > 0)
    : products;
  const brands = [...new Set(listing.map((p) => p.brand))];
  const profile = db.accounts.find((a) => a.email === db.session);
  const user = profile?.name || "";
  const heroProducts = heroSequence(products);
  function save(next: Store) {
    if (cloud) throw Error("Local demo is disabled");
    localStorage.setItem("sole-demo", JSON.stringify(next));
    setDb(next);
  }
  async function updateCatalog(next: Store) {
    if (cloud) {
      try {
        await saveAdmin(db, next);
        const refreshed = await refresh();
        if (!refreshed) return false;
        next = refreshed;
      } catch {
        fail("Product changed");
        return false;
      }
    } else save(next);
    resetFilters();
    Limit(Math.max(250, ...next.items.map((p) => p.price)));
    C((old) =>
      old
        .filter((line) => next.items.some((p) => p.id === line.id))
        .map((line) => {
          const p = next.items.find((p) => p.id === line.id)!;
          return { ...line, name: p.name, price: p.price };
        }),
    );
    W((old) => old.filter((id) => next.items.some((p) => p.id === id)));
  }
  const [filter, F] = useState("All"),
    [search, Q] = useState(""),
    [selected, S] = useState(products[0]),
    [size, Z] = useState<number | null>(null),
    [cart, C] = useState<Line[]>([]),
    [panel, P] = useState(""),
    [ready, R] = useState(false),
    [notice, N] = useState(""),
    [signup, A] = useState<Signup>(false),
    [sort, Sort] = useState("featured"),
    [limit, Limit] = useState(250),
    [wish, W] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const count = heroProducts.length;
  const heroIndex = ((step % count) + count) % count;
  const hero = heroProducts[heroIndex];
  const playing = !paused && !panel && !dragging && !saleOnly;
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      setPaused(true);
  }, []);
  useEffect(() => {
    if (!playing || count < 2) return;
    const timer = setTimeout(() => setStep((n) => n + 1), 8000);
    return () => clearTimeout(timer);
  }, [step, playing, count]);
  function showShoe(index: number) {
    const distance = (index - heroIndex + count) % count;
    setStep((n) => n + (distance > count / 2 ? distance - count : distance));
  }

  const [language, setLanguage] = useState<Language>("mn");
  const [brand, setBrand] = useState("");
  const t: Translate = (key) => {
    if (cloud && key === "Local demo · Use sample data only")
      key = "Demo store · Use sample data only";
    return language === "mn" ? (mn[key] ?? key) : key;
  };
  useEffect(() => {
    const saved = localStorage.getItem("sole-language");
    if (saved === "en") setLanguage(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  function resetFilters() {
    setBrand("");
    F("All");
    Q("");
    Limit(maxPrice);
    Sort("featured");
  }
  const query = search.trim().toLowerCase();
  const visible = listing
    .filter(
      (x) =>
        (!brand || x.brand === brand) &&
        (filter === "All" || x.category === filter) &&
        x.price <= limit &&
        [x.name, x.category, mn[x.category]].some((value) =>
          value?.toLowerCase().includes(query),
        ),
    )
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : 0,
    );
  useEffect(() => {
    try {
      const data: Store | null = cloud
        ? null
        : JSON.parse(localStorage.getItem("sole-demo") || "null");
      if (data?.items?.length) {
        setDb({ ...data, items: data.items.map(withListPrice) });
        Limit(Math.max(250, ...data.items.map((p) => p.price)));
      }
      C(JSON.parse(localStorage.getItem("sole-cart") || "[]"));
      W(JSON.parse(localStorage.getItem("sole-wish") || "[]"));
    } catch {}
    R(true);
    if (!cloud) return;
    let subscription: { unsubscribe(): void } | undefined;
    function sync() {
      void refresh();
    }
    try {
      subscription = supabase().auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") {
          recover(true);
          P("login");
        }
        if (event === "SIGNED_OUT") {
          setDb(initial);
          recover(false);
        }
        if (event !== "TOKEN_REFRESHED") setTimeout(sync, 0);
      }).data.subscription;
    } catch {
      fail("Supabase unavailable");
    }
    sync();
    window.addEventListener("focus", sync);
    return () => {
      subscription?.unsubscribe();
      window.removeEventListener("focus", sync);
    };
  }, []);
  useEffect(() => {
    if (cloud && ["orders", "admin", "adminOrders", "sales"].includes(panel))
      void refresh();
  }, [panel]);
  useEffect(() => {
    if (ready) localStorage.setItem("sole-cart", JSON.stringify(cart));
  }, [cart, ready]);
  useEffect(() => {
    if (ready) localStorage.setItem("sole-wish", JSON.stringify(wish));
  }, [wish, ready]);
  useEffect(() => {
    if (!panel) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") P("");
    };
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", close);
    };
  }, [panel]);
  const original = products.find((p) => p.id === selected.id) || selected;
  const available = (id: number) =>
    (products.find((p) => p.id === id)?.stock || 0) -
    cart.filter((x) => x.id === id).reduce((n, x) => n + x.qty, 0);
  const blocked = cart.some(
    (x) =>
      available(x.id) < 0 ||
      !products.some((p) => p.id === x.id && p.price === x.price),
  );
  const wide = ["product", "admin", "adminOrders", "sales", "flow"].includes(
    panel,
  );
  const total = cart.reduce((a, b) => a + b.price * b.qty, 0);
  function add() {
    if (available(selected.id) <= 0) {
      N("Stock limit reached");
      return;
    }
    if (!size) {
      N("Choose your size first.");
      return;
    }
    C((old) => {
      const key =
        selected.id +
        "-" +
        size +
        (selected.colorName ? "-" + selected.color : "");
      return old.some((x) => x.key === key)
        ? old.map((x) => (x.key === key ? { ...x, qty: x.qty + 1 } : x))
        : [...old, { ...selected, size, key, qty: 1 }];
    });
    N("Added to your bag.");
    P("cart");
  }
  function qty(key: string, d: number) {
    if (d > 0 && available(cart.find((x) => x.key === key)!.id) <= 0) return;
    C((old) =>
      old
        .map((x) => (x.key === key ? { ...x, qty: x.qty + d } : x))
        .filter((x) => x.qty > 0),
    );
  }
  return (
    <main className="mx-auto max-w-[1440px] px-5 md:px-12">
      {failure && (
        <div
          role="alert"
          className="fixed inset-x-4 top-3 z-[80] mx-auto max-w-lg rounded-xl bg-rose-950 p-4 text-white"
        >
          {t(failure)} <button onClick={() => refresh()}>↻ {t("Retry")}</button>
        </div>
      )}
      <Header
        saleOnly={saleOnly}
        t={t}
        language={language}
        setLanguage={setLanguage}
        user={user}
        wish={wish}
        cart={cart}
        openPanel={P}
        resetSignup={A}
      />
      {saleOnly ? (
        <a
          href="/#shop"
          className="inline-block my-4 font-semibold text-(--cherry)"
        >
          ← {t("All sneakers")}
        </a>
      ) : (
        <>
          <section
            style={{ "--shoe-tone": shoeTone(hero) }}
            className="hero relative grid items-center gap-4 overflow-hidden rounded-3xl py-5 md:grid-cols-[.9fr_1.1fr]"
          >
            <div className="z-10 px-4 md:px-10">
              <p className="mb-3 tracking-widest">{t("NEW COLLECTION")}</p>
              <h1 className="text-[clamp(1.6rem,7.6vw,4.3rem)] md:text-[clamp(1.8rem,4.6vw,4.3rem)] leading-[.9] font-black italic tracking-tighter">
                {hero.brand.toUpperCase()}
                <br />
                {hero.name.slice(hero.brand.length + 1).toUpperCase()}
              </h1>
              <p className="my-5 max-w-sm">
                {hero.id === featured.id
                  ? t(
                      "Next-gen performance with adaptive fit, cloud-like comfort, and bold style.",
                    )
                  : `${t(hero.category)} · $${hero.price} · ★ ${hero.rating}`}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  className="rounded-full px-6 py-3 font-bold"
                  onClick={() => {
                    S(hero);
                    Z(null);
                    N("");
                    P("product");
                  }}
                >
                  {t("Shop Now →")}
                </button>
                <a href="#shop" className="rounded-full border px-6 py-3">
                  {t("Explore")}
                </a>
              </div>
              {hero.id === featured.id && (
                <div className="mt-7 flex flex-wrap gap-5 text-sm">
                  <span>{t("◈ Lightweight")}</span>
                  <span>{t("◈ Adaptive Fit")}</span>
                  <span>{t("◈ Cushioning")}</span>
                </div>
              )}
            </div>
            <div
              className="shoe-carousel"
              role="region"
              aria-label={t("THE COLLECTION")}
            >
              <div className="shoe-orbit">
                <div
                  className="orbit-model"
                  onPointerDown={() => setDragging(true)}
                  onLostPointerCapture={() => setDragging(false)}
                  onPointerCancel={() => setDragging(false)}
                  onPointerUp={() => setDragging(false)}
                >
                  <Shoe
                    src={"/" + hero.image + ".webp"}
                    alt={hero.name}
                    id={hero.id}
                    speed={playing ? Math.PI / 4 : 0}
                  />
                </div>
                {heroProducts.map((item, i) => (
                  <button
                    key={item.id}
                    className="orbit-item"
                    aria-label={item.name}
                    title={item.name}
                    aria-pressed={heroIndex === i}
                    onClick={() => showShoe(i)}
                    style={{
                      "--orbit-angle": ((i - step) * 360) / count + "deg",
                    }}
                  >
                    <img
                      src={"/" + item.image + ".webp"}
                      alt=""
                      draggable={false}
                    />
                  </button>
                ))}
              </div>
              <div className="orbit-controls">
                <button
                  aria-label={
                    language === "mn" ? "Өмнөх пүүз" : "Previous sneaker"
                  }
                  onClick={() => setStep((n) => n - 1)}
                >
                  ←
                </button>
                <span>
                  {String(heroIndex + 1).padStart(2, "0")} / {count}
                </span>
                <button
                  aria-label={
                    language === "mn" ? "Дараагийн пүүз" : "Next sneaker"
                  }
                  onClick={() => setStep((n) => n + 1)}
                >
                  →
                </button>
                <button
                  aria-label={
                    paused
                      ? language === "mn"
                        ? "Үргэлжлүүлэх"
                        : "Play"
                      : language === "mn"
                        ? "Түр зогсоох"
                        : "Pause"
                  }
                  onClick={() => setPaused(!paused)}
                >
                  {paused ? "▶" : "Ⅱ"}
                </button>
              </div>
            </div>
          </section>
          <section
            id="collections"
            className="my-5 grid grid-cols-2 gap-3 md:grid-cols-5"
          >
            {["Running", "Basketball", "Lifestyle", "Training", "Outdoor"].map(
              (x, i) => (
                <button
                  key={x}
                  onClick={() => {
                    resetFilters();
                    F(x);
                    document.getElementById("shop")?.scrollIntoView();
                  }}
                  className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#ffffff] to-[#fff4ed] p-4 text-left"
                >
                  <b>{t(x)}</b>
                  <p className="text-xs text-slate-600">
                    {t(
                      [
                        "High performance",
                        "Made for control",
                        "Everyday style",
                        "Built for power",
                        "All-terrain grip",
                      ][i],
                    )}
                  </p>
                </button>
              ),
            )}
          </section>
        </>
      )}
      <section id="shop" className="border-t border-slate-200 py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs tracking-widest text-(--cherry)">
              {t("THE COLLECTION")}
            </p>
            {saleOnly ? (
              <h1 className="text-4xl font-black text-(--cherry)">
                {t("Sale sneakers")}
              </h1>
            ) : (
              <h2 className="text-4xl font-black">{t("Trending Now")}</h2>
            )}
          </div>
          <input
            id="search"
            value={search}
            onChange={(e) => Q(e.target.value)}
            placeholder={t("Search sneakers")}
            className="rounded-full border border-slate-300 px-5 py-3"
          />
        </div>
        <div className="mb-6 flex flex-wrap gap-2">
          {["All", ...new Set(listing.map((p) => p.category))].map((x) => (
            <button
              key={x}
              onClick={() => F(x)}
              className={
                "rounded-full border border-slate-300 px-5 py-2 " +
                (filter === x ? "bg-(--cherry) text-white" : "text-slate-600")
              }
            >
              {t(x)}
            </button>
          ))}
        </div>
        <div className="mb-6 flex flex-wrap items-center gap-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <label>
            {t("Brand")}{" "}
            <select
              className="rounded-lg bg-[#ffffff] p-2"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            >
              <option value="">{t("All brands")}</option>
              {brands.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Max price")}: ${limit}{" "}
            <input
              aria-label={t("Max price")}
              type="range"
              min="100"
              max={maxPrice}
              value={limit}
              onChange={(e) => Limit(Number(e.target.value))}
            />
          </label>
          <label>
            {t("Sort")}{" "}
            <select
              className="rounded-lg bg-[#ffffff] p-2"
              value={sort}
              onChange={(e) => Sort(e.target.value)}
            >
              <option value="featured">{t("Featured")}</option>
              <option value="low">{t("Price: low to high")}</option>
              <option value="high">{t("Price: high to low")}</option>
            </select>
          </label>
          <span className="text-slate-600">
            {visible.length} {t("products")}
          </span>
        </div>
        {!visible.length && (
          <div className="py-10 text-center">
            <p>{t("No matches")}</p>
            <button className={btn + " mt-4"} onClick={resetFilters}>
              {t("Reset filters")}
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {visible.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                S(x);
                Z(null);
                N("");
                P("product");
              }}
              className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#ffffff] text-left hover:border-(--cherry)"
            >
              {salePercent(x) > 0 && (
                <span className="absolute top-2 left-2 rounded-full bg-(--cherry) px-3 py-1 text-xs font-bold text-white">
                  −{salePercent(x)}%
                </span>
              )}
              <div className="h-28 sm:h-36">
                <img
                  src={"/" + x.image + ".webp"}
                  alt={x.name}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-600">{t(x.category)}</p>
                <h3 className="font-bold">{x.name}</h3>
                <p className="mt-2 flex flex-wrap gap-2 justify-between text-(--cherry)">
                  <span>
                    <b>${x.price}</b>{" "}
                    {salePercent(x) > 0 && (
                      <del className="text-sm text-slate-500">
                        ${x.listPrice}
                      </del>
                    )}
                  </span>
                  <span className="text-amber-700">★ {x.rating}</span>
                </p>
                <span className="mt-3 block rounded-xl bg-(--blush) text-(--wine) p-2 text-center text-sm">
                  {t("Select size / Add to Cart")}
                </span>
              </div>
            </button>
          ))}
        </div>
        {!saleOnly && largestDiscount > 0 && (
          <a className="sale-banner" href="/sale">
            <div>
              <h3>
                {language === "en" && <span>Up to</span>}
                <strong>{largestDiscount}%</strong>
                <span>{language === "mn" ? "хүртэл хямдрал" : "off"}</span>
              </h3>
              <span className="sale-action">
                {t("Shop Sale")} <span aria-hidden="true">↗</span>
              </span>
            </div>
            <img src="/shoe4-hd.webp" alt="" />
          </a>
        )}
      </section>
      <section
        id="about"
        className="grid gap-6 border-t border-slate-200 py-16 md:grid-cols-2"
      >
        <div className="rounded-[32px] border border-slate-200 bg-[radial-gradient(ellipse_at_center,#f9e6e3,#ffffff_75%)] p-10">
          <p className="text-xs tracking-widest text-(--cherry)">
            {t("SOLE / DESIGN LAB")}
          </p>
          <h2 className="my-6 text-5xl font-black italic">
            {t("BEYOND")}
            <br />
            {t("ORDINARY.")}
          </h2>
          <p className="text-slate-600">
            {t(
              "An independent concept store exploring the intersection of sneakers, movement and digital design.",
            )}
          </p>
        </div>
        <div className="rounded-[32px] border border-slate-200 p-8">
          <h2 id="help" className="mb-5 text-3xl font-bold">
            {t("Frequently asked questions")}
          </h2>
          {[
            [
              "How do I choose my size?",
              "Measure your foot and compare with the approximate EU guide in each product.",
            ],
            [
              "Can I preview other colors?",
              "Select a color below the product name to see a simulated color preview.",
            ],
            [
              "Can I place a real order?",
              "No. This is a demonstration store. No payments or deliveries are processed.",
            ],
            [
              "Are these official brand products?",
              "No. This is an unofficial design demo. Images and prices are illustrative.",
            ],
          ].map(([q, a]) => (
            <details key={q} className="border-b border-slate-200 py-4">
              <summary className="cursor-pointer font-semibold">{t(q)}</summary>
              <p className="mt-3 text-sm text-slate-600">{t(a)}</p>
            </details>
          ))}
        </div>
      </section>
      <div className="studio-links mb-6 text-sm">
        <button onClick={() => P("orders")}>{t("My orders")}</button>
        <button onClick={() => P("flow")}>{t("User flow")} ↗</button>
        {(!cloud || db.admin) && (
          <button onClick={() => P("admin")}>{t("Demo admin")} ↗</button>
        )}
      </div>
      <footer className="border-t border-slate-200 py-8 text-sm text-slate-600">
        {t("SOLE. — Independent sneaker concept / Demo store")}
      </footer>
      {panel && (
        <div
          className={`fixed inset-0 z-50 flex ${panel === "orders" ? "items-center justify-center bg-stone-950/40 backdrop-blur-sm p-3" : panel === "login" ? "items-center justify-center overflow-y-auto p-4 bg-[radial-gradient(ellipse_at_25%_25%,#fff5e6_0%,transparent_45%),radial-gradient(ellipse_at_80%_75%,#fae0e2_0%,#ffffff_65%)]" : "justify-end bg-slate-900/30"}`}
          onClick={() => P("")}
        >
          <aside
            key={panel}
            role="dialog"
            aria-modal="true"
            aria-label={
              panel === "product"
                ? selected.name
                : panel === "orders"
                  ? t("My orders")
                  : panel
            }
            className={
              panel === "orders"
                ? "order-dialog"
                : wide
                  ? "relative h-full w-full overflow-y-auto bg-[#ffffff]"
                  : panel === "login"
                    ? "relative my-auto w-full max-w-md rounded-[32px] border border-slate-200 bg-white p-8 shadow-[0_0_80px_#861d381a] backdrop-blur-2xl"
                    : "h-full w-full max-w-lg overflow-y-auto border-l border-slate-200 bg-[#ffffff] p-6"
            }
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              className={
                panel === "product"
                  ? "edition-close"
                  : panel === "orders"
                    ? "order-close"
                    : wide
                      ? "fixed right-5 top-5 z-10 size-11 rounded-full border border-slate-300 bg-white text-2xl"
                      : "float-right text-2xl"
              }
              onClick={() => P("")}
              aria-label={t("Close")}
            >
              ×
            </button>
            {panel === "favorites" && (
              <>
                <h2 className="mb-6 text-3xl font-bold">{t("Favorites")}</h2>
                {!wish.length && <p>{t("No saved sneakers yet.")}</p>}
                {products
                  .filter((x) => wish.includes(x.id))
                  .map((x) => (
                    <button
                      key={x.id}
                      className="mb-3 block w-full rounded-xl border border-slate-200 p-4 text-left"
                      onClick={() => {
                        S(x);
                        Z(null);
                        N("");
                        P("product");
                      }}
                    >
                      {x.name} — ${x.price}
                    </button>
                  ))}
              </>
            )}
            {panel === "product" && (
              <ProductView
                size={size}
                product={selected}
                original={original}
                shades={shades}
                select={S}
                language={language}
                t={t}
                index={products.indexOf(original) + 1}
                count={products.length}
                saved={wish.includes(selected.id)}
                toggle={() =>
                  W((old) =>
                    old.includes(selected.id)
                      ? old.filter((id) => id !== selected.id)
                      : [...old, selected.id],
                  )
                }
                viewer={<ProductPhoto product={selected} t={t} />}
              >
                <div>
                  <p>{t("Select size (EU)")}</p>
                  <div className="sizes">
                    {sizes.map((n) => (
                      <button
                        key={n}
                        aria-pressed={size === n}
                        onClick={() => {
                          Z(n);
                          N("");
                        }}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer">
                      {t("Approximate size guide")}
                    </summary>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {sizes.map((n) => (
                        <span key={n}>
                          EU {n} ≈ {footCm(n).toFixed(1)} {t("cm")}
                        </span>
                      ))}
                    </div>
                    <p>{t("Actual fit varies by manufacturer.")}</p>
                  </details>
                </div>
                <div>
                  <p aria-live="polite">
                    {t("Stock")} · {available(selected.id)} {t(notice)}
                  </p>
                  <button className="order-button" onClick={add}>
                    {t("Add to bag")} →
                  </button>
                </div>
              </ProductView>
            )}
            {panel === "cart" && (
              <>
                <h2 className="mb-8 text-3xl font-bold">{t("Your bag")}</h2>
                {cart.length === 0 && <p>{t("Your bag is empty.")}</p>}
                {cart.map((x) => (
                  <div
                    key={x.key}
                    className="mb-4 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex justify-between">
                      <b>{x.name}</b>
                      <span>${x.price * x.qty}</span>
                    </div>
                    <p className="text-sm text-slate-600">
                      EU {x.size} ·{" "}
                      <span
                        className="inline-block size-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: x.color }}
                      />{" "}
                      {t(x.colorName || "Original")}
                    </p>
                    <div className="mt-3 flex items-center gap-4">
                      <button onClick={() => qty(x.key, -1)}>−</button>
                      {x.qty}
                      <button onClick={() => qty(x.key, 1)}>+</button>
                      <button
                        className="ml-auto text-sm text-slate-600"
                        onClick={() =>
                          C((old) => old.filter((y) => y.key !== x.key))
                        }
                      >
                        {t("Remove")}
                      </button>
                    </div>
                  </div>
                ))}
                {blocked && <p>{t("Stock limit reached")}</p>}
                <p className="my-6 text-xl">
                  {t("Total")}: ${total}
                </p>
                <button
                  disabled={!cart.length || blocked}
                  className={btn + " w-full disabled:opacity-30"}
                  onClick={() => P("checkout")}
                >
                  {t("Checkout")}
                </button>
              </>
            )}
            {panel === "login" &&
              (cloud ? (
                <CloudAccount
                  db={db}
                  t={t}
                  signup={signup}
                  open={P}
                  recovery={recovery}
                  finishRecovery={() => recover(false)}
                  refresh={refresh}
                />
              ) : (
                <Account db={db} save={save} t={t} signup={signup} open={P} />
              ))}
            {panel === "orders" && (
              <MyOrders
                db={db}
                t={t}
                language={language}
                shop={() => {
                  P("");
                  requestAnimationFrame(() =>
                    document.getElementById("shop")?.scrollIntoView(),
                  );
                }}
              />
            )}
            {["admin", "adminOrders", "sales"].includes(panel) &&
              (cloud && !db.admin ? (
                <p className="p-10">{t("Admin access required")}</p>
              ) : (
                <Admin
                  db={db}
                  t={t}
                  save={updateCatalog}
                  initialTab={
                    panel === "admin"
                      ? "Inventory"
                      : panel === "sales"
                        ? "Sales"
                        : "Orders"
                  }
                />
              ))}
            {panel === "flow" && (
              <Flow
                t={t}
                open={P}
                products={products}
                cart={cart}
                signup={A}
                choose={(p) => {
                  S(p);
                  Z(null);
                  N("");
                  P("product");
                }}
              />
            )}
            {panel === "checkout" &&
              (cloud && !user ? (
                <div className="studio">
                  <h2>{t("Sign in to order")}</h2>
                  <button
                    onClick={() => {
                      A(false);
                      P("login");
                    }}
                  >
                    {t("Sign in")}
                  </button>
                </div>
              ) : (
                <div className="studio">
                  <h2>{t("Checkout")}</h2>
                  <p>{t("Local demo · Use sample data only")}</p>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (cloud) {
                        if (sending) return;
                        send(true);
                        try {
                          await placeOrder(
                            cart,
                            deliveryFields(e.currentTarget),
                          );
                          C([]);
                          P("success");
                          await refresh();
                        } catch (err) {
                          await refresh();
                          P("cart");
                          fail(
                            t(
                              err instanceof Error &&
                                err.message === "Stock limit reached"
                                ? err.message
                                : "Order failed",
                            ),
                          );
                        } finally {
                          send(false);
                        }
                        return;
                      }
                      const next = checkout(
                        db,
                        cart,
                        deliveryFields(e.currentTarget),
                      );
                      if (!next) {
                        P("cart");
                        return;
                      }
                      save(next);
                      C([]);
                      P("success");
                    }}
                  >
                    {(
                      [
                        ["name", "Full name"],
                        ["address", "Delivery address"],
                        ["phone", "Phone number"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key}>
                        {t(label)}
                        <input
                          required
                          name={key}
                          defaultValue={profile?.[key]}
                        />
                      </label>
                    ))}
                    <label>
                      {t("Payment")}
                      <select name="payment">
                        {["Cash on delivery", "Demo card"].map((k) => (
                          <option key={k} value={k}>
                            {t(k)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>{t("Demo order — no payment is collected.")}</p>
                    <h3>
                      {t("Total")}: ${total}
                    </h3>
                    <button
                      disabled={sending || blocked || !cart.length}
                      className="primary"
                    >
                      {sending ? "…" : t("Place demo order")}
                    </button>
                  </form>
                </div>
              ))}
            {panel === "success" && (
              <>
                <h2 className="text-3xl font-bold text-(--cherry)">
                  {t("Order successful!")}
                </h2>
                <p className="my-6">{t("Your demo order is complete.")}</p>
                <button
                  className="block mb-5 text-(--cherry)"
                  onClick={() => P("orders")}
                >
                  {t("My orders")} →
                </button>
                <button className={btn} onClick={() => P("")}>
                  {t("Continue shopping")}
                </button>
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
