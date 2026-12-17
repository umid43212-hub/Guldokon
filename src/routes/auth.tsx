import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GoogleLogo } from "@/components/google-logo";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Admin kirishi — Guldokon" },
      { name: "description", content: "Guldokon boshqaruv paneliga kirish." },
      { property: "og:title", content: "Admin kirishi — Guldokon" },
      { property: "og:description", content: "Guldokon boshqaruv paneliga kirish." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/admin", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) void navigate({ to: "/admin", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function signIn() {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth` });
    if (result.error) {
      setError("Kirib bo'lmadi. Qaytadan urinib ko'ring.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 text-center shadow-soft">
        <p className="font-display text-3xl font-semibold text-primary">Guldokon</p>
        <h1 className="mt-4 text-3xl font-semibold">Boshqaruv paneli</h1>
        <p className="mt-2 text-sm text-muted-foreground">Mahsulotlar, buyurtmalar va do'kon ma'lumotlarini boshqarish.</p>
        <button
          type="button"
          onClick={() => void signIn()}
          disabled={busy}
          className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[#747775] bg-[#FFFFFF] pl-3 pr-3 text-sm font-medium leading-5 text-[#1F1F1F] disabled:opacity-60"
        >
          <GoogleLogo />
          Google orqali kirish
        </button>
        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}
        <Link to="/" className="mt-6 inline-block text-sm text-muted-foreground underline-offset-4 hover:underline">
          Do'konga qaytish
        </Link>
      </div>
    </div>
  );
}
