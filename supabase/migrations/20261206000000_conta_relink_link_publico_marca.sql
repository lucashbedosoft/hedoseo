-- 1. FK ON UPDATE CASCADE on public.accounts(id) for orphan account relinking
alter table public.subscriptions drop constraint if exists subscriptions_account_id_fkey;
alter table public.subscriptions add constraint subscriptions_account_id_fkey
  foreign key (account_id) references public.accounts(id) on update cascade on delete cascade;

alter table public.payments drop constraint if exists payments_account_id_fkey;
alter table public.payments add constraint payments_account_id_fkey
  foreign key (account_id) references public.accounts(id) on update cascade on delete cascade;

alter table public.kiwify_events drop constraint if exists kiwify_events_account_id_fkey;
alter table public.kiwify_events add constraint kiwify_events_account_id_fkey
  foreign key (account_id) references public.accounts(id) on update cascade on delete set null;

alter table public.stripe_events drop constraint if exists stripe_events_account_id_fkey;
alter table public.stripe_events add constraint stripe_events_account_id_fkey
  foreign key (account_id) references public.accounts(id) on update cascade on delete set null;

alter table public.muted_issues drop constraint if exists muted_issues_account_id_fkey;
alter table public.muted_issues add constraint muted_issues_account_id_fkey
  foreign key (account_id) references public.accounts(id) on update cascade on delete cascade;

-- 2. Public share token on public.audits
alter table public.audits
  add column if not exists share_token text unique,
  add column if not exists shared_at timestamptz;

create unique index if not exists audits_share_token_idx
  on public.audits (share_token)
  where share_token is not null;

-- 3. Server-side agency brand on public.accounts
alter table public.accounts
  add column if not exists brand_name text check (brand_name is null or char_length(brand_name) <= 80),
  add column if not exists brand_contact text check (brand_contact is null or char_length(brand_contact) <= 120),
  add column if not exists brand_logo text check (brand_logo is null or char_length(brand_logo) <= 200000);
