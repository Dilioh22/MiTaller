"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { subirFoto } from "@/lib/fotos";
import { useOrden } from "@/lib/useOrden";
import {
  aprobadas,
  COLOR_PRIORIDAD,
  COLOR_REPARACION,
  ESTADOS_ORDEN,
  fecha,
  L,
  TEXTO_PRIORIDAD,
  TEXTO_REPARACION,
  textoEstado,
  totales,
} from "@/lib/formato";
import type { EstadoOrden, Perfil, Prioridad, Reparacion } from "@/lib/tipos";
import { useSesion } from "@/components/sesion";
import { Galeria } from "@/components/Fotos";
import { LineaTiempo } from "@/components/LineaTiempo";
import { boton, botonSecundario, Campo, Aviso, Etiqueta, input, Tarjeta } from "@/components/ui";

export default function DetalleOrden() {
  const { id } = useParams<{ id: string }>();
  const { perfil } = useSesion();
  const datos = useOrden(id);
  const { orden, reparaciones, evidencias, historial, diagnosticos, pagos, inspeccion, recargar } = datos;
  const [mecanicos, setMecanicos] = useState<Perfil[]>([]);
  const [error, setError] = useState<string | null>(null);
  const sb = supabase();

  useEffect(() => {
    sb.from("perfiles")
      .select("*")
      .in("rol", ["mecanico", "admin"])
      .then(({ data }) => setMecanicos((data as Perfil[]) ?? []));
  }, [sb]);

  if (datos.cargando) return <p className="p-6 text-gray-500">Cargando…</p>;
  if (!orden) return <p className="p-6">No se encontró la orden.</p>;

  const v = orden.vehiculos!;
  const c = v.clientes!;
  const propuestas = reparaciones.filter((r) => r.estado === "propuesta");
  const t = totales(reparaciones, aprobadas);
  const pagado = pagos.reduce((s, p) => s + Number(p.monto), 0);

  async function cambiarEstado(estado: EstadoOrden) {
    setError(null);
    const { error } = await sb.from("ordenes").update({ estado }).eq("id", id);
    if (error) setError(error.message);
    recargar();
  }

  async function enviarPresupuesto() {
    if (propuestas.length === 0) return setError("Agrega al menos una reparación propuesta.");
    if (propuestas.some((r) => Number(r.subtotal) <= 0))
      return setError("Cada reparación propuesta debe tener al menos una línea con precio.");
    await cambiarEstado("esperando_aprobacion");
  }

  async function asignar(mecanico_id: string) {
    await sb.from("ordenes").update({ mecanico_id: mecanico_id || null }).eq("id", id);
    recargar();
  }

  const enlaceCliente = typeof window !== "undefined" ? `${window.location.origin}/mis-ordenes/${id}` : "";
  const textoWhatsapp = encodeURIComponent(
    `Hola ${c.nombre}, puede seguir el estado de su ${v.marca} ${v.modelo} (${v.placa}) aquí: ${enlaceCliente}`,
  );
  const telefono = (c.telefono ?? "").replace(/\D/g, "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            {v.placa} <span className="text-base font-normal text-gray-500">Orden #{orden.numero}</span>
          </h1>
          <p className="text-gray-700">
            {v.marca} {v.modelo} {v.anio ?? ""} {v.color ? `· ${v.color}` : ""}
          </p>
          <p className="text-sm text-gray-500">
            {c.nombre} · {c.telefono ?? "sin teléfono"} · {c.correo ?? "sin correo"}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Etiqueta clase="bg-blue-100 text-blue-800">{textoEstado(orden.estado)}</Etiqueta>
          {orden.estado === "recibido" && (
            <button className={boton} onClick={() => cambiarEstado("diagnostico")}>
              Iniciar diagnóstico
            </button>
          )}
          {(orden.estado === "diagnostico" || (orden.estado === "en_reparacion" && propuestas.length > 0)) && (
            <button className={boton} onClick={enviarPresupuesto}>
              Enviar presupuesto al cliente
            </button>
          )}
          {orden.estado === "listo_entrega" && (
            <button className={boton} onClick={() => cambiarEstado("entregado")}>
              Marcar entregado
            </button>
          )}
        </div>
      </div>
      <Aviso mensaje={error} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Tarjeta titulo="Ingreso">
            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <Dato t="Fecha" v={fecha(orden.fecha_ingreso)} />
              <Dato t="Kilometraje" v={orden.km_ingreso?.toLocaleString("es-HN") ?? "—"} />
              <Dato t="Combustible" v={orden.combustible != null ? `${orden.combustible} %` : "—"} />
              <Dato t="Firma" v={orden.firma_url ? "Sí" : "No"} />
            </dl>
            <p className="mt-3 text-sm">
              <b>Motivo:</b> {orden.motivo}
            </p>
            {orden.observaciones && (
              <p className="text-sm">
                <b>Observaciones:</b> {orden.observaciones}
              </p>
            )}
            {inspeccion.length > 0 && (
              <p className="mt-2 text-xs text-gray-600">
                {inspeccion.map((i) => `${i.presente ? "✓" : "✗"} ${i.item}`).join("  ·  ")}
              </p>
            )}
            <div className="mt-3">
              <Galeria evidencias={evidencias.filter((e) => e.etapa === "ingreso")} />
            </div>
          </Tarjeta>

          <Diagnosticos ordenId={id} autor={perfil?.id} lista={diagnosticos} fotos={evidencias.filter((e) => e.etapa === "diagnostico")} onCambio={recargar} />

          <Tarjeta titulo="Reparaciones y presupuesto">
            <div className="space-y-3">
              {reparaciones.map((r) => (
                <TarjetaReparacion
                  key={r.id}
                  r={r}
                  estadoOrden={orden.estado}
                  autor={perfil?.id}
                  evidencias={evidencias.filter((e) => e.reparacion_id === r.id)}
                  onCambio={recargar}
                />
              ))}
              {reparaciones.length === 0 && <p className="text-sm text-gray-500">Aún no hay reparaciones propuestas.</p>}
              {orden.estado !== "entregado" && orden.estado !== "cancelado" && (
                <NuevaReparacion ordenId={id} onCambio={recargar} />
              )}
            </div>
            <div className="mt-4 border-t pt-3 text-right text-sm">
              <p>Subtotal aprobado: {L(t.subtotal)}</p>
              <p>ISV 15 %: {L(t.isv)}</p>
              <p className="text-lg font-bold">Total: {L(t.total)}</p>
              {propuestas.length > 0 && (
                <p className="text-xs text-amber-700">
                  Pendiente de decisión del cliente: {L(totales(propuestas, () => true).total)} con ISV
                </p>
              )}
            </div>
          </Tarjeta>

          <Pagos ordenId={id} total={t.total} pagado={pagado} lista={pagos} autor={perfil?.id} onCambio={recargar} />
        </div>

        <div className="space-y-4">
          <Tarjeta titulo="Estado en vivo">
            <LineaTiempo estado={orden.estado} historial={historial} />
            <div className="mt-4">
              <Campo etiqueta="Cambiar estado manualmente">
                <select className={input} value={orden.estado} onChange={(e) => cambiarEstado(e.target.value as EstadoOrden)}>
                  {ESTADOS_ORDEN.map((e) => (
                    <option key={e.valor} value={e.valor}>
                      {e.texto}
                    </option>
                  ))}
                  <option value="cancelado">Cancelado</option>
                </select>
              </Campo>
            </div>
          </Tarjeta>

          <Tarjeta titulo="Mecánico">
            <select className={input} value={orden.mecanico_id ?? ""} onChange={(e) => asignar(e.target.value)}>
              <option value="">Sin asignar</option>
              {mecanicos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre ?? m.correo}
                </option>
              ))}
            </select>
          </Tarjeta>

          <Tarjeta titulo="Acceso del cliente">
            <p className="text-sm text-gray-600">
              {c.correo
                ? `El cliente entra con ${c.correo} y ve esta orden en vivo.`
                : "Agrega un correo al cliente para que pueda entrar a ver su orden."}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className={botonSecundario} onClick={() => navigator.clipboard.writeText(enlaceCliente)}>
                Copiar enlace
              </button>
              {telefono && (
                <a
                  className={botonSecundario}
                  target="_blank"
                  rel="noreferrer"
                  href={`https://wa.me/${telefono.length === 8 ? "504" + telefono : telefono}?text=${textoWhatsapp}`}
                >
                  Enviar por WhatsApp
                </a>
              )}
            </div>
          </Tarjeta>
        </div>
      </div>
    </div>
  );
}

function Dato({ t, v }: { t: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{t}</dt>
      <dd className="font-medium">{v}</dd>
    </div>
  );
}

function Diagnosticos({
  ordenId,
  autor,
  lista,
  fotos,
  onCambio,
}: {
  ordenId: string;
  autor?: string;
  lista: { id: string; descripcion: string; creado_en: string }[];
  fotos: Parameters<typeof Galeria>[0]["evidencias"];
  onCambio: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [guardando, setGuardando] = useState(false);
  const sb = supabase();

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() && archivos.length === 0) return;
    setGuardando(true);
    if (texto.trim()) await sb.from("diagnosticos").insert({ orden_id: ordenId, mecanico_id: autor, descripcion: texto.trim() });
    for (const f of archivos) {
      const path = await subirFoto(ordenId, f);
      await sb.from("evidencias").insert({ orden_id: ordenId, etapa: "diagnostico", archivo_path: path, nota: texto.trim() || null, autor_id: autor });
    }
    setTexto("");
    setArchivos([]);
    setGuardando(false);
    onCambio();
  }

  return (
    <Tarjeta titulo="Diagnóstico">
      <ul className="mb-3 space-y-2">
        {lista.map((d) => (
          <li key={d.id} className="rounded-lg bg-gray-50 p-2 text-sm">
            <p className="whitespace-pre-wrap">{d.descripcion}</p>
            <p className="text-xs text-gray-400">{fecha(d.creado_en)}</p>
          </li>
        ))}
      </ul>
      {fotos.length > 0 && (
        <div className="mb-3">
          <Galeria evidencias={fotos} />
        </div>
      )}
      <form onSubmit={agregar} className="space-y-2">
        <textarea rows={2} className={input} placeholder="Hallazgos del mecánico…" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          <input type="file" accept="image/*" capture="environment" multiple className="text-sm" onChange={(e) => setArchivos(Array.from(e.target.files ?? []))} />
          <button className={`${boton} ml-auto`} disabled={guardando}>
            {guardando ? "Guardando…" : "Agregar al diagnóstico"}
          </button>
        </div>
      </form>
    </Tarjeta>
  );
}

function NuevaReparacion({ ordenId, onCambio }: { ordenId: string; onCambio: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [prioridad, setPrioridad] = useState<Prioridad>("recomendada");

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return;
    await supabase().from("reparaciones").insert({ orden_id: ordenId, titulo: titulo.trim(), descripcion: descripcion.trim() || null, prioridad });
    setTitulo("");
    setDescripcion("");
    setAbierto(false);
    onCambio();
  }

  if (!abierto)
    return (
      <button className={botonSecundario} onClick={() => setAbierto(true)}>
        + Proponer reparación
      </button>
    );

  return (
    <form onSubmit={crear} className="space-y-2 rounded-lg border border-dashed border-blue-300 p-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <input className={input} placeholder="Ej.: Cambio de pastillas delanteras" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        </div>
        <select className={input} value={prioridad} onChange={(e) => setPrioridad(e.target.value as Prioridad)}>
          <option value="urgente">Urgente</option>
          <option value="recomendada">Recomendada</option>
          <option value="opcional">Opcional</option>
        </select>
      </div>
      <textarea rows={2} className={input} placeholder="Explicación para el cliente (por qué se recomienda)" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      <div className="flex gap-2">
        <button className={boton}>Agregar</button>
        <button type="button" className={botonSecundario} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function TarjetaReparacion({
  r,
  estadoOrden,
  autor,
  evidencias,
  onCambio,
}: {
  r: Reparacion;
  estadoOrden: EstadoOrden;
  autor?: string;
  evidencias: Parameters<typeof Galeria>[0]["evidencias"];
  onCambio: () => void;
}) {
  const sb = supabase();
  const [linea, setLinea] = useState({ tipo: "repuesto", descripcion: "", cantidad: "1", precio: "" });
  const [nota, setNota] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = r.estado === "propuesta";
  const lineas = r.reparacion_lineas ?? [];

  async function agregarLinea(e: React.FormEvent) {
    e.preventDefault();
    if (!linea.descripcion.trim() || !linea.precio) return;
    const { error } = await sb.from("reparacion_lineas").insert({
      reparacion_id: r.id,
      tipo: linea.tipo,
      descripcion: linea.descripcion.trim(),
      cantidad: Number(linea.cantidad) || 1,
      precio_unitario: Number(linea.precio),
    });
    if (error) return setError(error.message);
    setLinea({ ...linea, descripcion: "", cantidad: "1", precio: "" });
    onCambio();
  }

  async function quitarLinea(lineaId: string) {
    await sb.from("reparacion_lineas").delete().eq("id", lineaId);
    onCambio();
  }

  async function eliminar() {
    if (!confirm(`¿Eliminar la reparación "${r.titulo}"?`)) return;
    await sb.from("reparaciones").delete().eq("id", r.id);
    onCambio();
  }

  async function decidirPorCliente(aprobar: boolean) {
    setError(null);
    const { error } = await sb.rpc("decidir_reparacion", {
      p_reparacion: r.id,
      p_aprobar: aprobar,
      p_comentario: "Registrado por el taller (decisión del cliente en persona o por teléfono)",
    });
    if (error) setError(error.message);
    onCambio();
  }

  async function cambiar(estado: "en_proceso" | "terminada") {
    setError(null);
    const { error } = await sb.from("reparaciones").update({ estado, nota_trabajo: nota.trim() || r.nota_trabajo }).eq("id", r.id);
    if (error) setError(error.message);
    onCambio();
  }

  async function subirEvidencia(e: React.FormEvent) {
    e.preventDefault();
    if (archivos.length === 0 && !nota.trim()) return;
    setOcupado(true);
    setError(null);
    try {
      if (archivos.length === 0) {
        await sb.from("evidencias").insert({ orden_id: r.orden_id, reparacion_id: r.id, etapa: "trabajo", nota: nota.trim(), autor_id: autor });
      }
      for (const f of archivos) {
        const path = await subirFoto(r.orden_id, f);
        await sb.from("evidencias").insert({
          orden_id: r.orden_id,
          reparacion_id: r.id,
          etapa: "trabajo",
          archivo_path: path,
          nota: nota.trim() || null,
          autor_id: autor,
        });
      }
      setArchivos([]);
      setNota("");
    } catch (err) {
      setError(err instanceof Object && "message" in err ? String(err.message) : "Error al subir");
    }
    setOcupado(false);
    onCambio();
  }

  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{r.titulo}</h3>
        <Etiqueta clase={COLOR_PRIORIDAD[r.prioridad]}>{TEXTO_PRIORIDAD[r.prioridad]}</Etiqueta>
        <Etiqueta clase={COLOR_REPARACION[r.estado]}>{TEXTO_REPARACION[r.estado]}</Etiqueta>
        <span className="ml-auto font-semibold">{L(r.subtotal)}</span>
      </div>
      {r.descripcion && <p className="mt-1 text-sm text-gray-600">{r.descripcion}</p>}
      {r.comentario_cliente && <p className="mt-1 text-sm italic text-gray-500">Cliente: “{r.comentario_cliente}”</p>}

      <table className="mt-2 w-full text-sm">
        <tbody>
          {lineas.map((l) => (
            <tr key={l.id} className="border-t">
              <td className="py-1 text-xs text-gray-500">{l.tipo === "repuesto" ? "Repuesto" : "Mano de obra"}</td>
              <td className="py-1">{l.descripcion}</td>
              <td className="py-1 text-right text-gray-500">
                {Number(l.cantidad)} × {L(l.precio_unitario)}
              </td>
              <td className="py-1 text-right">{L(l.total)}</td>
              {editable && (
                <td className="w-6 text-right">
                  <button onClick={() => quitarLinea(l.id)} className="text-red-500" title="Quitar">
                    ×
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {editable && (
        <form onSubmit={agregarLinea} className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-6">
          <select className={input} value={linea.tipo} onChange={(e) => setLinea({ ...linea, tipo: e.target.value })}>
            <option value="repuesto">Repuesto</option>
            <option value="mano_obra">Mano de obra</option>
          </select>
          <input className={`${input} sm:col-span-2`} placeholder="Descripción" value={linea.descripcion} onChange={(e) => setLinea({ ...linea, descripcion: e.target.value })} />
          <input className={input} inputMode="decimal" placeholder={linea.tipo === "mano_obra" ? "Horas" : "Cant."} value={linea.cantidad} onChange={(e) => setLinea({ ...linea, cantidad: e.target.value })} />
          <input className={input} inputMode="decimal" placeholder="Precio L" value={linea.precio} onChange={(e) => setLinea({ ...linea, precio: e.target.value })} />
          <button className={botonSecundario}>Agregar</button>
        </form>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        {editable && estadoOrden === "esperando_aprobacion" && (
          <>
            <button className={botonSecundario} onClick={() => decidirPorCliente(true)}>
              Cliente aprobó en persona
            </button>
            <button className={botonSecundario} onClick={() => decidirPorCliente(false)}>
              Cliente rechazó
            </button>
          </>
        )}
        {editable && (
          <button className="text-sm text-red-600" onClick={eliminar}>
            Eliminar
          </button>
        )}
        {r.estado === "aprobada" && (
          <button className={boton} onClick={() => cambiar("en_proceso")}>
            Iniciar trabajo
          </button>
        )}
      </div>

      {(r.estado === "en_proceso" || r.estado === "terminada" || evidencias.length > 0) && (
        <div className="mt-3 space-y-2 border-t pt-3">
          <p className="text-sm font-medium">Evidencia del trabajo</p>
          <Galeria evidencias={evidencias} />
          {r.estado === "en_proceso" && (
            <form onSubmit={subirEvidencia} className="space-y-2">
              <textarea rows={2} className={input} placeholder="Qué se hizo (pieza cambiada, medición, etc.)" value={nota} onChange={(e) => setNota(e.target.value)} />
              <div className="flex flex-wrap items-center gap-2">
                <input type="file" accept="image/*" capture="environment" multiple className="text-sm" onChange={(e) => setArchivos(Array.from(e.target.files ?? []))} />
                <button className={botonSecundario} disabled={ocupado}>
                  {ocupado ? "Subiendo…" : "Subir evidencia"}
                </button>
                <button type="button" className={`${boton} ml-auto`} onClick={() => cambiar("terminada")}>
                  Marcar terminada
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      <div className="mt-2">
        <Aviso mensaje={error} />
      </div>
    </div>
  );
}

function Pagos({
  ordenId,
  total,
  pagado,
  lista,
  autor,
  onCambio,
}: {
  ordenId: string;
  total: number;
  pagado: number;
  lista: { id: string; monto: number; metodo: string; creado_en: string }[];
  autor?: string;
  onCambio: () => void;
}) {
  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState("efectivo");
  const saldo = Math.max(0, Math.round((total - pagado) * 100) / 100);

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (!Number(monto)) return;
    await supabase().from("pagos").insert({ orden_id: ordenId, monto: Number(monto), metodo, registrado_por: autor });
    setMonto("");
    onCambio();
  }

  return (
    <Tarjeta titulo="Pagos">
      <ul className="mb-2 text-sm">
        {lista.map((p) => (
          <li key={p.id} className="flex justify-between border-b py-1">
            <span>
              {fecha(p.creado_en)} · {p.metodo}
            </span>
            <span>{L(p.monto)}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm">
        Pagado: <b>{L(pagado)}</b> · Saldo: <b className={saldo > 0 ? "text-red-600" : "text-green-700"}>{L(saldo)}</b>
      </p>
      <form onSubmit={registrar} className="mt-2 flex flex-wrap gap-2">
        <input className={`${input} max-w-[140px]`} inputMode="decimal" placeholder="Monto L" value={monto} onChange={(e) => setMonto(e.target.value)} />
        <select className={`${input} max-w-[160px]`} value={metodo} onChange={(e) => setMetodo(e.target.value)}>
          <option value="efectivo">Efectivo</option>
          <option value="tarjeta">Tarjeta</option>
          <option value="transferencia">Transferencia</option>
        </select>
        <button className={botonSecundario}>Registrar pago</button>
        {saldo > 0 && (
          <button type="button" className="text-sm text-blue-600" onClick={() => setMonto(String(saldo))}>
            Pagar saldo
          </button>
        )}
      </form>
    </Tarjeta>
  );
}
