-- Optional. Before running: SET app.embedding_dimensions = '1536';
-- Must match the embedding model; default is 1536. No ANN index imposed.
BEGIN;
CREATE EXTENSION IF NOT EXISTS vector;
DO $$ DECLARE dimensions integer := COALESCE(NULLIF(current_setting('app.embedding_dimensions',true),''),'1536')::integer;
 vector_schema text;
BEGIN
 IF dimensions < 1 OR dimensions > 16000 THEN RAISE EXCEPTION 'dimensions must be 1..16000'; END IF;
 SELECT n.nspname INTO vector_schema FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='vector';
 EXECUTE format('ALTER TABLE public.knowledge_chunks ADD COLUMN embedding %I.vector(%s)',vector_schema,dimensions);
END $$;
COMMIT;
