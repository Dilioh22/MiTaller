"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { esPersonal, useSesion } from "@/components/sesion";
import { boton, Campo, Aviso, input } from "@/components/ui";

export default function Login() {
  const { perfil, cargando } = useSesion();
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cargando && perfil) router.replace(esPersonal(perfil) ? "/taller" : "/mis-ordenes");
  }, [cargando, perfil, router]);

  async function enviarCorreo(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const { error } = await supabase().auth.signInWithOtp({
      email: correo.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
    setEnviando(false);
    if (error) setError(traducir(error.message));
    else setPaso("codigo");
  }

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const { error } = await supabase().auth.verifyOtp({
      email: correo.trim().toLowerCase(),
      token: codigo.trim(),
      type: "email",
    });
    setEnviando(false);
    if (error) setError(traducir(error.message));
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h1 className="text-2xl font-bold">🔧 MiTaller</h1>
        <p className="mb-6 text-sm text-gray-500">Sigue el estado de tu vehículo en vivo.</p>

        {paso === "correo" ? (
          <form onSubmit={enviarCorreo} className="space-y-4">
            <Campo etiqueta="Correo electrónico">
              <input
                type="email"
                required
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                className={input}
                placeholder="tucorreo@ejemplo.com"
              />
            </Campo>
            <Aviso mensaje={error} />
            <button className={`${boton} w-full`} disabled={enviando}>
              {enviando ? "Enviando…" : "Enviarme un enlace de acceso"}
            </button>
            <p className="text-xs text-gray-500">
              Usa el mismo correo que diste en el taller. No necesitas contraseña.
            </p>
          </form>
        ) : (
          <form onSubmit={verificar} className="space-y-4">
            <p className="text-sm text-gray-700">
              Te enviamos un correo a <b>{correo}</b>. Abre el enlace desde este dispositivo, o escribe aquí el código
              si el correo trae uno.
            </p>
            <Campo etiqueta="Código (opcional)">
              <input
                inputMode="numeric"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                className={input}
                placeholder="123456"
              />
            </Campo>
            <Aviso mensaje={error} />
            <button className={`${boton} w-full`} disabled={enviando || codigo.trim().length < 6}>
              Entrar con código
            </button>
            <button type="button" onClick={() => setPaso("correo")} className="w-full text-sm text-blue-600">
              Usar otro correo
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

function traducir(m: string) {
  if (/rate limit/i.test(m)) return "Se enviaron demasiados correos. Espera unos minutos e intenta de nuevo.";
  if (/expired|invalid/i.test(m)) return "El código no es válido o ya expiró.";
  return m;
}
