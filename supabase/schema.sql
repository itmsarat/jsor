-- انسخ هذا كله والصقه في Supabase → SQL Editor ثم اضغط Run
-- (آمن لو شغّلته أكثر من مرة)

-- 1) جدول الترشيحات
create table if not exists public.candidates (
  id           bigint generated always as identity primary key,
  name         text not null,
  role         text not null check (role in ('خبير', 'موهوب', 'ممارس')),
  organization text not null default 'مستقل',
  bio          text not null default '',
  phone        text not null,
  created_at   timestamptz not null default now()
);
alter table public.candidates add column if not exists email text;
alter table public.candidates enable row level security;

-- 2) إعدادات لوحة المنظمين (الرابط السري + كلمة المرور مشفّرة)
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.admin_settings (
  id            int primary key default 1 check (id = 1),
  admin_path    text not null,
  password_hash text not null
);
alter table public.admin_settings enable row level security;

create or replace function public.verify_admin_password(p_password text)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from public.admin_settings
    where id = 1 and password_hash = extensions.crypt(p_password, password_hash)
  );
$$;
revoke all on function public.verify_admin_password(text) from public, anon, authenticated;
grant execute on function public.verify_admin_password(text) to service_role;

-- 3) عيّن الرابط السري وكلمة المرور (غيّر القيمتين هنا)
insert into public.admin_settings (id, admin_path, password_hash)
values (1, 'ضع-الرابط-السري-هنا', extensions.crypt('ضع-كلمة-المرور-هنا', extensions.gen_salt('bf')))
on conflict (id) do update
  set admin_path = excluded.admin_path,
      password_hash = excluded.password_hash;

-- لتغيير كلمة المرور لاحقاً فقط:
-- update public.admin_settings set password_hash = extensions.crypt('كلمة-جديدة', extensions.gen_salt('bf')) where id = 1;
