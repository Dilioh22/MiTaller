"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, BUCKET } from "@/lib/supabase";
import { subirFoto } from "@/lib/fotos";
import type { Cliente, Perfil, Vehiculo } from "@/lib/tipos";
import { useSesion } from "@/components/sesion";
import { Firma } from "@/components/Firma";
import { boton, botonSecundario, Campo, Aviso, input, Tarjeta } from "@/components/ui";

const INVENTARIO = ["Llanta de repuesto", "Gata y herramientas", "Radio / pantalla", "Alfombras", "Documentos", "Triángulos"];

export default function NuevaOrden() {
  const router = useRouter();
  const { perfil } = useSesion();
  const sb = supabase();

  // Cliente
  const [buscar, setBuscar] = useState("");
  const [resultados, setResultados] = useState<Cliente[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [nuevoCliente, setNuevoCliente] = useState({ nombre: "", telefono: "", correo: "", rtn: "" });

  // Vehículo
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [vehiculoId, setVehiculoId] = useState<string>("");
  const [nuevoVehiculo, setNuevoVehiculo] = useState({ placa: "", marca: "", modelo: "", anio: "", color: "", vin: "" });

  // Ingreso
  const [mecanicos, setMecanicos] = useState<Perfil[]>([]);
  const [datos, setDatos] = useState({ km: "", combustible: "50", motivo: "", observaciones: "", mecanico: "" });
  const [inventario, setInventario] = useState<Record<string, boolean>>(
    Object.fromEntries(INVENTARIO.map((i) => [i, true])),
  );
  const [fotos, setFotos] = useState<File[]>([]);
  const [firma, setFirma] = useState<Blob | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    sb.from("perfiles")
      .select("*")
      .in("rol", ["mecanico", "admin"])
      .eq("activo", true)
      .then(({ data }) => setMecanicos((data as Perfil[]) ?? []));
  }, [sb]);

  useEffect(() => {
    const t = buscar.trim();
    if (t.length < 2) {
      setResultados([]);
      return;
    }
    const id = setTimeout(async () => {
      const patron = `%${t}%`;
      const { data: porCliente } = await sb
        .from("clientes")
        .select("*")
        .or(`nombre.ilike.${patron},telefono.ilike.${patron},correo.ilike.${patron}`)
        .limit(8);
      const { data: porPlaca } = await sb
        .from("vehiculos")
        .select("clientes(*)")
        .ilike("placa", patron)
        .limit(8);
      const mapa = new Map<string, Cliente>();
      for (const c of (porCliente as Cliente[]) ?? []) mapa.set(c.id, c);
      for (const v of (porPlaca as unknown as { clientes: Cliente }[]) ?? []) if (v.clientes) mapa.set(v.clientes.id, v.clientes);
      setResultados([...mapa.values()]);
    }, 300);
    return () => clearTimeout(id);
  }, [buscar, sb]);

  useEffect(() => {
    if (!cliente) {
      setVehiculos([]);
      return;
    }
    sb.from("vehiculos")
      .select("*")
      .eq("cliente_id", cliente.id)
      .then(({ data }) => {
        const lista = (data as Vehiculo[]) ?? [];
        setVehiculos(lista);
        setVehiculoId(lista[0]?.id ?? "nuevo");
      });
  }, [cliente, sb]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      // 1. Cliente
      let c = cliente;
      if (!c) {
        if (!nuevoCliente.nombre.trim()) throw new Error("Escribe el nombre del cliente.");
        const { data, error } = await sb
          .from("clientes")
          .insert({
            nombre: nuevoCliente.nombre.trim(),
            telefono: nuevoCliente.telefono.trim() || null,
            correo: nuevoCliente.correo.trim().toLowerCase() || null,
            rtn: nuevoCliente.rtn.trim() || null,
          })
          .select()
          .single();
        if (error) throw error;
        c = data as Cliente;
      }

      // 2. Vehículo
      let vId = vehiculoId;
      if (!vId || vId === "nuevo") {
        const v = nuevoVehiculo;
        if (!v.placa.trim() || !v.marca.trim() || !v.modelo.trim()) throw new Error("Completa placa, marca y modelo.");
        const { data, error } = await sb
          .from("vehiculos")
          .insert({
            cliente_id: c!.id,
            placa: v.placa.trim().toUpperCase(),
            marca: v.marca.trim(),
            modelo: v.modelo.trim(),
            anio: v.anio ? Number(v.anio) : null,
            color: v.color.trim() || null,
            vin: v.vin.trim() || null,
          })
          .select()
          .single();
        if (error) throw error;
        vId = (data as Vehiculo).id;
      }

      // 3. Orden
      if (!datos.motivo.trim()) throw new Error("Escribe el motivo de la visita.");
      const { data: orden, error: eo } = await sb
        .from("ordenes")
        .insert({
          vehiculo_id: vId,
          km_ingreso: datos.km ? Number(datos.km) : null,
          combustible: Number(datos.combustible),
          motivo: datos.motivo.trim(),
          observaciones: datos.observaciones.trim() || null,
          mecanico_id: datos.mecanico || null,
          creado_por: perfil?.id,
        })
        .select()
        .single();
      if (eo) throw eo;

      // 4. Inventario, fotos y firma
      await sb.from("inspeccion_ingreso").insert(
        INVENTARIO.map((item) => ({ orden_id: orden.id, item, presente: inventario[item] })),
      );
      for (const f of fotos) {
        const path = await subirFoto(orden.id, f);
        await sb.from("evidencias").insert({
          orden_id: orden.id,
          etapa: "ingreso",
          archivo_path: path,
          nota: "Foto de ingreso",
          autor_id: perfil?.id,
        });
      }
      if (firma) {
        const path = `${orden.id}/firma-ingreso.png`;
        const { error: ef } = await sb.storage.from(BUCKET).upload(path, firma, { contentType: "image/png" });
        if (!ef) await sb.from("ordenes").update({ firma_url: path }).eq("id", orden.id);
      }

      router.push(`/taller/orden/${orden.id}`);
    } catch (err) {
      setError(mensaje(err));
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-bold">Recibir vehículo</h1>

      <Tarjeta titulo="1. Cliente">
        {cliente ? (
          <div className="flex items-center gap-3 text-sm">
            <div>
              <p className="font-semibold">{cliente.nombre}</p>
              <p className="text-gray-500">
                {[cliente.telefono, cliente.correo].filter(Boolean).join(" · ") || "Sin contacto"}
              </p>
            </div>
            <button type="button" className={`${botonSecundario} ml-auto`} onClick={() => setCliente(null)}>
              Cambiar
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <input
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              className={input}
              placeholder="Buscar cliente por nombre, teléfono, correo o placa"
            />
            {resultados.length > 0 && (
              <ul className="divide-y rounded-lg border">
                {resultados.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setCliente(r)}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-blue-50"
                    >
                      <b>{r.nombre}</b> <span className="text-gray-500">{r.telefono}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs font-medium uppercase text-gray-500">O registra un cliente nuevo</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta="Nombre completo *">
                <input className={input} value={nuevoCliente.nombre} onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })} />
              </Campo>
              <Campo etiqueta="Teléfono">
                <input className={input} value={nuevoCliente.telefono} onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })} />
              </Campo>
              <Campo etiqueta="Correo (para que vea su orden en línea)">
                <input type="email" className={input} value={nuevoCliente.correo} onChange={(e) => setNuevoCliente({ ...nuevoCliente, correo: e.target.value })} />
              </Campo>
              <Campo etiqueta="RTN">
                <input className={input} value={nuevoCliente.rtn} onChange={(e) => setNuevoCliente({ ...nuevoCliente, rtn: e.target.value })} />
              </Campo>
            </div>
          </div>
        )}
      </Tarjeta>

      <Tarjeta titulo="2. Vehículo">
        {vehiculos.length > 0 && (
          <select className={`${input} mb-3`} value={vehiculoId} onChange={(e) => setVehiculoId(e.target.value)}>
            {vehiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa} · {v.marca} {v.modelo} {v.anio ?? ""}
              </option>
            ))}
            <option value="nuevo">+ Otro vehículo</option>
          </select>
        )}
        {(vehiculos.length === 0 || vehiculoId === "nuevo") && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo etiqueta="Placa *">
              <input className={input} value={nuevoVehiculo.placa} onChange={(e) => setNuevoVehiculo({ ...nuevoVehiculo, placa: e.target.value })} />
            </Campo>
            <Campo etiqueta="Marca *">
              <input className={input} value={nuevoVehiculo.marca} onChange={(e) => setNuevoVehiculo({ ...nuevoVehiculo, marca: e.target.value })} />
            </Campo>
            <Campo etiqueta="Modelo *">
              <input className={input} value={nuevoVehiculo.modelo} onChange={(e) => setNuevoVehiculo({ ...nuevoVehiculo, modelo: e.target.value })} />
            </Campo>
            <Campo etiqueta="Año">
              <input inputMode="numeric" className={input} value={nuevoVehiculo.anio} onChange={(e) => setNuevoVehiculo({ ...nuevoVehiculo, anio: e.target.value })} />
            </Campo>
            <Campo etiqueta="Color">
              <input className={input} value={nuevoVehiculo.color} onChange={(e) => setNuevoVehiculo({ ...nuevoVehiculo, color: e.target.value })} />
            </Campo>
            <Campo etiqueta="VIN">
              <input className={input} value={nuevoVehiculo.vin} onChange={(e) => setNuevoVehiculo({ ...nuevoVehiculo, vin: e.target.value })} />
            </Campo>
          </div>
        )}
      </Tarjeta>

      <Tarjeta titulo="3. Ingreso">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Kilometraje">
            <input inputMode="numeric" className={input} value={datos.km} onChange={(e) => setDatos({ ...datos, km: e.target.value })} />
          </Campo>
          <Campo etiqueta={`Combustible: ${datos.combustible} %`}>
            <input type="range" min={0} max={100} step={25} className="w-full" value={datos.combustible} onChange={(e) => setDatos({ ...datos, combustible: e.target.value })} />
          </Campo>
          <div className="sm:col-span-2">
            <Campo etiqueta="Motivo de la visita (lo que cuenta el cliente) *">
              <textarea rows={3} className={input} value={datos.motivo} onChange={(e) => setDatos({ ...datos, motivo: e.target.value })} />
            </Campo>
          </div>
          <div className="sm:col-span-2">
            <Campo etiqueta="Daños previos u observaciones">
              <textarea rows={2} className={input} value={datos.observaciones} onChange={(e) => setDatos({ ...datos, observaciones: e.target.value })} />
            </Campo>
          </div>
          <Campo etiqueta="Mecánico asignado">
            <select className={input} value={datos.mecanico} onChange={(e) => setDatos({ ...datos, mecanico: e.target.value })}>
              <option value="">Sin asignar</option>
              {mecanicos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre ?? m.correo}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        <p className="mb-2 mt-4 text-sm font-medium text-gray-700">Inventario del vehículo</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {INVENTARIO.map((i) => (
            <label key={i} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={inventario[i]} onChange={(e) => setInventario({ ...inventario, [i]: e.target.checked })} />
              {i}
            </label>
          ))}
        </div>
      </Tarjeta>

      <Tarjeta titulo="4. Fotos de ingreso y firma">
        <input
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          onChange={(e) => setFotos([...fotos, ...Array.from(e.target.files ?? [])])}
          className="text-sm"
        />
        {fotos.length > 0 && (
          <p className="mt-1 text-xs text-gray-500">
            {fotos.length} foto(s) lista(s).{" "}
            <button type="button" className="text-blue-600" onClick={() => setFotos([])}>
              Quitar
            </button>
          </p>
        )}
        <div className="mt-4">
          <Firma onCambio={setFirma} />
        </div>
      </Tarjeta>

      <Aviso mensaje={error} />
      <button className={`${boton} w-full py-3`} disabled={guardando}>
        {guardando ? "Guardando…" : "Abrir orden de trabajo"}
      </button>
    </form>
  );
}

function mensaje(err: unknown) {
  if (err && typeof err === "object" && "message" in err) {
    const m = String((err as { message: string }).message);
    if (m.includes("vehiculos_placa_idx")) return "Ya existe un vehículo con esa placa. Búscalo por placa.";
    if (m.includes("clientes_correo_idx")) return "Ya existe un cliente con ese correo. Búscalo arriba.";
    return m;
  }
  return "Ocurrió un error.";
}
