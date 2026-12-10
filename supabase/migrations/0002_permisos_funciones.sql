-- Las funciones de trigger no se llaman por API.
revoke execute on function public.avanzar_orden(), public.crear_perfil(), public.enlazar_cliente(),
  public.recalcular_subtotal(), public.registrar_estado(), public.validar_reparacion()
  from public, anon, authenticated;

-- Las funciones de apoyo de RLS solo las usan usuarios con sesión.
revoke execute on function public.es_admin(), public.es_personal(), public.mi_cliente_id(),
  public.mi_rol(), public.orden_es_mia(uuid)
  from public, anon;
grant execute on function public.es_admin(), public.es_personal(), public.mi_cliente_id(),
  public.mi_rol(), public.orden_es_mia(uuid)
  to authenticated;
