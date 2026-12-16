import type { Store, Translate, Language } from "./types";
import { stages } from "./store";

function Parcel() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M16 2 29 9v14l-13 7-13-7V9zM3 9l13 7 13-7M16 16v14M9.5 5.5l13 7V18" />
    </svg>
  );
}

export default function MyOrders({
  db,
  t,
  language,
  shop,
}: {
  db: Store;
  t: Translate;
  language: Language;
  shop: () => void;
}) {
  const orders = db.orders.filter((order) => order.owner === db.session);
  const date = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  return (
    <>
      <header className="order-title">
        <small>SOLE.</small>
        <h2>{t("My orders")}</h2>
      </header>
      <div className="order-scroll">
        {!orders.length && (
          <div className="order-empty">
            <div>
              <Parcel />
            </div>
            <h3>{t("No orders yet")}</h3>
            <p>{t("Your orders and delivery updates will appear here.")}</p>
            <button onClick={shop}>{t("Continue shopping")} →</button>
          </div>
        )}
        {orders.map((order) => (
          <article key={order.id} className="order-card">
            <header>
              <div>
                <b>#{order.id.slice(0, 8).toUpperCase()}</b>
                <time dateTime={new Date(order.created).toISOString()}>
                  {language === "mn"
                    ? new Date(order.created).toLocaleDateString("sv-SE")
                    : date.format(new Date(order.created))}
                </time>
              </div>
              <strong>${order.total}</strong>
            </header>
            <ol className="order-tracker" aria-label={t("Order status")}>
              {stages.map((stage, i) => (
                <li
                  key={stage}
                  data-done={i <= order.stage}
                  aria-current={i === order.stage ? "step" : undefined}
                >
                  <span aria-hidden="true">
                    {i < order.stage ? "✓" : i + 1}
                  </span>
                  {t(stage)}
                </li>
              ))}
            </ol>
            {order.lines.map((item) => (
              <div className="order-line" key={item.key}>
                <img src={"/" + item.image + ".webp"} alt="" />
                <div>
                  <b>{item.name}</b>
                  <p>
                    EU {item.size} · {t(item.colorName || "Original")} ×{" "}
                    {item.qty}
                  </p>
                </div>
                <b>${item.price * item.qty}</b>
              </div>
            ))}
            <details>
              <summary>{t("Delivery and payment")}</summary>
              <p>
                {order.delivery.name} · {order.delivery.phone}
              </p>
              <p>{order.delivery.address}</p>
              <p>{t(order.delivery.payment)}</p>
            </details>
          </article>
        ))}
      </div>
    </>
  );
}
