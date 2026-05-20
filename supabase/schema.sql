create table if not exists public.availability (
  date date not null,
  friend text not null check (friend in ('gallo', 'rusi', 'juan', 'josilo')),
  status text not null check (status in ('yes', 'no', 'maybe')),
  comment text default '',
  updated_at timestamptz not null default now(),
  primary key (date, friend)
);

alter table public.availability enable row level security;

create policy "Public read availability"
on public.availability
for select
using (true);

create policy "Public upsert availability"
on public.availability
for insert
with check (true);

create policy "Public update availability"
on public.availability
for update
using (true)
with check (true);

do $$
begin
  alter publication supabase_realtime add table public.availability;
exception
  when duplicate_object then null;
end $$;
