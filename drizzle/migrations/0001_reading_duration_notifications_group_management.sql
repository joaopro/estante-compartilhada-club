ALTER TABLE public.books
ADD COLUMN IF NOT EXISTS reading_duration text;

ALTER TABLE public.books
ADD CONSTRAINT books_reading_duration_check
CHECK (reading_duration IS NULL OR reading_duration IN (
  'under_day',
  '1_3_days',
  '4_7_days',
  '1_2_weeks',
  '3_4_weeks',
  'over_month'
));

alter table public.profiles
  add column if not exists avatar_url text;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('loan_requested','loan_approved','loan_rejected','loan_returned')),
  loan_id uuid references public.loans(id) on delete cascade,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx
  on public.notifications(user_id, created_at desc);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;

create policy "Users read own notifications"
on public.notifications for select to authenticated
using (user_id = auth.uid());

create policy "Users mark own notifications read"
on public.notifications for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create or replace function public.notify_loan_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
  actor uuid;
  notification_type text;
  notification_message text;
begin
  if tg_op = 'INSERT' then
    recipient := new.owner_id;
    actor := new.borrower_id;
    notification_type := 'loan_requested';
    notification_message := 'Você recebeu um novo pedido de empréstimo.';
  elsif new.status is distinct from old.status then
    if new.status in ('approved','accepted') then
      recipient := new.borrower_id;
      actor := new.owner_id;
      notification_type := 'loan_approved';
      notification_message := 'Seu pedido de empréstimo foi aprovado.';
    elsif new.status in ('rejected','declined') then
      recipient := new.borrower_id;
      actor := new.owner_id;
      notification_type := 'loan_rejected';
      notification_message := 'Seu pedido de empréstimo não foi aprovado.';
    elsif new.status in ('returned','completed') then
      recipient := new.owner_id;
      actor := new.borrower_id;
      notification_type := 'loan_returned';
      notification_message := 'Um empréstimo foi marcado como devolvido.';
    else
      return new;
    end if;
  else
    return new;
  end if;

  insert into public.notifications(user_id, actor_id, type, loan_id, message)
  values (recipient, actor, notification_type, new.id, notification_message);

  return new;
end;
$$;

create trigger loans_notify_activity
after insert or update of status on public.loans
for each row execute function public.notify_loan_activity();

create table if not exists public.platform_admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
grant select on public.platform_admins to authenticated;
grant all on public.platform_admins to service_role;
alter table public.platform_admins enable row level security;
create policy "Users can see own platform admin status"
on public.platform_admins for select to authenticated
using (user_id = auth.uid());

create policy "Avatar images are readable"
on storage.objects for select
using (bucket_id = 'avatars');

create policy "Users upload their own avatar"
on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users update their own avatar"
on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users delete their own avatar"
on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

alter table public.groups add column if not exists avatar_url text;
alter table public.group_members add column if not exists role text not null default 'member';
alter table public.group_members add constraint group_members_role_check check (role in ('member','moderator'));

create or replace function public.can_manage_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group_id and g.created_by = auth.uid()
  ) or exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.role = 'moderator'
  );
$$;

create or replace function public.set_group_member_role(p_group_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.groups where id = p_group_id and created_by = auth.uid()) then
    raise exception 'Somente o criador pode alterar cargos.';
  end if;
  if p_role not in ('member','moderator') then
    raise exception 'Cargo inválido.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'O criador não pode alterar o próprio cargo.';
  end if;
  update public.group_members set role = p_role
  where group_id = p_group_id and user_id = p_user_id;
  if not found then raise exception 'Membro não encontrado.'; end if;
end;
$$;

create or replace function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_group(p_group_id) then
    raise exception 'Você não tem permissão para remover membros.';
  end if;
  if exists (select 1 from public.groups where id = p_group_id and created_by = p_user_id) then
    raise exception 'O criador não pode ser removido.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Use a opção sair do grupo.';
  end if;
  delete from public.group_members where group_id = p_group_id and user_id = p_user_id;
end;
$$;

create policy "Group avatars are readable" on storage.objects for select
using (bucket_id = 'group-avatars');

create policy "Group managers upload group avatars" on storage.objects for insert to authenticated
with check (
  bucket_id = 'group-avatars'
  and public.can_manage_group(((storage.foldername(name))[1])::uuid)
);

create policy "Group managers update group avatars" on storage.objects for update to authenticated
using (
  bucket_id = 'group-avatars'
  and public.can_manage_group(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'group-avatars'
  and public.can_manage_group(((storage.foldername(name))[1])::uuid)
);

create policy "Group managers delete group avatars" on storage.objects for delete to authenticated
using (
  bucket_id = 'group-avatars'
  and public.can_manage_group(((storage.foldername(name))[1])::uuid)
);

revoke all on function public.can_manage_group(uuid) from public, anon;
revoke all on function public.set_group_member_role(uuid, uuid, text) from public, anon;
revoke all on function public.remove_group_member(uuid, uuid) from public, anon;
grant execute on function public.can_manage_group(uuid) to authenticated;
grant execute on function public.set_group_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;

create or replace function public.set_group_avatar(p_group_id uuid, p_avatar_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_group(p_group_id) then
    raise exception 'Você não tem permissão para alterar a imagem deste grupo.';
  end if;
  update public.groups set avatar_url = p_avatar_url where id = p_group_id;
  if not found then raise exception 'Grupo não encontrado.'; end if;
end;
$$;

revoke all on function public.set_group_avatar(uuid, text) from public, anon;
grant execute on function public.set_group_avatar(uuid, text) to authenticated;