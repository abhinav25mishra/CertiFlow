BEGIN;

-- ==========================================
-- ATOMIC RECIPIENT IMPORT
-- ==========================================

CREATE FUNCTION public.import_recipients(
    p_event_id UUID,
    p_file_name TEXT,
    p_file_type TEXT,
    p_total_rows INTEGER,
    p_invalid_rows INTEGER,
    p_duplicate_rows INTEGER,
    p_rows JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_import_id UUID;
    v_valid_rows INTEGER;
    v_imported_rows INTEGER;
    v_duplicate_rows INTEGER;
    v_recipient_ids UUID[];
    v_updated_rows INTEGER;

BEGIN

    -- Verify administrator identity.

    IF public.is_admin() IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Administrator access required'
            USING ERRCODE = '42501';
    END IF;

    -- Validate import payload.

    IF p_rows IS NULL
       OR jsonb_typeof(p_rows) <> 'array'
    THEN
        RAISE EXCEPTION 'Invalid recipient payload'
            USING ERRCODE = '22023';
    END IF;

    v_valid_rows := jsonb_array_length(p_rows);

    IF p_total_rows IS NULL
       OR p_total_rows NOT BETWEEN 1 AND 10000
       OR p_invalid_rows IS NULL
       OR p_invalid_rows < 0
       OR p_duplicate_rows IS NULL
       OR p_duplicate_rows < 0
       OR v_valid_rows < 1
       OR v_valid_rows > 10000
       OR (
           v_valid_rows +
           p_invalid_rows +
           p_duplicate_rows
       ) <> p_total_rows
    THEN
        RAISE EXCEPTION 'Invalid import row counts'
            USING ERRCODE = '22023';
    END IF;

    IF p_file_name IS NULL
       OR char_length(btrim(p_file_name))
           NOT BETWEEN 1 AND 255
       OR p_file_type IS NULL
       OR p_file_type NOT IN ('xlsx', 'csv')
    THEN
        RAISE EXCEPTION 'Invalid import file metadata'
            USING ERRCODE = '22023';
    END IF;

    -- Verify selected event.

    IF NOT EXISTS (
        SELECT 1
        FROM public.events
        WHERE id = p_event_id
    ) THEN
        RAISE EXCEPTION 'Selected event does not exist'
            USING ERRCODE = '23503';
    END IF;

    -- Insert valid recipients.
    -- Existing duplicate identities are skipped.
    -- Any other database error aborts the transaction.

    WITH inserted AS (
        INSERT INTO public.recipients (
            event_id,
            category_id,
            full_name,
            email
        )
        SELECT
            p_event_id,
            row_data.category_id,
            btrim(
                regexp_replace(
                    row_data.full_name,
                    '[[:space:]]+',
                    ' ',
                    'g'
                )
            ),
            nullif(
                lower(btrim(row_data.email)),
                ''
            )
        FROM jsonb_to_recordset(p_rows) AS row_data (
            category_id UUID,
            full_name TEXT,
            email TEXT
        )
        ON CONFLICT DO NOTHING
        RETURNING id
    )
    SELECT
        count(*)::INTEGER,
        coalesce(
            array_agg(id),
            ARRAY[]::UUID[]
        )
    INTO
        v_imported_rows,
        v_recipient_ids
    FROM inserted;

    -- Include duplicates detected during insertion.

    v_duplicate_rows :=
        p_duplicate_rows +
        v_valid_rows -
        v_imported_rows;

    -- Save the import history.

    INSERT INTO public.recipient_imports (
        event_id,
        file_name,
        file_type,
        total_rows,
        valid_rows,
        invalid_rows,
        duplicate_rows,
        imported_rows
    )
    VALUES (
        p_event_id,
        btrim(p_file_name),
        p_file_type,
        p_total_rows,
        v_imported_rows,
        p_invalid_rows,
        v_duplicate_rows,
        v_imported_rows
    )
    RETURNING id INTO v_import_id;

    -- Connect inserted recipients to their import.

    UPDATE public.recipients
    SET import_id = v_import_id
    WHERE id = ANY(v_recipient_ids)
    AND event_id = p_event_id;

    GET DIAGNOSTICS v_updated_rows = ROW_COUNT;

    IF v_updated_rows <> v_imported_rows THEN
        RAISE EXCEPTION
            'Unable to link recipients to import history';
    END IF;

    -- Return the actual import result.

    RETURN jsonb_build_object(
        'importId', v_import_id,
        'totalRows', p_total_rows,
        'validRows', v_imported_rows,
        'invalidRows', p_invalid_rows,
        'duplicateRows', v_duplicate_rows,
        'importedRows', v_imported_rows
    );

END;
$$;

-- Restrict function execution.

REVOKE ALL ON FUNCTION public.import_recipients(
    UUID, TEXT, TEXT,
    INTEGER, INTEGER, INTEGER, JSONB
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.import_recipients(
    UUID, TEXT, TEXT,
    INTEGER, INTEGER, INTEGER, JSONB
)
TO authenticated;

-- ==========================================
-- ATOMIC SELECTIVE RECIPIENT DELETION
-- ==========================================

CREATE FUNCTION public.delete_selected_recipients(
    p_event_id UUID,
    p_recipient_ids UUID[]
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_deleted INTEGER;

BEGIN

    IF public.is_admin() IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Administrator access required'
            USING ERRCODE = '42501';
    END IF;

    IF p_event_id IS NULL
       OR p_recipient_ids IS NULL
       OR cardinality(p_recipient_ids)
           NOT BETWEEN 1 AND 10000
    THEN
        RAISE EXCEPTION 'Invalid recipient selection'
            USING ERRCODE = '22023';
    END IF;

    DELETE FROM public.recipients
    WHERE event_id = p_event_id
    AND id = ANY(p_recipient_ids);

    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    RETURN v_deleted;

END;
$$;

REVOKE ALL ON FUNCTION
    public.delete_selected_recipients(UUID, UUID[])
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.delete_selected_recipients(UUID, UUID[])
TO authenticated;

COMMIT;
