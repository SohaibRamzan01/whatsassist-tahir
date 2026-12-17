BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA IF NOT EXISTS tenant_private;
REVOKE ALL ON SCHEMA tenant_private FROM PUBLIC;

CREATE TABLE public.businesses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.memberships (
 business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 user_id uuid NOT NULL, role text NOT NULL CHECK (role IN ('owner','member')),
 PRIMARY KEY (business_id,user_id)
);
CREATE FUNCTION tenant_private.actor() RETURNS uuid LANGUAGE sql STABLE
 SET search_path = pg_catalog AS $$
 SELECT NULLIF(NULLIF(current_setting('request.jwt.claims',true),'')::jsonb->>'sub','')::uuid
$$;
CREATE FUNCTION tenant_private.has_access(tenant uuid, owner_only boolean DEFAULT false)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
 SELECT EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id=tenant
 AND m.user_id=tenant_private.actor() AND (NOT owner_only OR m.role='owner'))
$$;
REVOKE ALL ON FUNCTION tenant_private.has_access(uuid,boolean) FROM PUBLIC;
GRANT USAGE ON SCHEMA tenant_private TO PUBLIC;
GRANT EXECUTE ON FUNCTION tenant_private.has_access(uuid,boolean) TO PUBLIC;

CREATE TABLE public.channels (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 provider text NOT NULL, provider_account_id text NOT NULL, name text,
 UNIQUE(business_id,id), UNIQUE(provider,provider_account_id)
);
CREATE TABLE public.customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 name text, phone text, email text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,id)
);
CREATE TABLE public.conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 channel_id uuid NOT NULL, customer_id uuid NOT NULL, status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,id), UNIQUE(business_id,id,channel_id),
 FOREIGN KEY(business_id,channel_id) REFERENCES public.channels(business_id,id),
 FOREIGN KEY(business_id,customer_id) REFERENCES public.customers(business_id,id)
);
CREATE TABLE public.messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 conversation_id uuid NOT NULL, channel_id uuid NOT NULL, provider_message_id text,
 direction text NOT NULL CHECK(direction IN ('inbound','outbound')), body text, metadata jsonb NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,id),
 UNIQUE(business_id,channel_id,provider_message_id),
 FOREIGN KEY(business_id,conversation_id,channel_id) REFERENCES public.conversations(business_id,id,channel_id)
);
CREATE TABLE public.products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 sku text NOT NULL, name text NOT NULL, price numeric(14,2) NOT NULL CHECK(price>=0),
 currency text NOT NULL DEFAULT 'PKR', stock integer NOT NULL DEFAULT 0 CHECK(stock>=0),
 UNIQUE(business_id,id), UNIQUE(business_id,sku)
);
CREATE TABLE public.faqs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 question text NOT NULL, answer text NOT NULL, UNIQUE(business_id,id)
);
CREATE TABLE public.assistant_settings (
 business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT false, instructions text NOT NULL DEFAULT '', settings jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE public.staff (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 name text NOT NULL, active boolean NOT NULL DEFAULT true, UNIQUE(business_id,id)
);
CREATE TABLE public.services (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 name text NOT NULL, duration_minutes integer NOT NULL CHECK(duration_minutes>0),
 price numeric(14,2) NOT NULL DEFAULT 0 CHECK(price>=0), UNIQUE(business_id,id)
);
CREATE TABLE public.staff_services (
 business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE, staff_id uuid NOT NULL, service_id uuid NOT NULL,
 PRIMARY KEY(business_id,staff_id,service_id),
 FOREIGN KEY(business_id,staff_id) REFERENCES public.staff(business_id,id),
 FOREIGN KEY(business_id,service_id) REFERENCES public.services(business_id,id)
);
CREATE TABLE public.appointments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL, staff_id uuid NOT NULL, service_id uuid NOT NULL,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','completed','cancelled','no_show')),
 CHECK(ends_at>starts_at), UNIQUE(business_id,id),
 FOREIGN KEY(business_id,customer_id) REFERENCES public.customers(business_id,id),
 FOREIGN KEY(business_id,staff_id,service_id) REFERENCES public.staff_services(business_id,staff_id,service_id),
 EXCLUDE USING gist (business_id WITH =, staff_id WITH =, tstzrange(starts_at,ends_at,'[)') WITH &&)
 WHERE (status IN ('pending','confirmed'))
);
CREATE TABLE public.knowledge_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 title text NOT NULL, source_uri text, content text, metadata jsonb NOT NULL DEFAULT '{}', UNIQUE(business_id,id)
);
CREATE TABLE public.knowledge_chunks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 document_id uuid NOT NULL, ordinal integer NOT NULL CHECK(ordinal>=0), content text NOT NULL,
 UNIQUE(business_id,id), UNIQUE(business_id,document_id,ordinal),
 FOREIGN KEY(business_id,document_id) REFERENCES public.knowledge_documents(business_id,id) ON DELETE CASCADE
);
CREATE TABLE public.logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 level text NOT NULL DEFAULT 'info' CHECK(level IN ('debug','info','warning','error')),
 event text NOT NULL, details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,id)
);

DO $$ DECLARE t text; tenant_column text; BEGIN
 FOREACH t IN ARRAY ARRAY['businesses','memberships','channels','customers','conversations','messages','products','faqs','assistant_settings','staff','services','staff_services','appointments','knowledge_documents','knowledge_chunks','logs'] LOOP
  tenant_column := CASE WHEN t='businesses' THEN 'id' ELSE 'business_id' END;
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY member_read ON public.%I FOR SELECT USING (tenant_private.has_access(%I))',t,tenant_column);
  EXECUTE format('CREATE POLICY owner_insert ON public.%I FOR INSERT WITH CHECK (tenant_private.has_access(%I,true))',t,tenant_column);
  EXECUTE format('CREATE POLICY owner_update ON public.%I FOR UPDATE USING (tenant_private.has_access(%I,true)) WITH CHECK (tenant_private.has_access(%I,true))',t,tenant_column,tenant_column);
  EXECUTE format('CREATE POLICY owner_delete ON public.%I FOR DELETE USING (tenant_private.has_access(%I,true))',t,tenant_column);
  IF t NOT IN ('businesses','memberships','assistant_settings','staff_services') THEN
   EXECUTE format('CREATE INDEX ON public.%I (business_id)',t);
  END IF;
 END LOOP;
END $$;
CREATE INDEX ON public.memberships(user_id,business_id);
CREATE INDEX ON public.messages(business_id,conversation_id,created_at);

CREATE FUNCTION public.create_business(business_name text) RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE actor_id uuid := tenant_private.actor(); new_id uuid;
BEGIN
 IF actor_id IS NULL THEN RAISE EXCEPTION 'JWT sub required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.businesses(name) VALUES(business_name) RETURNING id INTO new_id;
 INSERT INTO public.memberships(business_id,user_id,role) VALUES(new_id,actor_id,'owner');
 RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.create_business(text) FROM PUBLIC;
COMMIT;
