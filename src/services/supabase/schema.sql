-- ============================================================================
-- Libepan — Supabase setup (schema + RLS + triggers + storage)
-- ----------------------------------------------------------------------------
-- HOW TO RUN: paste this whole file into the Supabase SQL Editor and run it
-- once. It is written to be safely re-runnable (create-if-not-exists /
-- drop-policy-if-exists / create-or-replace throughout).
--
-- SECURITY MODEL (the repository is public, so assume every table name,
-- column name and the publishable/anon key are known to attackers):
--   * The publishable key grants NOTHING by itself. Every table has RLS
--     enabled with default-deny; only the explicit policies below allow
--     access, and column-level GRANTs further limit which columns the
--     anon/authenticated roles may write (e.g. clients can never set
--     profiles.verified, profiles.moderation_status, or any *_count).
--   * Writes are only allowed for profiles owned by auth.uid()
--     (profiles.account_id = auth.uid()). One account owns up to 5 profiles.
--   * Operator actions (reading reports, changing moderation_status,
--     verifying profiles, resolving reports) have NO client policy at all.
--     They must run server-side with the service_role key (management
--     console backend / Edge Functions). The service_role key bypasses RLS
--     and must NEVER ship in the client or in any EXPO_PUBLIC_ variable.
--   * Counters (likes_count, followers_count, member_count, ...) are
--     maintained by SECURITY DEFINER triggers, never by clients.
--
-- Auth: email + password (Supabase Auth). accounts.id = auth.users.id.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Accounts & profiles
-- ----------------------------------------------------------------------------
-- One person = one account (one Libepan ID) = one auth.users row.
-- accounts.id IS auth.users.id (not a separate auth_user_id column):
--   - RLS checks become auth.uid() = profiles.account_id with no extra join
--   - deleting the auth user cascades the whole account away
--   - there is exactly one identity row to keep in sync
-- The row is created by a trigger on auth.users (see below), never by clients.
create table if not exists public.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Public, stable identifier for the person (distinct from profile handles).
  libepan_id text not null unique,
  -- Snapshot of the auth email for display; auth.users stays the source of
  -- truth and a trigger keeps this in sync. Only readable by the owner.
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  handle text not null check (handle ~ '^[A-Za-z0-9_]{1,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 50),
  bio text not null default '' check (char_length(bio) <= 300),
  link_url text check (link_url is null or link_url ~ '^https?://'),
  avatar_color text not null default '#111111',
  avatar_url text,
  banner_color text not null default '#2A2A2A',
  banner_url text,
  -- Operator-granted only; clients cannot write this column (see GRANTs).
  verified boolean not null default false,
  -- profile_mode is the source of truth; is_private is kept in sync by
  -- trigger (is_private = (profile_mode = 'private')) for app compatibility.
  is_private boolean not null default false,
  profile_mode text not null default 'public'
    check (profile_mode in ('private', 'public', 'creator')),
  -- Operator moderation state; clients cannot write this column.
  moderation_status text not null default 'active'
    check (moderation_status in ('active', 'suspended', 'banned')),
  followers_count integer not null default 0 check (followers_count >= 0),
  following_count integer not null default 0 check (following_count >= 0),
  posts_count integer not null default 0 check (posts_count >= 0),
  interests text[] not null default '{}',
  created_at timestamptz not null default now()
);
-- Handles are unique case-insensitively (@Naoki and @naoki are one person).
create unique index if not exists profiles_handle_lower_idx
  on public.profiles (lower(handle));
create index if not exists profiles_account_idx on public.profiles (account_id);

-- ----------------------------------------------------------------------------
-- Follow graph
-- ----------------------------------------------------------------------------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id);

-- Pending follow requests to private profiles. Approval goes through the
-- approve_follow_request() RPC (only the target's owner may approve).
create table if not exists public.follow_requests (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (requester_id, target_id),
  check (requester_id <> target_id)
);
create index if not exists follow_requests_target_idx
  on public.follow_requests (target_id);

-- ----------------------------------------------------------------------------
-- Articles (created before posts: posts.article_id references articles)
-- ----------------------------------------------------------------------------
create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) <= 200),
  subtitle text not null default '' check (char_length(subtitle) <= 300),
  body text not null default '',
  cover_start text not null default '#0F172A',
  cover_end text not null default '#1D9BF0',
  cover_image_url text,
  tags text[] not null default '{}',
  reading_minutes integer not null default 1 check (reading_minutes >= 1),
  status text not null default 'draft' check (status in ('draft', 'published')),
  replies_count integer not null default 0 check (replies_count >= 0),
  reposts_count integer not null default 0 check (reposts_count >= 0),
  likes_count integer not null default 0 check (likes_count >= 0),
  bookmarks_count integer not null default 0 check (bookmarks_count >= 0),
  views_count integer not null default 0 check (views_count >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists articles_author_idx
  on public.articles (author_id, created_at desc);
create index if not exists articles_published_idx
  on public.articles (published_at desc) where status = 'published';
create index if not exists articles_tags_gin_idx on public.articles using gin (tags);

-- ----------------------------------------------------------------------------
-- Posts
-- ----------------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  -- Empty content is allowed only for media-only / poll posts; the app
  -- enforces "something must be attached", RLS cannot see sibling rows.
  content text not null default '' check (char_length(content) <= 500),
  reply_to_post_id uuid references public.posts (id) on delete cascade,
  quote_of_post_id uuid references public.posts (id) on delete set null,
  article_id uuid references public.articles (id) on delete set null,
  hashtags text[] not null default '{}',
  mentions text[] not null default '{}',
  topics text[] not null default '{}',
  language text not null default 'ja',
  reply_scope text not null default 'everyone'
    check (reply_scope in ('everyone', 'following', 'verified')),
  pinned boolean not null default false,
  edited_at timestamptz,
  -- Prior versions, oldest first: [{"content": "...", "created_at": "..."}].
  -- Maintained by trigger on content edits; clients cannot write it.
  edit_history jsonb not null default '[]'::jsonb,
  replies_count integer not null default 0 check (replies_count >= 0),
  reposts_count integer not null default 0 check (reposts_count >= 0),
  likes_count integer not null default 0 check (likes_count >= 0),
  bookmarks_count integer not null default 0 check (bookmarks_count >= 0),
  views_count integer not null default 0 check (views_count >= 0),
  created_at timestamptz not null default now()
);
create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_author_created_idx
  on public.posts (author_id, created_at desc);
create index if not exists posts_reply_to_idx
  on public.posts (reply_to_post_id) where reply_to_post_id is not null;
create index if not exists posts_quote_of_idx
  on public.posts (quote_of_post_id) where quote_of_post_id is not null;
create index if not exists posts_topics_gin_idx on public.posts using gin (topics);
create index if not exists posts_hashtags_gin_idx on public.posts using gin (hashtags);
-- One pinned post per author.
create unique index if not exists posts_one_pinned_per_author_idx
  on public.posts (author_id) where pinned;

create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  url text,
  accent_start text not null default '#1D9BF0',
  accent_end text not null default '#0F1419',
  caption text not null default '',
  aspect_ratio real not null default 1.777 check (aspect_ratio > 0),
  alt_text text not null default '' check (char_length(alt_text) <= 1000),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists post_media_post_idx
  on public.post_media (post_id, sort_order);

-- Polls: one per post, 2-4 options, votes are final (insert-only).
create table if not exists public.post_polls (
  post_id uuid primary key references public.posts (id) on delete cascade,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists public.post_poll_options (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.post_polls (post_id) on delete cascade,
  label text not null check (char_length(label) between 1 and 25),
  position integer not null check (position between 0 and 3),
  votes_count integer not null default 0 check (votes_count >= 0),
  unique (post_id, position)
);
create table if not exists public.post_poll_votes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.post_polls (post_id) on delete cascade,
  option_id uuid not null references public.post_poll_options (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- Engagement. Bookmarks support folders (one folder per bookmarked post).
create table if not exists public.bookmark_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create unique index if not exists bookmark_folders_owner_name_idx
  on public.bookmark_folders (owner_id, lower(name));

create table if not exists public.post_likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists post_likes_post_idx on public.post_likes (post_id);

create table if not exists public.post_reposts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists post_reposts_post_idx on public.post_reposts (post_id);

create table if not exists public.post_bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  folder_id uuid references public.bookmark_folders (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists post_bookmarks_folder_idx
  on public.post_bookmarks (folder_id) where folder_id is not null;

-- Article engagement (mirrors the post tables).
create table if not exists public.article_likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  article_id uuid not null references public.articles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);
create table if not exists public.article_reposts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  article_id uuid not null references public.articles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);
create table if not exists public.article_bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  article_id uuid not null references public.articles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);

-- ----------------------------------------------------------------------------
-- Videos
-- ----------------------------------------------------------------------------
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) <= 200),
  description text not null default '',
  accent_start text not null default '#0F172A',
  accent_end text not null default '#1D9BF0',
  duration_sec integer not null default 0 check (duration_sec >= 0),
  video_url text not null,
  category text not null
    check (category in ('テクノロジー', 'デザイン', '音楽', 'ゲーム', '日常')),
  tags text[] not null default '{}',
  views_count integer not null default 0 check (views_count >= 0),
  likes_count integer not null default 0 check (likes_count >= 0),
  comments_count integer not null default 0 check (comments_count >= 0),
  created_at timestamptz not null default now()
);
create index if not exists videos_created_idx on public.videos (created_at desc);
create index if not exists videos_author_idx on public.videos (author_id, created_at desc);

create table if not exists public.video_likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
create table if not exists public.video_saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

-- ----------------------------------------------------------------------------
-- Notifications & ranking signals
-- ----------------------------------------------------------------------------
-- Rows are created ONLY by triggers (like/repost/reply/follow/mention).
-- There is deliberately no client INSERT policy: nobody can forge a
-- notification in someone else's inbox.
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

-- Engagement events feeding the cloud ranking engine. Clients may append
-- their own events; the ranking Worker reads them server-side.
create table if not exists public.user_interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete cascade,
  action_type text not null
    check (action_type in ('like', 'repost', 'reply', 'bookmark', 'follow', 'view')),
  topics text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists user_interactions_user_idx
  on public.user_interactions (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Fan clubs (Weverse-style; only the owner posts, members comment)
-- ----------------------------------------------------------------------------
create table if not exists public.fan_clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 500),
  cover_start text not null default '#0F172A',
  cover_end text not null default '#1D9BF0',
  cover_image_url text,
  icon_color text not null default '#1D9BF0',
  category text not null default 'other'
    check (category in ('music', 'creator', 'tech', 'lifestyle', 'game', 'other')),
  -- Starts at 0; the owner-membership trigger bumps it to 1.
  member_count integer not null default 0 check (member_count >= 0),
  -- Future paid tier; stays false until billing exists. Clients cannot
  -- write this column (see GRANTs).
  subscription_enabled boolean not null default false,
  created_at timestamptz not null default now()
);
-- One fan club per profile.
create unique index if not exists fan_clubs_one_per_owner_idx
  on public.fan_clubs (owner_id);

create table if not exists public.fan_club_members (
  club_id uuid not null references public.fan_clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index if not exists fan_club_members_user_idx
  on public.fan_club_members (user_id);

create table if not exists public.fan_club_posts (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.fan_clubs (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'image', 'video', 'article')),
  content text not null default '' check (char_length(content) <= 2000),
  image_url text,
  image_start text,
  image_end text,
  video_id uuid references public.videos (id) on delete set null,
  article_id uuid references public.articles (id) on delete set null,
  likes_count integer not null default 0 check (likes_count >= 0),
  comments_count integer not null default 0 check (comments_count >= 0),
  created_at timestamptz not null default now()
);
create index if not exists fan_club_posts_club_created_idx
  on public.fan_club_posts (club_id, created_at desc);

create table if not exists public.fan_club_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.fan_club_posts (id) on delete cascade,
  club_id uuid not null references public.fan_clubs (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists fan_club_post_comments_post_idx
  on public.fan_club_post_comments (post_id, created_at);

create table if not exists public.fan_club_post_likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.fan_club_posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- ----------------------------------------------------------------------------
-- Direct messages (1:1). Conversations are created only through the
-- get_or_create_conversation() RPC so a pair can never be duplicated and
-- participants cannot be forged.
-- ----------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  -- Canonical pair key "smaller_uuid:larger_uuid" for 1:1 uniqueness.
  pair_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, profile_id)
);
create index if not exists conversation_participants_profile_idx
  on public.conversation_participants (profile_id);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists direct_messages_conversation_idx
  on public.direct_messages (conversation_id, created_at);

-- ----------------------------------------------------------------------------
-- Safety: reports, blocks, mutes
-- ----------------------------------------------------------------------------
-- Reports are write-only for clients: INSERT own, never SELECT/UPDATE.
-- Operators read and resolve them server-side (service_role).
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'user')),
  target_post_id uuid references public.posts (id) on delete set null,
  target_user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null
    check (reason in ('spam', 'harassment', 'hate', 'violence', 'sexual',
                      'misinformation', 'impersonation', 'other')),
  detail text check (detail is null or char_length(detail) <= 1000),
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text,
  check (target_type = 'user' or target_post_id is not null)
);
create index if not exists reports_status_created_idx
  on public.reports (status, created_at desc);
create index if not exists reports_target_user_idx
  on public.reports (target_user_id, created_at desc);
-- One open report per reporter/target/reason; duplicates are rejected.
create unique index if not exists reports_one_open_per_reporter_idx
  on public.reports (reporter_id, target_type, target_user_id,
                     coalesce(target_post_id,
                              '00000000-0000-0000-0000-000000000000'::uuid),
                     reason)
  where status in ('open', 'reviewing');

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked_id);

create table if not exists public.mutes (
  muter_id uuid not null references public.profiles (id) on delete cascade,
  muted_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);
create index if not exists mutes_muted_idx on public.mutes (muted_id);

-- ============================================================================
-- Helper functions (SECURITY DEFINER so policy checks do not recurse into
-- RLS on the tables they inspect; search_path is pinned for safety)
-- ============================================================================

-- Is this profile one of the signed-in account's profiles?
create or replace function public.is_my_profile(pid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = pid and account_id = (select auth.uid())
  );
$$;

-- Is this profile publicly visible (public/creator and not moderated)?
create or replace function public.profile_is_public(pid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = pid
      and profile_mode in ('public', 'creator')
      and moderation_status = 'active'
  );
$$;

-- Is this profile active (not suspended/banned)?
create or replace function public.profile_is_active(pid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = pid and moderation_status = 'active'
  );
$$;

-- Block relationship in either direction between the given profile and ANY
-- of my profiles. Note: RLS only knows the account, not which profile is
-- "active" in the UI, so a block from any of my profiles hides content at
-- the database layer. The app still filters per active profile for display;
-- this is the stricter safety net underneath (see design notes).
create or replace function public.is_blocked_with(pid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.blocks b
    join public.profiles mine on mine.account_id = (select auth.uid())
    where (b.blocker_id = mine.id and b.blocked_id = pid)
       or (b.blocker_id = pid and b.blocked_id = mine.id)
  );
$$;

-- Can the signed-in account (or anon, when auth.uid() is null) see content
-- authored by this profile? Public/creator + active: everyone. Private:
-- the owner and approved followers only. Suspended/banned: owner only
-- (so they can still see their own data; everyone else sees a notice).
-- Blocked in either direction: hidden.
-- Mutes are deliberately NOT checked here: muting is a display preference,
-- the muted profile's page/search presence stays reachable by design.
create or replace function public.can_view_author(author uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when public.is_my_profile(author) then true
    when not public.profile_is_active(author) then false
    when public.is_blocked_with(author) then false
    when public.profile_is_public(author) then true
    else exists (
      select 1
      from public.follows f
      join public.profiles mine on mine.account_id = (select auth.uid())
      where f.follower_id = mine.id and f.following_id = author
    )
  end;
$$;

-- Can I see this post (via its author)?
create or replace function public.can_view_post(post uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select public.can_view_author(author_id) from public.posts where id = post),
    false
  );
$$;

create or replace function public.can_view_article(article uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select case
       when public.is_my_profile(author_id) then true
       when status <> 'published' then false
       else public.can_view_author(author_id)
     end
     from public.articles where id = article),
    false
  );
$$;

create or replace function public.is_fan_club_member(club uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.fan_club_members m
    join public.profiles mine on mine.account_id = (select auth.uid())
    where m.club_id = club and m.user_id = mine.id
  );
$$;

create or replace function public.is_conversation_participant(conv uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_participants cp
    join public.profiles mine on mine.account_id = (select auth.uid())
    where cp.conversation_id = conv and cp.profile_id = mine.id
  );
$$;

-- Policy helper functions must be executable by the querying roles.
revoke all on function public.is_my_profile(uuid) from public;
revoke all on function public.profile_is_public(uuid) from public;
revoke all on function public.profile_is_active(uuid) from public;
revoke all on function public.is_blocked_with(uuid) from public;
revoke all on function public.can_view_author(uuid) from public;
revoke all on function public.can_view_post(uuid) from public;
revoke all on function public.can_view_article(uuid) from public;
revoke all on function public.is_fan_club_member(uuid) from public;
revoke all on function public.is_conversation_participant(uuid) from public;
grant execute on function public.is_my_profile(uuid) to anon, authenticated;
grant execute on function public.profile_is_public(uuid) to anon, authenticated;
grant execute on function public.profile_is_active(uuid) to anon, authenticated;
grant execute on function public.is_blocked_with(uuid) to anon, authenticated;
grant execute on function public.can_view_author(uuid) to anon, authenticated;
grant execute on function public.can_view_post(uuid) to anon, authenticated;
grant execute on function public.can_view_article(uuid) to anon, authenticated;
grant execute on function public.is_fan_club_member(uuid) to anon, authenticated;
grant execute on function public.is_conversation_participant(uuid) to anon, authenticated;

-- ============================================================================
-- Triggers
-- ============================================================================

-- Create the account row when a user signs up. libepan_id is generated
-- server-side ("libepan-" + 8 chars) so it cannot be squatted or forged.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  candidate text;
  attempt integer := 0;
begin
  loop
    attempt := attempt + 1;
    candidate := 'libepan-' || substr(
      translate(encode(extensions.gen_random_bytes(6), 'base64'), '+/=', 'xyz'),
      1, 8);
    begin
      insert into public.accounts (id, libepan_id, email)
      values (new.id, lower(candidate), coalesce(new.email, ''));
      return new;
    exception when unique_violation then
      if attempt >= 10 then raise; end if;
    end;
  end loop;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Keep the email snapshot in sync when the auth email changes.
create or replace function public.handle_auth_user_email_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.accounts set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_auth_user_email_change();

-- Profiles: keep is_private in sync with profile_mode.
create or replace function public.sync_profile_privacy()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.is_private := (new.profile_mode = 'private');
  return new;
end;
$$;

drop trigger if exists profiles_sync_privacy on public.profiles;
create trigger profiles_sync_privacy
  before insert or update of profile_mode on public.profiles
  for each row execute function public.sync_profile_privacy();

-- Profiles: at most 5 per account, and the last profile cannot be deleted
-- (delete the account instead). Service-role/operator deletes bypass the
-- last-profile guard via the auth.uid() check (no JWT => operator).
create or replace function public.enforce_profile_cap()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.profiles where account_id = new.account_id) >= 5 then
    raise exception 'profile limit reached (max 5 per account)';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_cap on public.profiles;
create trigger profiles_cap
  before insert on public.profiles
  for each row execute function public.enforce_profile_cap();

create or replace function public.enforce_last_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and (select count(*) from public.profiles
          where account_id = old.account_id) <= 1 then
    raise exception 'cannot delete the last profile; delete the account instead';
  end if;
  return old;
end;
$$;

drop trigger if exists profiles_keep_last on public.profiles;
create trigger profiles_keep_last
  before delete on public.profiles
  for each row execute function public.enforce_last_profile();

-- Posts: record edit history + edited_at whenever content changes.
create or replace function public.record_post_edit()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.content is distinct from old.content then
    new.edit_history := old.edit_history || jsonb_build_array(
      jsonb_build_object(
        'content', old.content,
        'created_at', coalesce(old.edited_at, old.created_at)
      )
    );
    new.edited_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists posts_record_edit on public.posts;
create trigger posts_record_edit
  before update of content on public.posts
  for each row execute function public.record_post_edit();

-- Articles: maintain updated_at / published_at.
create or replace function public.touch_article()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status = 'published' and old.status = 'draft'
     and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists articles_touch on public.articles;
create trigger articles_touch
  before update on public.articles
  for each row execute function public.touch_article();

-- Blocking severs the follow graph (and pending requests) both ways.
create or replace function public.sever_follows_on_block()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and following_id = new.blocked_id)
      or (follower_id = new.blocked_id and following_id = new.blocker_id);
  delete from public.follow_requests
   where (requester_id = new.blocker_id and target_id = new.blocked_id)
      or (requester_id = new.blocked_id and target_id = new.blocker_id);
  return new;
end;
$$;

drop trigger if exists blocks_sever_follows on public.blocks;
create trigger blocks_sever_follows
  after insert on public.blocks
  for each row execute function public.sever_follows_on_block();

-- Fan club creation also creates the owner membership row.
create or replace function public.add_fan_club_owner_member()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.fan_club_members (club_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (club_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists fan_clubs_add_owner on public.fan_clubs;
create trigger fan_clubs_add_owner
  after insert on public.fan_clubs
  for each row execute function public.add_fan_club_owner_member();

-- DM: bump conversation updated_at on each message.
create or replace function public.touch_conversation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.conversations set updated_at = new.created_at
   where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists direct_messages_touch_conversation
  on public.direct_messages;
create trigger direct_messages_touch_conversation
  after insert on public.direct_messages
  for each row execute function public.touch_conversation();

-- ----------------------------------------------------------------------------
-- Counter maintenance (clients have no UPDATE grant on *_count columns)
-- ----------------------------------------------------------------------------
create or replace function public.bump_counter()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  delta integer := case when tg_op = 'INSERT' then 1 else -1 end;
  target_table text := tg_argv[0];
  counter_column text := tg_argv[1];
  key_column text := tg_argv[2];
  key_value uuid := case when tg_op = 'INSERT'
                         then (to_jsonb(new) ->> tg_argv[3])::uuid
                         else (to_jsonb(old) ->> tg_argv[3])::uuid end;
begin
  execute format(
    'update public.%I set %I = greatest(%I + $1, 0) where %I = $2',
    target_table, counter_column, counter_column, key_column)
  using delta, key_value;
  return coalesce(new, old);
end;
$$;

-- follows -> profiles.followers_count / following_count (two triggers)
create or replace function public.bump_follow_counters()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  delta integer := case when tg_op = 'INSERT' then 1 else -1 end;
  follower uuid := case when tg_op = 'INSERT' then new.follower_id
                        else old.follower_id end;
  following uuid := case when tg_op = 'INSERT' then new.following_id
                         else old.following_id end;
begin
  update public.profiles
     set following_count = greatest(following_count + delta, 0)
   where id = follower;
  update public.profiles
     set followers_count = greatest(followers_count + delta, 0)
   where id = following;
  return coalesce(new, old);
end;
$$;

drop trigger if exists follows_counters on public.follows;
create trigger follows_counters
  after insert or delete on public.follows
  for each row execute function public.bump_follow_counters();

-- posts -> profiles.posts_count ; replies -> parent posts.replies_count
create or replace function public.bump_post_counters()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  delta integer := case when tg_op = 'INSERT' then 1 else -1 end;
  author uuid := case when tg_op = 'INSERT' then new.author_id
                      else old.author_id end;
  parent uuid := case when tg_op = 'INSERT' then new.reply_to_post_id
                      else old.reply_to_post_id end;
begin
  update public.profiles
     set posts_count = greatest(posts_count + delta, 0)
   where id = author;
  if parent is not null then
    update public.posts
       set replies_count = greatest(replies_count + delta, 0)
     where id = parent;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists posts_counters on public.posts;
create trigger posts_counters
  after insert or delete on public.posts
  for each row execute function public.bump_post_counters();

drop trigger if exists post_likes_counter on public.post_likes;
create trigger post_likes_counter
  after insert or delete on public.post_likes
  for each row execute function public.bump_counter('posts', 'likes_count', 'id', 'post_id');

drop trigger if exists post_reposts_counter on public.post_reposts;
create trigger post_reposts_counter
  after insert or delete on public.post_reposts
  for each row execute function public.bump_counter('posts', 'reposts_count', 'id', 'post_id');

drop trigger if exists post_bookmarks_counter on public.post_bookmarks;
create trigger post_bookmarks_counter
  after insert or delete on public.post_bookmarks
  for each row execute function public.bump_counter('posts', 'bookmarks_count', 'id', 'post_id');

drop trigger if exists article_likes_counter on public.article_likes;
create trigger article_likes_counter
  after insert or delete on public.article_likes
  for each row execute function public.bump_counter('articles', 'likes_count', 'id', 'article_id');

drop trigger if exists article_reposts_counter on public.article_reposts;
create trigger article_reposts_counter
  after insert or delete on public.article_reposts
  for each row execute function public.bump_counter('articles', 'reposts_count', 'id', 'article_id');

drop trigger if exists article_bookmarks_counter on public.article_bookmarks;
create trigger article_bookmarks_counter
  after insert or delete on public.article_bookmarks
  for each row execute function public.bump_counter('articles', 'bookmarks_count', 'id', 'article_id');

drop trigger if exists video_likes_counter on public.video_likes;
create trigger video_likes_counter
  after insert or delete on public.video_likes
  for each row execute function public.bump_counter('videos', 'likes_count', 'id', 'video_id');

drop trigger if exists fan_club_members_counter on public.fan_club_members;
create trigger fan_club_members_counter
  after insert or delete on public.fan_club_members
  for each row execute function public.bump_counter('fan_clubs', 'member_count', 'id', 'club_id');

drop trigger if exists fan_club_comments_counter on public.fan_club_post_comments;
create trigger fan_club_comments_counter
  after insert or delete on public.fan_club_post_comments
  for each row execute function public.bump_counter('fan_club_posts', 'comments_count', 'id', 'post_id');

drop trigger if exists fan_club_post_likes_counter on public.fan_club_post_likes;
create trigger fan_club_post_likes_counter
  after insert or delete on public.fan_club_post_likes
  for each row execute function public.bump_counter('fan_club_posts', 'likes_count', 'id', 'post_id');

drop trigger if exists poll_votes_counter on public.post_poll_votes;
create trigger poll_votes_counter
  after insert on public.post_poll_votes
  for each row execute function public.bump_counter('post_poll_options', 'votes_count', 'id', 'option_id');

-- ----------------------------------------------------------------------------
-- Notification creation (trigger-only; no client INSERT policy exists)
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_engagement()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  recipient uuid;
begin
  if tg_table_name = 'post_likes' or tg_table_name = 'post_reposts' then
    select author_id into recipient from public.posts where id = new.post_id;
    if recipient is not null and recipient <> new.user_id then
      insert into public.notifications (recipient_id, actor_id, type, post_id)
      values (recipient, new.user_id,
              case when tg_table_name = 'post_likes' then 'like' else 'repost' end,
              new.post_id);
    end if;
  elsif tg_table_name = 'follows' then
    insert into public.notifications (recipient_id, actor_id, type)
    values (new.following_id, new.follower_id, 'follow');
  end if;
  return new;
end;
$$;

drop trigger if exists post_likes_notify on public.post_likes;
create trigger post_likes_notify
  after insert on public.post_likes
  for each row execute function public.notify_on_engagement();

drop trigger if exists post_reposts_notify on public.post_reposts;
create trigger post_reposts_notify
  after insert on public.post_reposts
  for each row execute function public.notify_on_engagement();

drop trigger if exists follows_notify on public.follows;
create trigger follows_notify
  after insert on public.follows
  for each row execute function public.notify_on_engagement();

-- Reply + mention notifications on post creation. Mentions only notify
-- profiles that could actually see the post (public author, or a follower
-- of a private author), so a private post never leaks its existence.
create or replace function public.notify_on_post()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  parent_author uuid;
  mentioned record;
begin
  if new.reply_to_post_id is not null then
    select author_id into parent_author
      from public.posts where id = new.reply_to_post_id;
    if parent_author is not null and parent_author <> new.author_id then
      insert into public.notifications (recipient_id, actor_id, type, post_id)
      values (parent_author, new.author_id, 'reply', new.id);
    end if;
  end if;

  for mentioned in
    select p.id
      from public.profiles p
     where lower(p.handle) in (select lower(m) from unnest(new.mentions) as m)
       and p.id <> new.author_id
       and p.moderation_status = 'active'
       and (
         exists (select 1 from public.profiles a
                  where a.id = new.author_id
                    and a.profile_mode in ('public', 'creator'))
         or exists (select 1 from public.follows f
                     where f.follower_id = p.id
                       and f.following_id = new.author_id)
       )
  loop
    insert into public.notifications (recipient_id, actor_id, type, post_id)
    values (mentioned.id, new.author_id, 'mention', new.id);
  end loop;
  return new;
end;
$$;

drop trigger if exists posts_notify on public.posts;
create trigger posts_notify
  after insert on public.posts
  for each row execute function public.notify_on_post();

-- ============================================================================
-- RPCs (SECURITY DEFINER with explicit auth checks inside)
-- ============================================================================

-- Approve a follow request to one of my private profiles.
create or replace function public.approve_follow_request(requester uuid, target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_my_profile(target) then
    raise exception 'only the target profile owner can approve follow requests';
  end if;
  if not exists (select 1 from public.follow_requests
                  where requester_id = requester and target_id = target) then
    raise exception 'follow request not found';
  end if;
  insert into public.follows (follower_id, following_id)
  values (requester, target)
  on conflict do nothing;
  delete from public.follow_requests
   where requester_id = requester and target_id = target;
end;
$$;

revoke all on function public.approve_follow_request(uuid, uuid) from public;
grant execute on function public.approve_follow_request(uuid, uuid) to authenticated;

-- Get or create the 1:1 conversation between one of my profiles and
-- another profile. Rejects self-DMs, blocked pairs and moderated profiles.
create or replace function public.get_or_create_conversation(me uuid, other uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  conv uuid;
  key text;
begin
  if not public.is_my_profile(me) then
    raise exception 'sender profile is not yours';
  end if;
  if me = other then
    raise exception 'cannot open a conversation with yourself';
  end if;
  if not public.profile_is_active(other) then
    raise exception 'that profile is not available';
  end if;
  if exists (select 1 from public.blocks
              where (blocker_id = me and blocked_id = other)
                 or (blocker_id = other and blocked_id = me)) then
    raise exception 'blocked profiles cannot exchange messages';
  end if;

  key := least(me::text, other::text) || ':' || greatest(me::text, other::text);
  insert into public.conversations (pair_key) values (key)
  on conflict (pair_key) do nothing
  returning id into conv;
  if conv is null then
    select id into conv from public.conversations where pair_key = key;
  end if;
  insert into public.conversation_participants (conversation_id, profile_id)
  values (conv, me), (conv, other)
  on conflict do nothing;
  return conv;
end;
$$;

revoke all on function public.get_or_create_conversation(uuid, uuid) from public;
grant execute on function public.get_or_create_conversation(uuid, uuid) to authenticated;

-- Extra policy helpers (kept here so same-table checks never recurse).
create or replace function public.can_reply_to(parent uuid, author uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select public.can_view_author(p.author_id)
       and (
         p.reply_scope = 'everyone'
         or p.author_id = author
         or (p.reply_scope = 'following' and exists (
               select 1 from public.follows f
                where f.follower_id = p.author_id
                  and f.following_id = author))
         or (p.reply_scope = 'verified' and exists (
               select 1 from public.profiles a
                where a.id = author and a.verified))
       )
      from public.posts p where p.id = parent
  ), false);
$$;

create or replace function public.is_fan_club_owner(club uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.fan_clubs c
    where c.id = club and public.is_my_profile(c.owner_id)
  );
$$;

create or replace function public.is_member_of_post_club(fc_post uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select public.is_fan_club_member(club_id)
      from public.fan_club_posts where id = fc_post
  ), false);
$$;

create or replace function public.dm_can_send(conv uuid, sender uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_my_profile(sender)
     and public.profile_is_active(sender)
     and exists (
       select 1 from public.conversation_participants cp
        where cp.conversation_id = conv and cp.profile_id = sender)
     and exists (
       select 1 from public.conversation_participants other
        where other.conversation_id = conv
          and other.profile_id <> sender
          and public.profile_is_active(other.profile_id)
          and not exists (
            select 1 from public.blocks b
             where (b.blocker_id = sender and b.blocked_id = other.profile_id)
                or (b.blocker_id = other.profile_id and b.blocked_id = sender)));
$$;

revoke all on function public.can_reply_to(uuid, uuid) from public;
revoke all on function public.is_fan_club_owner(uuid) from public;
revoke all on function public.is_member_of_post_club(uuid) from public;
revoke all on function public.dm_can_send(uuid, uuid) from public;
grant execute on function public.can_reply_to(uuid, uuid) to anon, authenticated;
grant execute on function public.is_fan_club_owner(uuid) to anon, authenticated;
grant execute on function public.is_member_of_post_club(uuid) to anon, authenticated;
grant execute on function public.dm_can_send(uuid, uuid) to anon, authenticated;

-- ============================================================================
-- Row Level Security: enable everywhere (default deny), then open exactly
-- what each policy says. No policy = no client access at all.
-- ============================================================================
alter table public.accounts enable row level security;
alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.follow_requests enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.post_polls enable row level security;
alter table public.post_poll_options enable row level security;
alter table public.post_poll_votes enable row level security;
alter table public.bookmark_folders enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_reposts enable row level security;
alter table public.post_bookmarks enable row level security;
alter table public.articles enable row level security;
alter table public.article_likes enable row level security;
alter table public.article_reposts enable row level security;
alter table public.article_bookmarks enable row level security;
alter table public.videos enable row level security;
alter table public.video_likes enable row level security;
alter table public.video_saves enable row level security;
alter table public.notifications enable row level security;
alter table public.user_interactions enable row level security;
alter table public.fan_clubs enable row level security;
alter table public.fan_club_members enable row level security;
alter table public.fan_club_posts enable row level security;
alter table public.fan_club_post_comments enable row level security;
alter table public.fan_club_post_likes enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.direct_messages enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.mutes enable row level security;

-- ----------------------------------------------------------------------------
-- Privileges: strip Supabase's permissive defaults, then grant the minimum.
-- Column-level INSERT/UPDATE grants are what stop clients from writing
-- verified / moderation_status / *_count / subscription_enabled / status
-- columns even on their own rows. (service_role keeps full access and
-- bypasses RLS; it is server-only.)
-- ----------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

grant select on public.accounts to authenticated;
-- No INSERT/UPDATE/DELETE for clients: trigger-created, auth-managed.

grant select on public.profiles to anon, authenticated;
grant insert (account_id, handle, display_name, bio, link_url,
              avatar_color, avatar_url, banner_color, banner_url,
              profile_mode, interests)
  on public.profiles to authenticated;
grant update (handle, display_name, bio, link_url,
              avatar_color, avatar_url, banner_color, banner_url,
              profile_mode, interests)
  on public.profiles to authenticated;
grant delete on public.profiles to authenticated;

grant select on public.follows to anon, authenticated;
grant insert (follower_id, following_id) on public.follows to authenticated;
grant delete on public.follows to authenticated;

grant select on public.follow_requests to authenticated;
grant insert (requester_id, target_id) on public.follow_requests to authenticated;
grant delete on public.follow_requests to authenticated;

grant select on public.posts to anon, authenticated;
grant insert (author_id, content, reply_to_post_id, quote_of_post_id,
              article_id, hashtags, mentions, topics, language, reply_scope)
  on public.posts to authenticated;
grant update (content, hashtags, mentions, topics, language, pinned)
  on public.posts to authenticated;
grant delete on public.posts to authenticated;

grant select on public.post_media to anon, authenticated;
grant insert (post_id, url, accent_start, accent_end, caption,
              aspect_ratio, alt_text, sort_order)
  on public.post_media to authenticated;
grant update (caption, alt_text, sort_order) on public.post_media to authenticated;
grant delete on public.post_media to authenticated;

grant select on public.post_polls to anon, authenticated;
grant insert (post_id, ends_at) on public.post_polls to authenticated;
grant select on public.post_poll_options to anon, authenticated;
grant insert (post_id, label, position) on public.post_poll_options to authenticated;
grant select on public.post_poll_votes to authenticated;
grant insert (user_id, post_id, option_id) on public.post_poll_votes to authenticated;
-- No UPDATE/DELETE on votes: votes are final.

grant select, delete on public.bookmark_folders to authenticated;
grant insert (owner_id, name) on public.bookmark_folders to authenticated;
grant update (name) on public.bookmark_folders to authenticated;

grant select on public.post_likes to anon, authenticated;
grant insert (user_id, post_id) on public.post_likes to authenticated;
grant delete on public.post_likes to authenticated;

grant select on public.post_reposts to anon, authenticated;
grant insert (user_id, post_id) on public.post_reposts to authenticated;
grant delete on public.post_reposts to authenticated;

grant select, delete on public.post_bookmarks to authenticated;
grant insert (user_id, post_id, folder_id) on public.post_bookmarks to authenticated;
grant update (folder_id) on public.post_bookmarks to authenticated;

grant select on public.articles to anon, authenticated;
grant insert (author_id, title, subtitle, body, cover_start, cover_end,
              cover_image_url, tags, reading_minutes, status)
  on public.articles to authenticated;
grant update (title, subtitle, body, cover_start, cover_end,
              cover_image_url, tags, reading_minutes, status)
  on public.articles to authenticated;
grant delete on public.articles to authenticated;

grant select on public.article_likes to anon, authenticated;
grant insert (user_id, article_id) on public.article_likes to authenticated;
grant delete on public.article_likes to authenticated;
grant select on public.article_reposts to anon, authenticated;
grant insert (user_id, article_id) on public.article_reposts to authenticated;
grant delete on public.article_reposts to authenticated;
grant select, delete on public.article_bookmarks to authenticated;
grant insert (user_id, article_id) on public.article_bookmarks to authenticated;

grant select on public.videos to anon, authenticated;
grant insert (author_id, title, description, accent_start, accent_end,
              duration_sec, video_url, category, tags)
  on public.videos to authenticated;
grant update (title, description, category, tags) on public.videos to authenticated;
grant delete on public.videos to authenticated;

grant select on public.video_likes to authenticated;
grant insert (user_id, video_id) on public.video_likes to authenticated;
grant delete on public.video_likes to authenticated;
grant select, delete on public.video_saves to authenticated;
grant insert (user_id, video_id) on public.video_saves to authenticated;

grant select, delete on public.notifications to authenticated;
grant update (read) on public.notifications to authenticated;
-- No client INSERT: notifications are created by triggers only.

grant select, delete on public.user_interactions to authenticated;
grant insert (user_id, post_id, author_id, action_type, topics)
  on public.user_interactions to authenticated;

grant select on public.fan_clubs to anon, authenticated;
grant insert (owner_id, name, description, cover_start, cover_end,
              cover_image_url, icon_color, category)
  on public.fan_clubs to authenticated;
grant update (name, description, cover_start, cover_end,
              cover_image_url, icon_color, category)
  on public.fan_clubs to authenticated;
grant delete on public.fan_clubs to authenticated;

grant select on public.fan_club_members to authenticated;
grant insert (club_id, user_id, role) on public.fan_club_members to authenticated;
grant delete on public.fan_club_members to authenticated;

grant select on public.fan_club_posts to authenticated;
grant insert (club_id, author_id, kind, content, image_url, image_start,
              image_end, video_id, article_id)
  on public.fan_club_posts to authenticated;
grant update (content) on public.fan_club_posts to authenticated;
grant delete on public.fan_club_posts to authenticated;

grant select on public.fan_club_post_comments to authenticated;
grant insert (post_id, club_id, author_id, content)
  on public.fan_club_post_comments to authenticated;
grant delete on public.fan_club_post_comments to authenticated;

grant select, delete on public.fan_club_post_likes to authenticated;
grant insert (user_id, post_id) on public.fan_club_post_likes to authenticated;

grant select on public.conversations to authenticated;
-- No client INSERT/UPDATE/DELETE: RPC-created, trigger-touched.
grant select on public.conversation_participants to authenticated;
grant update (last_read_at) on public.conversation_participants to authenticated;
grant select on public.direct_messages to authenticated;
grant insert (conversation_id, sender_id, content)
  on public.direct_messages to authenticated;
-- No UPDATE/DELETE on messages.

grant insert (reporter_id, target_type, target_post_id, target_user_id,
              reason, detail)
  on public.reports to authenticated;
-- Deliberately NO select/update/delete grant: reports are write-only for
-- clients. (Insert without .select()/returning in supabase-js.)

grant select, delete on public.blocks to authenticated;
grant insert (blocker_id, blocked_id) on public.blocks to authenticated;
grant select, delete on public.mutes to authenticated;
grant insert (muter_id, muted_id) on public.mutes to authenticated;

-- ============================================================================
-- Policies
-- ============================================================================

-- accounts: only the owner can read their own row (email, Libepan ID).
drop policy if exists accounts_select_own on public.accounts;
create policy accounts_select_own on public.accounts
  for select to authenticated
  using (id = (select auth.uid()));

-- profiles: identity is discoverable for everyone (including private and
-- suspended profiles, so the app can render the lock/notice state);
-- content gating happens on posts/articles/etc. Writes are own-account only.
drop policy if exists profiles_select_all on public.profiles;
create policy profiles_select_all on public.profiles
  for select to anon, authenticated
  using (true);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (account_id = (select auth.uid()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (account_id = (select auth.uid()))
  with check (account_id = (select auth.uid()));

drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_delete_own on public.profiles
  for delete to authenticated
  using (account_id = (select auth.uid()));

-- follows: lists are visible when both sides are public, or when either
-- side is one of my profiles. Direct follow only into public/creator
-- profiles (private profiles go through follow_requests + approval RPC);
-- never across a block, never into a suspended/banned profile.
drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows
  for select to anon, authenticated
  using (
    public.is_my_profile(follower_id)
    or public.is_my_profile(following_id)
    or (public.profile_is_public(follower_id)
        and public.profile_is_public(following_id))
  );

drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows
  for insert to authenticated
  with check (
    public.is_my_profile(follower_id)
    and public.profile_is_active(follower_id)
    and public.profile_is_public(following_id)
    and not public.is_my_profile(following_id)
    and not public.is_blocked_with(following_id)
  );

-- Unfollow (I'm the follower) or remove a follower (I'm the followed).
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows
  for delete to authenticated
  using (
    public.is_my_profile(follower_id)
    or public.is_my_profile(following_id)
  );

-- follow_requests: requester and target can see/cancel/reject; approval
-- is the approve_follow_request() RPC. Only private targets, no blocks.
drop policy if exists follow_requests_select on public.follow_requests;
create policy follow_requests_select on public.follow_requests
  for select to authenticated
  using (
    public.is_my_profile(requester_id)
    or public.is_my_profile(target_id)
  );

drop policy if exists follow_requests_insert on public.follow_requests;
create policy follow_requests_insert on public.follow_requests
  for insert to authenticated
  with check (
    public.is_my_profile(requester_id)
    and public.profile_is_active(requester_id)
    and public.profile_is_active(target_id)
    and not public.profile_is_public(target_id)
    and not public.is_my_profile(target_id)
    and not public.is_blocked_with(target_id)
  );

drop policy if exists follow_requests_delete on public.follow_requests;
create policy follow_requests_delete on public.follow_requests
  for delete to authenticated
  using (
    public.is_my_profile(requester_id)
    or public.is_my_profile(target_id)
  );

-- posts: read via can_view_author (public / follower-of-private / owner,
-- minus blocked and moderated authors). Write only as my own active
-- profile; replies must satisfy the parent's reply_scope and be visible
-- to me; quotes/articles must be visible to me.
drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts
  for select to anon, authenticated
  using (public.can_view_author(author_id));

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts
  for insert to authenticated
  with check (
    public.is_my_profile(author_id)
    and public.profile_is_active(author_id)
    and (reply_to_post_id is null
         or public.can_reply_to(reply_to_post_id, author_id))
    and (quote_of_post_id is null or public.can_view_post(quote_of_post_id))
    and (article_id is null or public.can_view_article(article_id))
  );

drop policy if exists posts_update_own on public.posts;
create policy posts_update_own on public.posts
  for update to authenticated
  using (public.is_my_profile(author_id))
  with check (public.is_my_profile(author_id));

drop policy if exists posts_delete_own on public.posts;
create policy posts_delete_own on public.posts
  for delete to authenticated
  using (public.is_my_profile(author_id));

-- post_media: follows the parent post's visibility; max 4 per post.
drop policy if exists post_media_select on public.post_media;
create policy post_media_select on public.post_media
  for select to anon, authenticated
  using (public.can_view_post(post_id));

drop policy if exists post_media_insert on public.post_media;
create policy post_media_insert on public.post_media
  for insert to authenticated
  with check (
    exists (select 1 from public.posts p
             where p.id = post_id and public.is_my_profile(p.author_id))
    and (select count(*) from public.post_media m where m.post_id = post_id) < 4
  );

drop policy if exists post_media_update on public.post_media;
create policy post_media_update on public.post_media
  for update to authenticated
  using (exists (select 1 from public.posts p
                  where p.id = post_id and public.is_my_profile(p.author_id)))
  with check (exists (select 1 from public.posts p
                       where p.id = post_id and public.is_my_profile(p.author_id)));

drop policy if exists post_media_delete on public.post_media;
create policy post_media_delete on public.post_media
  for delete to authenticated
  using (exists (select 1 from public.posts p
                  where p.id = post_id and public.is_my_profile(p.author_id)));

-- polls: visible with the post; created only by the post's author.
drop policy if exists post_polls_select on public.post_polls;
create policy post_polls_select on public.post_polls
  for select to anon, authenticated
  using (public.can_view_post(post_id));

drop policy if exists post_polls_insert on public.post_polls;
create policy post_polls_insert on public.post_polls
  for insert to authenticated
  with check (exists (select 1 from public.posts p
                       where p.id = post_id
                         and public.is_my_profile(p.author_id)));

drop policy if exists post_poll_options_select on public.post_poll_options;
create policy post_poll_options_select on public.post_poll_options
  for select to anon, authenticated
  using (public.can_view_post(post_id));

drop policy if exists post_poll_options_insert on public.post_poll_options;
create policy post_poll_options_insert on public.post_poll_options
  for insert to authenticated
  with check (exists (select 1 from public.posts p
                       where p.id = post_id
                         and public.is_my_profile(p.author_id)));

-- votes: I can see my own vote (counts live on options); voting requires
-- a visible, still-open poll and an option that belongs to it. Final.
drop policy if exists post_poll_votes_select_own on public.post_poll_votes;
create policy post_poll_votes_select_own on public.post_poll_votes
  for select to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists post_poll_votes_insert on public.post_poll_votes;
create policy post_poll_votes_insert on public.post_poll_votes
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.profile_is_active(user_id)
    and public.can_view_post(post_id)
    and exists (select 1 from public.post_polls pp
                 where pp.post_id = post_poll_votes.post_id
                   and pp.ends_at > now())
    and exists (select 1 from public.post_poll_options o
                 where o.id = option_id and o.post_id = post_poll_votes.post_id)
  );

-- bookmark folders: strictly own.
drop policy if exists bookmark_folders_select_own on public.bookmark_folders;
create policy bookmark_folders_select_own on public.bookmark_folders
  for select to authenticated
  using (public.is_my_profile(owner_id));

drop policy if exists bookmark_folders_insert_own on public.bookmark_folders;
create policy bookmark_folders_insert_own on public.bookmark_folders
  for insert to authenticated
  with check (public.is_my_profile(owner_id));

drop policy if exists bookmark_folders_update_own on public.bookmark_folders;
create policy bookmark_folders_update_own on public.bookmark_folders
  for update to authenticated
  using (public.is_my_profile(owner_id))
  with check (public.is_my_profile(owner_id));

drop policy if exists bookmark_folders_delete_own on public.bookmark_folders;
create policy bookmark_folders_delete_own on public.bookmark_folders
  for delete to authenticated
  using (public.is_my_profile(owner_id));

-- post engagement: likes/reposts of public profiles are public (X-style),
-- private profiles' engagement stays hidden; bookmarks are always private.
-- Engaging requires the post to be visible to me.
drop policy if exists post_likes_select on public.post_likes;
create policy post_likes_select on public.post_likes
  for select to anon, authenticated
  using (
    public.is_my_profile(user_id)
    or (public.profile_is_public(user_id) and public.can_view_post(post_id))
  );

drop policy if exists post_likes_insert on public.post_likes;
create policy post_likes_insert on public.post_likes
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.profile_is_active(user_id)
    and public.can_view_post(post_id)
  );

drop policy if exists post_likes_delete on public.post_likes;
create policy post_likes_delete on public.post_likes
  for delete to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists post_reposts_select on public.post_reposts;
create policy post_reposts_select on public.post_reposts
  for select to anon, authenticated
  using (
    public.is_my_profile(user_id)
    or (public.profile_is_public(user_id) and public.can_view_post(post_id))
  );

drop policy if exists post_reposts_insert on public.post_reposts;
create policy post_reposts_insert on public.post_reposts
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.profile_is_active(user_id)
    and public.can_view_post(post_id)
  );

drop policy if exists post_reposts_delete on public.post_reposts;
create policy post_reposts_delete on public.post_reposts
  for delete to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists post_bookmarks_select_own on public.post_bookmarks;
create policy post_bookmarks_select_own on public.post_bookmarks
  for select to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists post_bookmarks_insert on public.post_bookmarks;
create policy post_bookmarks_insert on public.post_bookmarks
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.can_view_post(post_id)
    and (folder_id is null or exists (
           select 1 from public.bookmark_folders f
            where f.id = folder_id and public.is_my_profile(f.owner_id)))
  );

drop policy if exists post_bookmarks_update_own on public.post_bookmarks;
create policy post_bookmarks_update_own on public.post_bookmarks
  for update to authenticated
  using (public.is_my_profile(user_id))
  with check (
    public.is_my_profile(user_id)
    and (folder_id is null or exists (
           select 1 from public.bookmark_folders f
            where f.id = folder_id and public.is_my_profile(f.owner_id)))
  );

drop policy if exists post_bookmarks_delete_own on public.post_bookmarks;
create policy post_bookmarks_delete_own on public.post_bookmarks
  for delete to authenticated
  using (public.is_my_profile(user_id));

-- articles: published + visible author, or my own drafts.
drop policy if exists articles_select on public.articles;
create policy articles_select on public.articles
  for select to anon, authenticated
  using (
    public.is_my_profile(author_id)
    or (status = 'published' and public.can_view_author(author_id))
  );

drop policy if exists articles_insert on public.articles;
create policy articles_insert on public.articles
  for insert to authenticated
  with check (
    public.is_my_profile(author_id)
    and public.profile_is_active(author_id)
  );

drop policy if exists articles_update_own on public.articles;
create policy articles_update_own on public.articles
  for update to authenticated
  using (public.is_my_profile(author_id))
  with check (public.is_my_profile(author_id));

drop policy if exists articles_delete_own on public.articles;
create policy articles_delete_own on public.articles
  for delete to authenticated
  using (public.is_my_profile(author_id));

drop policy if exists article_likes_select on public.article_likes;
create policy article_likes_select on public.article_likes
  for select to anon, authenticated
  using (
    public.is_my_profile(user_id)
    or (public.profile_is_public(user_id)
        and public.can_view_article(article_id))
  );

drop policy if exists article_likes_insert on public.article_likes;
create policy article_likes_insert on public.article_likes
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.profile_is_active(user_id)
    and public.can_view_article(article_id)
  );

drop policy if exists article_likes_delete on public.article_likes;
create policy article_likes_delete on public.article_likes
  for delete to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists article_reposts_select on public.article_reposts;
create policy article_reposts_select on public.article_reposts
  for select to anon, authenticated
  using (
    public.is_my_profile(user_id)
    or (public.profile_is_public(user_id)
        and public.can_view_article(article_id))
  );

drop policy if exists article_reposts_insert on public.article_reposts;
create policy article_reposts_insert on public.article_reposts
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.profile_is_active(user_id)
    and public.can_view_article(article_id)
  );

drop policy if exists article_reposts_delete on public.article_reposts;
create policy article_reposts_delete on public.article_reposts
  for delete to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists article_bookmarks_select_own on public.article_bookmarks;
create policy article_bookmarks_select_own on public.article_bookmarks
  for select to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists article_bookmarks_insert on public.article_bookmarks;
create policy article_bookmarks_insert on public.article_bookmarks
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.can_view_article(article_id)
  );

drop policy if exists article_bookmarks_delete_own on public.article_bookmarks;
create policy article_bookmarks_delete_own on public.article_bookmarks
  for delete to authenticated
  using (public.is_my_profile(user_id));

-- videos: same visibility as posts; saves are private.
drop policy if exists videos_select on public.videos;
create policy videos_select on public.videos
  for select to anon, authenticated
  using (public.can_view_author(author_id));

drop policy if exists videos_insert on public.videos;
create policy videos_insert on public.videos
  for insert to authenticated
  with check (
    public.is_my_profile(author_id)
    and public.profile_is_active(author_id)
  );

drop policy if exists videos_update_own on public.videos;
create policy videos_update_own on public.videos
  for update to authenticated
  using (public.is_my_profile(author_id))
  with check (public.is_my_profile(author_id));

drop policy if exists videos_delete_own on public.videos;
create policy videos_delete_own on public.videos
  for delete to authenticated
  using (public.is_my_profile(author_id));

drop policy if exists video_likes_select_own on public.video_likes;
create policy video_likes_select_own on public.video_likes
  for select to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists video_likes_insert on public.video_likes;
create policy video_likes_insert on public.video_likes
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.profile_is_active(user_id)
    and exists (select 1 from public.videos v
                 where v.id = video_id
                   and public.can_view_author(v.author_id))
  );

drop policy if exists video_likes_delete_own on public.video_likes;
create policy video_likes_delete_own on public.video_likes
  for delete to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists video_saves_select_own on public.video_saves;
create policy video_saves_select_own on public.video_saves
  for select to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists video_saves_insert on public.video_saves;
create policy video_saves_insert on public.video_saves
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and exists (select 1 from public.videos v
                 where v.id = video_id
                   and public.can_view_author(v.author_id))
  );

drop policy if exists video_saves_delete_own on public.video_saves;
create policy video_saves_delete_own on public.video_saves
  for delete to authenticated
  using (public.is_my_profile(user_id));

-- notifications: recipient-only read/mark-read/delete. No INSERT policy.
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (public.is_my_profile(recipient_id));

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (public.is_my_profile(recipient_id))
  with check (public.is_my_profile(recipient_id));

drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own on public.notifications
  for delete to authenticated
  using (public.is_my_profile(recipient_id));

-- user_interactions: append/read/delete own signals only.
drop policy if exists user_interactions_select_own on public.user_interactions;
create policy user_interactions_select_own on public.user_interactions
  for select to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists user_interactions_insert_own on public.user_interactions;
create policy user_interactions_insert_own on public.user_interactions
  for insert to authenticated
  with check (public.is_my_profile(user_id));

drop policy if exists user_interactions_delete_own on public.user_interactions;
create policy user_interactions_delete_own on public.user_interactions
  for delete to authenticated
  using (public.is_my_profile(user_id));

-- fan clubs: discovery is public (except moderated owners' clubs, hidden
-- from everyone but the owner). Creation is creator-mode only, one per
-- profile (unique index). Content below is members-only.
drop policy if exists fan_clubs_select on public.fan_clubs;
create policy fan_clubs_select on public.fan_clubs
  for select to anon, authenticated
  using (
    public.is_my_profile(owner_id)
    or public.profile_is_active(owner_id)
  );

drop policy if exists fan_clubs_insert on public.fan_clubs;
create policy fan_clubs_insert on public.fan_clubs
  for insert to authenticated
  with check (
    public.is_my_profile(owner_id)
    and exists (select 1 from public.profiles p
                 where p.id = owner_id
                   and p.profile_mode = 'creator'
                   and p.moderation_status = 'active')
  );

drop policy if exists fan_clubs_update_own on public.fan_clubs;
create policy fan_clubs_update_own on public.fan_clubs
  for update to authenticated
  using (public.is_my_profile(owner_id))
  with check (public.is_my_profile(owner_id));

drop policy if exists fan_clubs_delete_own on public.fan_clubs;
create policy fan_clubs_delete_own on public.fan_clubs
  for delete to authenticated
  using (public.is_my_profile(owner_id));

-- membership: I see my own memberships; the club owner sees the roster.
-- Joining is open to every profile mode; the owner row is trigger-created
-- and can never be inserted or deleted by clients.
drop policy if exists fan_club_members_select on public.fan_club_members;
create policy fan_club_members_select on public.fan_club_members
  for select to authenticated
  using (
    public.is_my_profile(user_id)
    or public.is_fan_club_owner(club_id)
  );

drop policy if exists fan_club_members_insert on public.fan_club_members;
create policy fan_club_members_insert on public.fan_club_members
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and role = 'member'
    and public.profile_is_active(user_id)
    and exists (select 1 from public.fan_clubs c
                 where c.id = club_id
                   and public.profile_is_active(c.owner_id)
                   and not public.is_blocked_with(c.owner_id))
  );

drop policy if exists fan_club_members_delete on public.fan_club_members;
create policy fan_club_members_delete on public.fan_club_members
  for delete to authenticated
  using (
    public.is_my_profile(user_id)
    and role = 'member'
  );

-- fan club posts: members-only read; only the club owner creates posts.
drop policy if exists fan_club_posts_select on public.fan_club_posts;
create policy fan_club_posts_select on public.fan_club_posts
  for select to authenticated
  using (public.is_fan_club_member(club_id));

drop policy if exists fan_club_posts_insert on public.fan_club_posts;
create policy fan_club_posts_insert on public.fan_club_posts
  for insert to authenticated
  with check (
    public.is_my_profile(author_id)
    and public.profile_is_active(author_id)
    and exists (select 1 from public.fan_clubs c
                 where c.id = club_id and c.owner_id = author_id)
  );

drop policy if exists fan_club_posts_update_own on public.fan_club_posts;
create policy fan_club_posts_update_own on public.fan_club_posts
  for update to authenticated
  using (public.is_my_profile(author_id))
  with check (public.is_my_profile(author_id));

drop policy if exists fan_club_posts_delete_own on public.fan_club_posts;
create policy fan_club_posts_delete_own on public.fan_club_posts
  for delete to authenticated
  using (public.is_my_profile(author_id));

-- comments: members read/write; club_id must match the post's club (the
-- denormalized column cannot be used to smuggle a comment across clubs).
-- Authors delete their own; the club owner can moderate-delete.
drop policy if exists fan_club_comments_select on public.fan_club_post_comments;
create policy fan_club_comments_select on public.fan_club_post_comments
  for select to authenticated
  using (public.is_fan_club_member(club_id));

drop policy if exists fan_club_comments_insert on public.fan_club_post_comments;
create policy fan_club_comments_insert on public.fan_club_post_comments
  for insert to authenticated
  with check (
    public.is_my_profile(author_id)
    and public.profile_is_active(author_id)
    and public.is_fan_club_member(club_id)
    and exists (select 1 from public.fan_club_posts p
                 where p.id = post_id and p.club_id = club_id)
  );

drop policy if exists fan_club_comments_delete on public.fan_club_post_comments;
create policy fan_club_comments_delete on public.fan_club_post_comments
  for delete to authenticated
  using (
    public.is_my_profile(author_id)
    or public.is_fan_club_owner(club_id)
  );

drop policy if exists fan_club_post_likes_select_own on public.fan_club_post_likes;
create policy fan_club_post_likes_select_own on public.fan_club_post_likes
  for select to authenticated
  using (public.is_my_profile(user_id));

drop policy if exists fan_club_post_likes_insert on public.fan_club_post_likes;
create policy fan_club_post_likes_insert on public.fan_club_post_likes
  for insert to authenticated
  with check (
    public.is_my_profile(user_id)
    and public.profile_is_active(user_id)
    and public.is_member_of_post_club(post_id)
  );

drop policy if exists fan_club_post_likes_delete_own on public.fan_club_post_likes;
create policy fan_club_post_likes_delete_own on public.fan_club_post_likes
  for delete to authenticated
  using (public.is_my_profile(user_id));

-- DMs: participants only, end to end. Sending re-checks blocks and
-- moderation at send time, so blocking someone cuts off an existing
-- thread immediately.
drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations
  for select to authenticated
  using (public.is_conversation_participant(id));

drop policy if exists conversation_participants_select
  on public.conversation_participants;
create policy conversation_participants_select
  on public.conversation_participants
  for select to authenticated
  using (public.is_conversation_participant(conversation_id));

drop policy if exists conversation_participants_update_own
  on public.conversation_participants;
create policy conversation_participants_update_own
  on public.conversation_participants
  for update to authenticated
  using (public.is_my_profile(profile_id))
  with check (public.is_my_profile(profile_id));

drop policy if exists direct_messages_select on public.direct_messages;
create policy direct_messages_select on public.direct_messages
  for select to authenticated
  using (public.is_conversation_participant(conversation_id));

drop policy if exists direct_messages_insert on public.direct_messages;
create policy direct_messages_insert on public.direct_messages
  for insert to authenticated
  with check (public.dm_can_send(conversation_id, sender_id));

-- reports: write-only. Insert as my own profile; no read-back, ever.
-- Duplicate open reports hit the partial unique index (app treats the
-- conflict as "already reported").
drop policy if exists reports_insert_own on public.reports;
create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (
    public.is_my_profile(reporter_id)
    and not public.is_my_profile(target_user_id)
  );

-- blocks / mutes: strictly own rows; the target is never notified.
drop policy if exists blocks_select_own on public.blocks;
create policy blocks_select_own on public.blocks
  for select to authenticated
  using (public.is_my_profile(blocker_id));

drop policy if exists blocks_insert_own on public.blocks;
create policy blocks_insert_own on public.blocks
  for insert to authenticated
  with check (
    public.is_my_profile(blocker_id)
    and not public.is_my_profile(blocked_id)
  );

drop policy if exists blocks_delete_own on public.blocks;
create policy blocks_delete_own on public.blocks
  for delete to authenticated
  using (public.is_my_profile(blocker_id));

drop policy if exists mutes_select_own on public.mutes;
create policy mutes_select_own on public.mutes
  for select to authenticated
  using (public.is_my_profile(muter_id));

drop policy if exists mutes_insert_own on public.mutes;
create policy mutes_insert_own on public.mutes
  for insert to authenticated
  with check (
    public.is_my_profile(muter_id)
    and not public.is_my_profile(muted_id)
  );

drop policy if exists mutes_delete_own on public.mutes;
create policy mutes_delete_own on public.mutes
  for delete to authenticated
  using (public.is_my_profile(muter_id));

-- ============================================================================
-- Storage buckets
--   avatars / banners : public read (they render on public profiles),
--                       write only under your own account folder.
--   article-covers /
--   fan-club-covers   : public read (optional cover images; the color
--                       gradient remains the fallback when unset),
--                       write only under your own account folder,
--                       image mime types only, 5MB cap.
--   post-media        : PRIVATE bucket. Post media of private profiles
--                       must not leak through a guessable/shared URL, so
--                       the app serves it via signed URLs. Reads are
--                       allowed to any signed-in user who has the path;
--                       tighten with a post_media lookup if needed.
--   Path convention: {auth.uid()}/{filename}
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true),
       ('banners', 'banners', true),
       ('post-media', 'post-media', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('article-covers', 'article-covers', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
       ('fan-club-covers', 'fan-club-covers', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists banners_public_read on storage.objects;
create policy banners_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'banners');

drop policy if exists article_covers_public_read on storage.objects;
create policy article_covers_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'article-covers');

drop policy if exists fan_club_covers_public_read on storage.objects;
create policy fan_club_covers_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'fan-club-covers');

drop policy if exists post_media_signed_read on storage.objects;
create policy post_media_signed_read on storage.objects
  for select to authenticated
  using (bucket_id = 'post-media');

drop policy if exists storage_own_folder_insert on storage.objects;
create policy storage_own_folder_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'banners', 'post-media', 'article-covers', 'fan-club-covers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists storage_own_folder_update on storage.objects;
create policy storage_own_folder_update on storage.objects
  for update to authenticated
  using (
    bucket_id in ('avatars', 'banners', 'post-media', 'article-covers', 'fan-club-covers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('avatars', 'banners', 'post-media', 'article-covers', 'fan-club-covers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists storage_own_folder_delete on storage.objects;
create policy storage_own_folder_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('avatars', 'banners', 'post-media', 'article-covers', 'fan-club-covers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ============================================================================
-- Realtime (DM + notifications). RLS still applies to realtime events.
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public' and tablename = 'direct_messages'
  ) then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public' and tablename = 'conversation_participants'
  ) then
    alter publication supabase_realtime add table public.conversation_participants;
  end if;
end;
$$;

-- ============================================================================
-- LibePedia (collaboratively edited encyclopedia)
-- ----------------------------------------------------------------------------
-- New tables only; nothing above is altered. Reads: any signed-in
-- profile (anon gets nothing in v1). Writes: SECURITY DEFINER RPCs
-- only — clients have no insert/update/delete grant on pages or
-- revisions, revisions are immutable, protection_level is
-- operator-only, and edits use optimistic locking
-- (expected_revision) so concurrent edits conflict instead of
-- overwriting. Editing requires a public/creator profile so
-- contributions carry a public attribution. Page reports live in
-- libepedia_reports (write-only) instead of widening public.reports.
-- Content is published under CC BY-SA 4.0.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Canonical title form: trimmed, inner whitespace collapsed, lower-cased.
-- Keep in sync with normalizeLibepediaTitle() in src/utils/libepedia.ts.
create or replace function public.libepedia_normalize_title(t text)
returns text
language sql immutable
as $$
  select lower(regexp_replace(btrim(t), '\s+', ' ', 'g'));
$$;

create table if not exists public.libepedia_pages (
  id uuid primary key default gen_random_uuid(),
  title text not null
    check (char_length(btrim(title)) between 1 and 100)
    check (title !~ '[\[\]|#]'),
  title_normalized text not null unique
    check (title_normalized = public.libepedia_normalize_title(title)),
  -- Current lead paragraph, denormalized from the current revision by
  -- the RPCs so lists/search do not need a join.
  summary text not null default '' check (char_length(summary) <= 500),
  current_revision_id uuid,
  -- Attribution survives as long as the profile does; deleting a
  -- profile anonymizes instead of deleting public knowledge.
  created_by_profile_id uuid references public.profiles (id) on delete set null,
  -- Operator-only (no client grant): 'none' | 'semi' | 'full'.
  protection_level text not null default 'none'
    check (protection_level in ('none', 'semi', 'full')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists libepedia_pages_updated_idx
  on public.libepedia_pages (updated_at desc);

create table if not exists public.libepedia_revisions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.libepedia_pages (id) on delete cascade,
  revision_number integer not null check (revision_number >= 1),
  editor_profile_id uuid references public.profiles (id) on delete set null,
  edit_summary text not null default '' check (char_length(edit_summary) <= 200),
  summary_snapshot text not null default ''
    check (char_length(summary_snapshot) <= 500),
  body text not null default '' check (char_length(body) <= 100000),
  created_at timestamptz not null default now(),
  unique (page_id, revision_number)
);
create index if not exists libepedia_revisions_page_idx
  on public.libepedia_revisions (page_id, revision_number desc);

-- current_revision_id FK (added after revisions exists; the two tables
-- reference each other).
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'libepedia_pages_current_revision_fk'
       and conrelid = 'public.libepedia_pages'::regclass
  ) then
    alter table public.libepedia_pages
      add constraint libepedia_pages_current_revision_fk
      foreign key (current_revision_id)
      references public.libepedia_revisions (id) on delete set null;
  end if;
end;
$$;

-- Write-only page reports, same shape/policy style as public.reports.
create table if not exists public.libepedia_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  page_id uuid not null references public.libepedia_pages (id) on delete cascade,
  reason text not null
    check (reason in ('spam', 'harassment', 'hate', 'violence', 'sexual',
                      'misinformation', 'impersonation', 'other')),
  detail text check (detail is null or char_length(detail) <= 1000),
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);
create index if not exists libepedia_reports_status_created_idx
  on public.libepedia_reports (status, created_at desc);
-- One open report per reporter/page/reason; duplicates are rejected.
create unique index if not exists libepedia_reports_one_open_idx
  on public.libepedia_reports (reporter_id, page_id, reason)
  where status in ('open', 'reviewing');

-- ----------------------------------------------------------------------------
-- Write-path checks + RPCs (the ONLY way clients can write)
-- ----------------------------------------------------------------------------

-- May this profile write to LibePedia at all? Own profile of the
-- signed-in account, public/creator mode, not suspended/banned.
create or replace function public.libepedia_can_edit(editor uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_my_profile(editor)
     and exists (
       select 1 from public.profiles p
        where p.id = editor
          and p.profile_mode in ('public', 'creator')
          and p.moderation_status = 'active'
     );
$$;

-- Create a page + its first revision atomically. Returns the page id.
create or replace function public.libepedia_create_page(
  editor uuid,
  page_title text,
  page_summary text,
  page_body text,
  edit_summary text
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_page_id uuid;
  new_revision_id uuid;
  clean_title text := regexp_replace(btrim(page_title), '\s+', ' ', 'g');
begin
  if not public.libepedia_can_edit(editor) then
    raise exception 'libepedia_not_allowed';
  end if;
  if char_length(clean_title) < 1 or char_length(clean_title) > 100
     or clean_title ~ '[\[\]|#]' then
    raise exception 'libepedia_title_invalid';
  end if;
  if char_length(coalesce(page_summary, '')) > 500
     or char_length(coalesce(page_body, '')) > 100000
     or char_length(coalesce(edit_summary, '')) > 200 then
    raise exception 'libepedia_too_long';
  end if;

  begin
    insert into public.libepedia_pages
      (title, title_normalized, summary, created_by_profile_id)
    values
      (clean_title, public.libepedia_normalize_title(clean_title),
       coalesce(page_summary, ''), editor)
    returning id into new_page_id;
  exception when unique_violation then
    raise exception 'libepedia_title_taken';
  end;

  insert into public.libepedia_revisions
    (page_id, revision_number, editor_profile_id, edit_summary,
     summary_snapshot, body)
  values
    (new_page_id, 1, editor, coalesce(edit_summary, ''),
     coalesce(page_summary, ''), coalesce(page_body, ''))
  returning id into new_revision_id;

  update public.libepedia_pages
     set current_revision_id = new_revision_id, updated_at = now()
   where id = new_page_id;

  return new_page_id;
end;
$$;

-- Append a revision. expected_revision is the revision the editor
-- started from; if the page has moved on, this raises
-- libepedia_conflict instead of overwriting. Returns the new
-- revision number.
create or replace function public.libepedia_edit_page(
  editor uuid,
  page uuid,
  page_summary text,
  page_body text,
  edit_summary text,
  expected_revision integer
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  page_row public.libepedia_pages%rowtype;
  current_number integer;
  new_revision_id uuid;
begin
  if not public.libepedia_can_edit(editor) then
    raise exception 'libepedia_not_allowed';
  end if;
  if char_length(coalesce(page_summary, '')) > 500
     or char_length(coalesce(page_body, '')) > 100000
     or char_length(coalesce(edit_summary, '')) > 200 then
    raise exception 'libepedia_too_long';
  end if;

  -- Row lock serializes concurrent edits of the same page.
  select * into page_row
    from public.libepedia_pages
   where id = page
   for update;
  if not found then
    raise exception 'libepedia_not_found';
  end if;
  -- 'semi' currently behaves like 'none' (see header); 'full' is
  -- operator-only editing.
  if page_row.protection_level = 'full' then
    raise exception 'libepedia_protected';
  end if;

  select coalesce(max(revision_number), 0) into current_number
    from public.libepedia_revisions
   where page_id = page;
  if current_number <> expected_revision then
    raise exception 'libepedia_conflict';
  end if;

  insert into public.libepedia_revisions
    (page_id, revision_number, editor_profile_id, edit_summary,
     summary_snapshot, body)
  values
    (page, current_number + 1, editor, coalesce(edit_summary, ''),
     coalesce(page_summary, ''), coalesce(page_body, ''))
  returning id into new_revision_id;

  update public.libepedia_pages
     set summary = coalesce(page_summary, ''),
         current_revision_id = new_revision_id,
         updated_at = now()
   where id = page;

  return current_number + 1;
end;
$$;

-- Revert by copying an old revision into a new one (history is never
-- rewritten). Same permission/protection/conflict rules as editing.
create or replace function public.libepedia_revert_page(
  editor uuid,
  page uuid,
  target_revision integer,
  expected_revision integer,
  edit_summary text
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  page_row public.libepedia_pages%rowtype;
  target_row public.libepedia_revisions%rowtype;
  current_number integer;
  new_revision_id uuid;
begin
  if not public.libepedia_can_edit(editor) then
    raise exception 'libepedia_not_allowed';
  end if;
  if char_length(coalesce(edit_summary, '')) > 200 then
    raise exception 'libepedia_too_long';
  end if;

  select * into page_row
    from public.libepedia_pages
   where id = page
   for update;
  if not found then
    raise exception 'libepedia_not_found';
  end if;
  if page_row.protection_level = 'full' then
    raise exception 'libepedia_protected';
  end if;

  select coalesce(max(revision_number), 0) into current_number
    from public.libepedia_revisions
   where page_id = page;
  if current_number <> expected_revision then
    raise exception 'libepedia_conflict';
  end if;

  select * into target_row
    from public.libepedia_revisions
   where page_id = page and revision_number = target_revision;
  if not found then
    raise exception 'libepedia_not_found';
  end if;

  insert into public.libepedia_revisions
    (page_id, revision_number, editor_profile_id, edit_summary,
     summary_snapshot, body)
  values
    (page, current_number + 1, editor, coalesce(edit_summary, ''),
     target_row.summary_snapshot, target_row.body)
  returning id into new_revision_id;

  update public.libepedia_pages
     set summary = target_row.summary_snapshot,
         current_revision_id = new_revision_id,
         updated_at = now()
   where id = page;

  return current_number + 1;
end;
$$;

revoke all on function public.libepedia_normalize_title(text) from public;
grant execute on function public.libepedia_normalize_title(text)
  to anon, authenticated;
revoke all on function public.libepedia_can_edit(uuid) from public;
grant execute on function public.libepedia_can_edit(uuid) to authenticated;
revoke all on function public.libepedia_create_page(uuid, text, text, text, text)
  from public;
grant execute on function public.libepedia_create_page(uuid, text, text, text, text)
  to authenticated;
revoke all on function
  public.libepedia_edit_page(uuid, uuid, text, text, text, integer) from public;
grant execute on function
  public.libepedia_edit_page(uuid, uuid, text, text, text, integer)
  to authenticated;
revoke all on function
  public.libepedia_revert_page(uuid, uuid, integer, integer, text) from public;
grant execute on function
  public.libepedia_revert_page(uuid, uuid, integer, integer, text)
  to authenticated;

-- ----------------------------------------------------------------------------
-- RLS + privileges: default deny, then open exactly what is needed.
-- ----------------------------------------------------------------------------
alter table public.libepedia_pages enable row level security;
alter table public.libepedia_revisions enable row level security;
alter table public.libepedia_reports enable row level security;

revoke all on public.libepedia_pages from anon, authenticated;
revoke all on public.libepedia_revisions from anon, authenticated;
revoke all on public.libepedia_reports from anon, authenticated;

-- Read: signed-in profiles only in v1 (see header re: anon).
grant select on public.libepedia_pages to authenticated;
grant select on public.libepedia_revisions to authenticated;
-- No INSERT/UPDATE/DELETE grants: writes go through the RPCs above,
-- revisions are immutable, protection_level is operator-only.

-- Reports are write-only for clients, like public.reports.
grant insert (reporter_id, page_id, reason, detail)
  on public.libepedia_reports to authenticated;

drop policy if exists libepedia_pages_select on public.libepedia_pages;
create policy libepedia_pages_select on public.libepedia_pages
  for select to authenticated
  using (true);

drop policy if exists libepedia_revisions_select on public.libepedia_revisions;
create policy libepedia_revisions_select on public.libepedia_revisions
  for select to authenticated
  using (true);

drop policy if exists libepedia_reports_insert_own on public.libepedia_reports;
create policy libepedia_reports_insert_own on public.libepedia_reports
  for insert to authenticated
  with check (public.is_my_profile(reporter_id));

-- ============================================================================
-- Sanity check output (visible in the SQL Editor result pane)
-- ============================================================================
select
  (select count(*) from pg_tables
    where schemaname = 'public') as public_tables,
  (select count(*) from pg_tables
    where schemaname = 'public' and rowsecurity) as rls_enabled_tables,
  (select count(*) from pg_policies
    where schemaname in ('public', 'storage')) as policies;
