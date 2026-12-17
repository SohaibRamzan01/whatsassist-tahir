-- psql -v ON_ERROR_STOP=1 -f database/tests.sql
-- Requires a migration owner able to CREATE ROLE and SET ROLE (typically superuser).
-- All test fixtures, grants and the temporary role roll back; no seeds required.
BEGIN;
CREATE ROLE database_smoke_actor NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA public,tenant_private TO database_smoke_actor;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO database_smoke_actor;
GRANT EXECUTE ON FUNCTION public.create_business(text) TO database_smoke_actor;
INSERT INTO public.businesses(id,name) VALUES
 ('a0000000-0000-0000-0000-000000000001','Test A'),('b0000000-0000-0000-0000-000000000001','Test B');
INSERT INTO public.memberships VALUES
 ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000099','owner'),
 ('b0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000099','owner'),
 ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000088','member');
INSERT INTO public.customers(id,business_id,name) VALUES
 ('a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','A customer'),
 ('b0000000-0000-0000-0000-000000000002','b0000000-0000-0000-0000-000000000001','B customer');
INSERT INTO public.staff(id,business_id,name) VALUES
 ('a0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','A staff');
INSERT INTO public.services(id,business_id,name,duration_minutes) VALUES
 ('a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','A service',60);
INSERT INTO public.staff_services VALUES
 ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000004');
SET LOCAL ROLE database_smoke_actor;
SET LOCAL request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000099"}';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.businesses) <> 1 THEN RAISE EXCEPTION 'tenant read isolation failed'; END IF;
 UPDATE public.businesses SET name='Forbidden' WHERE id='b0000000-0000-0000-0000-000000000001';
 IF FOUND THEN RAISE EXCEPTION 'tenant write isolation failed'; END IF;
 BEGIN
  INSERT INTO public.customers(business_id,name) VALUES('b0000000-0000-0000-0000-000000000001','Forbidden');
  RAISE EXCEPTION 'cross tenant insert accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO public.appointments(business_id,customer_id,staff_id,service_id,starts_at,ends_at) VALUES
  ('a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000004','2030-01-01 10:00Z','2030-01-01 11:00Z');
  RAISE EXCEPTION 'tenant mismatch accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 INSERT INTO public.appointments(business_id,customer_id,staff_id,service_id,starts_at,ends_at) VALUES
 ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000004','2030-01-01 10:00Z','2030-01-01 11:00Z');
 BEGIN
  INSERT INTO public.appointments(business_id,customer_id,staff_id,service_id,starts_at,ends_at)
  SELECT business_id,customer_id,staff_id,service_id,starts_at,ends_at FROM public.appointments;
  RAISE EXCEPTION 'double booking accepted';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 INSERT INTO public.appointments(business_id,customer_id,staff_id,service_id,starts_at,ends_at)
 SELECT business_id,customer_id,staff_id,service_id,ends_at,ends_at+interval '1 hour' FROM public.appointments;
 INSERT INTO public.appointments(business_id,customer_id,staff_id,service_id,starts_at,ends_at,status)
 SELECT business_id,customer_id,staff_id,service_id,starts_at,ends_at,'cancelled' FROM public.appointments;
 PERFORM public.create_business('Bootstrap test');
 IF (SELECT count(*) FROM public.businesses) <> 2 THEN RAISE EXCEPTION 'bootstrap failed'; END IF;
END $$;
SET LOCAL request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000088"}';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.businesses) <> 1 THEN RAISE EXCEPTION 'member read failed'; END IF;
 BEGIN
  INSERT INTO public.products(business_id,sku,name,price) VALUES('a0000000-0000-0000-0000-000000000001','bad','bad',0);
  RAISE EXCEPTION 'member write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE public.memberships SET role='owner';
 IF FOUND THEN RAISE EXCEPTION 'member escalation accepted'; END IF;
END $$;
SET LOCAL request.jwt.claims = '{}';
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.businesses) THEN RAISE EXCEPTION 'anonymous read accepted'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
