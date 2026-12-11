alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('loan_requested','loan_approved','loan_rejected','loan_returned','extension_request','extension_decision','loan_due'));

create or replace function public.platform_admin_overview_page(
  p_page integer default 1,
  p_page_size integer default 20,
  p_search text default ''
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_page integer := greatest(coalesce(p_page,1),1);
  v_size integer := least(greatest(coalesce(p_page_size,20),1),50);
  v_offset integer;
  v_q text := '%' || lower(trim(coalesce(p_search,''))) || '%';
  v_result jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'Acesso restrito a superadministradores.' using errcode = '42501';
  end if;
  v_offset := (v_page - 1) * v_size;
  select jsonb_build_object(
    'users', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('id',u.id,'email',u.email,'created_at',u.created_at,
        'display_name',coalesce(p.display_name,''),'whatsapp',p.whatsapp,'avatar_url',p.avatar_url,'books_count',(select count(*) from public.books b where b.owner_id=u.id),
        'groups_count',(select count(*) from public.group_members gm where gm.user_id=u.id),
        'is_admin',exists(select 1 from public.platform_admins pa where pa.user_id=u.id)) as x
      from auth.users u left join public.profiles p on p.id=u.id
      where v_q='%%' or lower(coalesce(p.display_name,'') || ' ' || coalesce(u.email,'')) like v_q
      order by u.created_at desc limit v_size offset v_offset
    ) page_users),'[]'::jsonb),
    'groups', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('id',g.id,'name',g.name,'description',g.description,
        'created_at',g.created_at,'created_by',g.created_by,'creator_name',coalesce(cp.display_name,'Leitor'),
        'members',coalesce((select jsonb_agg(jsonb_build_object('user_id',gm.user_id,'display_name',coalesce(mp.display_name,'Leitor'),'email',mu.email,'role',gm.role) order by gm.joined_at)
          from public.group_members gm left join public.profiles mp on mp.id=gm.user_id left join auth.users mu on mu.id=gm.user_id where gm.group_id=g.id),'[]'::jsonb),
        'members_count',(select count(*) from public.group_members gm where gm.group_id=g.id),
        'books_count',(select count(*) from public.books b where b.owner_id in (select gm.user_id from public.group_members gm where gm.group_id=g.id))) as x
      from public.groups g left join public.profiles cp on cp.id=g.created_by
      where v_q='%%' or lower(g.name || ' ' || coalesce(g.description,'') || ' ' || coalesce(cp.display_name,'')) like v_q
      order by g.created_at desc limit v_size offset v_offset
    ) page_groups),'[]'::jsonb),
    'books', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('id',b.id,'title',b.title,'authors',b.authors,'category',b.category,
        'owner_id',b.owner_id,'owner_name',coalesce(p.display_name,'Leitor'),'owner_email',u.email,
        'created_at',b.created_at,'lendable',b.lendable,'is_lent',b.is_lent) as x
      from public.books b left join public.profiles p on p.id=b.owner_id left join auth.users u on u.id=b.owner_id
      where v_q='%%' or lower(b.title || ' ' || b.authors || ' ' || coalesce(p.display_name,'') || ' ' || coalesce(u.email,'')) like v_q
      order by b.created_at desc limit v_size offset v_offset
    ) page_books),'[]'::jsonb),
    'loans', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('id',l.id,'status',l.status,'requested_at',l.requested_at,
        'book_title',coalesce(b.title,'Livro removido'),'owner_name',coalesce(op.display_name,'Leitor'),
        'borrower_name',coalesce(bp.display_name,'Leitor')) as x
      from public.loans l left join public.books b on b.id=l.book_id
      left join public.profiles op on op.id=l.owner_id left join public.profiles bp on bp.id=l.borrower_id
      where v_q='%%' or lower(coalesce(b.title,'') || ' ' || coalesce(op.display_name,'') || ' ' || coalesce(bp.display_name,'') || ' ' || l.status) like v_q
      order by l.requested_at desc limit v_size offset v_offset
    ) page_loans),'[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('id',r.id,'title',r.title,'body',r.body,'rating',r.rating,
        'group_name',coalesce(g.name,'Grupo removido'),'reviewer_name',coalesce(p.display_name,'Leitor'),
        'created_at',r.created_at) as x
      from public.book_reviews r left join public.groups g on g.id=r.group_id left join public.profiles p on p.id=r.reviewer_id
      where v_q='%%' or lower(r.title || ' ' || r.body || ' ' || coalesce(g.name,'') || ' ' || coalesce(p.display_name,'')) like v_q
      order by r.created_at desc limit v_size offset v_offset
    ) page_reviews),'[]'::jsonb),
    'notifications',(select count(*) from public.notifications),
    'totals',jsonb_build_object(
      'users',(select count(*) from auth.users u left join public.profiles p on p.id=u.id where v_q='%%' or lower(coalesce(p.display_name,'') || ' ' || coalesce(u.email,'')) like v_q),
      'groups',(select count(*) from public.groups g left join public.profiles p on p.id=g.created_by where v_q='%%' or lower(g.name || ' ' || coalesce(g.description,'') || ' ' || coalesce(p.display_name,'')) like v_q),
      'books',(select count(*) from public.books b left join public.profiles p on p.id=b.owner_id left join auth.users u on u.id=b.owner_id where v_q='%%' or lower(b.title || ' ' || b.authors || ' ' || coalesce(p.display_name,'') || ' ' || coalesce(u.email,'')) like v_q),
      'loans',(select count(*) from public.loans l left join public.books b on b.id=l.book_id left join public.profiles op on op.id=l.owner_id left join public.profiles bp on bp.id=l.borrower_id where v_q='%%' or lower(coalesce(b.title,'') || ' ' || coalesce(op.display_name,'') || ' ' || coalesce(bp.display_name,'') || ' ' || l.status) like v_q),
      'reviews',(select count(*) from public.book_reviews r left join public.groups g on g.id=r.group_id left join public.profiles p on p.id=r.reviewer_id where v_q='%%' or lower(r.title || ' ' || r.body || ' ' || coalesce(g.name,'') || ' ' || coalesce(p.display_name,'')) like v_q)
    )
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.platform_admin_overview_page(integer,integer,text) from public,anon;
grant execute on function public.platform_admin_overview_page(integer,integer,text) to authenticated;

create or replace function public.platform_admin_update_profile(
  p_user_id uuid,
  p_display_name text,
  p_whatsapp text,
  p_avatar_url text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare affected integer;
begin
  if not public.is_platform_admin() then
    raise exception 'Acesso restrito a superadministradores.' using errcode = '42501';
  end if;
  if p_user_id is null or length(trim(coalesce(p_display_name,''))) = 0 then
    raise exception 'Informe um nome válido.';
  end if;
  update public.profiles
    set display_name = left(trim(p_display_name),80),
        whatsapp = nullif(left(trim(coalesce(p_whatsapp,'')),30),''),
        avatar_url = nullif(left(trim(coalesce(p_avatar_url,'')),1000),'')
  where id = p_user_id;
  get diagnostics affected = row_count;
  if affected = 0 then raise exception 'Perfil não encontrado.'; end if;
  return jsonb_build_object('success',true,'affected',affected);
end;
$$;
revoke all on function public.platform_admin_update_profile(uuid,text,text,text) from public,anon;
grant execute on function public.platform_admin_update_profile(uuid,text,text,text) to authenticated;

create table if not exists public.platform_admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists platform_admin_audit_created_idx on public.platform_admin_audit(created_at desc);
create index if not exists platform_admin_audit_actor_idx on public.platform_admin_audit(actor_id);
grant all on public.platform_admin_audit to service_role;
alter table public.platform_admin_audit enable row level security;
revoke all on public.platform_admin_audit from anon, authenticated;

create or replace function public.audit_platform_admin_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_old jsonb;
  v_new jsonb;
  v_id text;
begin
  if not public.is_platform_admin() then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  v_id := coalesce(v_new->>'id', v_new->>'user_id', v_old->>'id', v_old->>'user_id');
  insert into public.platform_admin_audit(actor_id,action,table_name,record_id,old_data,new_data)
  values(v_actor,tg_op,tg_table_name,v_id,v_old,v_new);
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke execute on function public.audit_platform_admin_change() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['profiles','groups','books','loans','book_reviews','group_members','group_book_discussions'] loop
    execute format('drop trigger if exists platform_admin_audit_trigger on public.%I',t);
    execute format('create trigger platform_admin_audit_trigger after insert or update or delete on public.%I for each row execute function public.audit_platform_admin_change()',t);
  end loop;
end;
$$;

create or replace function public.platform_admin_global_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Acesso restrito a superadministradores.' using errcode='42501'; end if;
  return jsonb_build_object(
    'users',(select count(*) from auth.users),
    'new_users_30d',(select count(*) from auth.users where created_at >= now()-interval '30 days'),
    'books',(select count(*) from public.books),
    'books_30d',(select count(*) from public.books where created_at >= now()-interval '30 days'),
    'groups',(select count(*) from public.groups),
    'loans',(select count(*) from public.loans),
    'active_loans',(select count(*) from public.loans where status='approved'),
    'pending_loans',(select count(*) from public.loans where status='pending'),
    'reviews',(select count(*) from public.book_reviews),
    'discussions',(select count(*) from public.group_book_discussions),
    'audit_events',(select count(*) from public.platform_admin_audit),
    'avg_rating',(select round(avg(rating)::numeric,2) from public.book_reviews)
  );
end;
$$;
revoke all on function public.platform_admin_global_stats() from public,anon;
grant execute on function public.platform_admin_global_stats() to authenticated;

create or replace function public.platform_admin_recent_audit(p_limit integer default 100)
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Acesso restrito a superadministradores.' using errcode='42501'; end if;
  return query select jsonb_build_object('id',a.id,'actor_id',a.actor_id,
    'actor_name',coalesce(p.display_name,'Administrador'),'action',a.action,
    'table_name',a.table_name,'record_id',a.record_id,'created_at',a.created_at)
  from public.platform_admin_audit a left join public.profiles p on p.id=a.actor_id
  order by a.created_at desc limit least(greatest(coalesce(p_limit,100),1),250);
end;
$$;
revoke all on function public.platform_admin_recent_audit(integer) from public,anon;
grant execute on function public.platform_admin_recent_audit(integer) to authenticated;

create or replace function public.platform_admin_recent_discussions(p_limit integer default 100)
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Acesso restrito a superadministradores.' using errcode='42501'; end if;
  return query select jsonb_build_object('id',d.id,'content',d.content,'created_at',d.created_at,
    'group_id',d.group_id,'group_name',coalesce(g.name,'Grupo removido'),
    'book_title',coalesce(b.title,'Livro removido'),'author_name',coalesce(p.display_name,'Leitor'),
    'parent_id',d.parent_id)
  from public.group_book_discussions d
  left join public.groups g on g.id=d.group_id
  left join public.books b on b.id=d.book_id
  left join public.profiles p on p.id=d.user_id
  order by d.created_at desc limit least(greatest(coalesce(p_limit,100),1),250);
end;
$$;
revoke all on function public.platform_admin_recent_discussions(integer) from public,anon;
grant execute on function public.platform_admin_recent_discussions(integer) to authenticated;

create or replace function public.platform_admin_moderate_discussion(p_discussion_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Acesso restrito a superadministradores.' using errcode='42501'; end if;
  delete from public.group_book_discussions where id=p_discussion_id;
  if not found then raise exception 'Comentário não encontrado.'; end if;
end;
$$;
revoke all on function public.platform_admin_moderate_discussion(uuid) from public,anon;
grant execute on function public.platform_admin_moderate_discussion(uuid) to authenticated;

create or replace function public.platform_admin_analytics(p_days integer default 365)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_days integer := case when p_days in (30,90,365) then p_days else 3650 end;
  v_start timestamptz := now() - make_interval(days => v_days);
begin
  if not public.is_platform_admin() then
    raise exception 'Acesso restrito a superadministradores.' using errcode='42501';
  end if;
  return jsonb_build_object(
    'period_days',v_days,
    'timeline',coalesce((
      select jsonb_agg(jsonb_build_object(
        'month',to_char(m.month_start,'YYYY-MM'),
        'users',(select count(*) from auth.users u where u.created_at >= m.month_start and u.created_at < m.month_start + interval '1 month'),
        'books',(select count(*) from public.books b where b.created_at >= m.month_start and b.created_at < m.month_start + interval '1 month'),
        'loans',(select count(*) from public.loans l where l.requested_at >= m.month_start and l.requested_at < m.month_start + interval '1 month'),
        'reviews',(select count(*) from public.book_reviews r where r.created_at >= m.month_start and r.created_at < m.month_start + interval '1 month')
      ) order by m.month_start)
      from generate_series(date_trunc('month',v_start),date_trunc('month',now()),interval '1 month') m(month_start)
    ),'[]'::jsonb),
    'loan_status',coalesce((select jsonb_agg(jsonb_build_object('status',s.status,'total',s.total)) from (
      select status,count(*) total from public.loans group by status
    ) s),'[]'::jsonb),
    'book_categories',coalesce((select jsonb_agg(jsonb_build_object('category',c.category,'total',c.total) order by c.total desc) from (
      select coalesce(nullif(trim(category),''),'Sem categoria') category,count(*) total
      from public.books group by 1 order by 2 desc limit 8
    ) c),'[]'::jsonb),
    'group_activity',coalesce((select jsonb_agg(jsonb_build_object('group',g.name,'members',g.members,'books',g.books) order by g.members desc) from (
      select gr.name,
        (select count(*) from public.group_members gm where gm.group_id=gr.id) members,
        (select count(*) from public.books b where b.owner_id in (select gm.user_id from public.group_members gm where gm.group_id=gr.id)) books
      from public.groups gr order by gr.created_at desc limit 8
    ) g),'[]'::jsonb)
  );
end;
$$;
revoke all on function public.platform_admin_analytics(integer) from public,anon;
grant execute on function public.platform_admin_analytics(integer) to authenticated;

create or replace function public.set_group_description(p_group_id uuid, p_description text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_group(p_group_id) then
    raise exception 'Você não tem permissão para editar a descrição deste grupo.';
  end if;
  if length(coalesce(p_description, '')) > 500 then
    raise exception 'A descrição deve ter no máximo 500 caracteres.';
  end if;
  update public.groups
  set description = trim(coalesce(p_description, ''))
  where id = p_group_id;
  if not found then
    raise exception 'Grupo não encontrado.';
  end if;
end;
$$;
revoke all on function public.set_group_description(uuid, text) from public, anon;
grant execute on function public.set_group_description(uuid, text) to authenticated;

-- Performance: wrap auth.uid() in earlier policies
drop policy "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select to authenticated
using (user_id = (select auth.uid()));
drop policy "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read" on public.notifications for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy "Users can see own platform admin status" on public.platform_admins;
create policy "Users can see own platform admin status" on public.platform_admins for select to authenticated
using (user_id = (select auth.uid()));

notify pgrst, 'reload schema';