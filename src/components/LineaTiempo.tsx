import { ESTADOS_ORDEN, fecha } from "@/lib/formato";
import type { EstadoOrden, Historial } from "@/lib/tipos";

/** Línea de tiempo de los estados de la orden, con la fecha en que se alcanzó cada uno. */
export function LineaTiempo({ estado, historial }: { estado: EstadoOrden; historial: Historial[] }) {
  if (estado === "cancelado") {
    return <p className="rounded-lg bg-gray-100 p-3 text-sm text-gray-700">Esta orden fue cancelada.</p>;
  }
  const actual = ESTADOS_ORDEN.findIndex((e) => e.valor === estado);
  return (
    <ol className="relative space-y-4 border-l-2 border-gray-200 pl-6">
      {ESTADOS_ORDEN.map((e, i) => {
        const hecho = i < actual;
        const ahora = i === actual;
        const cuando = [...historial].reverse().find((h) => h.estado_nuevo === e.valor)?.creado_en;
        return (
          <li key={e.valor} className="relative">
            <span
              className={`absolute -left-[33px] flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                ahora
                  ? "animate-pulse border-blue-600 bg-blue-600"
                  : hecho
                    ? "border-green-600 bg-green-600"
                    : "border-gray-300 bg-white"
              }`}
            />
            <p className={`text-sm font-semibold ${ahora ? "text-blue-700" : hecho ? "text-gray-900" : "text-gray-400"}`}>
              {e.texto}
            </p>
            {(ahora || hecho) && (
              <p className="text-xs text-gray-500">
                {ahora ? e.detalle : ""}
                {cuando ? `${ahora ? " · " : ""}${fecha(cuando)}` : ""}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
