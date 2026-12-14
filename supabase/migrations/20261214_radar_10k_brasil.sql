-- Radar nacional: colunas do card, UF e índices de busca.
-- Idempotente. Cole no SQL Editor do Supabase se as colunas telefone/endereco ainda não existirem.

alter table public.lojas_globais add column if not exists nome text;
alter table public.lojas_globais add column if not exists url text;
alter table public.lojas_globais add column if not exists plataforma text;
alter table public.lojas_globais add column if not exists nicho text;
alter table public.lojas_globais add column if not exists cidade text;
alter table public.lojas_globais add column if not exists estado text not null default '';
alter table public.lojas_globais add column if not exists telefone text not null default '';
alter table public.lojas_globais add column if not exists endereco text not null default '';
alter table public.lojas_globais add column if not exists analise_ia text;
alter table public.lojas_globais add column if not exists status text not null default 'validada';
alter table public.lojas_globais add column if not exists created_at timestamptz not null default now();

create index if not exists lojas_globais_estado_cidade_nicho_idx
  on public.lojas_globais (estado, cidade, nicho);

create index if not exists lojas_globais_status_created_idx
  on public.lojas_globais (status, created_at desc);
