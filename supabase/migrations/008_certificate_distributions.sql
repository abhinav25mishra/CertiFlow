BEGIN;

CREATE TABLE public.certificate_distributions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    certificate_id UUID NOT NULL
        REFERENCES public.certificates(id)
        ON DELETE RESTRICT,

    event_id UUID NOT NULL
        REFERENCES public.events(id)
        ON DELETE RESTRICT,

    recipient_id UUID NOT NULL
        REFERENCES public.recipients(id)
        ON DELETE RESTRICT,

    certificate_revision INTEGER NOT NULL
        CHECK (certificate_revision >= 1),

    certificate_file_path TEXT NOT NULL
        CHECK (
            CHAR_LENGTH(
                TRIM(certificate_file_path)
            ) BETWEEN 1 AND 1024
        ),

    recipient_name TEXT NOT NULL
        CHECK (
            CHAR_LENGTH(TRIM(recipient_name))
                BETWEEN 1 AND 200
        ),

    recipient_email TEXT NOT NULL
        CHECK (
            CHAR_LENGTH(recipient_email)
                BETWEEN 3 AND 254
            AND recipient_email ~*
                '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+\.[^[:space:]@,;<>]+$'
        ),

    email_subject TEXT NOT NULL
        CHECK (
            CHAR_LENGTH(TRIM(email_subject))
                BETWEEN 1 AND 200
            AND email_subject !~ E'[\r\n]'
        ),

    email_body TEXT NOT NULL
        CHECK (
            CHAR_LENGTH(TRIM(email_body))
                BETWEEN 1 AND 10000
        ),

    status TEXT NOT NULL DEFAULT 'sending'
        CHECK (
            status IN (
                'sending',
                'accepted',
                'failed',
                'unknown'
            )
        ),

    provider TEXT NOT NULL DEFAULT 'brevo'
        CHECK (provider = 'brevo'),

    provider_message_id TEXT,

    error_message TEXT,

    is_test BOOLEAN NOT NULL DEFAULT TRUE,

    attempt_count INTEGER NOT NULL DEFAULT 1
        CHECK (attempt_count BETWEEN 1 AND 10),

    accepted_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT distribution_unique_delivery
        UNIQUE (
            certificate_id,
            certificate_revision,
            recipient_email,
            is_test
        ),

    CONSTRAINT distribution_accepted_metadata
        CHECK (
            (
                status = 'accepted'
                AND provider_message_id IS NOT NULL
                AND CHAR_LENGTH(
                    TRIM(provider_message_id)
                ) > 0
                AND accepted_at IS NOT NULL
                AND error_message IS NULL
            )
            OR
            (
                status <> 'accepted'
                AND accepted_at IS NULL
                AND provider_message_id IS NULL
            )
        ),

    CONSTRAINT distribution_error_metadata
        CHECK (
            (
                status IN ('failed', 'unknown')
                AND error_message IS NOT NULL
                AND CHAR_LENGTH(
                    TRIM(error_message)
                ) > 0
            )
            OR
            (
                status IN ('sending', 'accepted')
                AND error_message IS NULL
            )
        )
);

CREATE INDEX idx_distributions_event
    ON public.certificate_distributions(
        event_id,
        created_at DESC
    );

CREATE INDEX idx_distributions_recipient
    ON public.certificate_distributions(
        recipient_id
    );

CREATE INDEX idx_distributions_status
    ON public.certificate_distributions(
        status,
        created_at DESC
    );

CREATE UNIQUE INDEX idx_distributions_provider_id
    ON public.certificate_distributions(
        provider_message_id
    )
    WHERE provider_message_id IS NOT NULL;

ALTER TABLE public.certificate_distributions
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL
    ON public.certificate_distributions
    FROM PUBLIC, anon, authenticated;

GRANT SELECT
    ON public.certificate_distributions
    TO authenticated;

GRANT SELECT, INSERT, UPDATE
    ON public.certificate_distributions
    TO service_role;

CREATE POLICY distributions_admin_select
    ON public.certificate_distributions
    FOR SELECT
    TO authenticated
    USING (
        (SELECT public.is_admin())
    );

CREATE OR REPLACE FUNCTION
    public.validate_certificate_distribution()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    cert RECORD;
    person RECORD;
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT
            c.id,
            c.event_id,
            c.recipient_id,
            c.revision,
            c.status,
            c.recipient_name,
            c.file_path
        INTO cert
        FROM public.certificates c
        WHERE c.id = NEW.certificate_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Certificate does not exist.';
        END IF;

        IF cert.status <> 'generated'
            OR cert.file_path IS NULL THEN
            RAISE EXCEPTION
                'Certificate is not generated.';
        END IF;

        IF NEW.event_id <> cert.event_id
            OR NEW.recipient_id <> cert.recipient_id
            OR NEW.certificate_revision <> cert.revision
            OR NEW.certificate_file_path <> cert.file_path
            OR NEW.recipient_name <> cert.recipient_name
        THEN
            RAISE EXCEPTION
                'Certificate distribution data mismatch.';
        END IF;

        SELECT r.full_name, r.email
        INTO person
        FROM public.recipients r
        WHERE r.id = NEW.recipient_id
        AND r.event_id = NEW.event_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Recipient does not exist.';
        END IF;

        IF NEW.recipient_name <> person.full_name THEN
            RAISE EXCEPTION
                'Recipient name changed. Regenerate certificate.';
        END IF;

        IF NOT NEW.is_test
            AND (
                person.email IS NULL
                OR NEW.recipient_email <>
                    LOWER(TRIM(person.email))
            )
        THEN
            RAISE EXCEPTION
                'Recipient email mismatch.';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.events e
            WHERE e.id = NEW.event_id
            AND e.status = 'archived'
        ) THEN
            RAISE EXCEPTION
                'Cannot distribute archived event certificates.';
        END IF;

        NEW.recipient_email :=
            LOWER(TRIM(NEW.recipient_email));

        IF NEW.status <> 'sending' THEN
            RAISE EXCEPTION
                'New distribution must begin in sending status.';
        END IF;

    ELSIF TG_OP = 'UPDATE' THEN

        IF NEW.id IS DISTINCT FROM OLD.id
            OR NEW.certificate_id IS DISTINCT FROM OLD.certificate_id
            OR NEW.event_id IS DISTINCT FROM OLD.event_id
            OR NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
            OR NEW.certificate_revision IS DISTINCT FROM OLD.certificate_revision
            OR NEW.certificate_file_path IS DISTINCT FROM OLD.certificate_file_path
            OR NEW.recipient_name IS DISTINCT FROM OLD.recipient_name
            OR NEW.recipient_email IS DISTINCT FROM OLD.recipient_email
            OR NEW.email_subject IS DISTINCT FROM OLD.email_subject
            OR NEW.email_body IS DISTINCT FROM OLD.email_body
            OR NEW.is_test IS DISTINCT FROM OLD.is_test
            OR NEW.provider IS DISTINCT FROM OLD.provider
            OR NEW.created_at IS DISTINCT FROM OLD.created_at
        THEN
            RAISE EXCEPTION
                'Distribution identity and content cannot be changed.';
        END IF;

        IF OLD.status = 'sending'
            AND NEW.status IN (
                'accepted', 'failed', 'unknown'
            )
        THEN
            IF NEW.attempt_count <> OLD.attempt_count THEN
                RAISE EXCEPTION
                    'Invalid attempt count.';
            END IF;

        ELSIF OLD.status = 'failed'
            AND NEW.status = 'sending'
        THEN
            IF NEW.attempt_count <> OLD.attempt_count + 1 THEN
                RAISE EXCEPTION
                    'Retry must increment attempt count.';
            END IF;

        ELSE
            RAISE EXCEPTION
                'Invalid distribution status transition.';
        END IF;

    END IF;

    NEW.updated_at := NOW();

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_certificate_distribution
BEFORE INSERT OR UPDATE
ON public.certificate_distributions
FOR EACH ROW
EXECUTE FUNCTION
    public.validate_certificate_distribution();

REVOKE EXECUTE
ON FUNCTION public.validate_certificate_distribution()
FROM PUBLIC, anon, authenticated;

COMMIT;
