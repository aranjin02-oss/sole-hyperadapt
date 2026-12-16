// Approximate demo chart, shared by the product page and fitting room.
export const sizes = [38, 39, 40, 41, 42, 43, 44, 45];
export const footCm = (size: number) =>
  Math.round(240 + (size - 38) * 6.5) / 10;
export function closestSize(cm: number) {
  return sizes.reduce((best, size) =>
    Math.abs(footCm(size) - cm) < Math.abs(footCm(best) - cm) ? size : best,
  );
}
