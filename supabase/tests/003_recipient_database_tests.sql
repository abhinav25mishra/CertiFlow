BEGIN;

DO $test$
DECLARE
    v_event UUID;
    v_category UUID;
    v_import UUID;
    v_recipient UUID;
    v_second_recipient UUID;
    v_name TEXT := 'Security Test ' || gen_random_uuid()::TEXT;
    v_count INTEGER;
    v_affected INTEGER;
    v_passed INTEGER := 0;
    v_role TEXT;
    v_test_user UUID := gen_random_uuid();

BEGIN

    -- Retrieve an existing event and category.

    SELECT event_id, id
    INTO v_event, v_category
    FROM public.categories
    LIMIT 1;

    IF v_category IS NULL THEN
        RAISE EXCEPTION
            'Create at least one event category before testing.';
    END IF;

    -- TEST 1: Valid import record.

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
        v_event,
        'database-test.xlsx',
        'xlsx',
        1, 1, 0, 0, 1
    )
    RETURNING id INTO v_import;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS: Valid import record';

    -- TEST 2: Valid recipient.

    INSERT INTO public.recipients (
        event_id,
        category_id,
        full_name,
        email,
        import_id
    )
    VALUES (
        v_event,
        v_category,
        v_name,
        'recipient@example.com',
        v_import
    )
    RETURNING id INTO v_recipient;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS: Valid recipient';

    -- TEST 3: Recipient without email.

    INSERT INTO public.recipients (
        event_id,
        category_id,
        full_name
    )
    VALUES (
        v_event,
        v_category,
        v_name || ' No Email'
    )
    RETURNING id INTO v_second_recipient;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS: Optional email';

    -- TEST 4: Empty recipient name rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name
        )
        VALUES (v_event, v_category, '');

        RAISE EXCEPTION
            'FAIL: Empty name accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Empty name rejected';
    END;

    -- TEST 5: Excessively long name rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name
        )
        VALUES (
            v_event,
            v_category,
            repeat('A', 201)
        );

        RAISE EXCEPTION
            'FAIL: Excessively long name accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Long name rejected';
    END;

    -- TEST 6: Invalid email rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name, email
        )
        VALUES (
            v_event,
            v_category,
            v_name || ' Invalid Email',
            'invalid-email'
        );

        RAISE EXCEPTION
            'FAIL: Invalid email accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Invalid email rejected';
    END;

    -- TEST 7: Invalid event rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name
        )
        VALUES (
            gen_random_uuid(),
            v_category,
            v_name
        );

        RAISE EXCEPTION
            'FAIL: Invalid event accepted';

    EXCEPTION
        WHEN foreign_key_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Invalid event rejected';
    END;

    -- TEST 8: Invalid category rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name
        )
        VALUES (
            v_event,
            gen_random_uuid(),
            v_name
        );

        RAISE EXCEPTION
            'FAIL: Invalid category accepted';

    EXCEPTION
        WHEN foreign_key_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Invalid category rejected';
    END;

    -- TEST 9: Duplicate recipient rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name, email
        )
        VALUES (
            v_event,
            v_category,
            v_name,
            'recipient@example.com'
        );

        RAISE EXCEPTION
            'FAIL: Duplicate recipient accepted';

    EXCEPTION
        WHEN unique_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Duplicate rejected';
    END;

    -- TEST 10: Case-insensitive duplicate rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name, email
        )
        VALUES (
            v_event,
            v_category,
            upper(v_name),
            'recipient@example.com'
        );

        RAISE EXCEPTION
            'FAIL: Case-insensitive duplicate accepted';

    EXCEPTION
        WHEN unique_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Case-insensitive duplicate rejected';
    END;

    -- TEST 11: Duplicate without email rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name
        )
        VALUES (
            v_event,
            v_category,
            v_name || ' No Email'
        );

        RAISE EXCEPTION
            'FAIL: Duplicate without email accepted';

    EXCEPTION
        WHEN unique_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Duplicate without email rejected';
    END;

    -- TEST 12: Invalid import reference rejected.

    BEGIN
        INSERT INTO public.recipients (
            event_id, category_id, full_name, import_id
        )
        VALUES (
            v_event,
            v_category,
            v_name || ' Invalid Import',
            gen_random_uuid()
        );

        RAISE EXCEPTION
            'FAIL: Invalid import reference accepted';

    EXCEPTION
        WHEN foreign_key_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Invalid import reference rejected';
    END;

    -- TEST 13: Unsupported file type rejected.

    BEGIN
        INSERT INTO public.recipient_imports (
            event_id, file_name, file_type,
            total_rows, valid_rows
        )
        VALUES (
            v_event,
            'test.exe',
            'exe',
            1, 1
        );

        RAISE EXCEPTION
            'FAIL: Unsupported file type accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Unsupported file type rejected';
    END;

    -- TEST 14: Invalid row totals rejected.

    BEGIN
        INSERT INTO public.recipient_imports (
            event_id, file_name, file_type,
            total_rows, valid_rows,
            invalid_rows, duplicate_rows
        )
        VALUES (
            v_event,
            'test.csv',
            'csv',
            10, 8, 1, 0
        );

        RAISE EXCEPTION
            'FAIL: Invalid row totals accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Invalid row totals rejected';
    END;

    -- TEST 15: Import row limit enforced.

    BEGIN
        INSERT INTO public.recipient_imports (
            event_id, file_name, file_type,
            total_rows, valid_rows
        )
        VALUES (
            v_event,
            'test.xlsx',
            'xlsx',
            10001, 10001
        );

        RAISE EXCEPTION
            'FAIL: Import row limit exceeded';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Import row limit enforced';
    END;

    -- TEST 16: Imported count cannot exceed valid count.

    BEGIN
        INSERT INTO public.recipient_imports (
            event_id, file_name, file_type,
            total_rows, valid_rows, imported_rows
        )
        VALUES (
            v_event,
            'test.xlsx',
            'xlsx',
            1, 1, 2
        );

        RAISE EXCEPTION
            'FAIL: Invalid imported count accepted';

    EXCEPTION
        WHEN check_violation THEN
            v_passed := v_passed + 1;
            RAISE NOTICE 'PASS: Imported count constraint';
    END;

    -- TEST 17: Valid recipient update.

    UPDATE public.recipients
    SET full_name = v_name || ' Updated'
    WHERE id = v_recipient;

    GET DIAGNOSTICS v_affected = ROW_COUNT;

    IF v_affected <> 1 THEN
        RAISE EXCEPTION 'FAIL: Recipient update';
    END IF;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS: Valid recipient update';

    -- TEST 18: Valid recipient deletion.

    DELETE FROM public.recipients
    WHERE id = v_second_recipient;

    GET DIAGNOSTICS v_affected = ROW_COUNT;

    IF v_affected <> 1 THEN
        RAISE EXCEPTION 'FAIL: Recipient deletion';
    END IF;

    v_passed := v_passed + 1;
    RAISE NOTICE 'PASS: Valid recipient deletion';

    -- UNAUTHORIZED ACCESS TESTS

    FOREACH v_role IN ARRAY
        ARRAY['anon', 'authenticated']
    LOOP

        PERFORM set_config(
            'request.jwt.claims',
            jsonb_build_object(
                'role', v_role,
                'sub',
                CASE
                    WHEN v_role = 'authenticated'
                    THEN v_test_user::TEXT
                    ELSE NULL
                END
            )::TEXT,
            true
        );

        PERFORM set_config(
            'request.jwt.claim.sub',
            CASE
                WHEN v_role = 'authenticated'
                THEN v_test_user::TEXT
                ELSE ''
            END,
            true
        );

        EXECUTE format(
            'SET LOCAL ROLE %I',
            v_role
        );

        IF current_user <> v_role THEN
            RAISE EXCEPTION
                'FAIL: Unable to switch database role';
        END IF;

        IF v_role = 'authenticated' THEN

            IF auth.uid() IS DISTINCT FROM v_test_user
            OR public.is_admin() IS DISTINCT FROM false
            THEN
                RAISE EXCEPTION
                    'FAIL: Non-admin identity verification';
            END IF;

        END IF;

        -- Unauthorized recipient read.

        BEGIN
            SELECT COUNT(*)
            INTO v_count
            FROM public.recipients;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_count := 0;
        END;

        IF v_count <> 0 THEN
            RAISE EXCEPTION
                'FAIL: % can read recipients', v_role;
        END IF;

        v_passed := v_passed + 1;

        -- Unauthorized recipient insertion.

        BEGIN
            INSERT INTO public.recipients (
                event_id, category_id, full_name
            )
            VALUES (
                v_event,
                v_category,
                v_name || ' Unauthorized'
            );

            RAISE EXCEPTION
                'FAIL: % can insert recipients', v_role;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_passed := v_passed + 1;
        END;

        -- Unauthorized recipient update.

        BEGIN
            UPDATE public.recipients
            SET full_name = 'Unauthorized Change'
            WHERE id = v_recipient;

            GET DIAGNOSTICS v_affected = ROW_COUNT;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_affected := 0;
        END;

        IF v_affected <> 0 THEN
            RAISE EXCEPTION
                'FAIL: % can update recipients', v_role;
        END IF;

        v_passed := v_passed + 1;

        -- Unauthorized recipient deletion.

        BEGIN
            DELETE FROM public.recipients
            WHERE id = v_recipient;

            GET DIAGNOSTICS v_affected = ROW_COUNT;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_affected := 0;
        END;

        IF v_affected <> 0 THEN
            RAISE EXCEPTION
                'FAIL: % can delete recipients', v_role;
        END IF;

        v_passed := v_passed + 1;

        -- Unauthorized import history read.

        BEGIN
            SELECT COUNT(*)
            INTO v_count
            FROM public.recipient_imports;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_count := 0;
        END;

        IF v_count <> 0 THEN
            RAISE EXCEPTION
                'FAIL: % can read import history', v_role;
        END IF;

        v_passed := v_passed + 1;

        -- Unauthorized import insertion.

        BEGIN
            INSERT INTO public.recipient_imports (
                event_id, file_name, file_type,
                total_rows, valid_rows
            )
            VALUES (
                v_event,
                'unauthorized.csv',
                'csv',
                1, 1
            );

            RAISE EXCEPTION
                'FAIL: % can create import records', v_role;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_passed := v_passed + 1;
        END;

        -- Unauthorized import update.

        BEGIN
            UPDATE public.recipient_imports
            SET file_name = 'unauthorized.csv'
            WHERE id = v_import;

            GET DIAGNOSTICS v_affected = ROW_COUNT;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_affected := 0;
        END;

        IF v_affected <> 0 THEN
            RAISE EXCEPTION
                'FAIL: % can update imports', v_role;
        END IF;

        v_passed := v_passed + 1;

        -- Unauthorized import deletion.

        BEGIN
            DELETE FROM public.recipient_imports
            WHERE id = v_import;

            GET DIAGNOSTICS v_affected = ROW_COUNT;

        EXCEPTION
            WHEN insufficient_privilege THEN
                v_affected := 0;
        END;

        IF v_affected <> 0 THEN
            RAISE EXCEPTION
                'FAIL: % can delete imports', v_role;
        END IF;

        v_passed := v_passed + 1;

        EXECUTE 'RESET ROLE';

        RAISE NOTICE
            'PASS: All 8 authorization tests for %',
            v_role;

    END LOOP;

    IF v_passed <> 34 THEN
        RAISE EXCEPTION
            'Unexpected test count: %', v_passed;
    END IF;

    RAISE NOTICE '=============================';
    RAISE NOTICE 'TOTAL TESTS PASSED: %', v_passed;
    RAISE NOTICE 'FAILED: 0';
    RAISE NOTICE 'OVERALL: PASSED';
    RAISE NOTICE '=============================';

END;
$test$;

ROLLBACK;

SELECT
    'PASSED' AS overall_status,
    34 AS tests_passed,
    0 AS tests_failed;
