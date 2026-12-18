import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { publicShelfSchema } from "@/lib/public-shelf";
import type { ReaderEntry } from "@/lib/reader-profile";

export type Book = Tables<"books">;
export type Group = Tables<"groups">;
export type Loan = Tables<"loans">;
export type Profile = Tables<"profiles">;

export type LoanView = Loan & {
  book: Pick<Book, "id" | "title" | "authors" | "cover_url"> | null;
  ownerName: string;
  borrowerName: string;
  ownerWhatsapp: string | null;
  borrowerWhatsapp: string | null;
};

export type ReadingEntry = Pick<Tables<"reader_library">, "id" | "book_id" | "status" | "finished_at">;

export type GroupMember = { userId: string; name: string; avatarUrl: string | null; joinedAt: string; role: string; bio: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function displayName(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : "Alguém do grupo";
}

type ProfileSummary = { name: string; avatarUrl: string | null; whatsapp: string | null; bio: string };

async function profilesFor(ids: string[]): Promise<Map<string, ProfileSummary>> {
  const profiles = new Map<string, ProfileSummary>();
  if (ids.length === 0) return profiles;
  const { data, error } = await supabase.from("profiles").select("id, display_name, avatar_url, whatsapp, bio").in("id", ids);
  if (error) throw error;
  for (const p of data) profiles.set(p.id, { name: p.display_name, avatarUrl: p.avatar_url, whatsapp: p.whatsapp, bio: p.bio });
  return profiles;
}

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const myBooksQuery = (userId: string) =>
  queryOptions({
    queryKey: ["books", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("*")
        .eq("owner_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const groupsQuery = () =>
  queryOptions({
    queryKey: ["groups"],
    queryFn: async () => {
      const [groups, members] = await Promise.all([
        supabase.from("groups").select("*").order("created_at", { ascending: true }),
        supabase.from("group_members").select("group_id"),
      ]);
      if (groups.error) throw groups.error;
      if (members.error) throw members.error;
      const counts = new Map<string, number>();
      for (const m of members.data) counts.set(m.group_id, (counts.get(m.group_id) ?? 0) + 1);
      return groups.data.map((g) => ({ ...g, memberCount: counts.get(g.id) ?? 0 }));
    },
  });

export const groupQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["group", groupId],
    queryFn: async () => {
      if (!UUID.test(groupId)) throw notFound();
      const { data: group, error } = await supabase
        .from("groups")
        .select("*")
        .eq("id", groupId)
        .maybeSingle();
      if (error) throw error;
      if (!group) throw notFound();

      const { data: memberRows, error: membersError } = await supabase
        .from("group_members")
        .select("user_id, joined_at, role")
        .eq("group_id", groupId)
        .order("joined_at", { ascending: true });
      if (membersError) throw membersError;

      const ids = memberRows.map((m) => m.user_id);
      const profiles = await profilesFor(ids);
      const members: GroupMember[] = memberRows.map((m) => ({
        userId: m.user_id,
        name: displayName(profiles.get(m.user_id)?.name),
        avatarUrl: profiles.get(m.user_id)?.avatarUrl ?? null,
        joinedAt: m.joined_at,
        role: m.role,
        bio: profiles.get(m.user_id)?.bio ?? "",
      }));

      let books: Book[] = [];
      if (ids.length > 0) {
        const res = await supabase
          .from("books")
          .select("*")
          .in("owner_id", ids)
          .order("title", { ascending: true });
        if (res.error) throw res.error;
        books = res.data;
      }

      return { group, members, books };
    },
  });

export const loansQuery = () =>
  queryOptions({
    queryKey: ["loans"],
    queryFn: async (): Promise<LoanView[]> => {
      const { data: loans, error } = await supabase
        .from("loans")
        .select("*")
        .order("requested_at", { ascending: false });
      if (error) throw error;
      if (loans.length === 0) return [];

      const bookIds = [...new Set(loans.map((l) => l.book_id))];
      const userIds = [...new Set(loans.flatMap((l) => [l.owner_id, l.borrower_id]))];
      const [booksRes, profiles] = await Promise.all([
        supabase.from("books").select("id, title, authors, cover_url").in("id", bookIds),
        profilesFor(userIds),
      ]);
      if (booksRes.error) throw booksRes.error;
      const books = new Map(booksRes.data.map((b) => [b.id, b]));

      return loans.map((l) => ({
        ...l,
        book: books.get(l.book_id) ?? null,
        ownerName: displayName(profiles.get(l.owner_id)?.name),
        borrowerName: displayName(profiles.get(l.borrower_id)?.name),
        ownerWhatsapp: profiles.get(l.owner_id)?.whatsapp ?? null,
        borrowerWhatsapp: profiles.get(l.borrower_id)?.whatsapp ?? null,
      }));
    },
  });

/** The reader's own notes on what they want to read, are reading and have read. */
export const readingEntriesQuery = (userId: string) =>
  queryOptions({
    queryKey: ["reading", userId],
    queryFn: async (): Promise<ReadingEntry[]> => {
      const { data, error } = await supabase
        .from("reader_library")
        .select("id, book_id, status, finished_at")
        .eq("user_id", userId);
      if (error) throw error;
      return data;
    },
  });

/** How many books the reader wants to read in a year, or null when no goal is set. */
export const readingGoalQuery = (userId: string, year: number) =>
  queryOptions({
    queryKey: ["reading-goal", userId, year],
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await supabase
        .from("reading_goals")
        .select("target")
        .eq("user_id", userId)
        .eq("year", year)
        .maybeSingle();
      if (error) throw error;
      return data?.target ?? null;
    },
  });

/** Everything the reader marked: used by the profile's "reading now", timeline and favourite genres. */
export const readerLibraryQuery = (userId: string) =>
  queryOptions({
    queryKey: ["reading", userId, "library"],
    queryFn: async (): Promise<ReaderEntry[]> => {
      const { data, error } = await supabase
        .from("reader_library")
        .select("id, book_id, title, authors, cover_url, category, status, finished_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const publicShelfQuery = (userId: string, page: number) => queryOptions({
  queryKey: ["public-shelf", userId, page],
  staleTime: 0,
  queryFn: async () => {
    if (!UUID.test(userId)) throw notFound();
    const { data, error } = await supabase.rpc("public_shelf", { p_user_id: userId, p_page: page });
    if (error) throw error;
    if (!data) throw notFound();
    return publicShelfSchema.parse(data);
  },
});

export const groupActivityQuery = (groupId: string, page: number) => queryOptions({
  queryKey: ["group-activity", groupId, page],
  staleTime: 0,
  queryFn: async () => {
    const { data, error } = await supabase.rpc("group_activity", { p_group_id: groupId, p_page: page });
    if (error) throw error;
    return data;
  },
});
