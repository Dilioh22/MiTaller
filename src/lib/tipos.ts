export type Rol = "admin" | "recepcion" | "mecanico" | "cliente";
export type EstadoOrden =
  | "recibido"
  | "diagnostico"
  | "esperando_aprobacion"
  | "en_reparacion"
  | "listo_entrega"
  | "entregado"
  | "cancelado";
export type EstadoReparacion = "propuesta" | "aprobada" | "rechazada" | "en_proceso" | "terminada";
export type Prioridad = "urgente" | "recomendada" | "opcional";
export type Etapa = "ingreso" | "diagnostico" | "trabajo" | "entrega";

export interface Perfil {
  id: string;
  nombre: string | null;
  correo: string | null;
  telefono: string | null;
  rol: Rol;
  cliente_id: string | null;
  activo: boolean;
}

export interface Cliente {
  id: string;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  rtn: string | null;
  direccion: string | null;
}

export interface Vehiculo {
  id: string;
  cliente_id: string;
  placa: string;
  marca: string;
  modelo: string;
  anio: number | null;
  vin: string | null;
  color: string | null;
  clientes?: Cliente;
}

export interface Orden {
  id: string;
  numero: number;
  vehiculo_id: string;
  mecanico_id: string | null;
  estado: EstadoOrden;
  km_ingreso: number | null;
  combustible: number | null;
  motivo: string;
  observaciones: string | null;
  firma_url: string | null;
  fecha_ingreso: string;
  fecha_entrega: string | null;
  actualizado_en: string;
  vehiculos?: Vehiculo;
}

export interface Linea {
  id: string;
  reparacion_id: string;
  tipo: "repuesto" | "mano_obra";
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  total: number;
}

export interface Reparacion {
  id: string;
  orden_id: string;
  titulo: string;
  descripcion: string | null;
  prioridad: Prioridad;
  estado: EstadoReparacion;
  subtotal: number;
  fecha_decision: string | null;
  comentario_cliente: string | null;
  nota_trabajo: string | null;
  creado_en: string;
  reparacion_lineas?: Linea[];
}

export interface Evidencia {
  id: string;
  orden_id: string;
  reparacion_id: string | null;
  etapa: Etapa;
  archivo_path: string | null;
  nota: string | null;
  creado_en: string;
}

export interface Historial {
  id: number;
  orden_id: string;
  estado_anterior: EstadoOrden | null;
  estado_nuevo: EstadoOrden;
  creado_en: string;
}

export interface Diagnostico {
  id: string;
  orden_id: string;
  descripcion: string;
  creado_en: string;
}

export interface Pago {
  id: string;
  orden_id: string;
  monto: number;
  metodo: string;
  creado_en: string;
}
