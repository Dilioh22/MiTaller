"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Perfil } from "@/lib/tipos";

interface Sesion {
  cargando: boolean;
  perfil: Perfil | null;
  salir: () => Promise<void>;
}

const Ctx = createContext<Sesion>({ cargando: true, perfil: null, salir: async () => {} });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  useEffect(() => {
    const sb = supabase();
    async function cargar(userId: string | undefined) {
      if (!userId) {
        setPerfil(null);
        setCargando(false);
        return;
      }
      const { data } = await sb.from("perfiles").select("*").eq("id", userId).maybeSingle();
      setPerfil((data as Perfil) ?? null);
      setCargando(false);
    }
    sb.auth.getUser().then(({ data }) => cargar(data.user?.id));
    const { data: sub } = sb.auth.onAuthStateChange((_evento, sesion) => {
      // Se difiere para no llamar a Supabase dentro del callback.
      setTimeout(() => cargar(sesion?.user.id), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function salir() {
    await supabase().auth.signOut();
    setPerfil(null);
  }

  return <Ctx.Provider value={{ cargando, perfil, salir }}>{children}</Ctx.Provider>;
}

export const useSesion = () => useContext(Ctx);

const PERSONAL = ["admin", "recepcion", "mecanico"];

/** Protege una pantalla: sin sesión va a /login; con el rol equivocado va a su inicio. */
export function Protegido({ para, children }: { para: "personal" | "cliente"; children: ReactNode }) {
  const { cargando, perfil } = useSesion();
  const router = useRouter();
  const esPersonal = !!perfil && PERSONAL.includes(perfil.rol);
  const permitido = para === "personal" ? esPersonal : !!perfil && !esPersonal;

  useEffect(() => {
    if (cargando) return;
    if (!perfil) router.replace("/login");
    else if (!permitido) router.replace(esPersonal ? "/taller" : "/mis-ordenes");
  }, [cargando, perfil, permitido, esPersonal, router]);

  if (cargando || !permitido) {
    return <div className="p-10 text-center text-gray-500">Cargando…</div>;
  }
  return <>{children}</>;
}

export function esPersonal(p: Perfil | null) {
  return !!p && PERSONAL.includes(p.rol);
}
