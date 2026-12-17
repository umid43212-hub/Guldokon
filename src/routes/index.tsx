import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, Sparkles, Truck } from "lucide-react";
import { PageError, PageNotFound } from "@/components/page-states";
import { ProductGrid } from "@/components/product-card";
import { SiteShell } from "@/components/site-shell";
import { shopQuery } from "@/lib/shop-query";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQuery),
  head: () => ({
    meta: [
      { title: "Guldokon — gullar, shokolad va bayram kostyumlari" },
      {
        name: "description",
        content:
          "Mualliflik guldastalari, qo'lda tayyorlangan shokolad, kiyiladigan ayiq va qahramon kostyumlari. Onlayn buyurtma bering.",
      },
      { property: "og:title", content: "Guldokon — gullar, shokolad va bayram kostyumlari" },
      {
        property: "og:description",
        content: "Mualliflik guldastalari, shokolad to'plamlari va bayram kostyumlari bir joyda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function Index() {
  const { data } = useSuspenseQuery(shopQuery);
  const { settings, categories, products } = data;
  const featured = products.filter((p) => p.isFeatured).slice(0, 8);
  const shown = featured.length > 0 ? featured : products.slice(0, 8);
  const first = categories[0];

  return (
    <SiteShell>
      <section className="relative isolate overflow-hidden">
        <img
          src="/hero.jpg"
          alt=""
          fetchPriority="high"
          width={1536}
          height={1024}
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-primary via-primary/60 to-primary/10 md:bg-linear-to-r md:from-primary/95 md:via-primary/60 md:to-transparent" />
        <div className="mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-end px-4 pb-12 pt-32 md:min-h-[640px] md:justify-center md:pb-16">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">{settings.shopName}</p>
          <h1 className="mt-4 max-w-xl text-5xl font-semibold leading-[1.02] text-primary-foreground md:text-7xl">
            Har bir sovg'a — alohida hikoya
          </h1>
          <p className="mt-5 max-w-md text-base text-primary-foreground/85 md:text-lg">
            Yangi gullar, qo'lda tayyorlangan shokolad va bayramingizni unutilmas qiladigan kostyumlar.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/catalog"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-background px-7 text-sm font-semibold text-foreground transition-colors hover:bg-background/90"
            >
              Katalogni ko'rish
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            {first && (
              <Link
                to="/category/$slug"
                params={{ slug: first.slug }}
                className="inline-flex h-12 items-center rounded-full border border-primary-foreground/50 px-7 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-foreground/10"
              >
                {first.name}
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:py-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">Bo'limlar</p>
            <h2 className="mt-2 text-4xl font-semibold md:text-5xl">Nimani qidiryapsiz</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {categories.map((c) => (
            <Link
              key={c.id}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="group relative isolate overflow-hidden rounded-2xl bg-muted shadow-soft"
            >
              {c.imageUrl && (
                <img
                  src={c.imageUrl}
                  alt=""
                  loading="lazy"
                  width={800}
                  height={1100}
                  className="aspect-[3/4] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              {!c.imageUrl && <div className="aspect-[3/4] w-full" />}
              <div className="absolute inset-0 bg-linear-to-t from-primary/85 via-primary/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <h3 className="text-2xl font-semibold leading-tight text-primary-foreground">{c.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-primary-foreground/80">{c.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-secondary">
        <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
          <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">Tanlov</p>
              <h2 className="mt-2 text-4xl font-semibold md:text-5xl">Eng ko'p tanlanganlar</h2>
            </div>
            <Link to="/catalog" className="shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline">
              Hammasi
            </Link>
          </div>
          <ProductGrid products={shown} />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 md:grid-cols-3 md:py-20">
        <Feature
          icon={<Sparkles className="size-5" aria-hidden="true" />}
          title="Qo'lda tayyorlanadi"
          text="Har bir guldasta va to'plam buyurtmangizdan keyin yig'iladi."
        />
        <Feature
          icon={<Truck className="size-5" aria-hidden="true" />}
          title="Yetkazib berish"
          text={settings.deliveryNote || "Buyurtmangizni manzilingizga yetkazamiz."}
        />
        <Feature
          icon={<Clock className="size-5" aria-hidden="true" />}
          title="Ish vaqti"
          text={settings.workingHours || "Biz bilan bog'laning."}
        />
      </section>
    </SiteShell>
  );
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
        {icon}
      </span>
      <h3 className="mt-4 text-2xl font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
