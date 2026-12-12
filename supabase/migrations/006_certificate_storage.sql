BEGIN;

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'generated-certificates',
    'generated-certificates',
    false,
    20971520,
    ARRAY['application/pdf']::text[]
);

CREATE POLICY generated_certificates_admin_select
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'generated-certificates'
    AND (SELECT public.is_admin())
);

CREATE POLICY generated_certificates_admin_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'generated-certificates'
    AND (SELECT public.is_admin())
    AND EXISTS (
        SELECT 1
        FROM public.certificates c
        WHERE c.status = 'generating'
        AND storage.objects.name =
            c.event_id::text ||
            '/' ||
            c.id::text ||
            '.pdf'
    )
);

CREATE POLICY generated_certificates_admin_update
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'generated-certificates'
    AND (SELECT public.is_admin())
    AND EXISTS (
        SELECT 1
        FROM public.certificates c
        WHERE c.status = 'generating'
        AND storage.objects.name =
            c.event_id::text ||
            '/' ||
            c.id::text ||
            '.pdf'
    )
)
WITH CHECK (
    bucket_id = 'generated-certificates'
    AND (SELECT public.is_admin())
    AND EXISTS (
        SELECT 1
        FROM public.certificates c
        WHERE c.status = 'generating'
        AND storage.objects.name =
            c.event_id::text ||
            '/' ||
            c.id::text ||
            '.pdf'
    )
);

CREATE POLICY generated_certificates_admin_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'generated-certificates'
    AND (SELECT public.is_admin())
);

COMMIT;
