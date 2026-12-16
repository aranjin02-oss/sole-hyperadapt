import type { Item, Language, Translate } from "./types";
import { useEffect, useRef, useState } from "react";
import { products, shoeTone, salePercent } from "./catalog";

const rgb = (hex: string) =>
  hex
    .slice(1)
    .match(/../g)!
    .map((v) => parseInt(v, 16));
function Portrait({ product, id }: { product: Item; id: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      const el = canvas.current;
      if (!el) return;
      const w = (el.width = image.width),
        h = (el.height = image.height);
      const ctx = el.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      if (!product.palette) return;
      const frame = ctx.getImageData(0, 0, w, h),
        data = frame.data;
      const [base, trim, sole] = product.palette.map(rgb);
      const dark = [2, 4, 5, 7, 10, 13].includes(id);
      // Retain the studio lighting and the neutral highlights on the sole and stitching.
      for (let x = 0; x < w; x++) {
        let bottom = h - 1;
        while (bottom > 0 && data[(bottom * w + x) * 4 + 3] < 100) bottom--;
        for (let y = 0; y <= bottom; y++) {
          const i = (y * w + x) * 4;
          if (!data[i + 3]) continue;
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2];
          const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          const edge = (bottom - y) / w;
          const blend = Math.max(
            0,
            Math.min(1, (0.105 - edge) / 0.031, (1 - x / w) * 13),
          );

          const contrast = dark
            ? l > 0.64 && chroma < 32
            : l < 0.32 || chroma > 65;
          const ink = contrast ? trim : base;
          const soleInk = edge < 0.018 ? trim : sole;
          const light = contrast ? l : dark ? Math.sqrt(l) * 1.36 : l * 1.12;
          const specular = Math.max(0, l - 0.81) * 300;
          for (let c = 0; c < 3; c++)
            data[i + c] =
              ink[c] * light * (1 - blend) +
              soleInk[c] * l * blend +
              specular +
              l * 12;
        }
      }
      ctx.putImageData(frame, 0, 0);
    };
    image.src = "/studio-" + id + ".webp";
    return () => {
      image.onload = null;
    };
  }, [product, id]);
  return <canvas ref={canvas} role="img" aria-label={product.name} />;
}

export default function ProductView({
  product,
  original,
  size,
  shades,
  select,
  language,
  t,
  index,
  count,
  saved,
  toggle,
  children,
  viewer,
}: {
  product: Item;
  original: Item;
  size: number | null;
  shades: string[][];
  select: (p: Item) => void;
  language: Language;
  t: Translate;
  index: number;
  count: number;
  saved: boolean;
  toggle: () => void;
  children: React.ReactNode;
  viewer: React.ReactNode;
}) {
  const [spin, setSpin] = useState(false);
  const id = products.find((p) => p.image === product.image)?.id || 1;
  const color = shoeTone(product);
  const en = language === "en";
  const model = product.name.slice(product.brand.length + 1);
  return (
    <div className="edition" style={{ "--tone": color }}>
      <div className="showroom">
        <div className="showroom-top">
          <div className="signature">
            <svg viewBox="0 0 40 25" width="32" fill="currentColor">
              <path d="M3 4l10 7 7-11 7 11 10-7-4 15H7zm4 17h26v3H7z" />
            </svg>
            SOLE
          </div>
          <a
            className="try-link"
            target="_blank"
            rel="noopener"
            href={`/try-on?id=${product.id}&color=${encodeURIComponent(product.colorName || "Original")}&size=${size || ""}&lang=${language}`}
          >
            {en ? "Try on" : "Өмсөж үзэх"} ↗
          </a>
          <button
            onClick={toggle}
            aria-pressed={saved}
            aria-label={t("Favorites")}
          >
            {saved ? "♥" : "♡"}
          </button>
        </div>
        <div className="brand-art" aria-hidden="true">
          <svg viewBox="0 0 1000 220" width="100%" fill="currentColor">
            <text
              x="500"
              y="188"
              textAnchor="middle"
              textLength="948"
              lengthAdjust="spacingAndGlyphs"
              fontSize={product.brand.length > 8 ? 129 : 222}
            >
              {product.brand.toUpperCase()}
            </text>
          </svg>
        </div>
        <div className={"portrait" + (spin ? " rotating" : "")}>
          {spin ? viewer : <Portrait product={product} id={id} />}
        </div>
        <div className="edition-copy">
          <span>
            ★ {product.rating} &nbsp; / &nbsp; {t(product.category)}
          </span>
          <h2>{model}</h2>
          <b>
            ${product.price}{" "}
            {salePercent(product) > 0 && (
              <del className="text-base opacity-70">${product.listPrice}</del>
            )}
          </b>
          <button onClick={() => setSpin(!spin)} aria-pressed={spin}>
            {spin ? (en ? "Photo" : "Зураг") : "360°"} &nbsp; ⟳
          </button>
          {spin && <small>{t("360° · Drag to rotate")}</small>}
        </div>
        <div className="serial">
          <div className="stamp">
            ✦<br />
            SOLE
            <br />✦
          </div>
          <span>{en ? "MODEL" : "ЗАГВАР"}</span>
          <div>
            <em>{String(index).padStart(2, "0")}</em> / {count}
          </div>
        </div>
      </div>
      <section className="purchase">
        <svg
          className="wave"
          viewBox="0 0 1000 80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M0 44 Q260 105 710 30 Q905 -8 1000 12V80H0Z"
          />
        </svg>
        <fieldset>
          <legend>
            {t("Color")} · {t(product.colorName || "Original")}
          </legend>
          <div className="swatches">
            {[["Original", original.color], ...shades].map(
              ([name, base, trim, sole]) => (
                <button
                  key={name}
                  title={t(name)}
                  aria-label={t(name)}
                  aria-pressed={(product.colorName || "Original") === name}
                  style={{
                    background: trim
                      ? `linear-gradient(135deg,${base} 54%,${trim} 54% 78%,${sole} 78%)`
                      : base,
                  }}
                  onClick={() =>
                    select(
                      trim
                        ? {
                            ...original,
                            color: base,
                            colorName: name,
                            palette: [base, trim, sole],
                          }
                        : original,
                    )
                  }
                />
              ),
            )}
          </div>
        </fieldset>
        {children}
      </section>
    </div>
  );
}
