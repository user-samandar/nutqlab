-- NutqLab schema, first version. Not yet applied to any database.
-- Principle: a student can read and write only her own rows; authored
-- content is readable by everyone signed in; research views are anonymised.

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null,                 -- no real name required
  ui_lang text not null default 'uz' check (ui_lang in ('uz','ru')),
  corpus_consent boolean not null default false,  -- may her texts enter the anonymised corpus
  consent_at timestamptz,
  created_at timestamptz not null default now()
);

create table categories (               -- the author's taxonomy
  id text primary key,
  position int not null,
  name_uz text not null,
  name_ru text not null,
  scope_note text,                        -- what belongs here and what does not
  explanation_uz text not null,           -- written by the author, shown after a fix
  hint1_uz text not null,
  hint2_uz text not null
);

create table cards (                    -- "Xato anatomiyasi"
  id uuid primary key default gen_random_uuid(),
  category_id text not null references categories,
  level text check (level in ('A1','A2','B1')),
  wrong text not null,
  wrong_part text not null,
  correct text not null,
  contrast_uz text,
  rule_uz text
);

create table exercises (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references categories,
  kind text not null check (kind in ('choice','gap','rewrite')),
  prompt text not null,
  options jsonb,
  answer text not null
);

create table texts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  body text not null check (char_length(body) <= 4000),
  word_count int not null,
  purpose text not null default 'practice' check (purpose in ('placement','practice','pre','post')),
  created_at timestamptz not null default now()
);

create table errors (
  id uuid primary key default gen_random_uuid(),
  text_id uuid not null references texts on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  category_id text not null references categories,
  span_start int not null,
  span_end int not null,
  fragment text not null,
  correction text not null,
  status text not null default 'open' check (status in ('open','self_fixed','revealed')),
  hints_used int not null default 0,
  flagged_wrong boolean not null default false   -- "this feedback is wrong" button
);

create table attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  exercise_id uuid not null references exercises,
  given text not null,
  correct boolean not null,
  created_at timestamptz not null default now()
);

alter table profiles  enable row level security;
alter table texts     enable row level security;
alter table errors    enable row level security;
alter table attempts  enable row level security;
alter table categories enable row level security;
alter table cards      enable row level security;
alter table exercises  enable row level security;

create policy own_profile  on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy own_texts    on texts    for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_errors   on errors   for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_attempts on attempts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy read_categories on categories for select using (auth.role() = 'authenticated');
create policy read_cards      on cards      for select using (auth.role() = 'authenticated');
create policy read_exercises  on exercises  for select using (auth.role() = 'authenticated');

-- Research page: counts only, only from students who consented, never text.
create view research_error_counts as
  select e.category_id, count(*) as errors, count(distinct e.user_id) as students
  from errors e join profiles p on p.id = e.user_id
  where p.corpus_consent and not e.flagged_wrong
  group by e.category_id
  having count(distinct e.user_id) >= 5;   -- no figure that could point to one person
