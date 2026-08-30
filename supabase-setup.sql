-- THARLYAN DIVULGAÇÕES — referência da configuração Supabase
-- Você já executou a criação da tabela events. Este arquivo fica como backup.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  date date not null,
  city text,
  category text not null,
  description text default '',
  services text[] default '{}',
  cover_url text default '',
  featured boolean not null default false,
  published boolean not null default true,
  media jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.events enable row level security;

drop policy if exists "Publico pode ver eventos publicados" on public.events;
drop policy if exists "Administrador pode ver tudo" on public.events;
drop policy if exists "Administrador pode criar" on public.events;
drop policy if exists "Administrador pode editar" on public.events;
drop policy if exists "Administrador pode excluir" on public.events;

create policy "Publico pode ver eventos publicados"
on public.events for select to anon
using (published = true);

create policy "Administrador pode ver tudo"
on public.events for select to authenticated
using (auth.uid() = 'b65c49af-eb14-4912-9686-2b257ef2335a'::uuid);

create policy "Administrador pode criar"
on public.events for insert to authenticated
with check (auth.uid() = 'b65c49af-eb14-4912-9686-2b257ef2335a'::uuid);

create policy "Administrador pode editar"
on public.events for update to authenticated
using (auth.uid() = 'b65c49af-eb14-4912-9686-2b257ef2335a'::uuid)
with check (auth.uid() = 'b65c49af-eb14-4912-9686-2b257ef2335a'::uuid);

create policy "Administrador pode excluir"
on public.events for delete to authenticated
using (auth.uid() = 'b65c49af-eb14-4912-9686-2b257ef2335a'::uuid);
