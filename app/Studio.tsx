import type {
  AccountProps,
  Store,
  Save,
  Translate,
  Item,
  Line,
  Signup,
} from "./types";
import { formFields } from "./types";
import { useState } from "react";
import { products as photos } from "./catalog";
import { stages, digest } from "./store";

export function Account({
  db,
  save,
  t,
  signup,
  open,
}: AccountProps & { save: Save }) {
  const profile = db.accounts.find((a) => a.email === db.session);
  const [mode, setMode] = useState(
    signup === "reset" ? "Reset password" : signup ? "Sign up" : "Sign in",
  );
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = formFields(e.currentTarget);
    const email = data.email?.trim().toLowerCase();
    const found = db.accounts.find((a) => a.email === email);
    setBusy(true);
    try {
      if (profile) {
        save({
          ...db,
          accounts: db.accounts.map((a) =>
            a === profile ? { ...a, ...data } : a,
          ),
        });
        setMessage("Saved");
        return;
      }
      let accounts = db.accounts;
      if (mode === "Sign up") {
        if (found) return setMessage("Email already registered");
        const salt = crypto.randomUUID(),
          code = crypto.randomUUID();
        const account = {
          email,
          name: data.name.trim() || email,
          salt,
          hash: await digest(data.password, salt),
          recovery: await digest(code, salt),
        };
        save({ ...db, accounts: [...accounts, account], session: email });
        setMessage(t("Save this recovery code") + " · " + code);
        return;
      }
      if (mode === "Reset password") {
        if (
          !found?.salt ||
          found.recovery !== (await digest(data.code.trim(), found.salt))
        )
          return setMessage("Invalid recovery code");
        const hash = await digest(data.password, found.salt);
        accounts = accounts.map((a) => (a === found ? { ...a, hash } : a));
      } else if (
        !found?.salt ||
        found.hash !== (await digest(data.password, found.salt))
      )
        return setMessage("Invalid email or password");
      save({ ...db, accounts, session: email });
      setMessage("");
    } catch {
      setMessage("Storage or secure browser unavailable");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="studio">
      <h2>{t(profile ? "My profile" : mode)}</h2>
      <p>{t("Local demo · Use sample data only")}</p>
      <form key={profile?.email || mode} onSubmit={submit}>
        {(profile || mode === "Sign up") && (
          <label>
            {t("Name")}
            <input name="name" required defaultValue={profile?.name} />
          </label>
        )}
        {profile ? (
          <>
            <p>{profile.email}</p>
            <label>
              {t("Delivery address")}
              <input name="address" defaultValue={profile.address} />
            </label>
            <label>
              {t("Phone number")}
              <input name="phone" defaultValue={profile.phone} />
            </label>
          </>
        ) : (
          <>
            <label>
              {t("Email address")}
              <input name="email" type="email" required />
            </label>
            {mode === "Reset password" && (
              <label>
                {t("Recovery code")}
                <input name="code" required />
              </label>
            )}
            <label>
              {t(mode === "Reset password" ? "New password" : "Password")}
              <input
                name="password"
                required
                minLength={6}
                type="password"
                autoComplete={
                  mode === "Sign in" ? "current-password" : "new-password"
                }
              />
            </label>
          </>
        )}
        <button disabled={busy} className="primary">
          {busy ? "…" : t(profile ? "Save" : mode)}
        </button>
      </form>
      {message && (
        <strong role="status" className="break-words text-(--cherry)">
          {t(message)}
        </strong>
      )}
      {profile ? (
        <>
          <button onClick={() => open("orders")}>{t("My orders")} →</button>
          <button
            onClick={() => {
              save({ ...db, session: "" });
              open("");
            }}
          >
            {t("Sign out")}
          </button>
        </>
      ) : (
        ["Sign in", "Sign up", "Reset password"]
          .filter((x) => x !== mode)
          .map((x) => (
            <button
              key={x}
              disabled={busy}
              onClick={() => {
                setMode(x);
                setMessage("");
              }}
            >
              {t(x)}
            </button>
          ))
      )}
    </div>
  );
}

export function Orders({
  db,
  save,
  t,
  admin = false,
}: {
  db: Store;
  save: Save;
  t: Translate;
  admin?: boolean;
}) {
  const orders = db.orders.filter((o) => admin || o.owner === db.session);
  return (
    <div className="studio">
      <h2>{t(admin ? "Orders" : "My orders")}</h2>
      {!orders.length && <p>{t("No orders yet")}</p>}
      {orders.map((o) => (
        <article key={o.id}>
          <p>
            #{o.id.slice(0, 8)} · {new Date(o.created).toLocaleDateString()}
          </p>
          <h3>
            {t(stages[o.stage])} · ${o.total}
          </h3>
          <div className="flex gap-1">
            {stages.map((s, i) => (
              <span
                key={s}
                className={
                  "h-1 flex-1 rounded " +
                  (i <= o.stage ? "bg-(--cherry)" : "bg-slate-200")
                }
              />
            ))}
          </div>
          {o.lines.map((x) => (
            <div key={x.key}>
              {x.name} · EU {x.size} · {t(x.colorName || "Original")} × {x.qty}
            </div>
          ))}
          <p>
            {o.delivery.name} · {o.delivery.phone} · {o.delivery.address} ·{" "}
            {t(o.delivery.payment)}
          </p>
          {admin && o.stage < 3 && (
            <button
              onClick={() =>
                save({
                  ...db,
                  orders: db.orders.map((order) =>
                    order === o ? { ...o, stage: o.stage + 1 } : order,
                  ),
                })
              }
            >
              → {t(stages[o.stage + 1])}
            </button>
          )}
        </article>
      ))}
    </div>
  );
}

export function Admin({
  db,
  save,
  t,
  initialTab,
}: {
  db: Store;
  save: Save;
  t: Translate;
  initialTab: string;
}) {
  const [tab, setTab] = useState(initialTab);
  const [edit, setEdit] = useState<Partial<Item> | null>(null);
  const delivered = db.orders.filter((o) => o.stage === 3);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = formFields(e.currentTarget);
    if (!edit) return;
    const source = photos.find((p) => p.image === data.image);
    if (!source) return;
    const item: Item = {
      ...source,
      ...data,
      id: edit.id || Date.now(),
      name: data.brand.trim() + " " + data.model.trim(),
      brand: data.brand.trim(),
      category: data.category.trim(),
      price: Number(data.price),
      listPrice: Number(data.listPrice),
      stock: Number(data.stock),
    };
    const saved = await save({
      ...db,
      items: edit.id
        ? db.items.map((p) => (p.id === edit.id ? item : p))
        : [item, ...db.items],
    });
    if (saved !== false) setEdit(null);
  }
  return (
    <div className="studio max-w-5xl mx-auto p-5 md:p-12">
      <h2>SOLE / {t("Demo admin")}</h2>
      <p>{t("Local demo · Use sample data only")}</p>
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Products", db.items.length],
          ["Orders", db.orders.length],
          ["Delivered sales", "$" + delivered.reduce((n, o) => n + o.total, 0)],
        ].map(([label, value]) => (
          <article key={label}>
            <p>{t(String(label))}</p>
            <h3>{value}</h3>
          </article>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {["Inventory", "Orders", "Sales"].map((x) => (
          <button
            key={x}
            className={tab === x ? "primary" : ""}
            onClick={() => {
              setTab(x);
              setEdit(null);
            }}
          >
            {t(x)}
          </button>
        ))}
      </div>
      {tab === "Orders" ? (
        <Orders db={db} t={t} save={save} admin />
      ) : tab === "Sales" ? (
        <>
          <h3>{t("Delivered sales")}</h3>
          {!delivered.length && <p>{t("No orders yet")}</p>}
          {Object.entries(
            delivered
              .flatMap((o) => o.lines)
              .reduce<Record<string, Line[]>>((groups, x) => {
                (groups[x.name] ??= []).push(x);
                return groups;
              }, Object.create(null)),
          ).map(([name, rows]) => (
            <article key={name}>
              {name} × {rows.reduce((n, x) => n + x.qty, 0)} · $
              {rows.reduce((n, x) => n + x.qty * x.price, 0)}
            </article>
          ))}
        </>
      ) : edit ? (
        <form onSubmit={submit}>
          <h3>{t(edit.id ? "Edit" : "Add sneaker")}</h3>
          {["brand", "model", "category", "price", "stock"].map((k) => (
            <label key={k}>
              {t(k[0].toUpperCase() + k.slice(1))}
              <input
                name={k}
                required
                pattern={["price", "stock"].includes(k) ? undefined : ".*\\S.*"}
                type={["price", "stock"].includes(k) ? "number" : "text"}
                min={k === "price" ? 1 : 0}
                defaultValue={
                  k === "model"
                    ? edit.name?.slice((edit.brand?.length ?? 0) + 1)
                    : (edit[k as keyof Item] as string | number | undefined)
                }
                list={k}
              />
            </label>
          ))}
          {["brand", "category"].map((k) => (
            <datalist id={k} key={k}>
              {[
                ...new Set(db.items.map((p) => p[k as "brand" | "category"])),
              ].map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          ))}
          <label>
            {t("Regular price (optional)")}
            <input
              type="number"
              name="listPrice"
              min="1"
              defaultValue={edit.listPrice || ""}
            />
          </label>
          <label>
            {t("Image")}
            <select name="image" defaultValue={edit.image}>
              {photos.map((p) => (
                <option key={p.id} value={p.image}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <button className="primary">{t("Save")}</button>
          <button type="button" onClick={() => setEdit(null)}>
            {t("Cancel")}
          </button>
        </form>
      ) : (
        <>
          <button className="primary" onClick={() => setEdit({ stock: 20 })}>
            + {t("Add sneaker")}
          </button>
          {db.items.map((p) => (
            <article className="item" key={p.id}>
              <img src={"/" + p.image + ".webp"} className="w-20" alt="" />
              <div className="flex-1">
                <b>{p.name}</b>
                <p>
                  {t(p.category)} · ${p.price} · {t("Stock")} {p.stock}
                </p>
              </div>
              <button onClick={() => setEdit(p)}>{t("Edit")}</button>
              <button
                disabled={db.items.length === 1}
                onClick={() => {
                  if (confirm(t("Delete") + " " + p.name + "?"))
                    save({
                      ...db,
                      items: db.items.filter((x) => x.id !== p.id),
                    });
                }}
              >
                {t("Delete")}
              </button>
            </article>
          ))}
        </>
      )}
    </div>
  );
}

export function Flow({
  t,
  open,
  products,
  choose,
  cart,
  signup,
}: {
  t: Translate;
  open: (panel: string) => void;
  products: Item[];
  choose: (p: Item) => void;
  cart: Line[];
  signup: (s: Signup) => void;
}) {
  const groups: [string, string[]][] = [
    ["Account", ["Sign up", "Sign in", "Reset password", "My profile"]],
    [
      "Shop",
      ["Collections", "Select size (EU)", "Bag", "Checkout", "My orders"],
    ],
    ["Demo admin", ["Inventory", "Orders", "Sales"]],
  ];
  function go(key: string) {
    if (key === "Collections") {
      open("");
      requestAnimationFrame(() =>
        document.getElementById("shop")?.scrollIntoView(),
      );
      return;
    }
    if (key === "Select size (EU)") {
      choose(products[0]);
      return;
    }
    signup(
      key === "Sign up" ? true : key === "Reset password" ? "reset" : false,
    );
    open(
      {
        Bag: "cart",
        Checkout: cart.length ? "checkout" : "cart",
        "My orders": "orders",
        Inventory: "admin",
        Orders: "adminOrders",
        Sales: "sales",
      }[key] || "login",
    );
  }
  return (
    <div className="studio mx-auto max-w-6xl px-5 py-14">
      <h2>SOLE / {t("User flow")}</h2>
      {groups.map(([title, steps], row) => (
        <article key={title}>
          <h3>
            0{row + 1} · {t(title)}
          </h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {steps.map((step, i) => (
              <button key={step} onClick={() => go(step)} className="text-left">
                <p>0{i + 1} ↗</p>
                <div
                  aria-hidden="true"
                  className="my-3 rounded-lg bg-white p-3"
                >
                  <div className="mb-3 h-1 w-1/3 rounded bg-rose-300" />
                  {row === 1 ? (
                    <img
                      alt=""
                      src={"/" + products[i % products.length].image + ".webp"}
                      className="h-16 w-full object-contain"
                    />
                  ) : (
                    <div className="grid h-16 gap-2">
                      {[0, 1, 2].map((n) => (
                        <div
                          key={n}
                          className={
                            row === 0 && n === 2
                              ? "rounded bg-rose-300/60"
                              : "rounded bg-slate-200"
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
                {t(step)}
              </button>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
