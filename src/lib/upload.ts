import { supabase } from "@/integrations/supabase/client";
import { IMAGE_BUCKET } from "./images";

const IMAGE_LIMIT = 8 * 1024 * 1024;
const VIDEO_LIMIT = 50 * 1024 * 1024;

export type UploadedMedia = { path: string; kind: "image" | "video"; url: string };

/** Uploads one admin-chosen photo or video and returns its storage path with a local preview link. */
export async function uploadMedia(file: File, folder: "products" | "categories"): Promise<UploadedMedia> {
  const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
  if (!kind) throw new Error("Faqat surat yoki video yuklash mumkin.");
  if (kind === "image" && file.size > IMAGE_LIMIT) throw new Error("Surat hajmi 8 MB dan oshmasin.");
  if (kind === "video" && file.size > VIDEO_LIMIT) throw new Error("Video hajmi 50 MB dan oshmasin.");
  const ext = (file.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || (kind === "video" ? "mp4" : "jpg");
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw new Error("Faylni yuklab bo'lmadi. Qaytadan urinib ko'ring.");
  return { path, kind, url: URL.createObjectURL(file) };
}
