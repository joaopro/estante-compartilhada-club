-- Columns the app writes on books that were missing grants / definitions
alter table public.books add column if not exists category text;
grant insert (reading_duration, category) on public.books to authenticated;
grant update (reading_duration, category) on public.books to authenticated;
grant update (avatar_url, whatsapp) on public.profiles to authenticated;

-- Helper: groups the current user belongs to (creator or member)
create or replace function public.user_accessible_group_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from public.groups where created_by = auth.uid()
  union
  select group_id from public.group_members where user_id = auth.uid();
$$;
revoke execute on function public.user_accessible_group_ids() from public, anon;
grant execute on function public.user_accessible_group_ids() to authenticated, service_role;

-- Reader library
create table if not exists public.reader_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid references public.books(id) on delete cascade,
  title text not null,
  authors text not null default '',
  cover_url text,
  category text,
  status text not null default 'not_started'
    check (status in ('not_started','wishlist','reading','completed','paused')),
  personal_collection text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reader_library_book_title_check check (length(trim(title)) > 0)
);
create unique index if not exists reader_library_user_book_unique on public.reader_library(user_id, book_id);
create index if not exists reader_library_user_status_idx on public.reader_library(user_id, status, updated_at desc);
create index if not exists reader_library_book_idx on public.reader_library(book_id);
grant select, insert, update, delete on public.reader_library to authenticated;
grant all on public.reader_library to service_role;
alter table public.reader_library enable row level security;
create policy "Readers manage their own reading library"
  on public.reader_library for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.set_reader_library_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger reader_library_updated_at before update on public.reader_library
for each row execute function public.set_reader_library_updated_at();

create table if not exists public.wisdom_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  central_idea text not null default '',
  teachings text not null default '',
  questions text not null default '',
  personal_response text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, book_id)
);
create index if not exists wisdom_entries_book_idx on public.wisdom_entries(book_id);
grant select, insert, update, delete on public.wisdom_entries to authenticated;
grant all on public.wisdom_entries to service_role;
alter table public.wisdom_entries enable row level security;
create policy "Readers manage their own wisdom entries"
  on public.wisdom_entries for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create trigger wisdom_entries_updated_at before update on public.wisdom_entries
for each row execute function public.set_reader_library_updated_at();

-- Group formation materials
create table if not exists public.group_formation_materials (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  description text not null default '',
  material_type text not null check (material_type in ('text','link','file')),
  content text,
  external_url text,
  file_path text,
  file_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint group_formation_materials_payload_check check (
    (material_type = 'text' and content is not null and length(trim(content)) > 0 and external_url is null and file_path is null)
    or (material_type = 'link' and external_url is not null and file_path is null)
    or (material_type = 'file' and file_path is not null and file_name is not null)
  )
);
create index if not exists group_formation_materials_group_idx on public.group_formation_materials(group_id, created_at desc);
create index if not exists group_formation_materials_created_by_idx on public.group_formation_materials(created_by);
grant select, insert, update, delete on public.group_formation_materials to authenticated;
grant all on public.group_formation_materials to service_role;
alter table public.group_formation_materials enable row level security;
create policy "Group members read formation materials"
  on public.group_formation_materials for select to authenticated
  using (group_id in (select public.user_accessible_group_ids()));
create policy "Group managers add formation materials"
  on public.group_formation_materials for insert to authenticated
  with check (created_by = (select auth.uid()) and public.can_manage_group(group_id));
create policy "Group managers update formation materials"
  on public.group_formation_materials for update to authenticated
  using (public.can_manage_group(group_id))
  with check (created_by = (select auth.uid()) and public.can_manage_group(group_id));
create policy "Group managers delete formation materials"
  on public.group_formation_materials for delete to authenticated
  using (public.can_manage_group(group_id));

create policy "Group members read formation files" on storage.objects for select to authenticated
using (
  bucket_id = 'group-formation'
  and ((storage.foldername(name))[1])::uuid in (select public.user_accessible_group_ids())
);
create policy "Group managers upload formation files" on storage.objects for insert to authenticated
with check (bucket_id = 'group-formation' and public.can_manage_group(((storage.foldername(name))[1])::uuid));
create policy "Group managers update formation files" on storage.objects for update to authenticated
using (bucket_id = 'group-formation' and public.can_manage_group(((storage.foldername(name))[1])::uuid))
with check (bucket_id = 'group-formation' and public.can_manage_group(((storage.foldername(name))[1])::uuid));
create policy "Group managers delete formation files" on storage.objects for delete to authenticated
using (bucket_id = 'group-formation' and public.can_manage_group(((storage.foldername(name))[1])::uuid));

-- Book discussions
create table if not exists public.group_book_discussions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.group_book_discussions(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 3000),
  created_at timestamptz not null default now()
);
create index if not exists group_book_discussions_book_created_idx on public.group_book_discussions(group_id, book_id, created_at desc);
create index if not exists group_book_discussions_parent_idx on public.group_book_discussions(group_id, book_id, parent_id, created_at);
create index if not exists group_book_discussions_book_idx on public.group_book_discussions(book_id);
create index if not exists group_book_discussions_user_idx on public.group_book_discussions(user_id);
create index if not exists group_book_discussions_parent_id_idx on public.group_book_discussions(parent_id);
grant select, insert, delete on public.group_book_discussions to authenticated;
grant all on public.group_book_discussions to service_role;
alter table public.group_book_discussions enable row level security;
create policy "Group members read book discussions" on public.group_book_discussions for select to authenticated
using (group_id in (select public.user_accessible_group_ids()));
create policy "Group members post book discussions" on public.group_book_discussions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and group_id in (select public.user_accessible_group_ids())
  and exists (
    select 1 from public.books b
    where b.id = group_book_discussions.book_id and (
      exists (select 1 from public.groups g where g.id = group_book_discussions.group_id and g.created_by = b.owner_id)
      or exists (select 1 from public.group_members gm where gm.group_id = group_book_discussions.group_id and gm.user_id = b.owner_id)
    )
  )
);
create policy "Authors and managers delete book discussions" on public.group_book_discussions for delete to authenticated
using (user_id = (select auth.uid()) or public.can_manage_group(group_id));

create or replace function public.validate_group_discussion_parent()
returns trigger language plpgsql security definer set search_path = '' as $$
declare parent_group uuid; parent_book uuid; parent_parent uuid;
begin
  if new.parent_id is null then return new; end if;
  select d.group_id, d.book_id, d.parent_id
    into parent_group, parent_book, parent_parent
  from public.group_book_discussions d where d.id = new.parent_id;
  if parent_group is null or parent_group <> new.group_id
     or parent_book <> new.book_id or parent_parent is not null then
    raise exception 'A resposta deve pertencer a um comentário do mesmo livro e grupo.';
  end if;
  return new;
end;
$$;
create trigger validate_group_discussion_parent_before_insert
before insert on public.group_book_discussions
for each row execute function public.validate_group_discussion_parent();

-- Shared reading lists
create table if not exists public.group_reading_lists (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 180),
  description text not null default '',
  book_titles text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists group_reading_lists_group_created_idx on public.group_reading_lists(group_id, created_at desc);
create index if not exists group_reading_lists_created_by_idx on public.group_reading_lists(created_by);
grant select, insert, update, delete on public.group_reading_lists to authenticated;
grant all on public.group_reading_lists to service_role;
alter table public.group_reading_lists enable row level security;
create policy "Group members read shared reading lists" on public.group_reading_lists for select to authenticated
using (group_id in (select public.user_accessible_group_ids()));
create policy "Managers create shared reading lists" on public.group_reading_lists for insert to authenticated
with check (created_by = (select auth.uid()) and public.can_manage_group(group_id));
create policy "Managers update shared reading lists" on public.group_reading_lists for update to authenticated
using (public.can_manage_group(group_id)) with check (created_by = (select auth.uid()) and public.can_manage_group(group_id));
create policy "Managers delete shared reading lists" on public.group_reading_lists for delete to authenticated
using (public.can_manage_group(group_id));

create table if not exists public.group_reading_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.group_reading_lists(id) on delete cascade,
  book_id uuid references public.books(id) on delete set null,
  title_snapshot text not null check (length(trim(title_snapshot)) between 1 and 300),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists group_reading_list_items_order_idx on public.group_reading_list_items(list_id, sort_order, created_at);
create index if not exists group_reading_list_items_book_idx on public.group_reading_list_items(book_id);
grant select, insert, update, delete on public.group_reading_list_items to authenticated;
grant all on public.group_reading_list_items to service_role;
alter table public.group_reading_list_items enable row level security;
create policy "Members read shared list items" on public.group_reading_list_items for select to authenticated using (
  exists (select 1 from public.group_reading_lists l where l.id = group_reading_list_items.list_id
    and l.group_id in (select public.user_accessible_group_ids()))
);
create policy "Managers insert shared list items" on public.group_reading_list_items for insert to authenticated with check (
  exists (select 1 from public.group_reading_lists l where l.id = group_reading_list_items.list_id and public.can_manage_group(l.group_id))
);
create policy "Managers update shared list items" on public.group_reading_list_items for update to authenticated using (
  exists (select 1 from public.group_reading_lists l where l.id = group_reading_list_items.list_id and public.can_manage_group(l.group_id))
) with check (
  exists (select 1 from public.group_reading_lists l where l.id = group_reading_list_items.list_id and public.can_manage_group(l.group_id))
);
create policy "Managers delete shared list items" on public.group_reading_list_items for delete to authenticated using (
  exists (select 1 from public.group_reading_lists l where l.id = group_reading_list_items.list_id and public.can_manage_group(l.group_id))
);

create table if not exists public.group_reading_progress (
  id uuid primary key default gen_random_uuid(),
  list_item_id uuid not null references public.group_reading_list_items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started','reading','completed')),
  updated_at timestamptz not null default now(),
  unique(list_item_id, user_id)
);
create index if not exists group_reading_progress_user_idx on public.group_reading_progress(user_id);
grant select, insert, update, delete on public.group_reading_progress to authenticated;
grant all on public.group_reading_progress to service_role;
alter table public.group_reading_progress enable row level security;
create policy "Members manage own shared reading progress" on public.group_reading_progress
for all to authenticated using (
  user_id = (select auth.uid()) and exists (
    select 1 from public.group_reading_list_items i
    join public.group_reading_lists l on l.id = i.list_id
    where i.id = group_reading_progress.list_item_id and l.group_id in (select public.user_accessible_group_ids())
  )
) with check (
  user_id = (select auth.uid()) and exists (
    select 1 from public.group_reading_list_items i
    join public.group_reading_lists l on l.id = i.list_id
    where i.id = group_reading_progress.list_item_id and l.group_id in (select public.user_accessible_group_ids())
  )
);

-- Book reviews inside a group
create table if not exists public.book_reviews (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null check (length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (book_id, group_id, reviewer_id)
);
create index if not exists book_reviews_group_book_idx on public.book_reviews(group_id, book_id, created_at desc);
create index if not exists book_reviews_book_idx on public.book_reviews(book_id);
create index if not exists book_reviews_reviewer_idx on public.book_reviews(reviewer_id);
grant select, insert, update, delete on public.book_reviews to authenticated;
grant all on public.book_reviews to service_role;
alter table public.book_reviews enable row level security;
create policy "Group members read reviews" on public.book_reviews for select to authenticated
using (group_id in (select public.user_accessible_group_ids()));
create policy "Members write own reviews" on public.book_reviews for insert to authenticated
with check (reviewer_id = (select auth.uid()) and group_id in (select public.user_accessible_group_ids()));
create policy "Reviewers update own reviews" on public.book_reviews for update to authenticated
using (reviewer_id = (select auth.uid())) with check (reviewer_id = (select auth.uid()));
create policy "Reviewers and managers delete reviews" on public.book_reviews for delete to authenticated
using (reviewer_id = (select auth.uid()) or public.can_manage_group(group_id));
create trigger book_reviews_updated_at before update on public.book_reviews
for each row execute function public.set_reader_library_updated_at();

-- Loan status history
create table if not exists public.loan_status_history (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id) on delete cascade,
  changed_by uuid references public.profiles(id) on delete set null,
  old_status text,
  new_status text not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists loan_status_history_loan_created_idx on public.loan_status_history(loan_id, created_at desc);
create index if not exists loan_status_history_changed_by_idx on public.loan_status_history(changed_by);
grant select on public.loan_status_history to authenticated;
grant all on public.loan_status_history to service_role;
alter table public.loan_status_history enable row level security;
create policy "Loan participants read status history" on public.loan_status_history
for select to authenticated using (
  exists (select 1 from public.loans l where l.id = loan_status_history.loan_id and (l.owner_id = (select auth.uid()) or l.borrower_id = (select auth.uid())))
);

create or replace function public.record_loan_status_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.loan_status_history(loan_id, changed_by, old_status, new_status, note, created_at)
    values (new.id, new.borrower_id, null, new.status, 'Solicitação criada', coalesce(new.requested_at, now()));
  elsif new.status is distinct from old.status then
    insert into public.loan_status_history(loan_id, changed_by, old_status, new_status, note)
    values (new.id, auth.uid(), old.status, new.status, null);
  end if;
  return new;
end;
$$;
create trigger loans_status_history_after_insert after insert on public.loans
for each row execute function public.record_loan_status_change();
create trigger loans_status_history_after_update after update of status on public.loans
for each row execute function public.record_loan_status_change();

-- Indexes for earlier foreign keys
create index if not exists loan_due_reminders_user_idx on public.loan_due_reminders(user_id);
create index if not exists loan_extension_requests_borrower_idx on public.loan_extension_requests(borrower_id);
create index if not exists loan_extension_requests_owner_idx on public.loan_extension_requests(owner_id);