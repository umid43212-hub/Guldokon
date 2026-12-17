import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const IMAGE_BUCKET = "product-images";
const WEEK_SECONDS = 60 * 60 * 24 * 7;

// The bucket is private (the workspace blocks public buckets), so pages show signed links.
export async function signImagePaths(
  client: SupabaseClient<Database>,
  paths: (string | null)[],
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const { data, error } = await client.storage.from(IMAGE_BUCKET).createSignedUrls(unique, WEEK_SECONDS);
  if (error || !data) return {};
  // Browser-facing links stay on the public backend URL, also when rendered on the server.
  const base = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/+$/, "");
  const out: Record<string, string> = {};
  for (const row of data) {
    if (!row.path || !row.signedUrl) continue;
    const url = new URL(row.signedUrl);
    out[row.path] = base ? base + url.pathname + url.search : row.signedUrl;
  }
  return out;
}
