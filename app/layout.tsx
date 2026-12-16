import "./globals.css";
export const metadata = {
  title: "SOLE — Sneaker Store",
  description: "Find your next pair.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn">
      <body className="bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
