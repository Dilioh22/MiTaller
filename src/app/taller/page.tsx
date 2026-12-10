"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ESTADOS_ORDEN, fecha } from "@/lib/formato";
import type { Orden } from "@/lib/tipos";
import { useSesion } from "@/components/sesion";
import { boton, input } from "@/components/ui";

export default function Tablero() {
  const { perfil } = useSesion();
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [soloMias, setSoloMias] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [verEntregadas, setVerEntregadas] = useState(false);

  const cargar = useCallback(async () => {
    let q = supabase()
      .from("ordenes")
      .select("*, vehiculos(*, clientes(*))")
      .order("fecha_ingreso", { ascending: false })
      .limit(300);
    if (!verEntregadas) q = q.not("estado", "in", "(entregado,cancelado)");
    const { data } = await q;
    setOrdenes((data as Orden[]) ?? []);
  }, [verEntregadas]);

  useEffect(() => {
    cargar();
    const canal = supabase()
      .channel("tablero")
      .on("postgres_changes", { event: "*", schema: "public", table: "ordenes" }, () => cargar())
      .subscribe();
    return () => {
      supabase().removeChannel(canal);
    };
  }, [cargar]);

  const texto = buscar.trim().toLowerCase();
  const visibles = ordenes.filter((o) => {
    if (soloMias && o.mecanico_id !== perfil?.id) return false;
    if (!texto) return true;
    const v = o.vehiculos;
    return [String(o.numero), v?.placa, v?.marca, v?.modelo, v?.clientes?.nombre, v?.clientes?.telefono]
      .filter(Boolean)
      .some((s) => String(s).toLowerCase().includes(texto));
  });

  const columnas = ESTADOS_ORDEN.filter((e) => verEntregadas || e.valor !== "entregado");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">Órdenes en el taller</h1>
        <input
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar placa, cliente, número…"
          className={`${input} max-w-xs`}
        />
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={soloMias} onChange={(e) => setSoloMias(e.target.checked)} /> Solo mis órdenes
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={verEntregadas} onChange={(e) => setVerEntregadas(e.target.checked)} /> Ver
          entregadas
        </label>
        <Link href="/taller/nueva" className={`${boton} ml-auto`}>
          + Recibir vehículo
        </Link>
      </div>

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {columnas.map((col) => {
          const lista = visibles.filter((o) => o.estado === col.valor);
          return (
            <div key={col.valor} className="rounded-xl bg-gray-100 p-2">
              <h2 className="mb-2 flex items-center justify-between px-1 text-sm font-semibold text-gray-700">
                {col.texto}
                <span className="rounded-full bg-white px-2 text-xs">{lista.length}</span>
              </h2>
              <div className="space-y-2">
                {lista.map((o) => (
                  <Link
                    key={o.id}
                    href={`/taller/orden/${o.id}`}
                    className="block rounded-lg border border-gray-200 bg-white p-3 text-sm shadow-sm hover:border-blue-400"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold">{o.vehiculos?.placa}</span>
                      <span className="text-gray-400">#{o.numero}</span>
                    </div>
                    <p className="text-gray-700">
                      {o.vehiculos?.marca} {o.vehiculos?.modelo}
                    </p>
                    <p className="text-gray-500">{o.vehiculos?.clientes?.nombre}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-gray-500">{o.motivo}</p>
                    <p className="mt-1 text-xs text-gray-400">{fecha(o.fecha_ingreso)}</p>
                  </Link>
                ))}
                {lista.length === 0 && <p className="px-1 text-xs text-gray-400">—</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
