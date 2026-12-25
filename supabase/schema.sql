-- Capiba v1.1 — esquema multi-usuário para Supabase (PostgreSQL + Auth + RLS)
-- Execute este arquivo no SQL Editor do projeto Supabase (ou via `supabase db push`).
-- Pré-requisito: Authentication → Providers → Email habilitado (email + senha).
-- Variáveis do front-end: VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (arquivo .env.local).
--
-- Modelo híbrido: o dispositivo continua sendo a fonte local (localStorage, 100% offline).
-- Ao entrar, o estado local é mesclado com o remoto e gravado de forma atômica pelas
-- funções capiba_load_state() e capiba_save_state(), que sempre usam auth.uid().
-- Nenhuma tabela é legível ou gravável por outro usuário (RLS em todas elas).

begin;

create table if not exists public.capiba_user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  versao_estado integer not null default 2 check (versao_estado between 1 and 1000),
  profile jsonb,
  companion jsonb not null default '{"xp":0,"diasConsistentes":0,"conquistas":[]}'::jsonb,
  favoritos jsonb not null default '[]'::jsonb,
  atualizado_em_cliente text,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.capiba_meals (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  tipo text not null check (tipo in ('cafe', 'almoco', 'lanche', 'jantar')),
  created_at timestamptz not null default now(),
  constraint capiba_meals_usuario_id_pkey primary key (user_id, id)
);
create index if not exists capiba_meals_usuario_data_idx on public.capiba_meals (user_id, date);

create table if not exists public.capiba_meal_items (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  meal_id text not null,
  ordem integer not null default 0,
  food_id text not null,
  nome text not null,
  categoria text not null default '',
  fonte text not null default 'Referência',
  quantidade double precision not null check (quantidade > 0),
  unidade text not null,
  quantidade_base double precision not null check (quantidade_base > 0),
  nutrients jsonb not null,
  origem text not null default 'catalogo' check (origem in ('catalogo', 'ia')),
  confianca double precision,
  editado boolean not null default false,
  constraint capiba_meal_items_usuario_id_pkey primary key (user_id, id),
  constraint capiba_meal_items_usuario_refeicao_fkey
    foreign key (user_id, meal_id) references public.capiba_meals (user_id, id) on delete cascade
);
create index if not exists capiba_meal_items_usuario_idx on public.capiba_meal_items (user_id);
create index if not exists capiba_meal_items_refeicao_idx on public.capiba_meal_items (meal_id, ordem);

create table if not exists public.capiba_measurements (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  peso_kg double precision not null check (peso_kg between 25 and 300),
  constraint capiba_measurements_usuario_id_pkey primary key (user_id, id),
  unique (user_id, date)
);
create index if not exists capiba_measurements_usuario_data_idx on public.capiba_measurements (user_id, date);

create table if not exists public.capiba_hydration (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  ml double precision not null check (ml >= 0),
  primary key (user_id, date)
);

create table if not exists public.capiba_workouts (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  tipo_id text not null,
  nome text not null,
  intensidade text not null check (intensidade in ('leve', 'moderada', 'intensa')),
  duracao_min double precision not null check (duracao_min > 0),
  distancia_km double precision,
  kcal double precision not null check (kcal >= 0),
  kcal_manual boolean not null default false,
  observacoes text,
  constraint capiba_workouts_usuario_id_pkey primary key (user_id, id)
);
create index if not exists capiba_workouts_usuario_data_idx on public.capiba_workouts (user_id, date);

create table if not exists public.capiba_corrections (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  foto_uri text,
  alimento_previsto_id text,
  alimento_correto_id text not null,
  quantidade_base double precision not null check (quantidade_base >= 0),
  confianca double precision,
  constraint capiba_corrections_usuario_id_pkey primary key (user_id, id)
);
create index if not exists capiba_corrections_usuario_idx on public.capiba_corrections (user_id, created_at);

-- Migração idempotente para bancos criados antes do modelo de chaves por usuário.
alter table public.capiba_user_settings add column if not exists atualizado_em_cliente text;

do $$
begin
  if exists (select 1 from pg_constraint where conname = 'capiba_meal_items_meal_id_fkey') then
    alter table public.capiba_meal_items drop constraint capiba_meal_items_meal_id_fkey;
  end if;
  if exists (select 1 from pg_constraint where conname = 'capiba_meal_items_pkey') then
    alter table public.capiba_meal_items drop constraint capiba_meal_items_pkey;
  end if;
  if exists (select 1 from pg_constraint where conname = 'capiba_meals_pkey') then
    alter table public.capiba_meals drop constraint capiba_meals_pkey;
  end if;
  if exists (select 1 from pg_constraint where conname = 'capiba_measurements_pkey') then
    alter table public.capiba_measurements drop constraint capiba_measurements_pkey;
  end if;
  if exists (select 1 from pg_constraint where conname = 'capiba_workouts_pkey') then
    alter table public.capiba_workouts drop constraint capiba_workouts_pkey;
  end if;
  if exists (select 1 from pg_constraint where conname = 'capiba_corrections_pkey') then
    alter table public.capiba_corrections drop constraint capiba_corrections_pkey;
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'capiba_meals_usuario_id_pkey') then
    alter table public.capiba_meals add constraint capiba_meals_usuario_id_pkey primary key (user_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'capiba_meal_items_usuario_id_pkey') then
    alter table public.capiba_meal_items add constraint capiba_meal_items_usuario_id_pkey primary key (user_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'capiba_meal_items_usuario_refeicao_fkey') then
    alter table public.capiba_meal_items add constraint capiba_meal_items_usuario_refeicao_fkey
      foreign key (user_id, meal_id) references public.capiba_meals (user_id, id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'capiba_measurements_usuario_id_pkey') then
    alter table public.capiba_measurements add constraint capiba_measurements_usuario_id_pkey primary key (user_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'capiba_workouts_usuario_id_pkey') then
    alter table public.capiba_workouts add constraint capiba_workouts_usuario_id_pkey primary key (user_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'capiba_corrections_usuario_id_pkey') then
    alter table public.capiba_corrections add constraint capiba_corrections_usuario_id_pkey primary key (user_id, id);
  end if;
end $$;

create table if not exists public.capiba_sync_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  atualizado_em timestamptz not null default now(),
  dispositivo text
);

-- Row Level Security: cada pessoa enxerga e altera somente os próprios registros.
alter table public.capiba_user_settings enable row level security;
alter table public.capiba_meals enable row level security;
alter table public.capiba_meal_items enable row level security;
alter table public.capiba_measurements enable row level security;
alter table public.capiba_hydration enable row level security;
alter table public.capiba_workouts enable row level security;
alter table public.capiba_corrections enable row level security;
alter table public.capiba_sync_state enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'capiba_user_settings', 'capiba_meals',
    'capiba_measurements', 'capiba_hydration', 'capiba_workouts',
    'capiba_corrections', 'capiba_sync_state'
  ] loop
    execute format('drop policy if exists "capiba_proprio" on public.%I', t);
    execute format(
      'create policy "capiba_proprio" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
      t
    );
  end loop;
end $$;

-- Itens só podem ser vinculados a uma refeição do próprio usuário.
drop policy if exists "capiba_item_da_propria_refeicao" on public.capiba_meal_items;
create policy "capiba_item_da_propria_refeicao" on public.capiba_meal_items
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.capiba_meals m
      where m.id = capiba_meal_items.meal_id and m.user_id = auth.uid()
    )
  );

-- Leitura do estado completo do usuário autenticado no formato AppState do app.
create or replace function public.capiba_load_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return null;
  end if;

  return (select jsonb_build_object(
    'revisaoServidor', s.atualizado_em,
    'version', coalesce(s.versao_estado, 2),
    'atualizadoEm', coalesce(s.atualizado_em_cliente, ''),
    'profile', s.profile,
    'companion', coalesce(s.companion, '{"xp":0,"diasConsistentes":0,"conquistas":[]}'::jsonb),
    'favoritos', coalesce(s.favoritos, '[]'::jsonb),
    'meals', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', m.id,
          'date', to_char(m.date, 'YYYY-MM-DD'),
          'tipo', m.tipo,
          'createdAt', m.created_at,
          'items', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'id', i.id,
                'foodId', i.food_id,
                'nome', i.nome,
                'categoria', i.categoria,
                'fonte', i.fonte,
                'quantidade', i.quantidade,
                'unidade', i.unidade,
                'quantidadeBase', i.quantidade_base,
                'nutrients', i.nutrients,
                'origem', i.origem,
                'confianca', i.confianca,
                'editado', i.editado
              ) order by i.ordem
            )
            from public.capiba_meal_items i
            where i.meal_id = m.id and i.user_id = v_uid
          ), '[]'::jsonb)
        ) order by m.date, m.created_at
      )
      from public.capiba_meals m where m.user_id = v_uid
    ), '[]'::jsonb),
    'measurements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ms.id, 'date', to_char(ms.date, 'YYYY-MM-DD'), 'peso_kg', ms.peso_kg
      ) order by ms.date)
      from public.capiba_measurements ms where ms.user_id = v_uid
    ), '[]'::jsonb),
    'hydration', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', to_char(h.date, 'YYYY-MM-DD'), 'ml', h.ml
      ) order by h.date)
      from public.capiba_hydration h where h.user_id = v_uid
    ), '[]'::jsonb),
    'workouts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id,
        'date', to_char(w.date, 'YYYY-MM-DD'),
        'tipoId', w.tipo_id,
        'nome', w.nome,
        'intensidade', w.intensidade,
        'duracaoMin', w.duracao_min,
        'distanciaKm', w.distancia_km,
        'kcal', w.kcal,
        'kcalManual', w.kcal_manual,
        'observacoes', w.observacoes
      ) order by w.date desc, w.id desc)
      from public.capiba_workouts w where w.user_id = v_uid
    ), '[]'::jsonb),
    'corrections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'createdAt', c.created_at,
        'fotoUri', c.foto_uri,
        'alimentoPrevistoId', c.alimento_previsto_id,
        'alimentoCorretoId', c.alimento_correto_id,
        'quantidadeBase', c.quantidade_base,
        'confianca', c.confianca
      ) order by c.created_at desc)
      from public.capiba_corrections c where c.user_id = v_uid
    ), '[]'::jsonb)
  )
  from public.capiba_user_settings s
  where s.user_id = v_uid);
end $$;

-- Substitui atomicamente todo o estado do usuário autenticado (modelo local-first).
-- p_base_atualizado_em permite rejeitar gravações feitas sem mesclar alterações de outro dispositivo.
drop function if exists public.capiba_save_state(jsonb);
create or replace function public.capiba_save_state(
  p_state jsonb,
  p_base_atualizado_em timestamptz default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Autenticação necessária para sincronizar.';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'Estado inválido.';
  end if;
  if octet_length(p_state::text) > 10000000 then
    raise exception 'Estado excede o limite permitido (10 MB).';
  end if;
  if (p_state->>'version') is distinct from '2'
     or not (p_state ?& array['profile','companion','meals','measurements','hydration','workouts','favoritos','corrections'])
     or jsonb_typeof(p_state->'profile') not in ('null','object')
     or jsonb_typeof(p_state->'companion') <> 'object'
     or exists (select 1 from unnest(array['meals','measurements','hydration','workouts','favoritos','corrections']) k
                where jsonb_typeof(p_state->k) <> 'array') then
    raise exception 'Estado incompleto ou incompatível.';
  end if;

  -- Serializa inclusive a primeira criação. A versão pertence ao servidor.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  if (select atualizado_em from public.capiba_user_settings where user_id = v_uid)
     is distinct from p_base_atualizado_em then
    raise exception 'CONFLITO_SINCRONIZACAO: o estado da conta mudou em outro dispositivo.';
  end if;

  delete from public.capiba_meal_items where user_id = v_uid;
  delete from public.capiba_meals where user_id = v_uid;
  delete from public.capiba_measurements where user_id = v_uid;
  delete from public.capiba_hydration where user_id = v_uid;
  delete from public.capiba_workouts where user_id = v_uid;
  delete from public.capiba_corrections where user_id = v_uid;

  insert into public.capiba_user_settings (user_id, versao_estado, profile, companion, favoritos, atualizado_em_cliente, atualizado_em)
  values (
    v_uid,
    coalesce((p_state->>'version')::integer, 2),
    nullif(p_state->'profile', 'null'::jsonb),
    coalesce(nullif(p_state->'companion', 'null'::jsonb), '{"xp":0,"diasConsistentes":0,"conquistas":[]}'::jsonb),
    coalesce(nullif(p_state->'favoritos', 'null'::jsonb), '[]'::jsonb),
    nullif(p_state->>'atualizadoEm', ''),
    clock_timestamp()
  )
  on conflict (user_id) do update set
    versao_estado = excluded.versao_estado,
    profile = excluded.profile,
    companion = excluded.companion,
    favoritos = excluded.favoritos,
    atualizado_em_cliente = coalesce(excluded.atualizado_em_cliente, public.capiba_user_settings.atualizado_em_cliente),
    atualizado_em = greatest(clock_timestamp(), public.capiba_user_settings.atualizado_em + interval '1 microsecond');

  insert into public.capiba_meals (id, user_id, date, tipo, created_at)
  select m->>'id', v_uid, (m->>'date')::date, m->>'tipo',
         coalesce((m->>'createdAt')::timestamptz, now())
  from jsonb_array_elements(coalesce(p_state->'meals', '[]'::jsonb)) m;

  insert into public.capiba_meal_items (
    id, user_id, meal_id, ordem, food_id, nome, categoria, fonte,
    quantidade, unidade, quantidade_base, nutrients, origem, confianca, editado
  )
  select
    i->>'id', v_uid, mm.m->>'id', ii.ord,
    i->>'foodId', i->>'nome', coalesce(i->>'categoria', ''), coalesce(i->>'fonte', 'Referência'),
    (i->>'quantidade')::double precision, i->>'unidade', (i->>'quantidadeBase')::double precision,
    i->'nutrients', coalesce(i->>'origem', 'catalogo'),
    (i->>'confianca')::double precision, coalesce((i->>'editado')::boolean, false)
  from jsonb_array_elements(coalesce(p_state->'meals', '[]'::jsonb)) as mm(m)
  cross join lateral jsonb_array_elements(coalesce(mm.m->'items', '[]'::jsonb)) with ordinality as ii(i, ord);

  insert into public.capiba_measurements (id, user_id, date, peso_kg)
  select ms->>'id', v_uid, (ms->>'date')::date, (ms->>'peso_kg')::double precision
  from jsonb_array_elements(coalesce(p_state->'measurements', '[]'::jsonb)) ms
  on conflict (user_id, date) do update set peso_kg = excluded.peso_kg;

  insert into public.capiba_hydration (user_id, date, ml)
  select v_uid, (h->>'date')::date, (h->>'ml')::double precision
  from jsonb_array_elements(coalesce(p_state->'hydration', '[]'::jsonb)) h
  on conflict (user_id, date) do update set ml = excluded.ml;

  insert into public.capiba_workouts (
    id, user_id, date, tipo_id, nome, intensidade, duracao_min, distancia_km,
    kcal, kcal_manual, observacoes
  )
  select
    w->>'id', v_uid, (w->>'date')::date, w->>'tipoId', w->>'nome', w->>'intensidade',
    (w->>'duracaoMin')::double precision, (w->>'distanciaKm')::double precision,
    (w->>'kcal')::double precision, coalesce((w->>'kcalManual')::boolean, false), w->>'observacoes'
  from jsonb_array_elements(coalesce(p_state->'workouts', '[]'::jsonb)) w;

  insert into public.capiba_corrections (
    id, user_id, created_at, foto_uri, alimento_previsto_id, alimento_correto_id,
    quantidade_base, confianca
  )
  select
    c->>'id', v_uid, coalesce((c->>'createdAt')::timestamptz, now()),
    c->>'fotoUri', c->>'alimentoPrevistoId', c->>'alimentoCorretoId',
    (c->>'quantidadeBase')::double precision, (c->>'confianca')::double precision
  from jsonb_array_elements(coalesce(p_state->'corrections', '[]'::jsonb)) c;

  insert into public.capiba_sync_state (user_id, atualizado_em, dispositivo)
  values (
    v_uid,
    (select atualizado_em from public.capiba_user_settings where user_id = v_uid),
    nullif(current_setting('request.headers', true)::jsonb->>'x-capiba-device', '')
  )
  on conflict (user_id) do update set
    atualizado_em = excluded.atualizado_em,
    dispositivo = excluded.dispositivo;

  return public.capiba_load_state();
end $$;

-- Toda escrita do cliente passa pela RPC com verificação da revisão.
revoke all on table public.capiba_user_settings, public.capiba_meals,
  public.capiba_meal_items, public.capiba_measurements, public.capiba_hydration,
  public.capiba_workouts, public.capiba_corrections, public.capiba_sync_state
  from public, anon, authenticated;

revoke all on function public.capiba_load_state() from public, anon;
revoke all on function public.capiba_save_state(jsonb, timestamptz) from public, anon;
grant execute on function public.capiba_load_state() to authenticated;
grant execute on function public.capiba_save_state(jsonb, timestamptz) to authenticated;

-- A tabela de correções é a única com foto opcional; mantenha o acesso restrito ao dono (RLS acima).
comment on table public.capiba_user_settings is 'Preferências, perfil e companheiro de cada usuário (AppState).';
comment on table public.capiba_meals is 'Refeições por usuário e data.';
comment on table public.capiba_meal_items is 'Itens de refeição com snapshot nutricional por 100 g / 100 ml.';
comment on table public.capiba_workouts is 'Treinos com gasto estimado por MET.';
comment on function public.capiba_save_state(jsonb, timestamptz) is 'Mescla/substitui o estado do usuário autenticado de forma atômica, com checagem de conflito otimista.';

commit;
