import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { IMAGE_BUCKET } from "./images";
import { writeProductCopy, type ProductCopyResult } from "./ai.server";

const schema = z.object({
  imagePaths: z.array(z.string().min(1).max(300).regex(/^[\w\-./]+$/)).min(1).max(4),
  categoryName: z.string().max(100),
  hint: z.string().max(300),
});

/** Admin only: writes a product name and description from the uploaded photo. */
export const generateProductCopy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => schema.parse(d))
  .handler(async ({ data, context }): Promise<ProductCopyResult> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) return { ok: false, error: "Bu amal faqat admin uchun." };

    const { data: signed, error } = await context.supabase.storage
      .from(IMAGE_BUCKET)
      .createSignedUrls(data.imagePaths, 600);
    const urls = (signed ?? []).map((row) => row.signedUrl).filter((u): u is string => Boolean(u));
    if (error || urls.length === 0) return { ok: false, error: "Surat topilmadi. Uni qaytadan yuklang." };

    return writeProductCopy(urls, data.categoryName, data.hint);
  });
