import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { signImagePaths } from "@/lib/images";
import { uploadMedia } from "@/lib/upload";

export const Route = createFileRoute("/_authenticated/admin/categories")({
  component: CategoriesPage,
});

type Draft = {
  id: string | null;
  name: string;
  description: string;
  sortOrder: string;
  isActive: boolean;
  imagePath: string | null;
  imageUrl: string | null;
};

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/['`ʻʼ‘’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "bolim"}-${crypto.randomUUID().slice(0, 4)}`;
}

function CategoriesPage() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [uploading, setUploading] = useState(false);

  const list = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order").order("id");
      if (error) throw error;
      const urls = await signImagePaths(supabase, data.map((c) => c.image_path));
      return { categories: data, urls };
    },
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: ["shop"] });
  };

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const values = {
        name: d.name.trim(),
        description: d.description.trim(),
        sort_order: Math.round(Number(d.sortOrder)) || 0,
        is_active: d.isActive,
        image_path: d.imagePath,
      };
      const { error } = d.id
        ? await supabase.from("categories").update(values).eq("id", d.id)
        : await supabase.from("categories").insert({ ...values, slug: slugify(d.name) });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saqlandi");
      setDraft(null);
      refresh();
    },
    onError: () => toast.error("Saqlab bo'lmadi"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bo'lim o'chirildi");
      refresh();
    },
    onError: () => toast.error("O'chirib bo'lmadi"),
  });

  if (list.isPending) return <p className="py-16 text-center text-muted-foreground">Yuklanmoqda...</p>;
  if (list.isError) {
    return (
      <p role="alert" className="py-16 text-center text-destructive">
        Bo'limlarni yuklab bo'lmadi.
      </p>
    );
  }
  const { categories, urls } = list.data;

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !draft) return;
    if (!file.type.startsWith("image/")) return void toast.error("Bo'lim uchun surat yuklang.");
    setUploading(true);
    try {
      const uploaded = await uploadMedia(file, "categories");
      setDraft({ ...draft, imagePath: uploaded.path, imageUrl: uploaded.url });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suratni yuklab bo'lmadi.");
    }
    setUploading(false);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (draft.name.trim().length < 2) return void toast.error("Bo'lim nomini kiriting.");
    save.mutate(draft);
  }

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="min-w-0 truncate text-4xl font-semibold">Bo'limlar</h1>
        <button
          type="button"
          onClick={() =>
            setDraft({
              id: null,
              name: "",
              description: "",
              sortOrder: String(categories.length + 1),
              isActive: true,
              imagePath: null,
              imageUrl: null,
            })
          }
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" aria-hidden="true" />
          Qo'shish
        </button>
      </div>

      <ul className="mt-6 grid gap-3 md:grid-cols-2">
        {categories.map((c) => (
          <li
            key={c.id}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-3"
          >
            <div className="size-16 overflow-hidden rounded-xl bg-muted">
              {c.image_path && urls[c.image_path] && (
                <img src={urls[c.image_path]} alt="" loading="lazy" width={64} height={64} className="size-full object-cover" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold">{c.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {c.description}
                {!c.is_active && " · yashirilgan"}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                aria-label={`${c.name}: tahrirlash`}
                onClick={() =>
                  setDraft({
                    id: c.id,
                    name: c.name,
                    description: c.description,
                    sortOrder: String(c.sort_order),
                    isActive: c.is_active,
                    imagePath: c.image_path,
                    imageUrl: c.image_path ? (urls[c.image_path] ?? null) : null,
                  })
                }
                className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`${c.name}: o'chirish`}
                onClick={() => {
                  if (window.confirm(`"${c.name}" bo'limi va undagi barcha mahsulotlar o'chirilsinmi?`)) remove.mutate(c.id);
                }}
                className="inline-flex size-9 items-center justify-center rounded-full text-destructive hover:bg-muted"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl">{draft?.id ? "Bo'limni tahrirlash" : "Yangi bo'lim"}</DialogTitle>
            <DialogDescription>Bo'lim nomi, tavsifi va surati do'kon sahifalarida ko'rinadi.</DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                <div className="size-24 overflow-hidden rounded-xl border border-border bg-muted">
                  {draft.imageUrl && <img src={draft.imageUrl} alt="Bo'lim surati" className="size-full object-cover" />}
                </div>
                <label className="inline-flex h-10 w-fit cursor-pointer items-center gap-2 rounded-full border border-input px-4 text-sm font-medium">
                  <Upload className="size-4" aria-hidden="true" />
                  {uploading ? "Yuklanmoqda..." : "Surat yuklash"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    aria-label="Bo'lim suratini yuklash"
                    disabled={uploading}
                    onChange={(e) => void onFile(e)}
                  />
                </label>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-name">Nomi</Label>
                <Input
                  id="c-name"
                  value={draft.name}
                  maxLength={80}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-description">Tavsif</Label>
                <Textarea
                  id="c-description"
                  rows={3}
                  value={draft.description}
                  maxLength={300}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-sort">Tartib raqami</Label>
                <Input
                  id="c-sort"
                  type="number"
                  inputMode="numeric"
                  value={draft.sortOrder}
                  onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={draft.isActive} onCheckedChange={(v) => setDraft({ ...draft, isActive: v })} />
                Do'konda ko'rinadi
              </label>
              <button
                type="submit"
                disabled={save.isPending || uploading}
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {save.isPending ? "Saqlanmoqda..." : "Saqlash"}
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
