BEGIN;

ALTER TABLE public.certificate_distributions
ADD COLUMN delivery_mode TEXT NOT NULL
DEFAULT 'test'
CHECK (
    delivery_mode IN (
        'simulation',
        'test',
        'live'
    )
);

UPDATE public.certificate_distributions
SET delivery_mode =
    CASE
        WHEN is_test THEN 'test'
        ELSE 'live'
    END;

ALTER TABLE public.certificate_distributions
ADD CONSTRAINT distribution_mode_consistency
CHECK (
    is_test = (delivery_mode <> 'live')
);

ALTER TABLE public.certificate_distributions
DROP CONSTRAINT distribution_unique_delivery;

ALTER TABLE public.certificate_distributions
ADD CONSTRAINT distribution_unique_delivery_mode
UNIQUE (
    certificate_id,
    certificate_revision,
    recipient_email,
    delivery_mode
);

ALTER TABLE public.certificate_distributions
ADD CONSTRAINT distribution_simulation_reference
CHECK (
    status <> 'accepted'
    OR
    (
        delivery_mode = 'simulation'
        AND provider_message_id LIKE 'simulation-%'
    )
    OR
    (
        delivery_mode <> 'simulation'
        AND provider_message_id NOT LIKE 'simulation-%'
    )
);

CREATE OR REPLACE FUNCTION
    public.protect_distribution_delivery_mode()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.delivery_mode
        IS DISTINCT FROM OLD.delivery_mode
    THEN
        RAISE EXCEPTION
            'Distribution delivery mode cannot be changed.';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_distribution_delivery_mode
BEFORE UPDATE
ON public.certificate_distributions
FOR EACH ROW
EXECUTE FUNCTION
    public.protect_distribution_delivery_mode();

REVOKE EXECUTE
ON FUNCTION public.protect_distribution_delivery_mode()
FROM PUBLIC, anon, authenticated;

COMMIT;
