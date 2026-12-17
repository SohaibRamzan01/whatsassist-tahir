BEGIN;
ALTER TABLE public.businesses
  ADD COLUMN category text,
  ADD COLUMN contact_email text,
  ADD COLUMN business_hours text,
  ADD COLUMN time_zone text NOT NULL DEFAULT 'Asia/Karachi';
ALTER TABLE public.products ADD COLUMN description text NOT NULL DEFAULT '';
ALTER TABLE public.assistant_settings ADD COLUMN greeting text NOT NULL DEFAULT '';
ALTER TABLE public.conversations
  ADD COLUMN manual boolean NOT NULL DEFAULT false,
  ADD COLUMN last_read_at timestamptz,
  ADD COLUMN pending_visit_at timestamptz;
ALTER TABLE public.messages
  ADD COLUMN sender_role text CHECK (sender_role IN ('customer','assistant','owner')),
  ADD CONSTRAINT direction_matches_sender CHECK (
    sender_role IS NULL OR (direction='inbound') = (sender_role='customer')
  );
COMMIT;
