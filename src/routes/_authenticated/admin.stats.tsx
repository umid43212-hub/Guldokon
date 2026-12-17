import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, statusLabel } from "@/lib/format";
import { salesReportSchema } from "@/lib/sales-report";

export const Route = createFileRoute("/_authenticated/admin/stats")({
  component: StatsPage,
});

function StatsPage() {
  const report = useQuery({
    queryKey: ["admin", "sales-report"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sales_report");
      if (error) throw error;
      return salesReportSchema.parse(data);
    },
  });

  if (report.isPending) return <p className="py-16 text-center text-muted-foreground">Yuklanmoqda...</p>;
  if (report.isError) {
    return (
      <p role="alert" className="py-16 text-center text-destructive">
        Hisobotni yuklab bo'lmadi.
      </p>
    );
  }
  const r = report.data;
  const periods = [
    { label: "Bugun", ...r.today },
    { label: "7 kun", ...r.week },
    { label: "30 kun", ...r.month },
    { label: "Jami", ...r.all },
  ];

  return (
    <div>
      <h1 className="text-4xl font-semibold">Hisobot</h1>
      <p className="mt-2 text-sm text-muted-foreground">Bekor qilingan buyurtmalar summaga kirmaydi.</p>

      <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {periods.map((p) => (
          <li key={p.label} className="min-w-0 rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{p.label}</p>
            <p className="mt-2 truncate font-display text-2xl font-semibold text-primary">{formatPrice(p.total)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{p.orders} ta buyurtma</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl font-semibold">Buyurtmalar holati</h2>
          {Object.keys(r.by_status).length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Hozircha buyurtma yo'q.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {Object.entries(r.by_status).map(([status, count]) => (
                <li key={status} className="flex justify-between gap-3">
                  <span>{statusLabel(status)}</span>
                  <span className="font-semibold">{count}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 flex justify-between gap-3 border-t border-border pt-3 text-sm">
            <span>Xaridorlar soni</span>
            <span className="font-semibold">{r.customers}</span>
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl font-semibold">30 kunda ko'p sotilgan</h2>
          {r.top.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Hozircha sotuv yo'q.</p>
          ) : (
            <ol className="mt-3 space-y-2 text-sm">
              {r.top.map((t) => (
                <li key={t.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <span className="min-w-0 truncate">{t.name}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {t.quantity} ta · {formatPrice(t.total)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
