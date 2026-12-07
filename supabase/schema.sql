-- انسخ هذا كله والصقه في Supabase → SQL Editor ثم اضغط Run (مرة وحدة فقط)

create table if not exists public.candidates (
  id           bigint generated always as identity primary key,
  name         text not null,
  role         text not null check (role in ('خبير', 'موهوب', 'ممارس')),
  organization text not null default 'مستقل',
  bio          text not null default '',
  phone        text not null,
  created_at   timestamptz not null default now()
);

-- حماية: يمنع أي أحد من قراءة البيانات من خارج السيرفر
-- (السيرفر يستخدم service_role key اللي يتجاوز هذي الحماية)
alter table public.candidates enable row level security;
