"use client";

import { useEffect, useState } from "react";
import { urlsFirmadas } from "@/lib/fotos";
import type { Evidencia } from "@/lib/tipos";
import { fecha } from "@/lib/formato";

/** Galería de evidencias (fotos y notas). */
export function Galeria({ evidencias }: { evidencias: Evidencia[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const clave = evidencias.map((e) => e.id).join(",");

  useEffect(() => {
    const paths = evidencias.map((e) => e.archivo_path).filter(Boolean) as string[];
    urlsFirmadas(paths).then(setUrls);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (evidencias.length === 0) return <p className="text-sm text-gray-500">Sin evidencias todavía.</p>;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {evidencias.map((e) => (
        <figure key={e.id} className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          {e.archivo_path && urls[e.archivo_path] ? (
            <a href={urls[e.archivo_path]} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls[e.archivo_path]} alt={e.nota ?? "Evidencia"} className="h-32 w-full object-cover" />
            </a>
          ) : e.archivo_path ? (
            <div className="h-32 animate-pulse bg-gray-200" />
          ) : null}
          <figcaption className="p-2 text-xs text-gray-700">
            {e.nota && <p>{e.nota}</p>}
            <p className="text-gray-400">{fecha(e.creado_en)}</p>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
