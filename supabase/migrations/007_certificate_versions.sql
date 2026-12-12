BEGIN;

ALTER TABLE public.certificates
ADD COLUMN revision INTEGER NOT NULL
DEFAULT 1
CHECK (revision >= 1);

ALTER TABLE public.certificates
DROP CONSTRAINT certificates_file_path_check;

ALTER TABLE public.certificates
ADD CONSTRAINT certificates_file_path_check
CHECK (
    file_path IS NULL

    OR file_path =
        event_id::text || '/' || id::text || '.pdf'

    OR (
        split_part(file_path, '/', 1) = event_id::text

        AND split_part(file_path, '/', 2) = id::text

        AND array_length(
            string_to_array(file_path, '/'),
            1
        ) = 3

        AND split_part(file_path, '/', 3) ~
            '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
    )
);

CREATE POLICY generated_certificates_admin_revision_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'generated-certificates'
    AND (SELECT public.is_admin())

    AND EXISTS (
        SELECT 1
        FROM public.certificates c
        JOIN public.events e
            ON e.id = c.event_id
        WHERE c.status = 'generated'
        AND e.status <> 'archived'
        AND split_part(
            storage.objects.name, '/', 1
        ) = c.event_id::text
        AND split_part(
            storage.objects.name, '/', 2
        ) = c.id::text
        AND array_length(
            string_to_array(storage.objects.name, '/'),
            1
        ) = 3
        AND split_part(
            storage.objects.name, '/', 3
        ) ~
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
    )
);

COMMIT;
