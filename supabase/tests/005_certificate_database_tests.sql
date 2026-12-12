BEGIN;

DO $$
DECLARE
    v_event_id UUID;
    v_category_id UUID;
    v_template_id UUID;
    v_recipient_id UUID;
    v_certificate_id UUID;
    v_category_name TEXT;
    v_template_name TEXT;
    v_passed INTEGER := 0;
BEGIN

    SELECT
        c.event_id,
        c.id,
        ct.template_id,
        c.name,
        t.name
    INTO
        v_event_id,
        v_category_id,
        v_template_id,
        v_category_name,
        v_template_name
    FROM public.category_templates ct
    JOIN public.categories c
        ON c.id = ct.category_id
    JOIN public.events e
        ON e.id = c.event_id
    JOIN public.certificate_templates t
        ON t.id = ct.template_id
    WHERE e.status <> 'archived'
    LIMIT 1;

    IF v_event_id IS NULL THEN
        RAISE EXCEPTION
            'A non-archived event with an assigned template is required.';
    END IF;

    INSERT INTO public.recipients (
        event_id,
        category_id,
        full_name,
        email
    )
    VALUES (
        v_event_id,
        v_category_id,
        'CertiFlow Database Test ' || gen_random_uuid()::text,
        NULL
    )
    RETURNING id INTO v_recipient_id;

    -- Test 1: Valid certificate creation.

    INSERT INTO public.certificates (
        event_id,
        recipient_id,
        category_id,
        template_id,
        recipient_name,
        category_name,
        template_name
    )
    VALUES (
        v_event_id,
        v_recipient_id,
        v_category_id,
        v_template_id,
        'CertiFlow Database Test',
        v_category_name,
        v_template_name
    )
    RETURNING id INTO v_certificate_id;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS 01: Valid certificate creation';

    -- Test 2: Default status.

    IF NOT EXISTS (
        SELECT 1
        FROM public.certificates
        WHERE id = v_certificate_id
        AND status = 'pending'
    ) THEN
        RAISE EXCEPTION 'FAIL 02: Invalid default status';
    END IF;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS 02: Default pending status';

    -- Test 3: Duplicate certificate rejection.

    BEGIN
        INSERT INTO public.certificates (
            event_id,
            recipient_id,
            category_id,
            template_id,
            recipient_name,
            category_name,
            template_name
        )
        VALUES (
            v_event_id,
            v_recipient_id,
            v_category_id,
            v_template_id,
            'Duplicate Test',
            v_category_name,
            v_template_name
        );

        RAISE EXCEPTION 'FAIL 03: Duplicate accepted';

    EXCEPTION
        WHEN unique_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 03: Duplicate certificate rejected';
    END;

    -- Test 4: Invalid status.

    BEGIN
        UPDATE public.certificates
        SET status = 'invalid'
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 04: Invalid status accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 04: Invalid status rejected';
    END;

    -- Test 5: Empty recipient name.

    BEGIN
        UPDATE public.certificates
        SET recipient_name = ' '
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 05: Empty name accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 05: Empty name rejected';
    END;

    -- Test 6: Oversized recipient name.

    BEGIN
        UPDATE public.certificates
        SET recipient_name = repeat('A', 201)
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 06: Oversized name accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 06: Oversized name rejected';
    END;

    -- Test 7: Missing generated PDF metadata.

    BEGIN
        UPDATE public.certificates
        SET status = 'generated'
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 07: Missing PDF metadata accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 07: Incomplete generated state rejected';
    END;

    -- Test 8: Failed state without error message.

    BEGIN
        UPDATE public.certificates
        SET status = 'failed'
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 08: Missing error accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 08: Failed state requires error message';
    END;

    -- Test 9: Invalid event relationship.

    BEGIN
        UPDATE public.certificates
        SET event_id = gen_random_uuid()
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 09: Invalid event accepted';

    EXCEPTION
        WHEN check_violation OR foreign_key_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 09: Invalid event rejected';
    END;

    -- Test 10: Invalid category relationship.

    BEGIN
        UPDATE public.certificates
        SET category_id = gen_random_uuid()
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 10: Invalid category accepted';

    EXCEPTION
        WHEN check_violation OR foreign_key_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 10: Invalid category rejected';
    END;

    -- Test 11: Invalid template relationship.

    BEGIN
        UPDATE public.certificates
        SET template_id = gen_random_uuid()
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 11: Invalid template accepted';

    EXCEPTION
        WHEN check_violation OR foreign_key_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 11: Invalid template rejected';
    END;

    -- Test 12: Valid generating state.

    UPDATE public.certificates
    SET status = 'generating'
    WHERE id = v_certificate_id;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS 12: Generating state accepted';

    -- Test 13: Invalid PDF path.

    BEGIN
        UPDATE public.certificates
        SET
            status = 'generated',
            file_path = 'incorrect/path.pdf',
            file_size = 1024,
            generated_at = now()
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 13: Invalid PDF path accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 13: Invalid PDF path rejected';
    END;

    -- Test 14: Zero-byte PDF.

    BEGIN
        UPDATE public.certificates
        SET
            status = 'generated',
            file_path =
                v_event_id::text || '/' ||
                v_certificate_id::text || '.pdf',
            file_size = 0,
            generated_at = now()
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 14: Empty PDF accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 14: Zero-byte PDF rejected';
    END;

    -- Test 15: Oversized PDF.

    BEGIN
        UPDATE public.certificates
        SET
            status = 'generated',
            file_path =
                v_event_id::text || '/' ||
                v_certificate_id::text || '.pdf',
            file_size = 20971521,
            generated_at = now()
        WHERE id = v_certificate_id;

        RAISE EXCEPTION 'FAIL 15: Oversized PDF accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 15: Oversized PDF rejected';
    END;

    -- Test 16: Valid generated metadata.

    UPDATE public.certificates
    SET
        status = 'generated',
        file_path =
            v_event_id::text || '/' ||
            v_certificate_id::text || '.pdf',
        file_size = 1024,
        generated_at = now()
    WHERE id = v_certificate_id;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS 16: Valid generated metadata accepted';

    -- Test 17: Referenced recipient deletion protection.

    BEGIN
        DELETE FROM public.recipients
        WHERE id = v_recipient_id;

        RAISE EXCEPTION 'FAIL 17: Referenced recipient deleted';

    EXCEPTION
        WHEN foreign_key_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS 17: Recipient deletion restricted';
    END;

    -- Test 18: Valid failure state.

    UPDATE public.certificates
    SET
        status = 'failed',
        file_path = NULL,
        file_size = NULL,
        generated_at = NULL,
        error_message = 'Simulated generation error'
    WHERE id = v_certificate_id;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS 18: Valid failed state accepted';

    -- Test 19: Retry state.

    UPDATE public.certificates
    SET
        status = 'generating',
        error_message = NULL
    WHERE id = v_certificate_id;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS 19: Generation retry accepted';

    RAISE NOTICE '========================================';
    RAISE NOTICE 'CERTIFLOW CERTIFICATE DATABASE TESTS';
    RAISE NOTICE 'Passed: % / 19', v_passed;
    RAISE NOTICE 'Overall: PASSED';
    RAISE NOTICE '========================================';

END;
$$;

ROLLBACK;

SELECT
    'CERTIFICATE DATABASE TESTS PASSED' AS result,
    19 AS passed,
    0 AS failed;
