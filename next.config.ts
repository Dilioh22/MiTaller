import type { NextConfig } from "next";

// La app carga los datos en el navegador con Supabase (RLS protege cada fila),
// así que no se usa Cache Components.
const nextConfig: NextConfig = {
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
