-- Reference Postgres schema for future Supabase integration.
-- Matches src/services/repositories/supabaseRepository.ts row types.

create extension if not exists "pgcrypto";

-- Account model: one person = one account (one Libepan ID), owning up
-- to 5 profiles. Auth identity maps to the account, NOT to a profile;
-- everything social (posts, follows, fan clubs, notifications) hangs
-- off profiles, so switching profiles switches the whole viewpoint.
create table if not exists public.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Public, stable identifier for the person (distinct from handles).
  libepan_id text not null unique,
  email text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  handle text not null unique,
  display_name text not null,
  bio text not null default '',
  -- Optional website shown on the profile (normalized http/https URL).
  link_url text,
  avatar_color text not null default '#1D9BF0',
  avatar_url text,
  banner_color text not null default '#1D9BF0',
  banner_url text,
  verified boolean not null default false,
  -- Private (locked) account: only approved followers see posts/media/lists.
  -- Kept for compatibility; always kept in sync with profile_mode
  -- (is_private = (profile_mode = 'private')). profile_mode is the source
  -- of truth: 'private' | 'public' | 'creator' (creator = public plus the
  -- Creator Hub insights tab).
  is_private boolean not null default false,
  profile_mode text not null default 'public'
    check (profile_mode in ('private', 'public', 'creator')),
  -- Operator moderation state, set from the management console only:
  -- 'suspended' (temporary) and 'banned' (permanent) hide all of the
  -- profile's content and replace its profile page with a notice.
  moderation_status text not null default 'active'
    check (moderation_status in ('active', 'suspended', 'banned')),
  followers_count integer not null default 0,
  following_count integer not null default 0,
  posts_count integer not null default 0,
  interests text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

-- Pending follow requests to private accounts. Approving one inserts into
-- public.follows and deletes the request row; rejecting just deletes it.
create table if not exists public.follow_requests (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (requester_id, target_id),
  check (requester_id <> target_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) <= 500),
  reply_to_post_id uuid references public.posts (id) on delete set null,
  repost_of_post_id uuid references public.posts (id) on delete set null,
  hashtags text[] not null default '{}',
  mentions text[] not null default '{}',
  topics text[] not null default '{}',
  language text not null default 'ja',
  replies_count integer not null default 0,
  reposts_count integer not null default 0,
  likes_count integer not null default 0,
  bookmarks_count integer not null default 0,
  views_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_author_created_idx on public.posts (author_id, created_at desc);
create index if not exists posts_reply_to_idx on public.posts (reply_to_post_id) where reply_to_post_id is not null;
create index if not exists posts_topics_gin_idx on public.posts using gin (topics);
create index if not exists posts_hashtags_gin_idx on public.posts using gin (hashtags);

create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  url text,
  accent_start text not null default '#1D9BF0',
  accent_end text not null default '#0F1419',
  caption text not null default '',
  aspect_ratio real not null default 1.777,
  alt_text text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.post_reposts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.post_bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('like', 'repost', 'reply', 'follow', 'mention')),
  post_id uuid references public.posts (id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_recipient_idx
  on public.notifications (recipient_id, created_at desc);

-- Implicit/explicit engagement events feeding the timeline ranking algorithm
create table if not exists public.user_interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete cascade,
  action_type text not null check (action_type in ('like', 'repost', 'reply', 'bookmark', 'follow', 'view')),
  topics text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists user_interactions_user_idx
  on public.user_interactions (user_id, created_at desc);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  subtitle text not null default '',
  body text not null default '',
  cover_start text not null default '#0F172A',
  cover_end text not null default '#1D9BF0',
  cover_image_url text,
  tags text[] not null default '{}',
  reading_minutes integer not null default 1,
  status text not null default 'draft' check (status in ('draft', 'published')),
  replies_count integer not null default 0,
  reposts_count integer not null default 0,
  likes_count integer not null default 0,
  bookmarks_count integer not null default 0,
  views_count integer not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists articles_published_at_idx
  on public.articles (published_at desc) where status = 'published';
create index if not exists articles_tags_gin_idx
  on public.articles using gin (tags);

alter table public.posts
  add column if not exists article_id uuid references public.articles (id) on delete set null;

-- Post editing / pinning (one pinned post per author, enforced by partial index)
alter table public.posts
  add column if not exists edited_at timestamptz,
  add column if not exists pinned boolean not null default false;

-- Prior versions of an edited post, oldest first:
-- [{"content": "...", "created_at": "..."}] so readers can audit edits.
alter table public.posts
  add column if not exists edit_history jsonb not null default '[]'::jsonb;

create unique index if not exists posts_one_pinned_per_author_idx
  on public.posts (author_id) where pinned;

-- Who may reply (chosen in the composer)
alter table public.posts
  add column if not exists reply_scope text not null default 'everyone'
    check (reply_scope in ('everyone', 'following', 'verified'));

-- Basic Row Level Security outlines (enable when Supabase Auth is connected)
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.articles enable row level security;
alter table public.follows enable row level security;
alter table public.follow_requests enable row level security;

-- Private-account RLS outline:
--   profiles: SELECT for everyone (name/handle/avatar stay discoverable);
--             UPDATE only self. is_private gates content, not identity.
--   posts/articles/post_media: SELECT when the author is public, is
--             auth.uid(), or a follows row (auth.uid() -> author) exists.
--   follows:  SELECT when either side is public, is auth.uid(), or
--             auth.uid() follows that side (lists of private accounts are
--             followers-only).
--   follow_requests: SELECT/INSERT/DELETE for the requester; SELECT/DELETE
--             (approve/reject) for the target.
alter table public.post_likes enable row level security;
alter table public.post_reposts enable row level security;
alter table public.post_bookmarks enable row level security;
alter table public.notifications enable row level security;
alter table public.user_interactions enable row level security;

-- Fan clubs (Weverse-style members-only communities).
-- Paid subscriptions are a future tier: subscription_enabled stays false
-- and no billing columns exist yet.
create table if not exists public.fan_clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text not null default '',
  cover_start text not null default '#0F172A',
  cover_end text not null default '#1D9BF0',
  cover_image_url text,
  icon_color text not null default '#1D9BF0',
  category text not null default 'other'
    check (category in ('music', 'creator', 'tech', 'lifestyle', 'game', 'other')),
  member_count integer not null default 1,
  subscription_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.fan_club_members (
  club_id uuid not null references public.fan_clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create table if not exists public.fan_club_posts (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.fan_clubs (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'image', 'video', 'article')),
  content text not null default '',
  image_url text,
  image_start text,
  image_end text,
  video_id text,
  article_id uuid references public.articles (id) on delete set null,
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Comments on members-only posts. Only the club owner creates posts;
-- every member (owner included) can comment.
create table if not exists public.fan_club_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.fan_club_posts (id) on delete cascade,
  club_id uuid not null references public.fan_clubs (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now()
);

-- One fan club per profile.
create unique index if not exists fan_clubs_one_per_owner_idx
  on public.fan_clubs (owner_id);

create index if not exists fan_club_posts_club_created_idx
  on public.fan_club_posts (club_id, created_at desc);
create index if not exists fan_club_post_comments_post_created_idx
  on public.fan_club_post_comments (post_id, created_at);
create index if not exists fan_club_members_user_idx
  on public.fan_club_members (user_id);

alter table public.fan_clubs enable row level security;
alter table public.fan_club_members enable row level security;
alter table public.fan_club_posts enable row level security;
alter table public.fan_club_post_comments enable row level security;

-- RLS policy outline (write the actual policies when Supabase Auth lands):
--   fan_clubs:        SELECT for everyone (discovery/search + preview);
--                     INSERT only where owner_id = auth.uid() AND the owner
--                     profile is creator mode (profiles.profile_mode =
--                     'creator'); joining/discovery stay open to all modes.
--                     The unique index on owner_id enforces one per profile;
--                     UPDATE/DELETE only by the owner.
--   fan_club_members: SELECT for everyone (member counts / joined state);
--                     INSERT/DELETE only for self (user_id = auth.uid()),
--                     and the owner row cannot be deleted.
--   fan_club_posts:   SELECT only when a fan_club_members row exists for
--                     (club_id, auth.uid()) — this is what makes the content
--                     members-only; INSERT only when auth.uid() is the club
--                     owner (fan_clubs.owner_id) — members cannot post;
--                     UPDATE/DELETE only by author.
--   fan_club_post_comments:
--                     SELECT/INSERT only when a fan_club_members row exists
--                     for (club_id, auth.uid()) and author_id = auth.uid() on
--                     INSERT; DELETE only by the comment author.

-- Profile cap: at most 5 profiles per account. A plain CHECK cannot
-- count sibling rows, so enforce with a trigger (or in the RPC that
-- creates profiles) like:
--   create function public.enforce_profile_cap() returns trigger as $$
--   begin
--     if (select count(*) from public.profiles
--         where account_id = new.account_id) >= 5 then
--       raise exception 'profile limit reached (max 5 per account)';
--     end if;
--     return new;
--   end $$ language plpgsql;
--   create trigger profiles_cap before insert on public.profiles
--     for each row execute function public.enforce_profile_cap();
-- Deleting the last profile is rejected in the same layer; deleting
-- the account cascades to all of its profiles and their content.
create index if not exists profiles_account_idx
  on public.profiles (account_id);

alter table public.accounts enable row level security;

-- Account/profile RLS outline:
--   accounts: SELECT/UPDATE only self (id = auth.uid()).
--   profiles: SELECT for everyone (identity stays discoverable);
--             INSERT/UPDATE/DELETE only where account_id = auth.uid()
--             (the cap trigger bounds INSERT; last-profile deletion is
--             rejected above). Content tables keep referencing
--             profiles(id); "self" checks compare the active profile
--             id, which the client sends and the server validates
--             against profiles.account_id = auth.uid().

-- Safety: reports, blocks and mutes. Reports are reviewed by operators in
-- the management console (libepan-manage); blocks/mutes are per profile,
-- so switching profiles switches the viewpoint.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'user')),
  target_post_id uuid references public.posts (id) on delete set null,
  -- Author of the reported post, or the reported profile itself.
  target_user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null
    check (reason in ('spam', 'harassment', 'hate', 'violence', 'sexual',
                      'misinformation', 'impersonation', 'other')),
  detail text,
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  -- Operator account that closed the report (management console identity,
  -- not a profile); kept as text so console auth stays decoupled.
  resolved_by text,
  check (target_type = 'user' or target_post_id is not null)
);

create index if not exists reports_status_created_idx
  on public.reports (status, created_at desc);
create index if not exists reports_target_user_idx
  on public.reports (target_user_id, created_at desc);
-- One open report per reporter/target/reason; duplicates are not stacked.
create unique index if not exists reports_one_open_per_reporter_idx
  on public.reports (reporter_id, target_type, target_user_id,
                     coalesce(target_post_id, '00000000-0000-0000-0000-000000000000'::uuid),
                     reason)
  where status in ('open', 'reviewing');

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.mutes (
  muter_id uuid not null references public.profiles (id) on delete cascade,
  muted_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);

create index if not exists blocks_blocked_idx on public.blocks (blocked_id);
create index if not exists mutes_muted_idx on public.mutes (muted_id);

alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.mutes enable row level security;

-- Safety RLS outline:
--   reports: INSERT/SELECT only own (reporter_id is the active profile);
--            status changes and moderation actions are operator-only and
--            run server-side from the management console. The
--            service_role key bypasses RLS, so it must live only on the
--            server (console backend / Edge Functions) and must NEVER be
--            shipped in the client or as an EXPO_PUBLIC_ variable; the
--            client only ever uses the anon key under RLS.
--   blocks/mutes: SELECT/INSERT/DELETE only own rows; the target is
--            never notified. Feed/search queries exclude blocked and
--            muted authors, and all content of profiles whose
--            moderation_status is not 'active'.
