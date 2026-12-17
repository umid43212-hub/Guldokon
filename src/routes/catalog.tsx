import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageError, PageNotFound } from "@/components/page-states";
import { ProductGrid } from "@/components/product-card";
import { SiteShell } from "@/components/site-shell";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/catalog")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQuery),
  head: () => ({
    meta: [
      { title: "Katalog — Guldokon" },
      { name: "description", content: "Guldokon katalogi: gullar, shokolad, ayiq va qahramon kostyumlari." },
      { property: "og:title", content: "Katalog — Guldokon" },
      { property: "og:description", content: "Gullar, shokolad, ayiq va qahramon kostyumlari." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CatalogPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function CatalogPage() {
  const { data } = useSuspenseQuery(shopQuery);
  return (
    <SiteShell>
      <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
        <h1 className="text-5xl font-semibold md:text-6xl">Katalog</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">Barcha bo'limlar va mahsulotlar bir sahifada.</p>
        <div className="mt-10 space-y-14">
          {data.categories.map((c) => {
            const items = data.products.filter((p) => p.categoryId === c.id);
            return (
              <section key={c.id}>
                <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
                  <div className="min-w-0">
                    <h2 className="text-3xl font-semibold md:text-4xl">{c.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
                  </div>
                  <Link
                    to="/category/$slug"
                    params={{ slug: c.slug }}
                    className="shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Ochish
                  </Link>
                </div>
                <ProductGrid products={items} />
              </section>
            );
          })}
        </div>
      </div>
    </SiteShell>
  );
}
