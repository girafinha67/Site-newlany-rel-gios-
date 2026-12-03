-- Roda uma vez no Supabase (SQL Editor): fotos extras da página do produto
alter table produtos add column if not exists fotos text[] not null default '{}';
