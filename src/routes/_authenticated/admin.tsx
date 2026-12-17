import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [{ title: "Boshqaruv paneli — Guldokon" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminLayout,
});

const TABS = [
  { to: "/admin", label: "Buyurtmalar", exact: true },
  { to: "/admin/stats", label: "Hisobot", exact: false },
  { to: "/admin/products", label: "Mahsulotlar", exact: false },
  { to: "/admin/categories", label: "Bo'limlar", exact: false },
  { to: "/admin/settings", label: "Sozlamalar", exact: false },
] as const;

function AdminLayout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // The first person to sign in becomes the shop admin; everyone after only learns their status.
  const admin = useQuery({
    queryKey: ["is-admin", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("claim_admin");
      if (error) throw error;
      return data === true;
    },
    staleTime: 5 * 60_000,
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-display text-2xl font-semibold text-primary">Boshqaruv paneli</p>
            <p className="truncate text-xs text-muted-foreground">{user.email.endsWith("@telegram.guldokon.app") ? "Telegram orqali kirilgan" : user.email}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/" className="rounded-full border border-border px-3 py-1.5 text-xs font-medium">
              Do'kon
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-medium"
            >
              Chiqish
            </button>
          </div>
        </div>
        {admin.data === true && (
          <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2" aria-label="Panel bo'limlari">
            {TABS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                activeOptions={{ exact: t.exact }}
                className="shrink-0 rounded-full px-4 py-2 text-sm font-medium text-muted-foreground"
                activeProps={{ className: "bg-primary text-primary-foreground" }}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {admin.isPending && <p className="py-16 text-center text-muted-foreground">Yuklanmoqda...</p>}
        {admin.isError && (
          <p role="alert" className="py-16 text-center text-destructive">
            Panelni yuklab bo'lmadi. Sahifani yangilang.
          </p>
        )}
        {admin.data === false && (
          <div className="mx-auto max-w-md py-16 text-center">
            <h1 className="text-3xl font-semibold">Ruxsat yo'q</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Bu hisob do'kon admini emas. Admin hisobi bilan kiring.
            </p>
          </div>
        )}
        {admin.data === true && <Outlet />}
      </main>
    </div>
  );
}
