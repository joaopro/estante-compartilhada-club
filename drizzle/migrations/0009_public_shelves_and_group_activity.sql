CREATE TABLE public.public_shelves (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, enabled boolean NOT NULL DEFAULT false);
GRANT SELECT, INSERT, UPDATE ON public.public_shelves TO authenticated;
GRANT ALL ON public.public_shelves TO service_role;
ALTER TABLE public.public_shelves ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers view own shelf setting" ON public.public_shelves FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE POLICY "Readers create own shelf setting" ON public.public_shelves FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()));
CREATE POLICY "Readers update own shelf setting" ON public.public_shelves FOR UPDATE TO authenticated USING (user_id=(select auth.uid())) WITH CHECK (user_id=(select auth.uid()));
CREATE INDEX IF NOT EXISTS books_public_shelf_idx ON public.books(owner_id, title, id) WHERE lendable AND NOT is_lent;
CREATE OR REPLACE FUNCTION public.public_shelf(p_user_id uuid, p_page integer DEFAULT 0) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('name',p.display_name,'total',(SELECT count(*) FROM public.books b WHERE b.owner_id=p.id AND b.lendable AND NOT b.is_lent),'books',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.title,t.id) FROM (SELECT b.id,b.owner_id,b.title,b.authors,b.cover_url,b.isbn,b.category FROM public.books b WHERE b.owner_id=p.id AND b.lendable AND NOT b.is_lent ORDER BY b.title,b.id LIMIT 24 OFFSET least(greatest(coalesce(p_page,0),0),10000)*24) t),'[]'::jsonb)) FROM public.profiles p JOIN public.public_shelves s ON s.user_id=p.id AND s.enabled WHERE p.id=p_user_id AND p.onboarded_at IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.public_shelf(uuid,integer) FROM public;
GRANT EXECUTE ON FUNCTION public.public_shelf(uuid,integer) TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.group_activity(p_group_id uuid, p_page integer DEFAULT 0) RETURNS TABLE(id text,kind text,actor_name text,title text,occurred_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.group_members WHERE group_id=p_group_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Entre no grupo para ver as atividades.' USING ERRCODE='P0001'; END IF;
 RETURN QUERY SELECT e.id,e.kind,e.actor_name,e.title,e.occurred_at FROM (
 SELECT 'book-'||b.id AS id,'book'::text AS kind,p.display_name AS actor_name,b.title,b.created_at AS occurred_at FROM public.books b JOIN public.profiles p ON p.id=b.owner_id JOIN public.group_members m ON m.user_id=b.owner_id AND m.group_id=p_group_id WHERE b.lendable AND b.created_at>=m.joined_at
 UNION ALL SELECT 'progress-'||r.id,'completed',p.display_name,i.title_snapshot,r.updated_at FROM public.group_reading_progress r JOIN public.group_reading_list_items i ON i.id=r.list_item_id JOIN public.group_reading_lists l ON l.id=i.list_id JOIN public.profiles p ON p.id=r.user_id JOIN public.group_members m ON m.user_id=r.user_id AND m.group_id=p_group_id WHERE l.group_id=p_group_id AND r.status='completed' AND r.updated_at>=m.joined_at
 UNION ALL SELECT 'return-'||l.id,'returned',p.display_name,b.title,l.returned_at FROM public.loans l JOIN public.books b ON b.id=l.book_id JOIN public.profiles p ON p.id=l.owner_id JOIN public.group_members m ON m.user_id=l.owner_id AND m.group_id=p_group_id WHERE l.status='returned' AND l.returned_at>=m.joined_at AND b.lendable
 ) e ORDER BY e.occurred_at DESC,e.id DESC LIMIT 20 OFFSET least(greatest(coalesce(p_page,0),0),10000)*20;
END; $$;
REVOKE ALL ON FUNCTION public.group_activity(uuid,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.group_activity(uuid,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.visible_user_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() UNION SELECT gm.user_id FROM public.group_members gm WHERE gm.group_id IN (SELECT group_id FROM public.group_members WHERE user_id=auth.uid()) UNION SELECT l.owner_id FROM public.loans l WHERE l.borrower_id=auth.uid() UNION SELECT l.borrower_id FROM public.loans l WHERE l.owner_id=auth.uid(); $$;
CREATE OR REPLACE FUNCTION public.loans_before_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_book public.books%ROWTYPE;
BEGIN
 SELECT * INTO v_book FROM public.books WHERE id=NEW.book_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Livro não encontrado.' USING ERRCODE='P0001'; END IF;
 IF NEW.borrower_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Entre na sua conta para pedir um livro.' USING ERRCODE='P0001'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=NEW.borrower_id AND onboarded_at IS NOT NULL AND whatsapp IS NOT NULL) THEN RAISE EXCEPTION 'Complete o seu perfil antes de pedir um livro.' USING ERRCODE='P0001'; END IF;
 IF v_book.owner_id=NEW.borrower_id THEN RAISE EXCEPTION 'Este livro já é seu.' USING ERRCODE='P0001'; END IF;
 IF NOT v_book.lendable THEN RAISE EXCEPTION 'O dono não empresta este livro.' USING ERRCODE='P0001'; END IF;
 IF v_book.is_lent THEN RAISE EXCEPTION 'Este livro já está emprestado.' USING ERRCODE='P0001'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.group_members a JOIN public.group_members b ON b.group_id=a.group_id WHERE a.user_id=NEW.borrower_id AND b.user_id=v_book.owner_id) AND NOT EXISTS(SELECT 1 FROM public.public_shelves s JOIN public.profiles p ON p.id=s.user_id WHERE s.user_id=v_book.owner_id AND s.enabled AND p.onboarded_at IS NOT NULL) THEN RAISE EXCEPTION 'Você precisa estar em um grupo com o dono do livro ou acessar a vitrine pública dele.' USING ERRCODE='P0001'; END IF;
 IF EXISTS(SELECT 1 FROM public.loans WHERE book_id=NEW.book_id AND borrower_id=NEW.borrower_id AND status='pending') THEN RAISE EXCEPTION 'Você já tem um pedido pendente para este livro.' USING ERRCODE='P0001'; END IF;
 IF NEW.days IS NULL OR NEW.days<1 OR NEW.days>365 THEN RAISE EXCEPTION 'Informe um prazo de 1 a 365 dias.' USING ERRCODE='P0001'; END IF;
 IF length(btrim(coalesce(NEW.purpose,'')))=0 OR length(NEW.purpose)>500 THEN RAISE EXCEPTION 'Conte para que você quer o livro, em até 500 caracteres.' USING ERRCODE='P0001'; END IF;
 IF NEW.agreed_to_care IS NOT TRUE THEN RAISE EXCEPTION 'É preciso concordar em cuidar do livro e repor em caso de dano ou perda.' USING ERRCODE='P0001'; END IF;
 NEW.owner_id:=v_book.owner_id; NEW.status:='pending'; NEW.requested_at:=now(); NEW.decided_at:=NULL; NEW.due_date:=NULL; NEW.returned_at:=NULL; NEW.received_at:=NULL; RETURN NEW;
END; $$;