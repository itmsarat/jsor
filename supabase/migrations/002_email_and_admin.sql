-- البريد الإلكتروني للمرشح
alter table public.candidates add column if not exists email text;

-- إعدادات لوحة المنظمين: الرابط السري + كلمة المرور مشفّرة (bcrypt)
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

create or replace function public.set_admin_password(p_password text)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update public.admin_settings
  set password_hash = extensions.crypt(p_password, extensions.gen_salt('bf'))
  where id = 1;
$$;

revoke all on function public.verify_admin_password(text) from public, anon, authenticated;
revoke all on function public.set_admin_password(text) from public, anon, authenticated;
grant execute on function public.verify_admin_password(text) to service_role;
grant execute on function public.set_admin_password(text) to service_role;
