# MiTaller

Sistema web para taller mecánico: recepción del vehículo, diagnóstico, presupuesto por reparación
(repuestos + mano de obra, en lempiras con ISV 15 %), portal del cliente con seguimiento en vivo y
aprobación de cada reparación por separado, y evidencia fotográfica del trabajo terminado.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- Supabase: Postgres con RLS, Auth (acceso por correo sin contraseña), Realtime y Storage (fotos)
- Publicación en Vercel

## Variables de entorno

Copia `.env.example` a `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...   # clave publicable (sb_publishable_...)
```

## Desarrollo

```
npm install
npm run dev
```

## Base de datos

Las migraciones están en `supabase/migrations/` y ya están aplicadas en el proyecto `mitaller`.

- El **primer usuario** que entra queda como administrador. Los demás entran como cliente y el
  administrador les cambia el rol (Recepción o Mecánico) en *Usuarios*.
- Un cliente ve sus órdenes cuando su correo coincide con el correo de su ficha de cliente.
- El cliente solo puede leer sus datos; la única escritura que hace es aprobar o rechazar una
  reparación (función `decidir_reparacion`).
- Reglas en la base de datos: solo se trabaja lo aprobado, una reparación no se puede terminar sin
  al menos una foto de evidencia, y la orden avanza sola cuando el cliente decide o cuando se
  termina todo lo aprobado. Cada cambio de estado queda en `historial_estados`.

## Configuración de Supabase Auth (una sola vez)

En Supabase → Authentication → URL Configuration:

- **Site URL**: la URL de Vercel (por ejemplo `https://mitaller.vercel.app`).
- **Redirect URLs**: agrega `https://mitaller.vercel.app/**` y `http://localhost:3000/**`.

El correo integrado de Supabase permite pocos envíos por hora; para uso diario conviene configurar
un SMTP propio (Resend, Gmail, etc.) en Authentication → Emails.
