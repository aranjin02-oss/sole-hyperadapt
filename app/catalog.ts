import type { Product } from "./types";
const entries: [
  number,
  string,
  string,
  string,
  number,
  string,
  string,
  string,
][] = [
  [1, "Nike", "Air Max 1", "Lifestyle", 140, "#bfc2cf", "shoe1-hd", "4.8"],
  [6, "adidas", "Samba OG", "Lifestyle", 100, "#e7e4df", "shoe6", "4.9"],
  [8, "New Balance", "574", "Lifestyle", 95, "#bba991", "shoe8", "4.7"],
  [10, "PUMA", "Suede Classic", "Lifestyle", 85, "#225343", "shoe10", "4.6"],
  [12, "ASICS", "GEL-KAYANO 14", "Running", 150, "#abbcd1", "shoe12", "4.8"],
  [13, "Salomon", "XT-6", "Outdoor", 180, "#73734b", "shoe13", "4.9"],
  [14, "Reebok", "Club C 85", "Lifestyle", 90, "#f0ebe6", "shoe14", "4.7"],
  [
    2,
    "Nike",
    "Air Zoom Pegasus 40",
    "Running",
    160,
    "#36304e",
    "shoe2-hd",
    "4.7",
  ],
  [7, "adidas", "Gazelle", "Lifestyle", 100, "#214697", "shoe7", "4.8"],
  [9, "New Balance", "530", "Running", 110, "#babec8", "shoe9", "4.8"],
  [11, "PUMA", "Palermo", "Lifestyle", 95, "#d7bea4", "shoe11", "4.7"],
  [
    3,
    "Nike",
    "Air Force 1 ’07",
    "Lifestyle",
    110,
    "#eeeeee",
    "shoe3-hd",
    "4.8",
  ],
  [4, "Nike", "Dunk Low", "Basketball", 96, "#a83d48", "shoe4-hd", "4.6"],
  [5, "Nike", "HyperAdapt", "Training", 220, "#20232b", "hyperadapt", "4.8"],
];
// Sample regular prices for the original demo collection.
const samplePrices: Record<number, number> = {
  4: 120,
  6: 125,
  7: 125,
  8: 110,
  10: 100,
  11: 115,
  14: 129,
};

export function withListPrice<T extends Omit<Product, "listPrice">>(
  item: T & { listPrice?: number },
): T & { listPrice: number } {
  return { ...item, listPrice: item.listPrice ?? samplePrices[item.id] ?? 0 };
}
export function salePercent(item: Product) {
  return item.listPrice > item.price
    ? Math.max(1, Math.round(100 * (1 - item.price / item.listPrice)))
    : 0;
}

export const products: Product[] = entries.map(
  ([id, brand, model, category, price, color, image, rating]) =>
    withListPrice({
      id,
      brand,
      name: brand + " " + model,
      category,
      price,
      color,
      image,
      rating,
    }),
);
export const brands = [...new Set(products.map((p) => p.brand))];
export const featured = products.find((p) => p.id === 5)!;

const tones = [
  "",
  "#495569",
  "#553278",
  "#836451",
  "#932135",
  "#195469",
  "#805633",
  "#244698",
  "#866542",
  "#374862",
  "#17553e",
  "#824b29",
  "#215692",
  "#515830",
  "#a42b34",
];
// Match the image even when a demo admin reuses it for a new listing.
export function shoeTone(product: Product) {
  const source = products.find((item) => item.image === product.image);
  return product.colorName
    ? product.color
    : tones[source?.id ?? 0] || "#495569";
}

// Space the largest brand groups across alternating slots in the carousel.
export function heroSequence<T extends Product>(items: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    if (!groups.has(item.brand)) groups.set(item.brand, []);
    groups.get(item.brand)!.push(item);
  }
  const ordered = [...groups.values()]
    .sort((a, b) => b.length - a.length)
    .flat();
  const slots: T[] = [];
  let position = 0;
  for (const item of ordered) {
    slots[position] = item;
    position += 2;
    if (position >= items.length) position = 1;
  }
  return slots.slice(1).concat(slots.slice(0, 1));
}

export const shades = [
  ["Graphite", "#343842", "#b6bec7", "#eceae4"],
  ["Dune", "#b99a78", "#604436", "#fff5df"],
  ["Varsity Red", "#bd2634", "#241e25", "#faf4e9"],
  ["Clay", "#c36740", "#45372e", "#f1e2ca"],
  ["Forest", "#285847", "#d6b36c", "#ede8d8"],
  ["Sea Glass", "#75b6ac", "#194753", "#faf6ed"],
  ["Glacier", "#87adce", "#304963", "#eef3fc"],
  ["Royal", "#3155aa", "#e6ecf6", "#dadde6"],
  ["Iris", "#79619a", "#392f52", "#f1e8fc"],
  ["Rose", "#d694a1", "#783949", "#fff2e7"],
];
