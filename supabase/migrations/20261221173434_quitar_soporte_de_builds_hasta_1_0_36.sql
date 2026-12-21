-- Every build in use sends categoria and none writes ciudad_activacion or reads the old city catalog.

drop trigger if exists trg_completar_categoria_activacion on public.activaciones;
drop function if exists public.completar_categoria_activacion();
drop function if exists public.categoria_desde_base(text, text);
alter table public.activaciones alter column categoria set not null;

create or replace function public.ubicar_activacion()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_plaza public.plazas%rowtype;
begin
  new.municipio_id := public.municipio_en_punto(new.latitud, new.longitud);
  new.ciudad_activacion := null;
  if new.municipio_id is null then return new; end if;
  select coalesce(m.nombre_comun, m.nombre) into new.ciudad_activacion
  from public.municipios m where m.id = new.municipio_id;
  select p.* into v_plaza from public.plaza_municipios pm join public.plazas p on p.id = pm.plaza_id
  where pm.municipio_id = new.municipio_id;
  if v_plaza.id is not null then
    new.plaza_base_id_registro := v_plaza.id;
    new.plaza_base_registro := v_plaza.nombre;
    new.plaza_id_registro := v_plaza.id;
  end if;
  return new;
end;
$function$;

create or replace function public.convertir_municipio_en_plaza(p_municipio_id integer) returns jsonb
  language plpgsql
  set search_path = ''
as $$
declare
  v_nombre text;
  v_origen uuid;
  v_plaza uuid;
  v_activaciones integer;
begin
  select coalesce(m.nombre_comun, m.nombre), pm.plaza_id into v_nombre, v_origen
  from public.municipios m left join public.plaza_municipios pm on pm.municipio_id = m.id
  where m.id = p_municipio_id;
  if v_nombre is null then raise exception 'El municipio no existe'; end if;
  if v_origen is not null and (select count(*) from public.plaza_municipios where plaza_id = v_origen) = 1 then
    raise exception '% ya es una plaza', v_nombre;
  end if;

  select id into v_plaza from public.plazas where nombre_normalizado = lower(public.unaccent(btrim(v_nombre)));
  if v_plaza is not null and exists (select 1 from public.plaza_municipios where plaza_id = v_plaza) then
    raise exception 'Ya existe una plaza llamada % con otros municipios', v_nombre;
  end if;
  if v_plaza is null then
    insert into public.plazas (nombre, nombre_normalizado, activa)
    values (v_nombre, lower(public.unaccent(btrim(v_nombre))), true)
    returning id into v_plaza;
  else
    update public.plazas set activa = true where id = v_plaza;
  end if;

  delete from public.plaza_municipios where municipio_id = p_municipio_id;
  insert into public.plaza_municipios (plaza_id, municipio_id) values (v_plaza, p_municipio_id);

  update public.activaciones
  set plaza_base_id_registro = v_plaza, plaza_base_registro = v_nombre, plaza_id_registro = v_plaza
  where municipio_id = p_municipio_id;
  get diagnostics v_activaciones = row_count;

  return jsonb_build_object('plaza_id', v_plaza, 'plaza', v_nombre, 'plaza_origen', v_origen, 'activaciones', v_activaciones);
end;
$$;

drop policy plazas_select_ciudades_geograficas_activas on public.plazas;
revoke select on public.plazas from anon, authenticated;
alter table public.plazas drop column es_ciudad_geografica;
alter table public.plazas drop column aliases;
