-- منصة الاستبيانات: البرامج، الاستبيانات، النسخ المنشورة، الإجابات

create table if not exists public.programs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null default '',
  logo_url    text,
  cover_url   text,
  -- الهوية: الألوان، الخط، نمط الترويسة
  theme       jsonb not null default '{}'::jsonb,
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.surveys (
  id                uuid primary key default gen_random_uuid(),
  program_id        uuid not null references public.programs(id) on delete restrict,
  title             text not null,
  slug              text not null unique,
  status            text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  schema            jsonb not null default '{"sections": []}'::jsonb,
  theme             jsonb not null default '{}'::jsonb,
  settings          jsonb not null default '{}'::jsonb,
  email             jsonb not null default '{}'::jsonb,
  published_version int not null default 0,
  response_seq      int not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists surveys_program_idx on public.surveys (program_id);

-- نسخة من الأسئلة عند كل نشر (الإجابات القديمة تبقى مرتبطة بنسختها)
create table if not exists public.survey_versions (
  survey_id  uuid not null references public.surveys(id) on delete cascade,
  version    int not null,
  schema     jsonb not null,
  created_at timestamptz not null default now(),
  primary key (survey_id, version)
);

create table if not exists public.responses (
  id               bigint generated always as identity primary key,
  survey_id        uuid not null references public.surveys(id) on delete cascade,
  number           int not null,
  version          int not null,
  answers          jsonb not null default '{}'::jsonb,
  respondent_email text,
  meta             jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  unique (survey_id, number)
);
create index if not exists responses_survey_created_idx on public.responses (survey_id, created_at desc);

-- حماية: لا أحد يقرأ أو يكتب إلا عن طريق الخادم
alter table public.programs        enable row level security;
alter table public.surveys         enable row level security;
alter table public.survey_versions enable row level security;
alter table public.responses       enable row level security;
