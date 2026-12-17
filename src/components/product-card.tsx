import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import type { ProductDTO } from "@/lib/shop.server";

export function ProductCard({ product }: { product: ProductDTO }) {
  const { add } = useCart();
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <Link to="/product/$id" params={{ id: product.id }} className="block overflow-hidden bg-muted">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            width={800}
            height={1000}
            className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="aspect-[4/5] w-full" />
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <Link to="/product/$id" params={{ id: product.id }} className="min-w-0">
          <h3 className="line-clamp-2 text-lg font-semibold leading-tight sm:text-xl">{product.name}</h3>
        </Link>
        <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <p className="min-w-0 truncate text-sm font-semibold text-primary">{formatPrice(product.price)}</p>
          <button
            type="button"
            aria-label={`${product.name} — savatga qo'shish`}
            onClick={() => {
              add({ productId: product.id, name: product.name, price: product.price, imageUrl: product.imageUrl });
              toast.success("Savatga qo'shildi");
            }}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: ProductDTO[] }) {
  if (products.length === 0) {
    return <p className="py-12 text-center text-muted-foreground">Bu bo'limda hozircha mahsulot yo'q.</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
