BEGIN;

GRANT SELECT ON public.certificates TO service_role;

GRANT SELECT ON public.recipients TO service_role;

GRANT SELECT ON public.events TO service_role;

COMMIT;
