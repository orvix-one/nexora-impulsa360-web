-- No build in use sends es_plaza_temporal or plaza_temporal; trips and events replaced them.

CREATE OR REPLACE FUNCTION public.snapshot_organizacion_activacion()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_momento timestamptz := coalesce(new.created_at, now());
  v_equipo public.equipos%rowtype;
  v_lider_id uuid;
begin
  -- auth.role() is null for direct database connections (imports, migrations), which are trusted.
  if new.equipo_id_registro is not null and coalesce(auth.role(), 'service_role') not in ('anon', 'authenticated') then
    select plaza_id into new.plaza_base_id_registro
    from public.equipos where id = new.equipo_id_registro;
    new.plaza_id_registro := coalesce(new.plaza_id_registro, new.plaza_base_id_registro);
    return new;
  end if;

  -- The chosen team counts only if the user was a member of it at capture time.
  if new.equipo_elegido_id is not null then
    select e.* into v_equipo
    from public.activador_equipo_historial h
    join public.equipos e on e.id = h.equipo_id
    where h.activador_id = new.usuario_id and h.equipo_id = new.equipo_elegido_id
      and v_momento >= h.inicio and (h.fin is null or v_momento < h.fin)
    limit 1;
  end if;

  if v_equipo.id is null then
    select e.* into v_equipo
    from public.activadores a
    join public.activador_equipo_historial h on h.activador_id = a.usuario_id and h.equipo_id = a.equipo_id
    join public.equipos e on e.id = a.equipo_id
    where a.usuario_id = new.usuario_id
      and v_momento >= h.inicio and (h.fin is null or v_momento < h.fin)
    limit 1;
  end if;

  if v_equipo.id is null then
    select e.* into v_equipo
    from public.activador_equipo_historial h
    join public.equipos e on e.id = h.equipo_id
    where h.activador_id = new.usuario_id
      and v_momento >= h.inicio and (h.fin is null or v_momento < h.fin)
    order by h.inicio desc limit 1;
  end if;

  if v_equipo.id is null then
    select e.* into v_equipo from public.activadores a join public.equipos e on e.id = a.equipo_id
    where a.usuario_id = new.usuario_id;
  end if;

  select h.lider_id into v_lider_id from public.equipo_lider_historial h
  where h.equipo_id = v_equipo.id
    and v_momento >= h.inicio and (h.fin is null or v_momento < h.fin)
  order by h.inicio desc limit 1;

  new.equipo_id_registro := v_equipo.id;
  new.plaza_base_id_registro := v_equipo.plaza_id;
  new.plaza_id_registro := v_equipo.plaza_id;
  new.equipo_numero_registro := v_equipo.numero;
  new.equipo_nombre_registro := v_equipo.nombre;
  new.facturador_id_registro := v_equipo.facturador_id;
  select nombre into new.facturador_nombre_registro from public.facturadores where id = v_equipo.facturador_id;
  new.lider_id_registro := coalesce(v_lider_id, v_equipo.lider_actual_id);
  select nombre into new.lider_nombre_registro from public.activadores where usuario_id = new.lider_id_registro;
  select nombre into new.plaza_base_registro from public.plazas where id = v_equipo.plaza_id;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.proteger_snapshot_activacion()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if auth.role() in ('anon', 'authenticated') then
    new.equipo_elegido_id := old.equipo_elegido_id;
    new.equipo_id_registro := old.equipo_id_registro;
    new.equipo_numero_registro := old.equipo_numero_registro;
    new.equipo_nombre_registro := old.equipo_nombre_registro;
    new.facturador_id_registro := old.facturador_id_registro;
    new.facturador_nombre_registro := old.facturador_nombre_registro;
    new.lider_id_registro := old.lider_id_registro;
    new.lider_nombre_registro := old.lider_nombre_registro;
    new.plaza_id_registro := old.plaza_id_registro;
    new.plaza_base_id_registro := old.plaza_base_id_registro;
    new.plaza_base_registro := old.plaza_base_registro;
  end if;
  return new;
end;
$function$
;

alter table public.activaciones drop column es_plaza_temporal;
alter table public.activaciones drop column plaza_temporal;
