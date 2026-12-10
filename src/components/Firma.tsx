"use client";

import { useEffect, useRef, useState } from "react";

/** Recuadro para que el cliente firme con el dedo o el mouse. Devuelve la firma como PNG. */
export function Firma({ onCambio }: { onCambio: (png: Blob | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dibujando = useRef(false);
  const [vacia, setVacia] = useState(true);

  useEffect(() => {
    const c = ref.current!;
    c.width = c.offsetWidth * 2;
    c.height = c.offsetHeight * 2;
    const ctx = c.getContext("2d")!;
    ctx.scale(2, 2);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
  }, []);

  function punto(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function inicio(e: React.PointerEvent) {
    dibujando.current = true;
    ref.current!.setPointerCapture(e.pointerId);
    const ctx = ref.current!.getContext("2d")!;
    const p = punto(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }

  function mover(e: React.PointerEvent) {
    if (!dibujando.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const p = punto(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  function fin() {
    if (!dibujando.current) return;
    dibujando.current = false;
    setVacia(false);
    ref.current!.toBlob((b) => onCambio(b), "image/png");
  }

  function limpiar() {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setVacia(true);
    onCambio(null);
  }

  return (
    <div>
      <canvas
        ref={ref}
        onPointerDown={inicio}
        onPointerMove={mover}
        onPointerUp={fin}
        onPointerLeave={fin}
        className="h-32 w-full touch-none rounded-lg border border-dashed border-gray-400 bg-white"
      />
      <div className="mt-1 flex justify-between text-xs text-gray-500">
        <span>{vacia ? "Firma del cliente aquí" : "Firmado"}</span>
        <button type="button" onClick={limpiar} className="text-blue-600">
          Borrar firma
        </button>
      </div>
    </div>
  );
}
