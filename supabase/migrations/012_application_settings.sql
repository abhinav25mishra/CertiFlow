BEGIN;

CREATE TABLE public.certiflow_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1
        CHECK (id = 1),

    organization_name TEXT NOT NULL DEFAULT 'CertiFlow'
        CHECK (
            char_length(btrim(organization_name)) BETWEEN 1 AND 150
            AND organization_name !~ '[[:cntrl:]]'
        ),

    sender_name TEXT NOT NULL DEFAULT 'CertiFlow'
        CHECK (
            char_length(btrim(sender_name)) BETWEEN 1 AND 100
            AND sender_name !~ '[[:cntrl:]]'
        ),

    email_subject TEXT NOT NULL
        DEFAULT 'Your certificate for {{event}}'
        CHECK (
            char_length(btrim(email_subject)) BETWEEN 1 AND 200
            AND email_subject !~ '[[:cntrl:]]'
        ),

    email_body TEXT NOT NULL
        DEFAULT E'Dear {{name}},\n\nThank you for being a part of {{event}}.\n\nPlease find attached your certificate for the category {{category}}.\n\nBest regards,\nEvent Organizing Committee'
        CHECK (
            char_length(btrim(email_body)) BETWEEN 1 AND 10000
        ),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.certiflow_settings (id)
VALUES (1);

ALTER TABLE public.certiflow_settings
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.certiflow_settings
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.certiflow_settings
TO authenticated;

GRANT UPDATE (
    organization_name,
    sender_name,
    email_subject,
    email_body
)
ON public.certiflow_settings
TO authenticated;

CREATE POLICY settings_admin_select
ON public.certiflow_settings
FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));

CREATE POLICY settings_admin_update
ON public.certiflow_settings
FOR UPDATE TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));

CREATE TRIGGER settings_updated_at
BEFORE UPDATE ON public.certiflow_settings
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

COMMIT;
