import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Pencil, Plus, Sparkles, Trash2, Upload, X } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { generateProductCopy } from "@/lib/ai.functions";
import { formatPrice } from "@/lib/format";
import { signImagePaths } from "@/lib/images";
import { uploadMedia, type UploadedMedia } from "@/lib/upload";

export const Route = createFileRoute("/_authenticated/admin/products")({
  component: ProductsPage,
});

const MAX_MEDIA = 10;

type Draft = {
  id: string | null;
  categoryId: string;
  name: string;
  description: string;
  price: string;
  isActive: boolean;
  isFeatured: boolean;
  media: UploadedMedia[];
};

function ProductsPage() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);

  const list = useQuery({
    queryKey: ["admin", "products"],
    queryFn: async () => {
      const [products, categories, media] = await Promise.all([
        supabase.from("products").select("*").order("created_at", { ascending: false }).order("id").limit(500),
        supabase.from("categories").select("id, name").order("sort_order").order("id"),
        supabase.from("product_media").select("product_id, path, kind").order("sort_order").order("id").limit(5000),
      ]);
      if (products.error) throw products.error;
      if (categories.error) throw categories.error;
      if (media.error) throw media.error;
      const urls = await signImagePaths(supabase, [
        ...products.data.map((p) => p.image_path),
        ...media.data.map((m) => m.path),
      ]);
      return { products: products.data, categories: categories.data, media: media.data, urls };
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Mahsulot o'chirildi");
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["shop"] });
    },
    onError: () => toast.error("O'chirib bo'lmadi"),
  });

  if (list.isPending) return <p className="py-16 text-center text-muted-foreground">Yuklanmoqda...</p>;
  if (list.isError) {
    return (
      <p role="alert" className="py-16 text-center text-destructive">
        Mahsulotlarni yuklab bo'lmadi.
      </p>
    );
  }
  const { products, categories, media, urls } = list.data;
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "";

  function openNew() {
    setDraft({
      id: null,
      categoryId: categories[0]?.id ?? "",
      name: "",
      description: "",
      price: "",
      isActive: true,
      isFeatured: false,
      media: [],
    });
  }

  function openEdit(p: (typeof products)[number]) {
    const items = media
      .filter((m) => m.product_id === p.id)
      .map((m): UploadedMedia => ({ path: m.path, kind: m.kind === "video" ? "video" : "image", url: urls[m.path] ?? "" }));
    setDraft({
      id: p.id,
      categoryId: p.category_id,
      name: p.name,
      description: p.description,
      price: String(p.price),
      isActive: p.is_active,
      isFeatured: p.is_featured,
      media: items,
    });
  }

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="min-w-0 truncate text-4xl font-semibold">Mahsulotlar</h1>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" aria-hidden="true" />
          Qo'shish
        </button>
      </div>

      {products.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">Hozircha mahsulot yo'q.</p>
      ) : (
        <ul className="mt-6 grid gap-3 md:grid-cols-2">
          {products.map((p) => (
            <li
              key={p.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-3"
            >
              <div className="size-16 overflow-hidden rounded-xl bg-muted">
                {p.image_path && urls[p.image_path] && (
                  <img src={urls[p.image_path]} alt="" loading="lazy" width={64} height={64} className="size-full object-cover" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {categoryName(p.category_id)} · {formatPrice(p.price)}
                  {!p.is_active && " · yashirilgan"}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  aria-label={`${p.name}: tahrirlash`}
                  onClick={() => openEdit(p)}
                  className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted"
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`${p.name}: o'chirish`}
                  onClick={() => {
                    if (window.confirm(`"${p.name}" o'chirilsinmi?`)) remove.mutate(p.id);
                  }}
                  className="inline-flex size-9 items-center justify-center rounded-full text-destructive hover:bg-muted"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl">{draft?.id ? "Mahsulotni tahrirlash" : "Yangi mahsulot"}</DialogTitle>
            <DialogDescription>
              Surat yuklang — nom va tavsifni sun'iy intellekt yozib beradi. Narxni o'zingiz kiritasiz.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <ProductForm
              draft={draft}
              setDraft={setDraft}
              categories={categories}
              onSaved={() => {
                setDraft(null);
                void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
                void queryClient.invalidateQueries({ queryKey: ["shop"] });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductForm({
  draft,
  setDraft,
  categories,
  onSaved,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  categories: { id: string; name: string }[];
  onSaved: () => void;
}) {
  const writeCopy = useServerFn(generateProductCopy);
  const [uploading, setUploading] = useState(false);
  const [hint, setHint] = useState("");

  const ai = useMutation({
    mutationFn: (current: Draft) =>
      writeCopy({
        data: {
          imagePaths: current.media.filter((m) => m.kind === "image").slice(0, 4).map((m) => m.path),
          categoryName: categories.find((c) => c.id === current.categoryId)?.name ?? "",
          hint,
        },
      }),
    onSuccess: (result, current) => {
      if (!result.ok) return void toast.error(result.error);
      setDraft({ ...current, name: result.name, description: result.description });
      toast.success("Matn tayyor");
    },
    onError: () => toast.error("Matnni yozib bo'lmadi. Qaytadan urinib ko'ring."),
  });

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const cover = d.media.find((m) => m.kind === "image")?.path ?? null;
      const values = {
        category_id: d.categoryId,
        name: d.name.trim(),
        description: d.description.trim(),
        price: Math.round(Number(d.price)),
        is_active: d.isActive,
        is_featured: d.isFeatured,
        image_path: cover,
      };
      let id = d.id;
      if (id) {
        const { error } = await supabase.from("products").update(values).eq("id", id);
        if (error) throw error;
        const { error: delError } = await supabase.from("product_media").delete().eq("product_id", id);
        if (delError) throw delError;
      } else {
        const { data, error } = await supabase.from("products").insert(values).select("id").single();
        if (error) throw error;
        id = data.id;
      }
      if (d.media.length > 0) {
        const productId = id;
        const { error } = await supabase
          .from("product_media")
          .insert(d.media.map((m, i) => ({ product_id: productId, path: m.path, kind: m.kind, sort_order: i })));
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Saqlandi");
      onSaved();
    },
    onError: () => toast.error("Saqlab bo'lmadi"),
  });

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const room = MAX_MEDIA - draft.media.length;
    if (files.length > room) toast.error(`Ko'pi bilan ${MAX_MEDIA} ta surat va video qo'shish mumkin.`);
    setUploading(true);
    const added: UploadedMedia[] = [];
    for (const file of files.slice(0, room)) {
      try {
        added.push(await uploadMedia(file, "products"));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Faylni yuklab bo'lmadi.");
      }
    }
    setUploading(false);
    if (added.length === 0) return;
    const next = { ...draft, media: [...draft.media, ...added] };
    setDraft(next);
    // A fresh product gets its texts written straight from the first photos.
    if (!draft.name.trim() && !draft.description.trim() && next.media.some((m) => m.kind === "image")) {
      ai.mutate(next);
    }
  }

  function move(index: number) {
    const media = [...draft.media];
    const [item] = media.splice(index, 1);
    if (!item) return;
    media.splice(index - 1, 0, item);
    setDraft({ ...draft, media });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const price = Number(draft.price);
    if (!draft.categoryId) return void toast.error("Bo'limni tanlang.");
    if (draft.name.trim().length < 2) return void toast.error("Mahsulot nomini kiriting.");
    if (!Number.isFinite(price) || price < 0 || draft.price.trim() === "") return void toast.error("Narxni kiriting.");
    save.mutate(draft);
  }

  const hasImage = draft.media.some((m) => m.kind === "image");

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <div className="flex items-center justify-between">
          <Label>Surat va videolar</Label>
          <span className="text-xs text-muted-foreground">
            {draft.media.length} / {MAX_MEDIA}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-5">
          {draft.media.map((m, i) => (
            <div key={m.path} className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
              {m.kind === "video" ? (
                <video src={m.url} muted playsInline preload="metadata" className="size-full object-cover" />
              ) : (
                <img src={m.url} alt={`${i + 1}-surat`} className="size-full object-cover" />
              )}
              {i === 0 && (
                <span className="absolute bottom-1 left-1 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-semibold text-primary-foreground">
                  Asosiy
                </span>
              )}
              <button
                type="button"
                aria-label={`${i + 1}-faylni olib tashlash`}
                onClick={() => setDraft({ ...draft, media: draft.media.filter((x) => x.path !== m.path) })}
                className="absolute right-1 top-1 inline-flex size-6 items-center justify-center rounded-full bg-foreground/75 text-background"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
              {i > 0 && (
                <button
                  type="button"
                  aria-label={`${i + 1}-faylni oldinga surish`}
                  onClick={() => move(i)}
                  className="absolute left-1 top-1 inline-flex size-6 items-center justify-center rounded-full bg-foreground/75 text-background"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          {draft.media.length < MAX_MEDIA && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-input bg-background text-xs text-muted-foreground">
              <Upload className="size-5" aria-hidden="true" />
              {uploading ? "Yuklanmoqda" : "Yuklash"}
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                className="sr-only"
                aria-label="Surat yoki video yuklash"
                disabled={uploading}
                onChange={(e) => void onFiles(e)}
              />
            </label>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="p-category">Bo'lim</Label>
        <select
          id="p-category"
          value={draft.categoryId}
          onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-border bg-secondary p-3">
        <Label htmlFor="p-hint">Sun'iy intellektga izoh (ixtiyoriy)</Label>
        <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input
            id="p-hint"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            maxLength={300}
            placeholder="Masalan: 101 dona, tug'ilgan kunga"
            className="bg-background"
          />
          <button
            type="button"
            disabled={!hasImage || ai.isPending}
            onClick={() => ai.mutate(draft)}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Sparkles className="size-4" aria-hidden="true" />
            {ai.isPending ? "Yozilmoqda..." : "AI yozsin"}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="p-name">Nomi</Label>
        <Input
          id="p-name"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          maxLength={120}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-description">Tavsif</Label>
        <Textarea
          id="p-description"
          rows={7}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          maxLength={1500}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-price">Narxi (so'm)</Label>
        <Input
          id="p-price"
          type="number"
          inputMode="numeric"
          min={0}
          step={1000}
          value={draft.price}
          onChange={(e) => setDraft({ ...draft, price: e.target.value })}
        />
      </div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={draft.isActive} onCheckedChange={(v) => setDraft({ ...draft, isActive: v })} />
          Sotuvda
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={draft.isFeatured} onCheckedChange={(v) => setDraft({ ...draft, isFeatured: v })} />
          Bosh sahifada
        </label>
      </div>
      <button
        type="submit"
        disabled={save.isPending || uploading}
        className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {save.isPending ? "Saqlanmoqda..." : "Saqlash"}
      </button>
    </form>
  );
}
