-- Run as migration owner; fictional development data only. Intentionally one-shot.
BEGIN;
INSERT INTO public.businesses(id,name) VALUES
 ('10000000-0000-0000-0000-000000000001','Noor Studio'),
 ('20000000-0000-0000-0000-000000000001','Almirah Boutique');
INSERT INTO public.memberships VALUES
 ('10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000099','owner'),
 ('20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000099','owner');
INSERT INTO public.products(business_id,sku,name,price,stock) VALUES
 ('20000000-0000-0000-0000-000000000001','DEMO-001','Everyday linen kurta',3200,12);
INSERT INTO public.faqs(business_id,question,answer) VALUES
 ('10000000-0000-0000-0000-000000000001','Is this a real business?','No. This is fictional demonstration data.');
COMMIT;
