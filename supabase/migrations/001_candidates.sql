-- جدول الترشيحات
create table if not exists public.candidates (
  id           bigint generated always as identity primary key,
  name         text not null,
  role         text not null check (role in ('خبير', 'موهوب', 'ممارس')),
  organization text not null default 'مستقل',
  bio          text not null default '',
  phone        text not null,
  created_at   timestamptz not null default now()
);
alter table public.candidates enable row level security;
