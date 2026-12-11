begin;

-- =====================================================
-- CERTIFLOW DATABASE MIGRATION 002
-- Events, Categories and Certificate Templates
-- =====================================================

-- 1. Events
create table public.events (
    id uuid primary key default gen_random_uuid(),

    name text not null
        check (char_length(btrim(name)) between 1 and 200),

    description text not null default '',
    event_date date not null,

    venue text not null default '',
    organizer text not null default '',

    status text not null default 'draft'
        check (status in (
            'draft',
            'active',
            'completed',
            'archived'
        )),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. Event categories
create table public.categories (
    id uuid primary key default gen_random_uuid(),

    event_id uuid not null
        references public.events(id) on delete restrict,

    name text not null
        check (char_length(btrim(name)) between 1 and 100),

    description text not null default '',

    color text not null default '#6366f1'
        check (color ~ '^#[0-9a-fA-F]{6}$'),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (event_id, id)
);

-- Case-insensitive unique category names per event
create unique index categories_event_name_unique
on public.categories (
    event_id,
    lower(btrim(name))
);

-- 3. Certificate templates
create table public.certificate_templates (
    id uuid primary key default gen_random_uuid(),

    name text not null
        check (char_length(btrim(name)) between 1 and 150),

    description text not null default '',

    file_path text not null unique,
    original_filename text not null,

    file_type text not null
        check (file_type in (
            'image/png',
            'image/jpeg',
            'application/pdf'
        )),

    file_size bigint not null
        check (file_size between 1 and 10485760),

    width numeric not null check (width > 0),
    height numeric not null check (height > 0),

    name_x numeric not null default 50
        check (name_x between 0 and 100),

    name_y numeric not null default 55
        check (name_y between 0 and 100),

    font_family text not null default 'TimesRoman'
        check (font_family in (
            'Helvetica',
            'HelveticaBold',
            'HelveticaOblique',
            'TimesRoman',
            'TimesRomanBold',
            'TimesRomanItalic',
            'Courier'
        )),

    font_size numeric not null default 32
        check (font_size between 8 and 150),

    font_color text not null default '#172033'
        check (font_color ~ '^#[0-9a-fA-F]{6}$'),

    text_align text not null default 'center'
        check (text_align in ('left', 'center', 'right')),

    max_text_width numeric not null default 80
        check (max_text_width > 0
               and max_text_width <= 100),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 4. Category-to-template assignments
create table public.category_templates (
    category_id uuid primary key
        references public.categories(id) on delete restrict,

    template_id uuid not null
        references public.certificate_templates(id)
        on delete restrict,

    assigned_at timestamptz not null default now()
);

-- 5. Performance indexes
create index events_status_idx
on public.events(status);

create index events_date_idx
on public.events(event_date);

create index categories_event_idx
on public.categories(event_id);

create index category_templates_template_idx
on public.category_templates(template_id);

-- 6. Automatic updated_at function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

-- 7. Automatic timestamp triggers
create trigger events_updated_at
before update on public.events
for each row
execute function public.set_updated_at();

create trigger categories_updated_at
before update on public.categories
for each row
execute function public.set_updated_at();

create trigger templates_updated_at
before update on public.certificate_templates
for each row
execute function public.set_updated_at();

-- 8. Enable Row Level Security
alter table public.events enable row level security;
alter table public.categories enable row level security;
alter table public.certificate_templates enable row level security;
alter table public.category_templates enable row level security;

-- 9. Revoke default permissions
revoke all on table
    public.events,
    public.categories,
    public.certificate_templates,
    public.category_templates
from public, anon, authenticated;

-- 10. Grant necessary authenticated API permissions
grant select, insert, update, delete on table
    public.events,
    public.categories,
    public.certificate_templates,
    public.category_templates
to authenticated;

-- 11. Administrator-only security policies
create policy "Administrator manages events"
on public.events
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Administrator manages categories"
on public.categories
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Administrator manages templates"
on public.certificate_templates
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Administrator manages template assignments"
on public.category_templates
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

commit;
