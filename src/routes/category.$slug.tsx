import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageError, PageNotFound } from "@/components/page-states";
import { ProductGrid } from "@/components/product-card";
import { SiteShell } from "@/components/site-shell";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/category/$slug")({
  loader: async ({ context, params }) => {
    const shop = await context.queryClient.ensureQueryData(shopQuery);
    const category = shop.categories.find((c) => c.slug === params.slug);
    if (!category) throw notFound();
    return { name: category.name, description: category.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — Guldokon` : "Guldokon";
    const description = loaderData?.description ?? "Guldokon bo'limi";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: CategoryPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(shopQuery);
  const category = data.categories.find((c) => c.slug === slug);
  if (!category) return <PageNotFound />;
  const items = data.products.filter((p) => p.categoryId === category.id);

  return (
    <SiteShell>
      <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
        <nav className="flex gap-2 overflow-x-auto pb-2" aria-label="Bo'limlar">
          {data.categories.map((c) => (
            <Link
              key={c.id}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="shrink-0 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-muted-foreground"
              activeProps={{ className: "border-primary bg-primary text-primary-foreground" }}
            >
              {c.name}
            </Link>
          ))}
        </nav>
        <h1 className="mt-8 text-5xl font-semibold md:text-6xl">{category.name}</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">{category.description}</p>
        <div className="mt-8">
          <ProductGrid products={items} />
        </div>
      </div>
    </SiteShell>
  );
}
