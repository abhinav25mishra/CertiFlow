BEGIN;

CREATE TABLE public.distribution_quota_windows (
    scope TEXT NOT NULL
        CHECK (scope IN ('simulation', 'real')),

    window_kind TEXT NOT NULL
        CHECK (window_kind IN ('minute', 'day')),

    window_start TIMESTAMPTZ NOT NULL,

    attempts INTEGER NOT NULL
        CHECK (attempts > 0),

    PRIMARY KEY (scope, window_kind, window_start)
);

ALTER TABLE public.distribution_quota_windows
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.distribution_quota_windows
FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.enforce_distribution_quota()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_scope TEXT;
    v_now TIMESTAMPTZ := clock_timestamp();
    v_kind TEXT;
    v_start TIMESTAMPTZ;
    v_limit INTEGER;
BEGIN
    IF NEW.status <> 'sending' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.status <> 'failed' THEN
            RETURN NEW;
        END IF;
    END IF;

    v_scope := CASE
        WHEN NEW.delivery_mode = 'simulation'
        THEN 'simulation'
        ELSE 'real'
    END;

    FOR v_kind, v_start, v_limit IN
        SELECT *
        FROM (
            VALUES
            (
                'day',
                date_trunc('day', v_now AT TIME ZONE 'UTC')
                    AT TIME ZONE 'UTC',
                CASE WHEN v_scope = 'simulation'
                     THEN 1000 ELSE 250 END
            ),
            (
                'minute',
                date_trunc('minute', v_now),
                CASE WHEN v_scope = 'simulation'
                     THEN 60 ELSE 20 END
            )
        ) AS limits(kind, starts_at, max_attempts)
    LOOP
        INSERT INTO public.distribution_quota_windows AS q (
            scope,
            window_kind,
            window_start,
            attempts
        )
        VALUES (v_scope, v_kind, v_start, 1)

        ON CONFLICT (scope, window_kind, window_start)
        DO UPDATE SET attempts = q.attempts + 1
        WHERE q.attempts < v_limit;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P0001',
                MESSAGE = CASE
                    WHEN v_kind = 'day'
                    THEN 'CERTIFLOW_DAILY_QUOTA_EXCEEDED'
                    ELSE 'CERTIFLOW_RATE_LIMIT_EXCEEDED'
                END;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_distribution_quota()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER enforce_distribution_quota_trigger
AFTER INSERT OR UPDATE
ON public.certificate_distributions
FOR EACH ROW
EXECUTE FUNCTION public.enforce_distribution_quota();

COMMIT;
