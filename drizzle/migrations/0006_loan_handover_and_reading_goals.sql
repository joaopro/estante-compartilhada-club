ALTER TABLE public.loans ADD COLUMN received_at timestamptz;
COMMENT ON COLUMN public.loans.received_at IS 'When the borrower confirmed having the book in hand; the due date starts counting from here.';

DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO c FROM pg_constraint
  WHERE conrelid = 'public.notifications'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%loan_requested%';
  IF c IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.notifications DROP CONSTRAINT %I', c);
  END IF;
END $$;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN ('loan_requested','loan_approved','loan_rejected','loan_returned','loan_received','loan_cancelled',
           'extension_request','extension_decision','loan_due')
);

CREATE OR REPLACE FUNCTION public.loans_before_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_status text := NEW.status;
  v_days integer := NEW.days;
  v_due date := NEW.due_date;
  v_confirming boolean := NEW.received_at IS NOT NULL AND OLD.received_at IS NULL;
BEGIN
  -- Callers may only ask for a status change or a receipt confirmation; every other column is decided here.
  NEW := OLD;

  IF v_status = OLD.status THEN
    IF OLD.status = 'approved' AND v_confirming THEN
      IF v_uid IS DISTINCT FROM OLD.borrower_id THEN
        RAISE EXCEPTION 'Só quem pediu o livro pode confirmar o recebimento.' USING ERRCODE = 'P0001';
      END IF;
      NEW.received_at := now();
      NEW.due_date := current_date + OLD.days;
      INSERT INTO public.loan_status_history(loan_id, changed_by, old_status, new_status, note)
      VALUES (OLD.id, v_uid, 'approved', 'approved', 'Recebimento confirmado — o prazo começou a contar');
      INSERT INTO public.notifications(user_id, actor_id, type, loan_id, message)
      VALUES (OLD.owner_id, v_uid, 'loan_received', OLD.id,
        'O leitor confirmou que recebeu “' || coalesce((SELECT title FROM public.books WHERE id = OLD.book_id), 'o livro') ||
        '”. O prazo de devolução começou a contar.');
    ELSIF coalesce(current_setting('app.loan_extension', true), '') = '1' THEN
      NEW.days := v_days;
      NEW.due_date := v_due;
    END IF;
    RETURN NEW;
  END IF;

  NEW.status := v_status;

  IF OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    IF v_uid IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Só o dono do livro pode responder a este pedido.' USING ERRCODE = 'P0001';
    END IF;
    NEW.decided_at := now();
    IF NEW.status = 'approved' THEN
      IF (SELECT is_lent FROM public.books WHERE id = OLD.book_id) THEN
        RAISE EXCEPTION 'Este livro já está emprestado.' USING ERRCODE = 'P0001';
      END IF;
      -- The clock starts only when the borrower confirms receipt.
      NEW.due_date := NULL;
      NEW.received_at := NULL;
      UPDATE public.books SET is_lent = true WHERE id = OLD.book_id;
    END IF;
  ELSIF OLD.status = 'pending' AND NEW.status = 'cancelled' THEN
    IF v_uid IS DISTINCT FROM OLD.borrower_id THEN
      RAISE EXCEPTION 'Só quem fez o pedido pode cancelar.' USING ERRCODE = 'P0001';
    END IF;
    NEW.decided_at := now();
  ELSIF OLD.status = 'approved' AND NEW.status = 'cancelled' THEN
    IF v_uid IS DISTINCT FROM OLD.owner_id AND v_uid IS DISTINCT FROM OLD.borrower_id THEN
      RAISE EXCEPTION 'Só quem participa do empréstimo pode cancelar.' USING ERRCODE = 'P0001';
    END IF;
    IF OLD.received_at IS NOT NULL THEN
      RAISE EXCEPTION 'O livro já foi entregue. Registre a devolução em vez de cancelar.' USING ERRCODE = 'P0001';
    END IF;
    UPDATE public.books SET is_lent = false WHERE id = OLD.book_id;
  ELSIF OLD.status = 'approved' AND NEW.status = 'returned' THEN
    IF v_uid IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Só o dono do livro pode confirmar a devolução.' USING ERRCODE = 'P0001';
    END IF;
    IF OLD.received_at IS NULL THEN
      RAISE EXCEPTION 'Quem pediu ainda não confirmou o recebimento. Se o livro não foi entregue, cancele o empréstimo.' USING ERRCODE = 'P0001';
    END IF;
    NEW.returned_at := now();
    UPDATE public.books SET is_lent = false WHERE id = OLD.book_id;
  ELSE
    RAISE EXCEPTION 'Esta mudança de situação não é permitida.' USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_loan_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    if new.status = 'approved' then
      recipient := new.borrower_id;
      actor := new.owner_id;
      notification_type := 'loan_approved';
      notification_message := 'Seu pedido de empréstimo foi aprovado. Combine a entrega e confirme quando receber o livro.';
    elsif new.status = 'rejected' then
      recipient := new.borrower_id;
      actor := new.owner_id;
      notification_type := 'loan_rejected';
      notification_message := 'Seu pedido de empréstimo não foi aprovado.';
    elsif new.status = 'returned' then
      recipient := new.borrower_id;
      actor := new.owner_id;
      notification_type := 'loan_returned';
      notification_message := 'Um empréstimo foi marcado como devolvido.';
    elsif new.status = 'cancelled' and old.status = 'approved' then
      actor := auth.uid();
      recipient := case when actor = new.owner_id then new.borrower_id else new.owner_id end;
      notification_type := 'loan_cancelled';
      notification_message := 'Um empréstimo aprovado foi cancelado antes da entrega.';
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
$function$;

CREATE OR REPLACE FUNCTION public.request_loan_extension(p_loan_id uuid, p_days integer, p_message text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare l public.loans%rowtype; request_id uuid;
begin
  if auth.uid() is null or p_days < 1 or p_days > 30 then
    raise exception 'Peça de 1 a 30 dias a mais.' using errcode = 'P0001';
  end if;
  select * into l from public.loans where id=p_loan_id for update;
  if not found or l.borrower_id <> auth.uid() or l.status <> 'approved' then
    raise exception 'Somente quem está com o livro pode pedir prorrogação de empréstimo ativo.' using errcode = 'P0001';
  end if;
  if l.received_at is null then
    raise exception 'Confirme o recebimento do livro antes de pedir mais tempo.' using errcode = 'P0001';
  end if;
  if exists(select 1 from public.loan_extension_requests r where r.loan_id=p_loan_id and r.status='pending') then
    raise exception 'Já existe um pedido de prorrogação aguardando resposta.' using errcode = 'P0001';
  end if;
  insert into public.loan_extension_requests(loan_id,borrower_id,owner_id,requested_days,message)
  values(p_loan_id,auth.uid(),l.owner_id,p_days,left(coalesce(p_message,''),500))
  returning id into request_id;
  insert into public.notifications(user_id,actor_id,type,loan_id,message)
  values(l.owner_id,auth.uid(),'extension_request',p_loan_id,'Um leitor pediu mais tempo para devolver "' ||
    coalesce((select title from public.books where id=l.book_id),'o livro') || '".');
  return request_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.decide_loan_extension(p_request_id uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.loan_extension_requests%rowtype; l public.loans%rowtype;
begin
  select * into r from public.loan_extension_requests where id=p_request_id for update;
  if not found or r.owner_id <> auth.uid() or r.status <> 'pending' then
    raise exception 'Pedido indisponível ou sem permissão.' using errcode = 'P0001';
  end if;
  select * into l from public.loans where id=r.loan_id for update;
  if not found or l.status <> 'approved' or l.received_at is null then
    raise exception 'Este empréstimo não está ativo.' using errcode = 'P0001';
  end if;
  if p_approve and l.days + r.requested_days > 365 then
    raise exception 'Com essa prorrogação o empréstimo passaria de 365 dias.' using errcode = 'P0001';
  end if;
  update public.loan_extension_requests set status=case when p_approve then 'approved' else 'rejected' end, decided_at=now() where id=p_request_id;
  if p_approve then
    -- The loans trigger only accepts a new deadline while this flag is set.
    perform pg_catalog.set_config('app.loan_extension', '1', true);
    update public.loans set days=days+r.requested_days,
      due_date=coalesce(due_date,current_date)+r.requested_days where id=r.loan_id;
    perform pg_catalog.set_config('app.loan_extension', '', true);
  end if;
  insert into public.notifications(user_id,actor_id,type,loan_id,message)
  values(r.borrower_id,auth.uid(),'extension_decision',r.loan_id,
    case when p_approve then 'Seu pedido de prorrogação foi aprovado.' else 'Seu pedido de prorrogação não foi aprovado.' end);
end; $function$;

CREATE OR REPLACE FUNCTION public.generate_loan_due_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare l record; n integer := 0; kind text; reminder_day date; message_text text; book_title text;
begin
  if auth.uid() is null then
    raise exception 'É necessário entrar na conta.' using errcode = 'P0001';
  end if;
  for l in
    select id, book_id, borrower_id, owner_id, due_date, received_at, decided_at from public.loans
    where status='approved' and (borrower_id=auth.uid() or owner_id=auth.uid())
  loop
    kind := null;
    if l.borrower_id = auth.uid() then
      if l.received_at is null then
        -- One nudge, two days after the approval, to confirm the handover.
        if l.decided_at is not null and l.decided_at <= now() - interval '2 days' then
          kind := 'confirm_receipt';
          reminder_day := l.decided_at::date;
        end if;
      elsif l.due_date is not null and l.due_date <= current_date + 2 then
        kind := case when l.due_date < current_date then 'overdue'
          when l.due_date = current_date then 'due_today' else 'due_soon' end;
        reminder_day := current_date;
      end if;
    elsif l.received_at is not null and l.due_date is not null and l.due_date < current_date then
      -- The owner hears once when a loan of theirs becomes overdue.
      kind := 'owner_overdue';
      reminder_day := l.due_date;
    end if;
    continue when kind is null;

    insert into public.loan_due_reminders(loan_id,user_id,reminder_date,reminder_kind)
    values(l.id,auth.uid(),reminder_day,kind) on conflict do nothing;
    if found then
      book_title := coalesce((select title from public.books where id=l.book_id),'livro emprestado');
      message_text := case kind
        when 'confirm_receipt' then 'Você já recebeu “' || book_title || '”? Confirme o recebimento para o prazo começar a contar.'
        when 'overdue' then 'Um empréstimo está com a devolução atrasada: ' || book_title || '.'
        when 'due_today' then 'Um livro deve ser devolvido hoje: ' || book_title || '.'
        when 'owner_overdue' then 'A devolução de “' || book_title || '” está atrasada. Fale com quem pegou o livro.'
        else 'Faltam até dois dias para devolver: ' || book_title || '.' end;
      insert into public.notifications(user_id,type,loan_id,message)
      values(auth.uid(),'loan_due',l.id,message_text);
      n := n+1;
    end if;
  end loop;
  return n;
end; $function$;

ALTER TABLE public.reader_library ADD COLUMN finished_at date;

CREATE TABLE public.reading_goals (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  year integer NOT NULL CHECK (year BETWEEN 2000 AND 2200),
  target integer NOT NULL CHECK (target BETWEEN 1 AND 365),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, year)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reading_goals TO authenticated;
GRANT ALL ON public.reading_goals TO service_role;
ALTER TABLE public.reading_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers manage their own reading goals" ON public.reading_goals
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));