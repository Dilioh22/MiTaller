"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Valores públicos del proyecto (la clave publicable está hecha para ir en el navegador;
// la seguridad la da RLS). Se usan si no se configuran las variables de entorno.
const URL_PUBLICA = "https://pxpvsbefepledizbnbhd.supabase.co";
const CLAVE_PUBLICA = "sb_publishable_PNJ05Yvjd8W8Cl8Lh3PXPw_gRIptae4";

let cliente: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!cliente) {
    cliente = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || URL_PUBLICA,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || CLAVE_PUBLICA,
    );
  }
  return cliente;
}

export const BUCKET = "evidencias";
