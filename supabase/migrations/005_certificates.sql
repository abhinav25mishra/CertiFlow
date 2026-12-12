BEGIN;

CREATE TABLE public.certificates (
    id UUID PRIMARY KEY
        DEFAULT gen_random_uuid(),

    event_id UUID NOT NULL,

    recipient_id UUID NOT NULL
        UNIQUE,

    category_id UUID NOT NULL,

    template_id UUID NOT NULL,

    recipient_name TEXT NOT NULL
        CHECK (
            char_length(btrim(recipient_name))
            BETWEEN 1 AND 200
        ),

    category_name TEXT NOT NULL
        CHECK (
            char_length(btrim(category_name))
            BETWEEN 1 AND 200
        ),

    template_name TEXT NOT NULL
        CHECK (
            char_length(btrim(template_name))
            BETWEEN 1 AND 200
        ),

    file_path TEXT UNIQUE,

    file_size INTEGER
        CHECK (
            file_size IS NULL
            OR file_size BETWEEN 1 AND 20971520
        ),

    status TEXT NOT NULL
        DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'generating',
                'generated',
                'failed'
            )
        ),

    error_message TEXT
        CHECK (
            error_message IS NULL
            OR char_length(error_message) <= 2000
        ),

    generated_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL
        DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL
        DEFAULT now(),

    CONSTRAINT certificates_event_fk
        FOREIGN KEY (event_id)
        REFERENCES public.events(id)
        ON DELETE RESTRICT,

    CONSTRAINT certificates_recipient_fk
        FOREIGN KEY (recipient_id)
        REFERENCES public.recipients(id)
        ON DELETE RESTRICT,

    CONSTRAINT certificates_category_fk
        FOREIGN KEY (category_id)
        REFERENCES public.categories(id)
        ON DELETE RESTRICT,

    CONSTRAINT certificates_template_fk
        FOREIGN KEY (template_id)
        REFERENCES public.certificate_templates(id)
        ON DELETE RESTRICT,

    CONSTRAINT certificates_file_path_check
        CHECK (
            file_path IS NULL
            OR file_path =
                event_id::text ||
                '/' ||
                id::text ||
                '.pdf'
        ),

    CONSTRAINT certificates_generated_state_check
        CHECK (
            (
                status = 'generated'
                AND file_path IS NOT NULL
                AND file_size IS NOT NULL
                AND generated_at IS NOT NULL
                AND error_message IS NULL
            )
            OR
            (
                status IN (
                    'pending',
                    'generating',
                    'failed'
                )
                AND file_path IS NULL
                AND file_size IS NULL
                AND generated_at IS NULL
            )
        ),

    CONSTRAINT certificates_error_state_check
        CHECK (
            (
                status = 'failed'
                AND error_message IS NOT NULL
                AND char_length(btrim(error_message)) > 0
            )
            OR
            (
                status <> 'failed'
                AND error_message IS NULL
            )
        )
);

CREATE INDEX idx_certificates_event_id
    ON public.certificates(event_id);

CREATE INDEX idx_certificates_category_id
    ON public.certificates(category_id);

CREATE INDEX idx_certificates_template_id
    ON public.certificates(template_id);

CREATE INDEX idx_certificates_event_status
    ON public.certificates(event_id, status);

CREATE INDEX idx_certificates_created_at
    ON public.certificates(created_at DESC);

CREATE OR REPLACE FUNCTION
    public.validate_certificate_relationships()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT'
       OR NEW.event_id IS DISTINCT FROM OLD.event_id
       OR NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
       OR NEW.category_id IS DISTINCT FROM OLD.category_id
       OR NEW.template_id IS DISTINCT FROM OLD.template_id
       OR NEW.status = 'generating'
    THEN
        IF NOT EXISTS (
            SELECT 1
            FROM public.recipients r
            WHERE r.id = NEW.recipient_id
              AND r.event_id = NEW.event_id
              AND r.category_id = NEW.category_id
        ) THEN
            RAISE EXCEPTION
                'Recipient event or category mismatch.'
                USING ERRCODE = '23514';
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM public.categories c
            JOIN public.category_templates ct
              ON ct.category_id = c.id
            WHERE c.id = NEW.category_id
              AND c.event_id = NEW.event_id
              AND ct.template_id = NEW.template_id
        ) THEN
            RAISE EXCEPTION
                'Template is not assigned to this category.'
                USING ERRCODE = '23514';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.events e
            WHERE e.id = NEW.event_id
              AND e.status = 'archived'
        ) THEN
            RAISE EXCEPTION
                'Cannot generate certificates for archived events.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    NEW.updated_at := now();

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_certificate_relationships
BEFORE INSERT OR UPDATE
ON public.certificates
FOR EACH ROW
EXECUTE FUNCTION
    public.validate_certificate_relationships();

ALTER TABLE public.certificates
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL
    ON TABLE public.certificates
    FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
    ON TABLE public.certificates
    TO authenticated;

CREATE POLICY certificates_admin_select
ON public.certificates
FOR SELECT
TO authenticated
USING ((SELECT public.is_admin()));

CREATE POLICY certificates_admin_insert
ON public.certificates
FOR INSERT
TO authenticated
WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY certificates_admin_update
ON public.certificates
FOR UPDATE
TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY certificates_admin_delete
ON public.certificates
FOR DELETE
TO authenticated
USING ((SELECT public.is_admin()));

REVOKE ALL
ON FUNCTION public.validate_certificate_relationships()
FROM PUBLIC, anon;

COMMIT;
