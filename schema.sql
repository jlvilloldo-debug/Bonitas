-- =====================================================================
-- Bonita · esquema de Supabase
-- Cómo usarlo: Supabase → SQL Editor → New query → pegar TODO → Run.
-- Se puede correr más de una vez sin romper nada.
--
-- Seguridad:
--   * Cada usuaria tiene UNA fila con sus datos (tareas, sueños, comidas, perfil).
--   * Row Level Security obliga a que cada una solo pueda leer y cambiar SU fila.
--   * Usuarias sin sesión (rol anon) no tienen ningún permiso sobre la tabla.
--   * Se limita el tamaño de los datos (2 MB) y la fecha que manda el celular.
--   * Borrar la cuenta borra también sus datos (on delete cascade).
-- =====================================================================

create table if not exists public.bonita_estado (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  datos       jsonb       not null default '{}'::jsonb,
  actualizado timestamptz not null default now(),
  creado      timestamptz not null default now(),
  constraint bonita_datos_es_objeto check (jsonb_typeof(datos) = 'object'),
  constraint bonita_datos_tamano    check (pg_column_size(datos) < 2000000)
);

comment on table public.bonita_estado is 'Datos de cada usuaria de Bonita. Protegido con RLS: solo la dueña accede.';

-- Row Level Security: activada y forzada (aplica incluso al dueño de la tabla)
alter table public.bonita_estado enable row level security;
alter table public.bonita_estado force row level security;

-- Permisos mínimos: nada para anon; solo lo necesario para usuarias con sesión
revoke all on table public.bonita_estado from anon;
revoke all on table public.bonita_estado from authenticated;
grant select, insert, update, delete on table public.bonita_estado to authenticated;

drop policy if exists "bonita: ver lo propio"    on public.bonita_estado;
drop policy if exists "bonita: crear lo propio"  on public.bonita_estado;
drop policy if exists "bonita: editar lo propio" on public.bonita_estado;
drop policy if exists "bonita: borrar lo propio" on public.bonita_estado;

create policy "bonita: ver lo propio" on public.bonita_estado
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "bonita: crear lo propio" on public.bonita_estado
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "bonita: editar lo propio" on public.bonita_estado
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "bonita: borrar lo propio" on public.bonita_estado
  for delete to authenticated using ((select auth.uid()) = user_id);

-- La fecha de actualización que manda el celular no puede estar en el futuro
-- (evita que un dato manipulado "gane" siempre la sincronización).
create or replace function public.bonita_controlar_fecha()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.actualizado is null or new.actualizado > now() + interval '5 minutes' then
    new.actualizado := now();
  end if;
  return new;
end;
$$;

drop trigger if exists bonita_controlar_fecha on public.bonita_estado;
create trigger bonita_controlar_fecha
  before insert or update on public.bonita_estado
  for each row execute function public.bonita_controlar_fecha();

-- Borrar mi cuenta: la usuaria con sesión se borra a sí misma (y sus datos por cascada).
-- security definer + search_path vacío + solo para authenticated.
create or replace function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
begin
  if yo is null then
    raise exception 'Necesitás haber iniciado sesión';
  end if;
  delete from auth.users where id = yo;
end;
$$;

revoke all on function public.borrar_mi_cuenta() from public;
revoke all on function public.borrar_mi_cuenta() from anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

revoke all on function public.bonita_controlar_fecha() from public, anon, authenticated;
