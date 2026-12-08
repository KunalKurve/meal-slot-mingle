CREATE TABLE public.mess_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 outlet_id uuid NOT NULL REFERENCES public.outlets(id),
 name text NOT NULL,
 phone text NOT NULL DEFAULT '',
 monthly_fee integer NOT NULL DEFAULT 4800 CHECK (monthly_fee >= 0),
 due_day integer NOT NULL DEFAULT 1 CHECK (due_day BETWEEN 1 AND 28),
 active boolean NOT NULL DEFAULT true,
 note text NOT NULL DEFAULT '',
 created_by uuid DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.member_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 outlet_id uuid NOT NULL REFERENCES public.outlets(id),
 member_id uuid NOT NULL REFERENCES public.mess_members(id) ON DELETE CASCADE,
 month text NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
 amount integer NOT NULL CHECK (amount > 0),
 method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','upi')),
 paid_on date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
 created_by uuid DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (member_id, month)
);
CREATE TABLE public.ledger_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 outlet_id uuid NOT NULL REFERENCES public.outlets(id),
 entry_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
 direction text NOT NULL CHECK (direction IN ('in','out')),
 category text NOT NULL,
 amount integer NOT NULL CHECK (amount > 0),
 method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','upi')),
 note text NOT NULL DEFAULT '',
 created_by uuid DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mess_members, public.member_payments, public.ledger_entries TO authenticated;
GRANT ALL ON public.mess_members, public.member_payments, public.ledger_entries TO service_role;
ALTER TABLE public.mess_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Outlet staff manage members" ON public.mess_members FOR ALL TO authenticated USING (public.has_outlet_role(outlet_id)) WITH CHECK (public.has_outlet_role(outlet_id));
CREATE POLICY "Outlet staff manage member payments" ON public.member_payments FOR ALL TO authenticated USING (public.has_outlet_role(outlet_id)) WITH CHECK (public.has_outlet_role(outlet_id) AND EXISTS (SELECT 1 FROM public.mess_members m WHERE m.id = member_id AND m.outlet_id = member_payments.outlet_id));
CREATE POLICY "Outlet staff manage ledger" ON public.ledger_entries FOR ALL TO authenticated USING (public.has_outlet_role(outlet_id)) WITH CHECK (public.has_outlet_role(outlet_id));
CREATE TRIGGER mess_members_touch BEFORE UPDATE ON public.mess_members FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();