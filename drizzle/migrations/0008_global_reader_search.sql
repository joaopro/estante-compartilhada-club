create or replace function public.search_library(p_term text)
returns table(kind text, id uuid, title text, subtitle text, group_id uuid)
language sql stable security invoker set search_path = ''
as $$
with mine as (
 select gm.group_id from public.group_members gm where gm.user_id = (select auth.uid())
), peers as (
 select distinct gm.user_id from public.group_members gm where gm.group_id in (select mine.group_id from mine)
), needle as (select lower(left(btrim(p_term),100)) as term)
select * from (
 (select 'book'::text, b.id, b.title, coalesce(p.display_name,'') || case when b.authors <> '' then ' · '||b.authors else '' end,
  case when b.owner_id = (select auth.uid()) then null::uuid else (select gm.group_id from public.group_members gm where gm.user_id=b.owner_id and gm.group_id in (select mine.group_id from mine) order by gm.group_id limit 1) end
  from public.books b left join public.profiles p on p.id=b.owner_id cross join needle n
  where length(n.term)>=2 and (b.owner_id=(select auth.uid()) or b.owner_id in (select user_id from peers))
  and strpos(lower(b.title||' '||b.authors||' '||b.isbn),n.term)>0 order by b.title,b.id limit 8)
 union all
 (select 'group',g.id,g.name,g.description,g.id from public.groups g cross join needle n
  where length(n.term)>=2 and g.id in (select mine.group_id from mine) and strpos(lower(g.name||' '||g.description),n.term)>0 order by g.name,g.id limit 8)
 union all
 (select 'reader',p.id,p.display_name,p.bio,(select gm.group_id from public.group_members gm where gm.user_id=p.id and gm.group_id in(select mine.group_id from mine) order by gm.group_id limit 1)
  from public.profiles p cross join needle n where length(n.term)>=2 and p.id in(select user_id from peers) and p.id<>(select auth.uid()) and strpos(lower(p.display_name),n.term)>0 order by p.display_name,p.id limit 8)
 union all
 (select 'discussion',d.id,b.title,left(d.content,120),d.group_id from public.group_book_discussions d join public.books b on b.id=d.book_id cross join needle n
  where length(n.term)>=2 and d.group_id in(select mine.group_id from mine) and strpos(lower(b.title||' '||d.content),n.term)>0 order by d.created_at desc,d.id limit 8)
) results;
$$;
revoke all on function public.search_library(text) from public, anon;
grant execute on function public.search_library(text) to authenticated;