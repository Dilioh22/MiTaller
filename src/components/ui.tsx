"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useSesion } from "./sesion";

export function Encabezado({ enlaces }: { enlaces?: { href: string; texto: string }[] }) {
  const { perfil, salir } = useSesion();
  return (
    <header className="bg-slate-900 text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold">
          🔧 MiTaller
        </Link>
        <nav className="flex flex-wrap gap-3 text-sm text-slate-300">
          {enlaces?.map((e) => (
            <Link key={e.href} href={e.href} className="hover:text-white">
              {e.texto}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {perfil && <span className="text-slate-300">{perfil.nombre ?? perfil.correo}</span>}
          {perfil && (
            <button onClick={salir} className="rounded bg-slate-700 px-3 py-1 hover:bg-slate-600">
              Salir
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Tarjeta({ titulo, children, accion }: { titulo?: ReactNode; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      {(titulo || accion) && (
        <div className="mb-3 flex items-center gap-2">
          {titulo && <h2 className="text-base font-semibold text-gray-900">{titulo}</h2>}
          {accion && <div className="ml-auto">{accion}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Etiqueta({ children, clase }: { children: ReactNode; clase: string }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${clase}`}>{children}</span>;
}

export const input =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none";
export const boton =
  "rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50";
export const botonSecundario =
  "rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50";

export function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-gray-700">{etiqueta}</span>
      {children}
    </label>
  );
}

export function Aviso({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{mensaje}</p>;
}
