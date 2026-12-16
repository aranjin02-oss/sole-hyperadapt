const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
const rgb = (hex: string) =>
  hex
    .slice(1)
    .match(/../g)!
    .map((v) => parseInt(v, 16));

// Sample the upper and outsole independently along the shoe's length.
export function profile(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = image.width),
    h = (canvas.height = image.height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h);
  const columns: { x: number; top: number; bottom: number }[] = [];
  for (let x = 0; x < w; x++) {
    let top = h,
      bottom = 0;
    for (let y = 0; y < h; y++) {
      if (pixels.data[4 * (y * w + x) + 3] > 145) {
        top = Math.min(top, y);
        bottom = y;
      }
    }
    if (bottom - top > 6) columns.push({ x, top, bottom });
  }
  const n = columns.length;
  function section(t: number) {
    const i = Math.round(t * (n - 1));
    const nearby = columns.slice(Math.max(0, i - 4), i + 5);
    const mean = (k: "top" | "bottom") =>
      nearby.reduce((sum, c) => sum + c[k], 0) / nearby.length;
    const upper = ((0.5 - mean("top") / h) * 2 * h) / w;
    const lower = ((0.5 - mean("bottom") / h) * 2 * h) / w;
    const end = Math.min(1, t / 0.15, (1 - t) / 0.12);
    const width =
      (0.303 +
        0.064 * Math.exp(-((t - 0.28) ** 2) / 0.043) -
        0.045 * Math.exp(-((t - 0.62) ** 2) / 0.02)) *
      Math.sqrt(end * (2 - end));
    return { x: (2 * columns[i].x) / w - 1, upper, lower, width };
  }
  return { w, h, columns, pixels, section };
}

export function sideCanvas(
  { w, h, columns, pixels }: ReturnType<typeof profile>,
  palette: string[] | undefined,
  id: number,
  extend = false,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const frame = ctx.createImageData(w, h);
  const data = frame.data;
  data.set(pixels.data);
  const colors = palette?.map(rgb);
  const dark = id === 2 || id === 5;
  columns.forEach(({ x, top, bottom }, i) => {
    const t = i / columns.length;
    for (let y = top; y <= bottom; y++) {
      const k = (w * y + x) * 4;
      const r = data[k],
        g = data[k + 1],
        b = data[k + 2];
      const l = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
      const height = (bottom - y) / w;
      const outsole =
        height < (id === 5 ? 0.095 : id === 2 ? 0.078 : 0.085) + 0.04 * t;
      const bright = Math.max(r, g, b) - Math.min(r, g, b) > 42;
      const lace = t > 0.23 && t < 0.62 && y - top < w * 0.052;
      if (colors) {
        let part = 0,
          light = l;
        if (outsole) {
          part = height < 0.019 ? 1 : 2;
          light = dark && l < 0.48 ? 0.54 + l : l;
        } else if (
          bright ||
          (!dark && id !== 4 && l < 0.37) ||
          (id === 3 && (t > 0.82 || (t < 0.3 && y - top > w * 0.045))) ||
          lace
        ) {
          part = 1;
          light = bright ? 0.45 + l : dark || l < 0.37 ? 0.5 + l : l;
        } else if (dark || id === 4) light = Math.sqrt(l) * 1.38;
        for (let c = 0; c < 3; c++) {
          data[k + c] =
            colors[part][c] * clamp(light * 1.22, 0.11, 1.17) +
            Math.max(0, l - 0.87) * 230;
        }
      }
    }
    if (!extend) return;
    // Extend edge texels to prevent transparent seams at grazing angles.
    for (const y of [top, bottom]) {
      const k = (w * y + x) * 4;
      for (let j = 1; j <= 9; j++) {
        const dest = k + (y === top ? -1 : 1) * 4 * j * w;
        if (dest >= 0 && dest < data.length) data.copyWithin(dest, k, k + 4);
      }
    }
  });
  ctx.putImageData(frame, 0, 0);
  return canvas;
}
