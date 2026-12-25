ALTER TABLE public.memory_media
  ADD COLUMN caption text,
  ADD COLUMN original_name text;

ALTER TABLE public.memory_media
  ADD CONSTRAINT memory_media_caption_length CHECK (caption IS NULL OR char_length(caption) <= 300),
  ADD CONSTRAINT memory_media_original_name_length CHECK (original_name IS NULL OR char_length(original_name) <= 255);

CREATE OR REPLACE VIEW public.gallery_items WITH (security_invoker = on) AS
SELECT
  mm.id AS media_id,
  mm.memory_id,
  mm.kind,
  mm.storage_path,
  mm.thumb_path,
  mm.width,
  mm.height,
  mm.mime_type,
  mm."position",
  m.title,
  m.caption,
  m.memory_date,
  (EXTRACT(month FROM m.memory_date))::integer AS memory_month,
  m.contributor_id,
  m.contributor_name,
  m.created_at,
  ((SELECT count(*) FROM public.likes l WHERE l.memory_id = m.id))::integer AS like_count,
  ((SELECT count(c.id) FROM public.comments c WHERE c.memory_id = m.id))::integer AS comment_count,
  lower(concat_ws(' '::text, m.title, m.caption, m.contributor_name,
    to_char((m.memory_date)::timestamp with time zone, 'FMDD FMMonth YYYY'::text),
    to_char((m.memory_date)::timestamp with time zone, 'Mon'::text),
    (m.memory_date)::text, mm.caption)) AS search_text,
  mm.caption AS item_caption,
  mm.original_name,
  mm.size_bytes
FROM public.memory_media mm
JOIN public.memories m ON m.id = mm.memory_id;