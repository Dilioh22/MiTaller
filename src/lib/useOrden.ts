"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { Diagnostico, Evidencia, Historial, Orden, Pago, Reparacion } from "./tipos";

export interface DatosOrden {
  orden: Orden | null;
  reparaciones: Reparacion[];
  evidencias: Evidencia[];
  historial: Historial[];
  diagnosticos: Diagnostico[];
  pagos: Pago[];
  inspeccion: { item: string; presente: boolean }[];
}

const VACIO: DatosOrden = {
  orden: null,
  reparaciones: [],
  evidencias: [],
  historial: [],
  diagnosticos: [],
  pagos: [],
  inspeccion: [],
};

/** Carga una orden con todo su detalle y la mantiene al día en tiempo real. */
export function useOrden(id: string) {
  const [datos, setDatos] = useState<DatosOrden>(VACIO);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    const sb = supabase();
    const [o, r, e, h, d, p, i] = await Promise.all([
      sb.from("ordenes").select("*, vehiculos(*, clientes(*))").eq("id", id).maybeSingle(),
      sb.from("reparaciones").select("*, reparacion_lineas(*)").eq("orden_id", id).order("creado_en"),
      sb.from("evidencias").select("*").eq("orden_id", id).order("creado_en"),
      sb.from("historial_estados").select("*").eq("orden_id", id).order("id"),
      sb.from("diagnosticos").select("*").eq("orden_id", id).order("creado_en"),
      sb.from("pagos").select("*").eq("orden_id", id).order("creado_en"),
      sb.from("inspeccion_ingreso").select("item, presente").eq("orden_id", id),
    ]);
    setDatos({
      orden: (o.data as Orden) ?? null,
      reparaciones: (r.data as Reparacion[]) ?? [],
      evidencias: (e.data as Evidencia[]) ?? [],
      historial: (h.data as Historial[]) ?? [],
      diagnosticos: (d.data as Diagnostico[]) ?? [],
      pagos: (p.data as Pago[]) ?? [],
      inspeccion: i.data ?? [],
    });
    setCargando(false);
  }, [id]);

  useEffect(() => {
    recargar();
    const sb = supabase();
    let t: ReturnType<typeof setTimeout> | undefined;
    const pronto = () => {
      clearTimeout(t);
      t = setTimeout(recargar, 250);
    };
    const canal = sb
      .channel(`orden-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ordenes", filter: `id=eq.${id}` }, pronto)
      .on("postgres_changes", { event: "*", schema: "public", table: "reparaciones", filter: `orden_id=eq.${id}` }, pronto)
      .on("postgres_changes", { event: "*", schema: "public", table: "historial_estados", filter: `orden_id=eq.${id}` }, pronto)
      .on("postgres_changes", { event: "*", schema: "public", table: "evidencias", filter: `orden_id=eq.${id}` }, pronto)
      .subscribe();
    return () => {
      clearTimeout(t);
      sb.removeChannel(canal);
    };
  }, [id, recargar]);

  return { ...datos, cargando, recargar };
}
