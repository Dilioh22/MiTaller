import type { EstadoOrden, EstadoReparacion, Prioridad, Reparacion } from "./tipos";

export const ISV = 0.15;

const lempiras = new Intl.NumberFormat("es-HN", {
  style: "currency",
  currency: "HNL",
  minimumFractionDigits: 2,
});

export function L(valor: number | string | null | undefined) {
  return lempiras.format(Number(valor ?? 0)).replace("HNL", "L");
}

export function fecha(valor: string | null | undefined) {
  if (!valor) return "";
  return new Date(valor).toLocaleString("es-HN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export const ESTADOS_ORDEN: { valor: EstadoOrden; texto: string; detalle: string }[] = [
  { valor: "recibido", texto: "Recibido", detalle: "Tu vehículo ingresó al taller" },
  { valor: "diagnostico", texto: "En diagnóstico", detalle: "El mecánico está revisando el vehículo" },
  { valor: "esperando_aprobacion", texto: "Esperando tu aprobación", detalle: "Revisa el presupuesto y decide qué reparar" },
  { valor: "en_reparacion", texto: "En reparación", detalle: "Estamos trabajando en lo que aprobaste" },
  { valor: "listo_entrega", texto: "Listo para entrega", detalle: "Puedes pasar a recoger tu vehículo" },
  { valor: "entregado", texto: "Entregado", detalle: "Orden cerrada" },
];

export function textoEstado(e: EstadoOrden) {
  if (e === "cancelado") return "Cancelado";
  return ESTADOS_ORDEN.find((x) => x.valor === e)?.texto ?? e;
}

export const TEXTO_REPARACION: Record<EstadoReparacion, string> = {
  propuesta: "Pendiente de aprobación",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  en_proceso: "En proceso",
  terminada: "Terminada",
};

export const COLOR_REPARACION: Record<EstadoReparacion, string> = {
  propuesta: "bg-amber-100 text-amber-800",
  aprobada: "bg-blue-100 text-blue-800",
  rechazada: "bg-gray-200 text-gray-600",
  en_proceso: "bg-indigo-100 text-indigo-800",
  terminada: "bg-green-100 text-green-800",
};

export const TEXTO_PRIORIDAD: Record<Prioridad, string> = {
  urgente: "Urgente",
  recomendada: "Recomendada",
  opcional: "Opcional",
};

export const COLOR_PRIORIDAD: Record<Prioridad, string> = {
  urgente: "bg-red-100 text-red-800",
  recomendada: "bg-sky-100 text-sky-800",
  opcional: "bg-gray-100 text-gray-700",
};

/** Totales de una orden: solo cuentan las reparaciones que el cliente aprobó (o que aún decide). */
export function totales(reparaciones: Reparacion[], incluir: (r: Reparacion) => boolean) {
  const subtotal = reparaciones.filter(incluir).reduce((s, r) => s + Number(r.subtotal), 0);
  const isv = Math.round(subtotal * ISV * 100) / 100;
  return { subtotal, isv, total: subtotal + isv };
}

export const aprobadas = (r: Reparacion) => ["aprobada", "en_proceso", "terminada"].includes(r.estado);
