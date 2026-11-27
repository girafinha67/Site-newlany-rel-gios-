-- Rode este arquivo uma vez em Supabase > SQL Editor > New query
create table if not exists produtos(
  id uuid primary key default gen_random_uuid(),
  nome text not null, marca text default '', descricao text default '',
  categorias text[] default '{}', formato text default '', acabamento text default '',
  destaque text default '', preco numeric, estoque int, foto_url text default '',
  visual jsonb, ativo boolean default true, ordem int default 0, criado timestamptz default now());
create table if not exists config(
  id int primary key default 1 check (id=1),
  whatsapp text, instagram text, mensagem_geral text);
insert into config(id) values (1) on conflict do nothing;
create table if not exists visitas(
  id bigint generated always as identity primary key,
  sessao text, pagina text, criado timestamptz default now());

alter table produtos enable row level security;
alter table config enable row level security;
alter table visitas enable row level security;

create policy "site le produtos ativos" on produtos for select using (ativo or auth.role()='authenticated');
create policy "dono gerencia produtos" on produtos for all to authenticated using (true) with check (true);
create policy "site le config" on config for select using (true);
create policy "dono altera config" on config for all to authenticated using (true) with check (true);
create policy "site registra visita" on visitas for insert to anon, authenticated with check (true);
create policy "dono ve visitas" on visitas for select to authenticated using (true);

insert into storage.buckets(id,name,public) values('produtos','produtos',true) on conflict do nothing;
create policy "fotos publicas" on storage.objects for select using (bucket_id='produtos');
create policy "dono envia fotos" on storage.objects for insert to authenticated with check (bucket_id='produtos');
create policy "dono apaga fotos" on storage.objects for delete to authenticated using (bucket_id='produtos');
