"use client";

import { BUCKET, supabase } from "./supabase";

/** Reduce la foto a un máximo de 1600 px y la convierte a JPEG antes de subirla. */
async function comprimir(archivo: File): Promise<Blob> {
  if (!archivo.type.startsWith("image/") || archivo.type === "image/heic") return archivo;
  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return await new Promise((ok) => canvas.toBlob((b) => ok(b ?? archivo), "image/jpeg", 0.8));
}

export async function subirFoto(ordenId: string, archivo: File): Promise<string> {
  const blob = await comprimir(archivo);
  const ext = blob.type === "image/jpeg" ? "jpg" : archivo.name.split(".").pop() || "jpg";
  const path = `${ordenId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase().storage.from(BUCKET).upload(path, blob, {
    contentType: blob.type || "image/jpeg",
  });
  if (error) throw error;
  return path;
}

export async function urlsFirmadas(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data } = await supabase().storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
  const mapa: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) mapa[d.path] = d.signedUrl;
  return mapa;
}
