import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useReveal } from "@/hooks/use-reveal";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import type { ProductDTO } from "@/lib/shop.server";

export function ProductCard({ product }: { product: ProductDTO }) {
  const { add } = useCart();
  const ref = useReveal<HTMLElement>();
  return (
    <article ref={ref} className="reveal group flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card/90 shadow-soft sm:rounded-2xl">
      <Link to="/product/$id" params={{ id: product.id }} className="press block overflow-hidden bg-muted">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            width={800}
            height={1000}
            className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105 sm:aspect-[4/5]"
          />
        ) : (
          <div className="aspect-square w-full sm:aspect-[4/5]" />
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-1.5 sm:gap-2 sm:p-4">
        <Link to="/product/$id" params={{ id: product.id }} className="min-w-0">
          <h3 className="line-clamp-2 font-sans text-[10px] font-medium leading-tight tracking-normal sm:font-display sm:text-xl sm:font-semibold sm:leading-tight">{product.name}</h3>
        </Link>
        <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <p className="min-w-0 whitespace-nowrap text-[10px] font-bold text-primary sm:text-sm">{formatPrice(product.price)}</p>
          <button
            type="button"
            aria-label={`${product.name} — savatga qo'shish`}
            onClick={() => {
              add({ productId: product.id, name: product.name, price: product.price, imageUrl: product.imageUrl });
              toast.success("Savatga qo'shildi");
            }}
            className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[transform,background-color] duration-150 hover:bg-primary/90 active:scale-75 sm:inline-flex sm:size-9"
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
    <div className="grid grid-cols-4 gap-1.5 sm:gap-5">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
