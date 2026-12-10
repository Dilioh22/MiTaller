"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useOrden } from "@/lib/useOrden";
import { aprobadas, COLOR_PRIORIDAD, COLOR_REPARACION, fecha, L, TEXTO_PRIORIDAD, TEXTO_REPARACION, totales } from "@/lib/formato";
import type { Reparacion } from "@/lib/tipos";
import { Galeria } from "@/components/Fotos";
import { LineaTiempo } from "@/components/LineaTiempo";
import { boton, botonSecundario, Aviso, Etiqueta, input, Tarjeta } from "@/components/ui";

export default function OrdenCliente() {
  const { id } = useParams<{ id: string }>();
  const { orden, reparaciones, evidencias, historial, diagnosticos, pagos, cargando, recargar } = useOrden(id);

  if (cargando) return <p className="text-gray-500">Cargando…</p>;
  if (!orden) return <p>No encontramos esta orden en tu cuenta.</p>;

  const v = orden.vehiculos!;
  const decidiendo = orden.estado === "esperando_aprobacion";
  const pendientes = reparaciones.filter((r) => r.estado === "propuesta");
  const t = totales(reparaciones, aprobadas);
  const pagado = pagos.reduce((s, p) => s + Number(p.monto), 0);
  const conEvidencia = reparaciones.filter((r) => evidencias.some((e) => e.reparacion_id === r.id));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">
          {v.marca} {v.modelo} · {v.placa}
        </h1>
        <p className="text-sm text-gray-500">
          Orden #{orden.numero} · ingresó {fecha(orden.fecha_ingreso)}
        </p>
        <p className="mt-1 flex items-center gap-1 text-xs text-green-700">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-green-600" /> Actualización en vivo
        </p>
      </div>

      <Tarjeta titulo="¿En qué va mi vehículo?">
        <LineaTiempo estado={orden.estado} historial={historial} />
      </Tarjeta>

      {diagnosticos.length > 0 && (
        <Tarjeta titulo="Diagnóstico del mecánico">
          <ul className="space-y-2">
            {diagnosticos.map((d) => (
              <li key={d.id} className="whitespace-pre-wrap text-sm">
                {d.descripcion}
              </li>
            ))}
          </ul>
          {evidencias.some((e) => e.etapa === "diagnostico") && (
            <div className="mt-3">
              <Galeria evidencias={evidencias.filter((e) => e.etapa === "diagnostico")} />
            </div>
          )}
        </Tarjeta>
      )}

      {reparaciones.length > 0 && orden.estado !== "recibido" && orden.estado !== "diagnostico" && (
        <Tarjeta titulo={decidiendo && pendientes.length > 0 ? "Elige qué reparaciones autorizas" : "Reparaciones"}>
          {decidiendo && pendientes.length > 0 && (
            <p className="mb-3 text-sm text-gray-600">
              Puedes aprobar o rechazar cada reparación por separado. Solo se trabajará en lo que apruebes.
            </p>
          )}
          <div className="space-y-3">
            {reparaciones.map((r) => (
              <Reparacion key={r.id} r={r} puedeDecidir={decidiendo} onCambio={recargar} />
            ))}
          </div>
          <div className="mt-4 border-t pt-3 text-right text-sm">
            <p>Subtotal aprobado: {L(t.subtotal)}</p>
            <p>ISV 15 %: {L(t.isv)}</p>
            <p className="text-lg font-bold">Total a pagar: {L(t.total)}</p>
            {pagado > 0 && <p className="text-gray-600">Pagado: {L(pagado)}</p>}
          </div>
        </Tarjeta>
      )}

      {conEvidencia.length > 0 && (
        <Tarjeta titulo="Evidencia del trabajo realizado">
          <div className="space-y-4">
            {conEvidencia.map((r) => (
              <div key={r.id}>
                <p className="mb-2 text-sm font-semibold">
                  {r.titulo} {r.nota_trabajo && <span className="font-normal text-gray-600">— {r.nota_trabajo}</span>}
                </p>
                <Galeria evidencias={evidencias.filter((e) => e.reparacion_id === r.id)} />
              </div>
            ))}
          </div>
        </Tarjeta>
      )}

      <Tarjeta titulo="Fotos de ingreso">
        <Galeria evidencias={evidencias.filter((e) => e.etapa === "ingreso")} />
      </Tarjeta>
    </div>
  );
}

function Reparacion({ r, puedeDecidir, onCambio }: { r: Reparacion; puedeDecidir: boolean; onCambio: () => void }) {
  const [comentario, setComentario] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lineas = r.reparacion_lineas ?? [];
  const pendiente = r.estado === "propuesta";

  async function decidir(aprobar: boolean) {
    setOcupado(true);
    setError(null);
    const { error } = await supabase().rpc("decidir_reparacion", {
      p_reparacion: r.id,
      p_aprobar: aprobar,
      p_comentario: comentario || null,
    });
    setOcupado(false);
    if (error) setError(error.message);
    onCambio();
  }

  return (
    <div className={`rounded-lg border p-3 ${pendiente && puedeDecidir ? "border-amber-300 bg-amber-50/40" : "border-gray-200"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{r.titulo}</h3>
        <Etiqueta clase={COLOR_PRIORIDAD[r.prioridad]}>{TEXTO_PRIORIDAD[r.prioridad]}</Etiqueta>
        <Etiqueta clase={COLOR_REPARACION[r.estado]}>{TEXTO_REPARACION[r.estado]}</Etiqueta>
      </div>
      {r.descripcion && <p className="mt-1 text-sm text-gray-600">{r.descripcion}</p>}
      <table className="mt-2 w-full text-sm">
        <tbody>
          {lineas.map((l) => (
            <tr key={l.id} className="border-t">
              <td className="py-1">
                {l.descripcion}
                <span className="block text-xs text-gray-500">
                  {l.tipo === "repuesto" ? "Repuesto" : "Mano de obra"} · {Number(l.cantidad)} × {L(l.precio_unitario)}
                </span>
              </td>
              <td className="py-1 text-right">{L(l.total)}</td>
            </tr>
          ))}
          <tr className="border-t font-semibold">
            <td className="py-1">Subtotal (sin ISV)</td>
            <td className="py-1 text-right">{L(r.subtotal)}</td>
          </tr>
        </tbody>
      </table>
      {pendiente && puedeDecidir && (
        <div className="mt-3 space-y-2">
          <input className={input} placeholder="Comentario para el taller (opcional)" value={comentario} onChange={(e) => setComentario(e.target.value)} />
          <div className="flex gap-2">
            <button className={`${boton} flex-1 bg-green-600 hover:bg-green-700`} disabled={ocupado} onClick={() => decidir(true)}>
              Aprobar
            </button>
            <button className={`${botonSecundario} flex-1`} disabled={ocupado} onClick={() => decidir(false)}>
              No por ahora
            </button>
          </div>
          <Aviso mensaje={error} />
        </div>
      )}
      {r.fecha_decision && <p className="mt-2 text-xs text-gray-400">Decidido el {fecha(r.fecha_decision)}</p>}
    </div>
  );
}
