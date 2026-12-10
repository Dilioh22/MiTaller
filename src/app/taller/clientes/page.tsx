"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fecha, textoEstado } from "@/lib/formato";
import type { Cliente, Orden, Vehiculo } from "@/lib/tipos";
import { botonSecundario, Aviso, input, Tarjeta } from "@/components/ui";

type ClienteCompleto = Cliente & { vehiculos: (Vehiculo & { ordenes: Orden[] })[] };

export default function Clientes() {
  const [buscar, setBuscar] = useState("");
  const [lista, setLista] = useState<ClienteCompleto[]>([]);
  const [abierto, setAbierto] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(async () => {
      let q = supabase()
        .from("clientes")
        .select("*, vehiculos(*, ordenes(id, numero, estado, fecha_ingreso, motivo))")
        .order("nombre")
        .limit(50);
      const t = buscar.trim();
      if (t) q = q.or(`nombre.ilike.%${t}%,telefono.ilike.%${t}%,correo.ilike.%${t}%`);
      const { data } = await q;
      setLista((data as ClienteCompleto[]) ?? []);
    }, 300);
    return () => clearTimeout(id);
  }, [buscar]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Clientes</h1>
      <input className={`${input} max-w-md`} placeholder="Buscar por nombre, teléfono o correo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <div className="space-y-2">
        {lista.map((c) => (
          <Tarjeta
            key={c.id}
            titulo={c.nombre}
            accion={
              <button className={botonSecundario} onClick={() => setAbierto(abierto === c.id ? null : c.id)}>
                {abierto === c.id ? "Cerrar" : "Editar"}
              </button>
            }
          >
            <p className="text-sm text-gray-600">
              {[c.telefono, c.correo, c.rtn && `RTN ${c.rtn}`].filter(Boolean).join(" · ") || "Sin datos de contacto"}
            </p>
            {abierto === c.id && <EditarCliente c={c} onListo={() => setAbierto(null)} />}
            <ul className="mt-2 space-y-1 text-sm">
              {c.vehiculos.map((v) => (
                <li key={v.id}>
                  <b>{v.placa}</b> {v.marca} {v.modelo} {v.anio ?? ""}
                  <ul className="ml-4 text-gray-600">
                    {[...v.ordenes]
                      .sort((a, b) => b.fecha_ingreso.localeCompare(a.fecha_ingreso))
                      .map((o) => (
                        <li key={o.id}>
                          <Link href={`/taller/orden/${o.id}`} className="text-blue-600 hover:underline">
                            #{o.numero}
                          </Link>{" "}
                          {fecha(o.fecha_ingreso)} · {textoEstado(o.estado)} · {o.motivo}
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
            </ul>
          </Tarjeta>
        ))}
      </div>
    </div>
  );
}

function EditarCliente({ c, onListo }: { c: Cliente; onListo: () => void }) {
  const [f, setF] = useState({ nombre: c.nombre, telefono: c.telefono ?? "", correo: c.correo ?? "", rtn: c.rtn ?? "" });
  const [error, setError] = useState<string | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase()
      .from("clientes")
      .update({
        nombre: f.nombre.trim(),
        telefono: f.telefono.trim() || null,
        correo: f.correo.trim().toLowerCase() || null,
        rtn: f.rtn.trim() || null,
      })
      .eq("id", c.id);
    if (error) return setError(error.message);
    Object.assign(c, f);
    onListo();
  }

  return (
    <form onSubmit={guardar} className="mt-3 grid gap-2 sm:grid-cols-4">
      <input className={input} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Nombre" />
      <input className={input} value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} placeholder="Teléfono" />
      <input className={input} value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} placeholder="Correo" />
      <input className={input} value={f.rtn} onChange={(e) => setF({ ...f, rtn: e.target.value })} placeholder="RTN" />
      <button className={botonSecundario}>Guardar</button>
      <div className="sm:col-span-3">
        <Aviso mensaje={error} />
      </div>
    </form>
  );
}
