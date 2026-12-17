import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Clock, MapPin, Phone, Send, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { PageError, PageNotFound } from "@/components/page-states";
import { SiteShell } from "@/components/site-shell";
import { phoneLink, telegramLink } from "@/lib/format";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/contact")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQuery),
  head: () => ({
    meta: [
      { title: "Aloqa — Guldokon" },
      { name: "description", content: "Guldokon telefon raqami, Telegram manzili, do'kon manzili va ish vaqti." },
      { property: "og:title", content: "Aloqa — Guldokon" },
      { property: "og:description", content: "Telefon, Telegram, do'kon manzili va ish vaqti." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function ContactPage() {
  const { data } = useSuspenseQuery(shopQuery);
  const s = data.settings;
  return (
    <SiteShell>
      <div className="mx-auto max-w-3xl px-4 py-10 md:py-16">
        <h1 className="text-3xl font-semibold md:text-6xl">Aloqa</h1>
        <p className="mt-3 text-muted-foreground">Savolingiz bo'lsa yozing yoki qo'ng'iroq qiling.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {s.phone && (
            <Row icon={<Phone className="size-5" aria-hidden="true" />} label="Telefon">
              <a href={phoneLink(s.phone)} className="font-semibold hover:text-primary">
                {s.phone}
              </a>
            </Row>
          )}
          {s.telegramUsername && (
            <Row icon={<Send className="size-5" aria-hidden="true" />} label="Telegram">
              <a
                href={telegramLink(s.telegramUsername)}
                target="_blank"
                rel="noreferrer"
                className="font-semibold hover:text-primary"
              >
                @{s.telegramUsername.replace(/^@/, "")}
              </a>
            </Row>
          )}
          {s.address && (
            <Row icon={<MapPin className="size-5" aria-hidden="true" />} label="Do'kon manzili">
              <span className="font-semibold">{s.address}</span>
            </Row>
          )}
          {s.workingHours && (
            <Row icon={<Clock className="size-5" aria-hidden="true" />} label="Ish vaqti">
              <span className="font-semibold">{s.workingHours}</span>
            </Row>
          )}
          {s.deliveryNote && (
            <Row icon={<Truck className="size-5" aria-hidden="true" />} label="Yetkazib berish">
              <span className="font-semibold">{s.deliveryNote}</span>
            </Row>
          )}
        </div>
      </div>
    </SiteShell>
  );
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 rounded-2xl border border-border bg-card p-5">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
        <p className="mt-1 break-words">{children}</p>
      </div>
    </div>
  );
}
