BEGIN;

SET LOCAL plpgsql.check_asserts = on;

LOCK TABLE public.distribution_quota_windows
IN SHARE ROW EXCLUSIVE MODE NOWAIT;

CREATE TEMP TABLE quota_test (
    id INTEGER PRIMARY KEY,
    status TEXT NOT NULL,
    delivery_mode TEXT NOT NULL
);

CREATE TRIGGER quota_test_trigger
AFTER INSERT OR UPDATE ON quota_test
FOR EACH ROW
EXECUTE FUNCTION public.enforce_distribution_quota();

DO $$
DECLARE
    d TIMESTAMPTZ :=
        date_trunc('day', now() AT TIME ZONE 'UTC')
        AT TIME ZONE 'UTC';
    m TIMESTAMPTZ := date_trunc('minute', now());
BEGIN
    INSERT INTO public.distribution_quota_windows
    VALUES
        ('simulation', 'day', d, 1),
        ('simulation', 'minute', m, 1),
        ('real', 'day', d, 1),
        ('real', 'minute', m, 1)
    ON CONFLICT (scope, window_kind, window_start)
    DO UPDATE SET attempts = 1;

    INSERT INTO quota_test
    VALUES (1, 'sending', 'simulation');

    ASSERT (
        SELECT attempts = 2
        FROM public.distribution_quota_windows
        WHERE scope = 'simulation'
        AND window_kind = 'day' AND window_start = d
    ), 'Test 1: Reservation failed';

    INSERT INTO quota_test
    VALUES (1, 'sending', 'simulation')
    ON CONFLICT DO NOTHING;

    ASSERT (
        SELECT attempts = 2
        FROM public.distribution_quota_windows
        WHERE scope = 'simulation'
        AND window_kind = 'day' AND window_start = d
    ), 'Test 2: Duplicate counted';

    UPDATE quota_test SET status = 'failed' WHERE id = 1;

    ASSERT (
        SELECT attempts = 2
        FROM public.distribution_quota_windows
        WHERE scope = 'simulation'
        AND window_kind = 'day' AND window_start = d
    ), 'Test 3: Failure counted twice';

    UPDATE quota_test SET status = 'sending' WHERE id = 1;

    ASSERT (
        SELECT attempts = 3
        FROM public.distribution_quota_windows
        WHERE scope = 'simulation'
        AND window_kind = 'day' AND window_start = d
    ), 'Test 4: Retry not counted';

    UPDATE quota_test SET status = 'accepted' WHERE id = 1;

    ASSERT (
        SELECT attempts = 3
        FROM public.distribution_quota_windows
        WHERE scope = 'simulation'
        AND window_kind = 'day' AND window_start = d
    ), 'Test 5: Completion counted twice';

    UPDATE public.distribution_quota_windows
    SET attempts = 60
    WHERE scope = 'simulation'
    AND window_kind = 'minute' AND window_start = m;

    BEGIN
        INSERT INTO quota_test
        VALUES (2, 'sending', 'simulation');

        RAISE EXCEPTION 'Minute limit bypassed';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        ASSERT SQLERRM = 'CERTIFLOW_RATE_LIMIT_EXCEEDED',
            'Test 6: Minute protection failed';
    END;

    ASSERT (
        SELECT attempts = 3
        FROM public.distribution_quota_windows
        WHERE scope = 'simulation'
        AND window_kind = 'day' AND window_start = d
    ), 'Test 6: Quota rollback failed';

    UPDATE public.distribution_quota_windows
    SET attempts = 1000
    WHERE scope = 'simulation'
    AND window_kind = 'day' AND window_start = d;

    BEGIN
        INSERT INTO quota_test
        VALUES (3, 'sending', 'simulation');

        RAISE EXCEPTION 'Daily limit bypassed';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        ASSERT SQLERRM = 'CERTIFLOW_DAILY_QUOTA_EXCEEDED',
            'Test 7: Daily protection failed';
    END;

    INSERT INTO quota_test VALUES
        (4, 'sending', 'test'),
        (5, 'sending', 'live');

    ASSERT (
        SELECT attempts = 3
        FROM public.distribution_quota_windows
        WHERE scope = 'real'
        AND window_kind = 'day' AND window_start = d
    ), 'Test 8: Shared quota failed';

    RAISE NOTICE 'All 8 quota tests PASSED';
END;
$$;

ROLLBACK;
