import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { exchangeAdminKey } from "@/lib/bot-api";

export const Route = createFileRoute("/tg-admin")({
  validateSearch: z.object({ k: z.string().optional() }),
  head: () => ({
    meta: [{ title: "Admin panel — Guldokon" }, { name: "robots", content: "noindex" }],
  }),
  component: TelegramAdminEntry,
});

// One sign-in per key: each new ticket cancels the previous one, so a repeated effect must share the attempt.
const attempts = new Map<string, Promise<boolean>>();
function signInWithKey(key: string): Promise<boolean> {
  let attempt = attempts.get(key);
  if (!attempt) {
    attempt = (async () => {
      const tokenHash = await exchangeAdminKey(key).catch(() => null);
      if (!tokenHash) return false;
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
      return !error;
    })();
    attempts.set(key, attempt);
  }
  return attempt;
}

type TelegramWindow = { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void } } };

/** The owner's Telegram button lands here: the key in the address signs them into the admin panel. */
function TelegramAdminEntry() {
  const { k } = Route.useSearch();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const app = (window as TelegramWindow).Telegram?.WebApp;
    app?.ready?.();
    app?.expand?.();
    let cancelled = false;
    async function enter() {
      if (k && (await signInWithKey(k)) && !cancelled) return void navigate({ to: "/admin", replace: true });
      // An earlier visit may have left this device signed in.
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) void navigate({ to: "/admin", replace: true });
      else setFailed(true);
    }
    void enter();
    return () => {
      cancelled = true;
    };
  }, [k, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-center">
      {failed ? (
        <div className="max-w-sm">
          <h1 className="text-3xl font-semibold">Kirib bo'lmadi</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Tugma eskirgan bo'lishi mumkin. Botga /admin deb yozing va yangi tugmani bosing.
          </p>
          <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-full border border-border px-6 text-sm font-semibold">
            Do'konga qaytish
          </Link>
        </div>
      ) : (
        <p className="text-muted-foreground">Admin panel ochilmoqda...</p>
      )}
    </div>
  );
}
