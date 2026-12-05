-- Roda UMA vez no Supabase (SQL Editor > New query). Pode rodar de novo sem problema.

-- 1) Cupons de desconto (o site valida pelo código, sem expor a lista de cupons)
create table if not exists cupons(
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  tipo text not null default 'percentual' check (tipo in ('percentual','valor')),
  valor numeric not null check (valor > 0),
  minimo numeric not null default 0,
  validade date,
  ativo boolean not null default true,
  criado timestamptz default now());
alter table cupons enable row level security;
drop policy if exists "dono gerencia cupons" on cupons;
create policy "dono gerencia cupons" on cupons for all to authenticated using (true) with check (true);

create or replace function validar_cupom(p_codigo text)
returns table(codigo text, tipo text, valor numeric, minimo numeric)
language sql security definer set search_path = public as $$
  select c.codigo, c.tipo, c.valor, c.minimo from cupons c
  where upper(c.codigo) = upper(trim(p_codigo)) and c.ativo and (c.validade is null or c.validade >= current_date)
  limit 1 $$;
grant execute on function validar_cupom(text) to anon, authenticated;

-- 2) Influencers (vídeos e imagens da seção antes do rodapé)
create table if not exists influencers(
  id uuid primary key default gen_random_uuid(),
  nome text not null, instagram text default '', legenda text default '',
  tipo text not null default 'imagem' check (tipo in ('video','imagem')),
  midia_url text not null, ativo boolean not null default true,
  ordem int default 0, criado timestamptz default now());
alter table influencers enable row level security;
drop policy if exists "site le influencers ativos" on influencers;
drop policy if exists "dono gerencia influencers" on influencers;
create policy "site le influencers ativos" on influencers for select using (ativo or auth.role() = 'authenticated');
create policy "dono gerencia influencers" on influencers for all to authenticated using (true) with check (true);

-- 3) Limite de 7 fotos por produto (1 principal + 6 extras)
alter table produtos add column if not exists fotos text[] not null default '{}';
alter table produtos drop constraint if exists fotos_max;
alter table produtos add constraint fotos_max check (coalesce(array_length(fotos,1),0) <= 6) not valid;
