"use client";
import type { Cut, Product } from "../types";

import { useEffect, useState } from "react";
import { products, shades, shoeTone } from "../catalog";
import dynamic from "next/dynamic";
const WornShoes = dynamic(() => import("../Shoe").then((m) => m.WornShoes), {
  ssr: false,
});
import { sizes, footCm, closestSize } from "../sizing";
import { cloud, catalog } from "../supabase";
import mn from "../mn.json";

const cuts: [Cut, string, string, string][] = [
  [
    "jeans",
    "Wide jeans",
    "Өргөн жийнс",
    "M4 2h16l1 20h-8L12 8l-1 14H3Z M4 5h16 M3 20h8 M13 20h8",
  ],
  ["wide", "Wide leg", "Сул өмд", "M6 2h12l4 20h-9l-1-13-1 13H2Z M6 5h12"],
  [
    "joggers",
    "Joggers",
    "Спорт өмд",
    "M5 2h14l-1 17h-5l-1-10-1 10H6Z M6 20v2h5v-2 M13 20v2h5v-2",
  ],
  ["shorts", "Shorts", "Шорт", "M5 4h14l2 13h-8l-1-6-1 6H3Z M5 7h14"],
];
const fabrics = [
  ["#40536b", "Indigo", "Индиго"],
  ["#24252b", "Black", "Хар"],
  ["#9b9b99", "Grey", "Саарал"],
  ["#ddc8a3", "Sand", "Шаргал"],
  ["#525b40", "Olive", "Чидун ногоон"],
  ["#762438", "Burgundy", "Хүрэн улаан"],
];

export default function TryOn() {
  const [info, setInfo] = useState<{
    product?: Product;
    variant?: string[];
    palette?: string[];
    en: boolean;
  } | null>(null);
  const [cut, setCut] = useState<Cut>("jeans");
  const [fabric, setFabric] = useState(fabrics[0]);
  const [spin, setSpin] = useState(true);
  const [size, setSize] = useState(41);
  const [length, setLength] = useState(footCm(41));
  const [inside, setInside] = useState(false);
  const [angle, setAngle] = useState(-28);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    let items = products;
    let cancelled = false;
    async function load() {
      try {
        items = cloud
          ? await catalog()
          : JSON.parse(localStorage.getItem("sole-demo") || "null")?.items ||
            items;
      } catch {}
      if (cancelled) return;
      const product = items.find((p) => p.id === Number(query.get("id")));
      const en = query.get("lang") === "en";
      document.documentElement.lang = en ? "en" : "mn";
      const variant = shades.find((v) => v[0] === query.get("color"));
      const requested = Number(query.get("size"));
      const initial = sizes.includes(requested) ? requested : 41;
      setSize(initial);
      setLength(footCm(initial));
      setInfo({ product, variant, palette: variant?.slice(1), en });
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);
  if (!info) return null;
  const { product, variant, en } = info;
  const nearest = closestSize(length);
  const say = (english: string, mongolian: string) =>
    en ? english : mongolian;
  if (!product) return <a href="/#shop">← {say("Shop", "Дэлгүүр")}</a>;
  const source = products.find((p) => p.image === product.image);
  if (!source) return <a href="/#shop">← {say("Shop", "Дэлгүүр")}</a>;
  const color = variant?.[0] || "Original";
  return (
    <main
      className="fitting"
      style={{ "--fit": variant?.[1] || shoeTone(product) }}
    >
      <header>
        <b>SOLE.</b>
        <a
          href="/#shop"
          onClick={(e) => {
            if (history.length === 1) {
              e.preventDefault();
              window.close();
              setTimeout(() => location.assign("/#shop"), 150);
            }
          }}
        >
          ← {say("Back to shop", "Дэлгүүрт буцах")}
        </a>
      </header>
      <div className="fit-grid">
        <div className="fit-orbit">
          <WornShoes
            source={source}
            palette={info.palette}
            spin={spin}
            angle={angle}
            fit={{ length, size, inside, cut, fabric: fabric[0] }}
          />
        </div>
        <section>
          <small>SOLE / 360° / {say("TRY ON", "ӨМСӨЖ ҮЗЭХ")}</small>
          <h1>{product.name}</h1>
          <p className="font-semibold">
            {en ? color : (mn as Record<string, string>)[color]}{" "}
            {size && " · EU " + size} · ${product.price}
          </p>
          <div className="wardrobe">
            <fieldset>
              <legend>{say("Pants", "Өмдний загвар")}</legend>
              <div className="cuts">
                {cuts.map(([key, eng, mong, path]) => (
                  <button
                    key={key}
                    aria-pressed={cut === key}
                    onClick={() => setCut(key)}
                  >
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        d={path}
                        fill={fabric[0]}
                        stroke="currentColor"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                    </svg>
                    {say(eng, mong)}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>
                {say("Pants color", "Өмдний өнгө")} ·{" "}
                {say(fabric[1], fabric[2])}
              </legend>
              <div className="fabric-options">
                {fabrics.map((option) => (
                  <button
                    key={option[0]}
                    aria-label={say(option[1], option[2])}
                    title={say(option[1], option[2])}
                    style={{ background: option[0] }}
                    aria-pressed={fabric === option}
                    onClick={() => setFabric(option)}
                  />
                ))}
              </div>
            </fieldset>
          </div>
          <div className="fit-measure">
            <label htmlFor="foot-length">
              {say("Foot length", "Хөлийн урт")}
              <output>
                {length.toFixed(1)} {say("cm", "см")}
              </output>
            </label>
            <input
              id="foot-length"
              type="range"
              min="24"
              max="28.6"
              step="0.1"
              value={length}
              onChange={(e) => {
                setLength(Number(e.target.value));
                setInside(true);
              }}
            />
            <fieldset>
              <legend>{say("Shoe size", "Пүүзний хэмжээ")} · EU</legend>
              <div>
                {sizes.map((n) => (
                  <button
                    key={n}
                    aria-pressed={n === size}
                    onClick={() => setSize(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button className="fit-match" onClick={() => setSize(nearest)}>
                {say("Chart estimate", "Хүснэгтээр")} ≈ EU {nearest} ↗
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={inside}
                  onChange={(e) => setInside(e.target.checked)}
                />
                {say("See inside", "Доторх хөлийг харах")}
              </label>
            </div>
          </div>
          <p>
            {say(
              "Drag to rotate the pair. Pinch or scroll to zoom.",
              "Хөлтэй нь хамт эргүүлэхийн тулд чирээрэй. Хоёр хуруугаар эсвэл хулганы дугуйгаар томруулж болно.",
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setSpin(!spin)}>
              {spin
                ? say("Ⅱ Pause", "Ⅱ Зогсоох")
                : say("▷ Rotate", "▷ Эргүүлэх")}
            </button>
            {(
              [
                [0, "Side", "Хажуу"],
                [-90, "Front", "Урд"],
                [90, "Back", "Ар"],
              ] as const
            ).map(([value, eng, mong]) => (
              <button
                key={value}
                onClick={() => {
                  setSpin(false);
                  setAngle((prev) => (prev === value ? value + 360 : value));
                }}
              >
                {say(eng, mong)}
              </button>
            ))}
          </div>
          <p className="text-sm">
            {say(
              "Illustrative 3D preview. Fit and proportions are approximate.",
              "3D дүрслэл нь жишээ тул хэмжээ, харьцаа нь бодит пүүзнээс ялгаатай байж болно.",
            )}
          </p>
        </section>
      </div>
    </main>
  );
}
