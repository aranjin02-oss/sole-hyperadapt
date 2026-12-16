import type { AccountProps, Store } from "./types";
import { formFields } from "./types";
import { useState } from "react";
import { supabase } from "./supabase";

export default function CloudAccount({
  db,
  t,
  signup,
  open,
  recovery,
  finishRecovery,
  refresh,
}: AccountProps & {
  recovery: boolean;
  finishRecovery: () => void;
  refresh: () => Promise<Store | undefined>;
}) {
  const user = db.accounts[0];
  const [mode, setMode] = useState(
    signup === "reset" ? "Reset password" : signup ? "Sign up" : "Sign in",
  );
  const [message, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const editing = user && !recovery;
  const title = recovery ? "New password" : editing ? "My profile" : mode;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { name, email, password, address, phone } = formFields(
      e.currentTarget,
    );
    setBusy(true);
    notify("");
    try {
      const api = supabase();
      const redirect = window.location.origin;
      let result;
      if (recovery) result = await api.auth.updateUser({ password });
      else if (editing) {
        const { data, error } = await api.auth.getUser();
        if (error) throw error;
        result = await api
          .from("sole_profiles")
          .upsert({ id: data.user.id, name: name.trim(), address, phone });
      } else if (mode === "Sign up") {
        result = await api.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirect, data: { name: name.trim() } },
        });
      } else if (mode === "Reset password") {
        result = await api.auth.resetPasswordForEmail(email, {
          redirectTo: redirect,
        });
      } else result = await api.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (recovery) finishRecovery();
      if (
        !recovery &&
        !editing &&
        (mode === "Reset password" ||
          !result.data ||
          !("session" in result.data) ||
          !result.data.session)
      ) {
        setMode("Sign in");
        notify("Check your email");
        return;
      }
      await refresh();
      notify("Saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Supabase unavailable");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="studio">
      <h2>{t(title)}</h2>
      <form key={title} onSubmit={submit}>
        {(editing || (!recovery && mode === "Sign up")) && (
          <label>
            {t("Name")}
            <input
              name="name"
              required
              maxLength={120}
              defaultValue={user?.name}
            />
          </label>
        )}
        {editing ? (
          <>
            <p>{user.email}</p>
            <label>
              {t("Delivery address")}
              <input name="address" defaultValue={user.address} />
            </label>
            <label>
              {t("Phone number")}
              <input name="phone" defaultValue={user.phone} />
            </label>
          </>
        ) : (
          <>
            {!recovery && (
              <label>
                {t("Email address")}
                <input name="email" required type="email" />
              </label>
            )}
            {(recovery || mode !== "Reset password") && (
              <label>
                {t("Password")}
                <input
                  type="password"
                  name="password"
                  required
                  minLength={6}
                  autoComplete={
                    title === "Sign in" ? "current-password" : "new-password"
                  }
                />
              </label>
            )}
          </>
        )}
        <button disabled={busy} className="primary">
          {busy ? "…" : t(editing || recovery ? "Save" : mode)}
        </button>
      </form>
      {message && <p role="status">{t(message)}</p>}
      {editing ? (
        <>
          <button onClick={() => open("orders")}>{t("My orders")} →</button>
          <button
            onClick={async () => {
              const { error } = await supabase().auth.signOut({
                scope: "local",
              });
              if (error) return notify(error.message);
              await refresh();
              open("");
            }}
          >
            {t("Sign out")}
          </button>
        </>
      ) : (
        !recovery &&
        ["Sign in", "Sign up", "Reset password"]
          .filter((x) => x !== mode)
          .map((x) => (
            <button
              key={x}
              onClick={() => {
                notify("");
                setMode(x);
              }}
            >
              {t(x)}
            </button>
          ))
      )}
    </div>
  );
}
