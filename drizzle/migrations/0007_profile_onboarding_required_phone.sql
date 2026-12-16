alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists onboarded_at timestamptz;

update public.profiles set onboarded_at = now()
where onboarded_at is null and whatsapp ~ '^\+[1-9][0-9]{9,14}$';

create or replace function public.profiles_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.whatsapp is distinct from old.whatsapp then
    new.whatsapp := '+' || regexp_replace(coalesce(new.whatsapp, ''), '\D', '', 'g');
    if new.whatsapp !~ '^\+[1-9][0-9]{9,14}$' then
      raise exception 'Informe um número de telefone válido, com DDD.' using errcode = 'P0001';
    end if;
  end if;

  new.bio := btrim(coalesce(new.bio, ''));
  if length(new.bio) > 300 then
    raise exception 'A apresentação deve ter no máximo 300 caracteres.' using errcode = 'P0001';
  end if;

  if old.onboarded_at is not null then
    new.onboarded_at := old.onboarded_at;
  elsif new.onboarded_at is not null then
    if length(btrim(coalesce(new.display_name, ''))) = 0 then
      raise exception 'Informe o seu nome.' using errcode = 'P0001';
    end if;
    if new.whatsapp is null or new.whatsapp !~ '^\+[1-9][0-9]{9,14}$' then
      raise exception 'Informe um número de telefone válido, com DDD.' using errcode = 'P0001';
    end if;
    new.onboarded_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_before_update on public.profiles;
create trigger profiles_before_update before update on public.profiles
for each row execute function public.profiles_before_update();