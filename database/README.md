# Tenant database

PostgreSQL 14+ / Supabase. Only `btree_gist` is required by core; UUIDs use built-in `gen_random_uuid()`. No dependency on `auth`, pgvector, or Supabase-specific roles. Apply once to a fresh database using a trusted migration owner. Extension support must already be available; these files do not install server packages.

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/001_core.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/003_workspace_fields.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/tests.sql
# Optional development fixtures (fictional UUID users):
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seeds/fictional.sql
# Optional vector support; choose dimensions matching your embedding model:
PGOPTIONS='-c app.embedding_dimensions=1536' psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/002_vectors.sql
```

On PowerShell set `$env:PGOPTIONS = '-c app.embedding_dimensions=1536'` before the vector command, or use `SET app.embedding_dimensions = '1536';` in the same SQL session. Vectors are nullable on chunks; existing tenant RLS still applies. Dimension changes require explicit conversion/re-embedding. ANN indexes are deliberately left to workload/model-specific configuration.

Grant a trusted application role table privileges (replace `authenticated` for standalone PostgreSQL):

```sql
GRANT USAGE ON SCHEMA public, tenant_private TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.businesses, public.memberships, public.channels, public.customers, public.conversations, public.messages, public.products, public.faqs, public.assistant_settings, public.staff, public.services, public.staff_services, public.appointments, public.knowledge_documents, public.knowledge_chunks, public.logs TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_business(text) TO authenticated;
-- Set only from a trusted JWT-verifying gateway, per transaction:
BEGIN;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
SELECT public.create_business('My business');
COMMIT;
```

Do not grant TRUNCATE, ownership, schema CREATE or BYPASSRLS to application roles. Supabase supplies verified JWT claims through its gateway. Standalone connections must be behind an equivalent trusted gateway: session settings are not authentication and SQL clients can forge them.

All 16 tables enable RLS: members read their businesses; owners insert/update/delete. Business creation atomically creates its initial owner through `create_business`. Membership UUIDs are external identities, with no auth FK. The membership helper uses SECURITY DEFINER with a fixed search path, fully qualified tables and a migration owner that bypasses table-owner RLS; this prevents recursive membership policies. Do not FORCE RLS or transfer helper ownership to an application role. Table owners, superusers and service roles that bypass RLS must remain server-only. Owners may manage other owners and may remove the last owner; recovery requires an administrator.

```mermaid
erDiagram
 businesses ||--o{ memberships : members
 businesses ||--o{ channels : connects
 businesses ||--o{ customers : serves
 channels ||--o{ conversations : hosts
 customers ||--o{ conversations : starts
 conversations ||--o{ messages : contains
 businesses ||--o{ products : stocks
 businesses ||--o{ faqs : answers
 businesses ||--o| assistant_settings : configures
 businesses ||--o{ staff : employs
 businesses ||--o{ services : offers
 staff ||--o{ staff_services : qualifies
 services ||--o{ staff_services : requires
 staff_services ||--o{ appointments : books
 customers ||--o{ appointments : attends
 businesses ||--o{ knowledge_documents : owns
 knowledge_documents ||--o{ knowledge_chunks : contains
 businesses ||--o{ logs : records
```

Every tenant child references its business; cross-entity FKs include `business_id`. Messages additionally bind their channel to the conversation. Provider IDs are unique per tenant/channel (NULL permits unsent local messages); use `ON CONFLICT (business_id, channel_id, provider_message_id) DO NOTHING` for retries. Provider account IDs are globally unique per provider to avoid ambiguous routing.

Appointments require an eligible staff/service pair. A GiST exclusion constraint prevents concurrent overlapping pending/confirmed bookings, including updates. Intervals are half-open: adjacent slots are allowed; completed/cancelled/no-show rows do not reserve time. Timestamps are timezone-aware; working hours, service-duration matching, buffers, multi-staff capacity and customer conflicts require application logic. Stock cannot be negative; decrement atomically with a guarded UPDATE, not read/modify/write. Prices do not handle tax or exchange rates. Logs are owner-editable operational records, not tamper-proof audits. Secrets belong outside assistant settings and logs. Add retention, ingestion and vector search appropriate to deployment.

Tests are independent of seeds, run under a non-bypass role, assert tenant FK rejection, member/anonymous isolation, owner-only writes, bootstrap and double-booking rejection, and allow adjacent/cancelled slots. They create a temporary test role and roll everything back; use a disposable database and a privileged runner with CREATE ROLE/SET ROLE capabilities. Any failure must stop execution (`ON_ERROR_STOP=1`); disconnect rolls back the transaction. These are smoke tests, not a full concurrent integration suite.

SQL was reviewed statically in this workspace; PostgreSQL/Docker were unavailable, so execution is unverified. Migrations are transactional, versioned and one-shot; rollback of deployed schema/data requires an explicit backup/restore or separately reviewed down migration.
