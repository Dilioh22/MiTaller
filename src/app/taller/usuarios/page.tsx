"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Perfil, Rol } from "@/lib/tipos";
import { useSesion } from "@/components/sesion";
import { Aviso, input, Tarjeta } from "@/components/ui";

const ROLES: { valor: Rol; texto: string }[] = [
  { valor: "admin", texto: "Administrador" },
  { valor: "recepcion", texto: "Recepción" },
  { valor: "mecanico", texto: "Mecánico" },
  { valor: "cliente", texto: "Cliente" },
];

export default function Usuarios() {
  const { perfil } = useSesion();
  const [lista, setLista] = useState<Perfil[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = () =>
    supabase()
      .from("perfiles")
      .select("*")
      .order("creado_en")
      .then(({ data }) => setLista((data as Perfil[]) ?? []));

  useEffect(() => {
    cargar();
  }, []);

  async function actualizar(id: string, cambios: Partial<Perfil>) {
    setError(null);
    const { error } = await supabase().from("perfiles").update(cambios).eq("id", id);
    if (error) setError(error.message);
    cargar();
  }

  if (perfil?.rol !== "admin") return <p>Solo el administrador puede ver esta pantalla.</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Usuarios</h1>
      <Tarjeta>
        <p className="mb-3 text-sm text-gray-600">
          Cada persona entra en la página de acceso con su correo. Al entrar por primera vez queda como Cliente; aquí
          le cambias el rol a Recepción o Mecánico.
        </p>
        <Aviso mensaje={error} />
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="py-2">Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Activo</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="py-2">
                  <input
                    className={input}
                    defaultValue={u.nombre ?? ""}
                    onBlur={(e) => e.target.value !== (u.nombre ?? "") && actualizar(u.id, { nombre: e.target.value })}
                  />
                </td>
                <td className="px-2">{u.correo}</td>
                <td>
                  <select
                    className={input}
                    value={u.rol}
                    disabled={u.id === perfil.id}
                    onChange={(e) => actualizar(u.id, { rol: e.target.value as Rol })}
                  >
                    {ROLES.map((r) => (
                      <option key={r.valor} value={r.valor}>
                        {r.texto}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="text-center">
                  <input
                    type="checkbox"
                    checked={u.activo}
                    disabled={u.id === perfil.id}
                    onChange={(e) => actualizar(u.id, { activo: e.target.checked })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tarjeta>
    </div>
  );
}
