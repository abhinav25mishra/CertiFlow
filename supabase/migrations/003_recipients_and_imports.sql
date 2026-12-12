BEGIN;

-- ==========================================
-- CERTIFLOW DATABASE MIGRATION 003
-- Recipient Management and Spreadsheet Import
-- ==========================================

-- Enforce category and event consistency.

CREATE UNIQUE INDEX IF NOT EXISTS
    idx_categories_event_id_id
ON public.categories (event_id, id);

-- ==========================================
-- RECIPIENT IMPORT HISTORY
-- ==========================================

CREATE TABLE public.recipient_imports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    event_id UUID NOT NULL
        REFERENCES public.events(id)
        ON DELETE RESTRICT,

    file_name TEXT NOT NULL,

    file_type TEXT NOT NULL
        CHECK (file_type IN ('xlsx', 'csv')),

    total_rows INTEGER NOT NULL
        CHECK (total_rows BETWEEN 1 AND 10000),

    valid_rows INTEGER NOT NULL DEFAULT 0
        CHECK (valid_rows >= 0),

    invalid_rows INTEGER NOT NULL DEFAULT 0
        CHECK (invalid_rows >= 0),

    duplicate_rows INTEGER NOT NULL DEFAULT 0
        CHECK (duplicate_rows >= 0),

    imported_rows INTEGER NOT NULL DEFAULT 0
        CHECK (imported_rows >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT recipient_import_file_name_check
        CHECK (
            char_length(btrim(file_name))
                BETWEEN 1 AND 255
        ),

    CONSTRAINT recipient_import_row_count_check
        CHECK (
            valid_rows +
            invalid_rows +
            duplicate_rows = total_rows
        ),

    CONSTRAINT recipient_import_success_count_check
        CHECK (
            imported_rows <= valid_rows
        ),

    CONSTRAINT recipient_import_event_identity
        UNIQUE (event_id, id)
);

-- ==========================================
-- RECIPIENT RECORDS
-- ==========================================

CREATE TABLE public.recipients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    event_id UUID NOT NULL
        REFERENCES public.events(id)
        ON DELETE RESTRICT,

    category_id UUID NOT NULL,

    full_name TEXT NOT NULL,

    email TEXT,

    import_id UUID,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT recipient_name_check
        CHECK (
            char_length(btrim(full_name))
                BETWEEN 1 AND 200
            AND full_name = btrim(full_name)
        ),

    CONSTRAINT recipient_email_check
        CHECK (
            email IS NULL
            OR (
                char_length(email) <= 254
                AND email = lower(btrim(email))
                AND email ~
                    '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
            )
        ),

    CONSTRAINT recipient_category_event_fk
        FOREIGN KEY (event_id, category_id)
        REFERENCES public.categories(event_id, id)
        ON DELETE RESTRICT,

    CONSTRAINT recipient_import_event_fk
        FOREIGN KEY (event_id, import_id)
        REFERENCES public.recipient_imports(event_id, id)
        ON DELETE RESTRICT
);

-- ==========================================
-- DUPLICATE PREVENTION
-- ==========================================

CREATE UNIQUE INDEX
    idx_recipients_unique_identity
ON public.recipients (
    event_id,
    category_id,
    lower(
        regexp_replace(
            btrim(full_name),
            '[[:space:]]+',
            ' ',
            'g'
        )
    ),
    coalesce(email, '')
);

-- ==========================================
-- PERFORMANCE INDEXES
-- ==========================================

CREATE INDEX idx_recipients_event_id
ON public.recipients(event_id);

CREATE INDEX idx_recipients_category_id
ON public.recipients(category_id);

CREATE INDEX idx_recipients_import_id
ON public.recipients(import_id);

CREATE INDEX idx_recipients_created_at
ON public.recipients(created_at DESC);

CREATE INDEX idx_recipient_imports_event_id
ON public.recipient_imports(event_id);

CREATE INDEX idx_recipient_imports_created_at
ON public.recipient_imports(created_at DESC);

-- ==========================================
-- UPDATED AT TRIGGER
-- ==========================================

CREATE FUNCTION public.set_recipient_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_recipients_updated_at
BEFORE UPDATE ON public.recipients
FOR EACH ROW
EXECUTE FUNCTION public.set_recipient_updated_at();

-- ==========================================
-- ENABLE ROW LEVEL SECURITY
-- ==========================================

ALTER TABLE public.recipients
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.recipient_imports
ENABLE ROW LEVEL SECURITY;

-- Remove unnecessary privileges.

REVOKE ALL ON public.recipients
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.recipient_imports
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.recipients
TO authenticated;

GRANT SELECT, INSERT
ON public.recipient_imports
TO authenticated;

-- ==========================================
-- RECIPIENT ADMIN POLICIES
-- ==========================================

CREATE POLICY recipients_admin_select
ON public.recipients
FOR SELECT
TO authenticated
USING ((SELECT public.is_admin()));

CREATE POLICY recipients_admin_insert
ON public.recipients
FOR INSERT
TO authenticated
WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY recipients_admin_update
ON public.recipients
FOR UPDATE
TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY recipients_admin_delete
ON public.recipients
FOR DELETE
TO authenticated
USING ((SELECT public.is_admin()));

-- ==========================================
-- IMPORT HISTORY ADMIN POLICIES
-- ==========================================

CREATE POLICY recipient_imports_admin_select
ON public.recipient_imports
FOR SELECT
TO authenticated
USING ((SELECT public.is_admin()));

CREATE POLICY recipient_imports_admin_insert
ON public.recipient_imports
FOR INSERT
TO authenticated
WITH CHECK ((SELECT public.is_admin()));

COMMIT;
