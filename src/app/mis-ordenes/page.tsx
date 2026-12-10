"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fecha, textoEstado } from "@/lib/formato";
import type { Orden } from "@/lib/tipos";
import { useSesion } from "@/components/sesion";
import { Etiqueta, Tarjeta } from "@/components/ui";

export default function MisOrdenes() {
  const { perfil } = useSesion();
  const [ordenes, setOrdenes] = useState<Orden[] | null>(null);

  useEffect(() => {
    const sb = supabase();
    const cargar = () =>
      sb
        .from("ordenes")
        .select("*, vehiculos(*)")
        .order("fecha_ingreso", { ascending: false })
        .then(({ data }) => setOrdenes((data as Orden[]) ?? []));
    cargar();
    const canal = sb
      .channel("mis-ordenes")
      .on("postgres_changes", { event: "*", schema: "public", table: "ordenes" }, cargar)
      .subscribe();
    return () => {
      sb.removeChannel(canal);
    };
  }, []);

  if (ordenes === null) return <p className="text-gray-500">Cargando…</p>;

  if (!perfil?.cliente_id) {
    return (
      <Tarjeta titulo="Tu cuenta aún no está vinculada">
        <p className="text-sm text-gray-600">
          Pide en el taller que registren tu correo <b>{perfil?.correo}</b> en tu ficha de cliente. En cuanto lo hagan,
          verás aquí tus vehículos.
        </p>
      </Tarjeta>
    );
  }

  const activas = ordenes.filter((o) => !["entregado", "cancelado"].includes(o.estado));
  const anteriores = ordenes.filter((o) => ["entregado", "cancelado"].includes(o.estado));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Mis vehículos en el taller</h1>
      {activas.length === 0 && <p className="text-sm text-gray-500">No tienes vehículos en el taller ahora mismo.</p>}
      {activas.map((o) => (
        <FilaOrden key={o.id} o={o} />
      ))}
      {anteriores.length > 0 && (
        <>
          <h2 className="pt-4 text-sm font-semibold uppercase text-gray-500">Historial</h2>
          {anteriores.map((o) => (
            <FilaOrden key={o.id} o={o} />
          ))}
        </>
      )}
    </div>
  );
}

function FilaOrden({ o }: { o: Orden }) {
  const atencion = o.estado === "esperando_aprobacion";
  return (
    <Link
      href={`/mis-ordenes/${o.id}`}
      className={`block rounded-xl border bg-white p-4 shadow-sm hover:border-blue-400 ${atencion ? "border-amber-400" : "border-gray-200"}`}
    >
      <div className="flex items-center gap-2">
        <span className="font-semibold">
          {o.vehiculos?.marca} {o.vehiculos?.modelo} · {o.vehiculos?.placa}
        </span>
        <span className="ml-auto">
          <Etiqueta clase={atencion ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}>{textoEstado(o.estado)}</Etiqueta>
        </span>
      </div>
      <p className="text-sm text-gray-500">
        Orden #{o.numero} · ingresó {fecha(o.fecha_ingreso)}
      </p>
      {atencion && <p className="mt-1 text-sm font-medium text-amber-700">Tienes un presupuesto esperando tu decisión →</p>}
    </Link>
  );
}
