import {
  buildInitialNotifications,
  CURRENT_USER_ID,
  INITIAL_ARTICLES,
  INITIAL_CONVERSATIONS,
  INITIAL_FAN_CLUBS,
  INITIAL_FAN_CLUB_POSTS,
  INITIAL_FAN_CLUB_POST_COMMENTS,
  INITIAL_POSTS,
  INITIAL_VIDEOS,
  MOCK_ACCOUNT,
  MOCK_FAN_CLUB_MEMBERS,
  MOCK_FOLLOWS,
  MOCK_OWN_PROFILES,
  MOCK_USERS,
} from '@/data/mockData';
import { MAX_PROFILES_PER_ACCOUNT } from '@/types/sns';
import type {
  Article,
  Conversation,
  CreateFanClubInput,
  CreateLibepediaPageInput,
  EditLibepediaPageInput,
  CreateFanClubPostInput,
  CreatePostInput,
  CreateProfileInput,
  FanClub,
  FanClubPost,
  FanClubPostComment,
  DirectMessage,
  LibepediaPage,
  LibepediaPageSummary,
  LibepediaProtectionLevel,
  LibepediaRevision,
  EngagementEvent,
  NotificationItem,
  Post,
  Report,
  ReportReason,
  SaveArticleInput,
  UpdateProfileInput,
  UserProfile,
  VideoPost,
} from '@/types/sns';
import { estimateReadingMinutes } from '@/utils/format';
import { toTrendItems } from '@/services/ranking/client';
import { computeTrends } from '@/services/ranking/engine';
import { extractHashtags, extractMentions } from '@/utils/hashtag';
import {
  canEditLibepedia,
  cleanLibepediaTitle,
  LIBEPEDIA_ERROR,
  normalizeLibepediaTitle,
  validateLibepediaDraft,
} from '@/utils/libepedia';
import { isModerated } from '@/utils/moderation';
import { isPollEnded, normalizePollOptions } from '@/utils/poll';
import { sortProfilePosts } from '@/utils/posts';
import { nextProfileMode, resolveProfileMode } from '@/utils/profileMode';

import type { DataRepositories, FeedQueryOptions, SafetyState, ToggleResult } from './types';

function cloneArticle(article: Article, users: Map<string, UserProfile>): Article {
  const author = users.get(article.authorId) ?? article.author;
  return {
    ...article,
    author: { ...author },
    coverColors: [article.coverColors[0], article.coverColors[1]],
    tags: [...article.tags],
    stats: { ...article.stats },
    viewerState: { ...article.viewerState },
  };
}

function clonePost(
  post: Post,
  users: Map<string, UserProfile>,
  articlesById: Map<string, Article>,
  sourcePosts: Post[] = INITIAL_POSTS
): Post {
  const author = users.get(post.authorId) ?? post.author;
  const linkedArticle = post.articleId ? articlesById.get(post.articleId) : undefined;
  const quoted = post.quoteOfPostId
    ? sourcePosts.find((candidate) => candidate.id === post.quoteOfPostId)
    : undefined;
  return {
    ...post,
    author: { ...author },
    // One level deep only: strip the quoted post's own quote to avoid nesting.
    quote: quoted
      ? { ...clonePost({ ...quoted, quoteOfPostId: undefined, quote: undefined }, users, articlesById, sourcePosts) }
      : undefined,
    article: linkedArticle ? cloneArticle(linkedArticle, users) : undefined,
    poll: post.poll
      ? { ...post.poll, options: post.poll.options.map((option) => ({ ...option })) }
      : undefined,
    editHistory: post.editHistory?.map((version) => ({ ...version })),
    stats: { ...post.stats },
    viewerState: { ...post.viewerState },
    media: [...post.media],
    hashtags: [...post.hashtags],
    mentions: [...post.mentions],
    topics: [...post.topics],
  };
}

function cloneVideo(video: VideoPost, users: Map<string, UserProfile>): VideoPost {
  const author = users.get(video.authorId) ?? video.author;
  return {
    ...video,
    author: { ...author },
    accentColors: [video.accentColors[0], video.accentColors[1]],
    tags: [...video.tags],
    stats: { ...video.stats },
    viewerState: { ...video.viewerState },
  };
}

function cloneFanClub(
  club: FanClub,
  users: Map<string, UserProfile>,
  members: Set<string>,
  viewerId: string,
  postCount: number
): FanClub {
  const owner = users.get(club.ownerId) ?? club.owner;
  return {
    ...club,
    owner: { ...owner },
    coverColors: [club.coverColors[0], club.coverColors[1]],
    postCount,
    isOwner: club.ownerId === viewerId,
    isMember: members.has(`${club.id}->${viewerId}`),
  };
}

function cloneFanClubPost(
  post: FanClubPost,
  users: Map<string, UserProfile>,
  videos: VideoPost[],
  articles: Article[]
): FanClubPost {
  const author = users.get(post.authorId) ?? post.author;
  const video = post.videoId ? videos.find((v) => v.id === post.videoId) : undefined;
  const article = post.articleId ? articles.find((a) => a.id === post.articleId) : undefined;
  return {
    ...post,
    author: { ...author },
    imageColors: post.imageColors
      ? [post.imageColors[0], post.imageColors[1]]
      : undefined,
    video: video ? cloneVideo(video, users) : undefined,
    article: article ? cloneArticle(article, users) : undefined,
    stats: { ...post.stats },
    viewerState: { ...post.viewerState },
  };
}

function cloneFanClubPostComment(
  comment: FanClubPostComment,
  users: Map<string, UserProfile>
): FanClubPostComment {
  const author = users.get(comment.authorId) ?? comment.author;
  return { ...comment, author: { ...author } };
}

export function createMockRepositories(): DataRepositories {
  const users = new Map<string, UserProfile>(
    [...MOCK_USERS, ...MOCK_OWN_PROFILES].map((u) => [u.id, { ...u }])
  );
  // One person = one account (one Libepan ID) with up to
  // MAX_PROFILES_PER_ACCOUNT profiles. `activeProfileId` is the profile
  // the whole app currently acts as; everything social is per profile.
  const account = { ...MOCK_ACCOUNT };
  let ownProfileIds: string[] = [CURRENT_USER_ID, ...MOCK_OWN_PROFILES.map((u) => u.id)];
  let activeProfileId = CURRENT_USER_ID;
  let profileCounter = 100;
  const isOwnProfile = (userId: string) => ownProfileIds.includes(userId);
  let articles: Article[] = INITIAL_ARTICLES.map((a) => cloneArticle(a, users));
  const articlesMap = () => new Map(articles.map((a) => [a.id, a]));
  let posts: Post[] = INITIAL_POSTS.map((p) => clonePost(p, users, articlesMap()));
  // Notifications belong to a profile, not the account: switching
  // profiles shows that profile's inbox.
  let notifications: { recipientId: string; item: NotificationItem }[] = [
    ...buildInitialNotifications(posts).map((item) => ({ recipientId: CURRENT_USER_ID, item })),
    {
      recipientId: 'user_me_daily',
      item: {
        id: 'notif_daily_1',
        type: 'follow' as const,
        actor: { ...(users.get('user_aoi') as UserProfile) },
        createdAt: new Date(Date.now() - 42 * 60_000).toISOString(),
        read: false,
      },
    },
    {
      recipientId: 'user_me_daily',
      item: {
        id: 'notif_daily_2',
        type: 'follow' as const,
        actor: { ...(users.get('user_ren') as UserProfile) },
        createdAt: new Date(Date.now() - 26 * 3_600_000).toISOString(),
        read: true,
      },
    },
  ];
  // Direct messages are per profile too: each profile has its own inbox.
  interface MockConversation {
    id: string;
    participantIds: [string, string];
    messages: DirectMessage[];
    lastReadAtBy: Record<string, string>;
    createdAt: string;
  }
  let conversations: MockConversation[] = INITIAL_CONVERSATIONS.map((seed) => ({
    id: seed.id,
    participantIds: [...seed.participantIds] as [string, string],
    messages: seed.messages.map((message) => ({ ...message })),
    lastReadAtBy: { ...seed.lastReadAtBy },
    createdAt: seed.messages[0]?.createdAt ?? new Date().toISOString(),
  }));
  let messageCounter = 100;
  let videos: VideoPost[] = INITIAL_VIDEOS.map((v) => cloneVideo(v, users));
  const engagementLog: EngagementEvent[] = [];
  const follows = new Set(MOCK_FOLLOWS.map(([a, b]) => `${a}->${b}`));
  /** Pending follow requests to private accounts, `${requesterId}->${targetId}`. */
  const followRequests = new Set<string>();
  /** Viewer-relative profile: follow state comes from the graph, not the row. */
  const presentUser = (user: UserProfile, viewerId: string = activeProfileId): UserProfile => ({
    ...user,
    isFollowing: follows.has(`${viewerId}->${user.id}`),
    followRequestPending: followRequests.has(`${viewerId}->${user.id}`),
  });
  // Safety state is per profile (switching profiles switches viewpoint):
  // blocks/mutes are `${viewerId}->${targetId}` edges, reports accumulate
  // for the operators to review in the management console.
  const blocks = new Set<string>();
  const mutes = new Set<string>();
  let reports: Report[] = [];
  let reportCounter = 100;
  const isBlockedBy = (viewerId: string, targetId: string) =>
    blocks.has(`${viewerId}->${targetId}`);
  const isMutedBy = (viewerId: string, targetId: string) =>
    mutes.has(`${viewerId}->${targetId}`);
  /**
   * Content by this author must not be shown to the viewer: the viewer
   * blocked or muted them, or the operators suspended/banned them.
   * The account's own profiles are never hidden from each other.
   */
  const isHiddenAuthor = (authorId: string, viewerId: string = activeProfileId): boolean => {
    if (authorId === viewerId || isOwnProfile(authorId)) return false;
    if (isBlockedBy(viewerId, authorId) || isMutedBy(viewerId, authorId)) return true;
    return isModerated(users.get(authorId));
  };
  /**
   * Identity-level exclusion for user search/suggestions/connections:
   * blocked and suspended/banned profiles disappear, while muted profiles
   * stay findable (X behaviour) so they can be unmuted from their profile.
   */
  const isHiddenIdentity = (userId: string, viewerId: string = activeProfileId): boolean => {
    if (userId === viewerId || isOwnProfile(userId)) return false;
    if (isBlockedBy(viewerId, userId)) return true;
    return isModerated(users.get(userId));
  };
  const safetyStateFor = (viewerId: string): SafetyState => {
    const idsOf = (edges: Set<string>) =>
      Array.from(edges)
        .filter((edge) => edge.startsWith(`${viewerId}->`))
        .map((edge) => edge.slice(viewerId.length + 2));
    const blockedUserIds = idsOf(blocks);
    const mutedUserIds = idsOf(mutes);
    const resolve = (ids: string[]) =>
      ids
        .map((id) => users.get(id))
        .filter((u): u is UserProfile => Boolean(u))
        .map((u) => presentUser(u, viewerId));
    return {
      blockedUserIds,
      mutedUserIds,
      blockedUsers: resolve(blockedUserIds),
      mutedUsers: resolve(mutedUserIds),
    };
  };
  /** Clone a post for display, dropping an embedded quote by a hidden author. */
  const presentPost = (post: Post, viewerId: string = activeProfileId): Post => {
    const cloned = clonePost(post, users, articlesMap(), posts);
    if (cloned.quote && isHiddenAuthor(cloned.quote.authorId, viewerId)) {
      cloned.quote = undefined;
    }
    return cloned;
  };
  let postCounter = 100;
  let articleCounter = 100;
  let fanClubs: FanClub[] = INITIAL_FAN_CLUBS.map((c) => ({
    ...c,
    owner: { ...(users.get(c.ownerId) ?? c.owner) },
    coverColors: [c.coverColors[0], c.coverColors[1]] as [string, string],
  }));
  let fanClubPosts: FanClubPost[] = INITIAL_FAN_CLUB_POSTS.map((p) => ({
    ...p,
    author: { ...(users.get(p.authorId) ?? p.author) },
    stats: { ...p.stats },
    viewerState: { ...p.viewerState },
  }));
  let fanClubPostComments: FanClubPostComment[] = INITIAL_FAN_CLUB_POST_COMMENTS.map((c) => ({
    ...c,
    author: { ...(users.get(c.authorId) ?? c.author) },
  }));
  const fanClubMembers = new Set(MOCK_FAN_CLUB_MEMBERS.map(([a, b]) => `${a}->${b}`));
  let fanClubCounter = 100;
  let fanClubPostCounter = 100;
  let fanClubCommentCounter = 100;
  const clubPostCount = (clubId: string) =>
    fanClubPosts.filter((p) => p.clubId === clubId).length;
  const presentClub = (club: FanClub, viewerId: string) =>
    cloneFanClub(club, users, fanClubMembers, viewerId, clubPostCount(club.id));


  // LibePedia: collaboratively edited encyclopedia. Pages carry only the
  // current summary; the body lives on immutable revisions, mirroring
  // the Supabase schema. Seed pages link to each other with [[wiki
  // links]] (and one deliberate red link) so the reading experience is
  // visible immediately.
  interface MockLibepediaPage {
    id: string;
    title: string;
    summary: string;
    protectionLevel: LibepediaProtectionLevel;
    createdById: string;
    createdAt: string;
    updatedAt: string;
  }
  interface MockLibepediaRevision {
    id: string;
    pageId: string;
    revisionNumber: number;
    editorId: string;
    editSummary: string;
    summary: string;
    body: string;
    createdAt: string;
  }
  const seedTime = (hoursAgo: number) =>
    new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
  let libepediaPages: MockLibepediaPage[] = [
    {
      id: 'libepedia_libepan',
      title: 'Libepan',
      summary:
        'Libepanは、人々の情報インフラ／情報の図書館を目指すSNS。投稿・記事・ファンクラブに加え、共同編集の百科事典LibePediaを持つ。',
      protectionLevel: 'none',
      createdById: 'user_aoi',
      createdAt: seedTime(72),
      updatedAt: seedTime(5),
    },
    {
      id: 'libepedia_nipek',
      title: 'NiPEK',
      summary:
        'NiPEKは、DeVaOSとLibepanで使われるデザイン言語。名前はアイヌ語で「輝き」を意味する。',
      protectionLevel: 'none',
      createdById: CURRENT_USER_ID,
      createdAt: seedTime(50),
      updatedAt: seedTime(26),
    },
    {
      id: 'libepedia_devaos',
      title: 'DeVaOS',
      summary:
        'DeVaOSは、スマートフォン向けに開発中のOS。「美しすぎる動く芸術品」をコンセプトに、使いやすさとデザイン言語NiPEKを重視する。',
      protectionLevel: 'none',
      createdById: CURRENT_USER_ID,
      createdAt: seedTime(49),
      updatedAt: seedTime(49),
    },
  ];
  let libepediaRevisions: MockLibepediaRevision[] = [
    {
      id: 'libepedia_rev_libepan_1',
      pageId: 'libepedia_libepan',
      revisionNumber: 1,
      editorId: 'user_aoi',
      editSummary: 'ページを作成',
      summary:
        'Libepanは、人々の情報インフラ／情報の図書館を目指すSNS。',
      body: '## 概要\n\nLibepanは、投稿・記事・ファンクラブを持つSNSである。デザイン言語には[[NiPEK]]を採用する。',
      createdAt: seedTime(72),
    },
    {
      id: 'libepedia_rev_libepan_2',
      pageId: 'libepedia_libepan',
      revisionNumber: 2,
      editorId: CURRENT_USER_ID,
      editSummary: 'LibePediaと方針を追加',
      summary:
        'Libepanは、人々の情報インフラ／情報の図書館を目指すSNS。投稿・記事・ファンクラブに加え、共同編集の百科事典LibePediaを持つ。',
      body: '## 概要\n\nLibepanは、投稿・記事・ファンクラブを持つSNSである。デザイン言語には[[NiPEK]]を採用し、[[DeVaOS]]と同じ思想を共有する。\n\n## 方針\n\n- データの持ち出しは自由\n- オープンさと透明性を重視する\n- 中央集権的な運営でも、仕組みが見えるサービスを目指す\n\n知識の蓄積は[[情報の図書館]]という構想のもと、LibePediaに集約される。',
      createdAt: seedTime(5),
    },
    {
      id: 'libepedia_rev_nipek_1',
      pageId: 'libepedia_nipek',
      revisionNumber: 1,
      editorId: CURRENT_USER_ID,
      editSummary: 'ページを作成',
      summary:
        'NiPEKは、DeVaOSとLibepanで使われるデザイン言語。名前はアイヌ語で「輝き」を意味する。',
      body: '## 原則\n\n明快であること、一貫していること、自然であること、意図どおりに動くこと、誰もが使えること、状態を伝えることの6つを原則とする。\n\n## NiPEK Glass\n\n屈折・厚み・反射・散乱を持つ素材として定義されるガラス表現が特徴。',
      createdAt: seedTime(26),
    },
    {
      id: 'libepedia_rev_devaos_1',
      pageId: 'libepedia_devaos',
      revisionNumber: 1,
      editorId: CURRENT_USER_ID,
      editSummary: 'ページを作成',
      summary:
        'DeVaOSは、スマートフォン向けに開発中のOS。「美しすぎる動く芸術品」をコンセプトに、使いやすさとデザイン言語NiPEKを重視する。',
      body: '## 概要\n\nDeVaOSは、使いやすさを重視して開発中のスマートフォン向けOSである。デザイン言語は[[NiPEK]]。同じ思想で作られるSNSに[[Libepan]]がある。',
      createdAt: seedTime(49),
    },
  ];
  let libepediaCounter = 100;
  const libepediaCurrentRevision = (pageId: string) =>
    libepediaRevisions
      .filter((r) => r.pageId === pageId)
      .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
  const presentLibepediaSummary = (page: MockLibepediaPage): LibepediaPageSummary => {
    const current = libepediaCurrentRevision(page.id);
    const editor = current ? users.get(current.editorId) : undefined;
    return {
      id: page.id,
      title: page.title,
      summary: page.summary,
      currentRevisionNumber: current?.revisionNumber ?? 0,
      protectionLevel: page.protectionLevel,
      createdAt: page.createdAt,
      updatedAt: page.updatedAt,
      lastEditor: editor ? presentUser(editor) : undefined,
    };
  };
  const presentLibepediaPage = (page: MockLibepediaPage): LibepediaPage => {
    const current = libepediaCurrentRevision(page.id);
    const creator = users.get(page.createdById);
    return {
      ...presentLibepediaSummary(page),
      body: current?.body ?? '',
      createdBy: creator ? presentUser(creator) : undefined,
    };
  };
  const requireLibepediaEditor = (editorId: string) => {
    const editor = users.get(editorId);
    if (!editor || !canEditLibepedia(editor)) {
      throw new Error(LIBEPEDIA_ERROR.notAllowed);
    }
    return editor;
  };
  const appendLibepediaRevision = (
    page: MockLibepediaPage,
    editorId: string,
    summary: string,
    body: string,
    editSummary: string
  ): LibepediaPage => {
    const current = libepediaCurrentRevision(page.id);
    libepediaCounter += 1;
    const now = new Date().toISOString();
    libepediaRevisions = [
      ...libepediaRevisions,
      {
        id: `libepedia_rev_local_${libepediaCounter}`,
        pageId: page.id,
        revisionNumber: (current?.revisionNumber ?? 0) + 1,
        editorId,
        editSummary: editSummary.trim(),
        summary,
        body,
        createdAt: now,
      },
    ];
    page.summary = summary;
    page.updatedAt = now;
    return presentLibepediaPage(page);
  };

  const feed = {
    async getCandidatePosts(_options: FeedQueryOptions): Promise<Post[]> {
      return posts
        .filter(
          (p) =>
            !isHiddenAuthor(p.authorId) &&
            !(p.repostedBy && isHiddenAuthor(p.repostedBy.id))
        )
        .map((p) => presentPost(p));
    },

    async getPostById(postId: string): Promise<Post | null> {
      const found = posts.find((p) => p.id === postId);
      if (!found || isHiddenAuthor(found.authorId)) return null;
      return presentPost(found);
    },

    async getReplies(postId: string): Promise<Post[]> {
      return posts
        .filter((p) => p.replyToPostId === postId && !isHiddenAuthor(p.authorId))
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .map((p) => presentPost(p));
    },

    async getPostsByAuthor(authorId: string): Promise<Post[]> {
      if (isHiddenAuthor(authorId)) return [];
      return sortProfilePosts(
        posts.filter((p) => p.authorId === authorId && !p.replyToPostId)
      ).map((p) => presentPost(p));
    },

    async getLikedPostsByUser(_userId: string): Promise<Post[]> {
      return posts
        .filter((p) => p.viewerState.liked && !isHiddenAuthor(p.authorId))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => presentPost(p));
    },

    async createPost(authorId: string, input: CreatePostInput): Promise<Post> {
      const author = users.get(authorId) ?? users.get(activeProfileId);
      if (!author) throw new Error(`Unknown author: ${authorId}`);

      const hashtags = extractHashtags(input.content);
      const mentions = extractMentions(input.content);
      const derivedTopics = Array.from(
        new Set([
          ...(input.topics ?? []),
          ...hashtags.map((h) => h.replace(/^#/, '').toLowerCase()),
        ])
      );

      postCounter += 1;
      const pollLabels = input.poll ? normalizePollOptions(input.poll.options) : [];
      const newPost: Post = {
        id: `post_local_${postCounter}`,
        authorId: author.id,
        author: { ...author },
        content: input.content.trim(),
        createdAt: new Date().toISOString(),
        replyToPostId: input.replyToPostId,
        quoteOfPostId: input.quoteOfPostId,
        articleId: input.articleId,
        poll:
          input.poll && pollLabels.length >= 2
            ? {
                options: pollLabels.map((label, index) => ({
                  id: `poll_${postCounter}_${index}`,
                  label,
                  votes: 0,
                })),
                endsAt: new Date(
                  Date.now() + Math.max(1, input.poll.durationHours) * 3_600_000
                ).toISOString(),
              }
            : undefined,
        media: input.media ?? [],
        replyScope: input.replyScope,
        hashtags,
        mentions,
        topics: derivedTopics,
        language: 'ja',
        stats: {
          replies: 0,
          reposts: 0,
          likes: 0,
          bookmarks: 0,
          views: 1,
        },
        viewerState: {
          liked: false,
          reposted: false,
          bookmarked: false,
        },
      };

      posts = [newPost, ...posts];
      author.postsCount += 1;

      if (input.replyToPostId) {
        const parent = posts.find((p) => p.id === input.replyToPostId);
        if (parent) {
          parent.stats.replies += 1;
        }
      }

      return clonePost(newPost, users, articlesMap(), posts);
    },

    async updatePost(postId: string, authorId: string, content: string): Promise<Post> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      if (post.authorId !== authorId) throw new Error('Only the author can edit this post');
      const trimmed = content.trim();
      if (!trimmed && !post.quoteOfPostId && !post.articleId) {
        throw new Error('Post content must not be empty');
      }
      const oldHashtagTopics = new Set(
        post.hashtags.map((h) => h.replace(/^#/, '').toLowerCase())
      );
      // Keep the superseded text so readers can audit what changed.
      if (trimmed !== post.content) {
        post.editHistory = [
          ...(post.editHistory ?? []),
          { content: post.content, createdAt: post.editedAt ?? post.createdAt },
        ];
      }
      post.content = trimmed;
      post.hashtags = extractHashtags(trimmed);
      post.mentions = extractMentions(trimmed);
      // Keep curated topics, swap hashtag-derived ones for the new set.
      post.topics = Array.from(
        new Set([
          ...post.topics.filter((t) => !oldHashtagTopics.has(t.toLowerCase())),
          ...post.hashtags.map((h) => h.replace(/^#/, '').toLowerCase()),
        ])
      );
      post.editedAt = new Date().toISOString();
      return clonePost(post, users, articlesMap(), posts);
    },

    async deletePost(postId: string, authorId: string): Promise<void> {
      const target = posts.find((p) => p.id === postId);
      if (!target || target.authorId !== authorId) return;
      // Delete the reply subtree too, so no orphan replies linger in feeds.
      const deletedIds = new Set<string>([postId]);
      let grew = true;
      while (grew) {
        grew = false;
        for (const p of posts) {
          if (p.replyToPostId && deletedIds.has(p.replyToPostId) && !deletedIds.has(p.id)) {
            deletedIds.add(p.id);
            grew = true;
          }
        }
      }
      if (target.replyToPostId && !deletedIds.has(target.replyToPostId)) {
        const parent = posts.find((p) => p.id === target.replyToPostId);
        if (parent) parent.stats.replies = Math.max(0, parent.stats.replies - 1);
      }
      for (const p of posts) {
        if (!deletedIds.has(p.id)) continue;
        const author = users.get(p.authorId);
        if (author) author.postsCount = Math.max(0, author.postsCount - 1);
      }
      posts = posts.filter((p) => !deletedIds.has(p.id));
      notifications = notifications.filter(
        (n) => !n.item.post || !deletedIds.has(n.item.post.id)
      );
    },

    async setPinnedPost(postId: string, authorId: string, pinned: boolean): Promise<Post> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      if (post.authorId !== authorId) throw new Error('Only the author can pin this post');
      if (post.replyToPostId) throw new Error('Replies cannot be pinned');
      if (pinned) {
        // One pinned post per author: pinning replaces the previous pin.
        for (const p of posts) {
          if (p.authorId === authorId && p.id !== postId) p.pinned = false;
        }
      }
      post.pinned = pinned;
      return clonePost(post, users, articlesMap(), posts);
    },

    async toggleLike(postId: string, _userId: string): Promise<ToggleResult> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      post.viewerState.liked = !post.viewerState.liked;
      post.stats.likes = Math.max(0, post.stats.likes + (post.viewerState.liked ? 1 : -1));
      if (post.articleId) {
        const art = articles.find((a) => a.id === post.articleId);
        if (art) {
          art.viewerState.liked = post.viewerState.liked;
          art.stats.likes = post.stats.likes;
        }
      }
      return { active: post.viewerState.liked, count: post.stats.likes };
    },

    async toggleRepost(postId: string, _userId: string): Promise<ToggleResult> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      post.viewerState.reposted = !post.viewerState.reposted;
      post.stats.reposts = Math.max(0, post.stats.reposts + (post.viewerState.reposted ? 1 : -1));
      if (post.articleId) {
        const art = articles.find((a) => a.id === post.articleId);
        if (art) {
          art.viewerState.reposted = post.viewerState.reposted;
          art.stats.reposts = post.stats.reposts;
        }
      }
      return { active: post.viewerState.reposted, count: post.stats.reposts };
    },

    async toggleBookmark(postId: string, _userId: string): Promise<ToggleResult> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      post.viewerState.bookmarked = !post.viewerState.bookmarked;
      post.stats.bookmarks = Math.max(
        0,
        post.stats.bookmarks + (post.viewerState.bookmarked ? 1 : -1)
      );
      if (post.articleId) {
        const art = articles.find((a) => a.id === post.articleId);
        if (art) {
          art.viewerState.bookmarked = post.viewerState.bookmarked;
          art.stats.bookmarks = post.stats.bookmarks;
        }
      }
      return { active: post.viewerState.bookmarked, count: post.stats.bookmarks };
    },

    async voteOnPoll(postId: string, _userId: string, optionId: string): Promise<Post> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      if (post.poll && !post.poll.viewerChoiceId && !isPollEnded(post.poll)) {
        const option = post.poll.options.find((candidate) => candidate.id === optionId);
        if (option) {
          option.votes += 1;
          post.poll.viewerChoiceId = option.id;
        }
      }
      return clonePost(post, users, articlesMap(), posts);
    },

    async searchPosts(query: string): Promise<Post[]> {
      const map = articlesMap();
      const normalized = query.trim().toLowerCase();
      if (!normalized) {
        return posts
          .filter((p) => !p.replyToPostId && !isHiddenAuthor(p.authorId))
          .sort((a, b) => b.stats.likes - a.stats.likes)
          .map((p) => presentPost(p));
      }

      return posts
        .filter((p) => {
          if (isHiddenAuthor(p.authorId)) return false;
          const linked = p.articleId ? map.get(p.articleId) : undefined;
          const haystack = [
            p.content,
            p.author.displayName,
            p.author.handle,
            linked?.title ?? '',
            linked?.subtitle ?? '',
            ...p.hashtags,
            ...p.topics,
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(normalized);
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => presentPost(p));
    },

    async recordEngagement(event: Omit<EngagementEvent, 'id' | 'timestamp'>): Promise<void> {
      engagementLog.push({
        ...event,
        id: `eng_${engagementLog.length + 1}`,
        timestamp: Date.now(),
      });
    },
  };

  const articleRepo = {
    async getPublishedArticles(): Promise<Article[]> {
      return articles
        .filter((a) => a.status === 'published' && !isHiddenAuthor(a.authorId))
        .sort(
          (a, b) =>
            Date.parse(b.publishedAt ?? b.createdAt) - Date.parse(a.publishedAt ?? a.createdAt)
        )
        .map((a) => cloneArticle(a, users));
    },

    async getArticlesByAuthor(authorId: string, includeDrafts = false): Promise<Article[]> {
      if (isHiddenAuthor(authorId)) return [];
      return articles
        .filter((a) => a.authorId === authorId && (includeDrafts || a.status === 'published'))
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .map((a) => cloneArticle(a, users));
    },

    async getArticleById(articleId: string): Promise<Article | null> {
      const found = articles.find((a) => a.id === articleId);
      if (!found || isHiddenAuthor(found.authorId)) return null;
      return cloneArticle(found, users);
    },

    async saveArticle(authorId: string, input: SaveArticleInput): Promise<Article> {
      const author = users.get(authorId) ?? users.get(activeProfileId);
      if (!author) throw new Error(`Unknown author: ${authorId}`);

      const nowIso = new Date().toISOString();
      const readingMinutes = estimateReadingMinutes(`${input.title} ${input.subtitle} ${input.body}`);
      const normalizedTags = Array.from(
        new Set(
          input.tags
            .map((t) => t.replace(/^#/, '').trim().toLowerCase())
            .filter(Boolean)
        )
      );

      let saved: Article;
      const existingIdx = input.id ? articles.findIndex((a) => a.id === input.id) : -1;
      const wasPublished = existingIdx >= 0 && articles[existingIdx].status === 'published';

      if (existingIdx >= 0) {
        const prev = articles[existingIdx];
        saved = {
          ...prev,
          title: input.title.trim(),
          subtitle: input.subtitle.trim(),
          body: input.body.trim(),
          coverColors: [input.coverColors[0], input.coverColors[1]],
          coverImageUrl:
            input.coverImageUrl === undefined
              ? prev.coverImageUrl
              : (input.coverImageUrl ?? undefined),
          tags: normalizedTags,
          readingMinutes,
          status: input.status,
          updatedAt: nowIso,
          publishedAt:
            input.status === 'published' ? (prev.publishedAt ?? nowIso) : prev.publishedAt,
        };
        articles = articles.map((a, idx) => (idx === existingIdx ? saved : a));
      } else {
        articleCounter += 1;
        saved = {
          id: `article_local_${articleCounter}`,
          authorId: author.id,
          author: { ...author },
          title: input.title.trim(),
          subtitle: input.subtitle.trim(),
          body: input.body.trim(),
          coverColors: [input.coverColors[0], input.coverColors[1]],
          coverImageUrl: input.coverImageUrl ?? undefined,
          tags: normalizedTags,
          readingMinutes,
          status: input.status,
          createdAt: nowIso,
          updatedAt: nowIso,
          publishedAt: input.status === 'published' ? nowIso : undefined,
          stats: {
            replies: 0,
            reposts: 0,
            likes: 0,
            bookmarks: 0,
            views: 1,
          },
          viewerState: {
            liked: false,
            reposted: false,
            bookmarked: false,
          },
        };
        articles = [saved, ...articles];
      }

      const alreadyShared = posts.some((p) => p.articleId === saved.id);
      if (
        input.status === 'published' &&
        (input.shareToTimeline ?? !wasPublished) &&
        !alreadyShared
      ) {
        const tagLine = saved.tags.map((t) => `#${t}`).join(' ');
        const shareContent = [
          `新しい記事を公開しました！「${saved.title}」`,
          saved.subtitle ? saved.subtitle : '',
          tagLine,
        ]
          .filter(Boolean)
          .join('\n\n');

        await feed.createPost(author.id, {
          content: shareContent,
          articleId: saved.id,
          topics: saved.tags,
        });
      }

      return cloneArticle(saved, users);
    },

    async deleteArticle(articleId: string, authorId: string): Promise<void> {
      const target = articles.find((a) => a.id === articleId);
      if (!target || target.authorId !== authorId) return;
      articles = articles.filter((a) => a.id !== articleId);
      posts = posts.filter((p) => p.articleId !== articleId);
    },

    async toggleLike(articleId: string, _userId: string): Promise<ToggleResult> {
      const article = articles.find((a) => a.id === articleId);
      if (!article) throw new Error(`Article not found: ${articleId}`);
      article.viewerState.liked = !article.viewerState.liked;
      article.stats.likes = Math.max(0, article.stats.likes + (article.viewerState.liked ? 1 : -1));
      const linkedPost = posts.find((p) => p.articleId === articleId);
      if (linkedPost) {
        linkedPost.viewerState.liked = article.viewerState.liked;
        linkedPost.stats.likes = article.stats.likes;
      }
      return { active: article.viewerState.liked, count: article.stats.likes };
    },

    async toggleRepost(articleId: string, _userId: string): Promise<ToggleResult> {
      const article = articles.find((a) => a.id === articleId);
      if (!article) throw new Error(`Article not found: ${articleId}`);
      article.viewerState.reposted = !article.viewerState.reposted;
      article.stats.reposts = Math.max(
        0,
        article.stats.reposts + (article.viewerState.reposted ? 1 : -1)
      );
      const linkedPost = posts.find((p) => p.articleId === articleId);
      if (linkedPost) {
        linkedPost.viewerState.reposted = article.viewerState.reposted;
        linkedPost.stats.reposts = article.stats.reposts;
      }
      return { active: article.viewerState.reposted, count: article.stats.reposts };
    },

    async toggleBookmark(articleId: string, _userId: string): Promise<ToggleResult> {
      const article = articles.find((a) => a.id === articleId);
      if (!article) throw new Error(`Article not found: ${articleId}`);
      article.viewerState.bookmarked = !article.viewerState.bookmarked;
      article.stats.bookmarks = Math.max(
        0,
        article.stats.bookmarks + (article.viewerState.bookmarked ? 1 : -1)
      );
      const linkedPost = posts.find((p) => p.articleId === articleId);
      if (linkedPost) {
        linkedPost.viewerState.bookmarked = article.viewerState.bookmarked;
        linkedPost.stats.bookmarks = article.stats.bookmarks;
      }
      return { active: article.viewerState.bookmarked, count: article.stats.bookmarks };
    },

    async searchArticles(query: string): Promise<Article[]> {
      const normalized = query.trim().toLowerCase();
      return articles
        .filter((a) => {
          if (a.status !== 'published' || isHiddenAuthor(a.authorId)) return false;
          if (!normalized) return true;
          return `${a.title} ${a.subtitle} ${a.body} ${a.author.displayName} ${a.tags.join(' ')}`
            .toLowerCase()
            .includes(normalized);
        })
        .sort(
          (a, b) =>
            Date.parse(b.publishedAt ?? b.createdAt) - Date.parse(a.publishedAt ?? a.createdAt)
        )
        .map((a) => cloneArticle(a, users));
    },
  };

  const profiles = {
    async getCurrentUser(): Promise<UserProfile> {
      const me = users.get(activeProfileId);
      if (!me) throw new Error('Active mock profile missing');
      return { ...me };
    },

    async updateCurrentUser(input: UpdateProfileInput): Promise<UserProfile> {
      const me = users.get(activeProfileId);
      if (!me) throw new Error('Active mock profile missing');
      const profileMode = nextProfileMode(me, input);
      const updated: UserProfile = {
        ...me,
        displayName: input.displayName.trim(),
        handle: input.handle.trim().replace(/^@/, ''),
        bio: input.bio.trim(),
        linkUrl:
          input.linkUrl === undefined
            ? me.linkUrl
            : input.linkUrl?.trim()
              ? input.linkUrl.trim()
              : undefined,
        avatarColor: input.avatarColor ?? me.avatarColor,
        avatarUrl:
          input.avatarUrl === undefined ? me.avatarUrl : (input.avatarUrl ?? undefined),
        bannerColor: input.bannerColor ?? me.bannerColor,
        bannerUrl:
          input.bannerUrl === undefined ? me.bannerUrl : (input.bannerUrl ?? undefined),
        profileMode,
        isPrivate: profileMode === 'private',
      };
      users.set(activeProfileId, updated);
      return { ...updated };
    },

    async getProfileById(userId: string): Promise<UserProfile | null> {
      const found = users.get(userId);
      return found ? presentUser(found) : null;
    },

    async getSuggestedUsers(viewerId: string): Promise<UserProfile[]> {
      return Array.from(users.values())
        .filter(
          (u) => u.id !== viewerId && !isOwnProfile(u.id) && !isHiddenIdentity(u.id, viewerId)
        )
        .map((u) => presentUser(u, viewerId));
    },

    async toggleFollow(viewerId: string, targetUserId: string): Promise<ToggleResult> {
      const target = users.get(targetUserId);
      const viewer = users.get(viewerId);
      if (!target || !viewer) throw new Error('User not found');
      // Profiles under the same account cannot follow each other.
      if (isOwnProfile(targetUserId)) {
        return { active: false, requested: false, count: target.followersCount };
      }
      // Blocked (either direction) and suspended/banned profiles cannot
      // gain followers; the UI hides the button, this is the backstop.
      if (
        isBlockedBy(viewerId, targetUserId) ||
        isBlockedBy(targetUserId, viewerId) ||
        isModerated(target)
      ) {
        return { active: false, requested: false, count: target.followersCount };
      }

      const edge = `${viewerId}->${targetUserId}`;
      if (follows.has(edge)) {
        // Unfollow.
        follows.delete(edge);
        target.isFollowing = false;
        target.followersCount = Math.max(0, target.followersCount - 1);
        viewer.followingCount = Math.max(0, viewer.followingCount - 1);
        return { active: false, requested: false, count: target.followersCount };
      }
      if (followRequests.has(edge)) {
        // Cancel a pending request to a private account.
        followRequests.delete(edge);
        return { active: false, requested: false, count: target.followersCount };
      }
      if (resolveProfileMode(target) === 'private' && viewerId !== targetUserId) {
        // Private account: following needs approval, so park a request.
        followRequests.add(edge);
        return { active: false, requested: true, count: target.followersCount };
      }
      follows.add(edge);
      target.isFollowing = true;
      target.followersCount += 1;
      viewer.followingCount += 1;
      return { active: true, requested: false, count: target.followersCount };
    },

    async getFollowing(userId: string): Promise<UserProfile[]> {
      return Array.from(users.values())
        .filter((u) => follows.has(`${userId}->${u.id}`) && !isHiddenIdentity(u.id))
        .map((u) => presentUser(u));
    },

    async getFollowers(userId: string): Promise<UserProfile[]> {
      return Array.from(users.values())
        .filter((u) => follows.has(`${u.id}->${userId}`) && !isHiddenIdentity(u.id))
        .map((u) => presentUser(u));
    },

    async searchUsers(query: string): Promise<UserProfile[]> {
      const normalized = query.trim().toLowerCase();
      return Array.from(users.values())
        .filter((u) => {
          if (isOwnProfile(u.id) || isHiddenIdentity(u.id)) return false;
          if (!normalized) return true;
          return `${u.displayName} ${u.handle} ${u.bio}`.toLowerCase().includes(normalized);
        })
        .map((u) => presentUser(u));
    },
  };

  const notificationRepo = {
    async getNotifications(userId: string): Promise<NotificationItem[]> {
      return notifications
        .filter(
          (n) =>
            n.recipientId === userId &&
            !isHiddenAuthor(n.item.actor.id, userId) &&
            !(n.item.post && isHiddenAuthor(n.item.post.authorId, userId))
        )
        .map(({ item: n }) => ({
          ...n,
          actor: { ...(users.get(n.actor.id) ?? n.actor) },
          post: n.post ? presentPost(n.post, userId) : undefined,
        }));
    },

    async markAllRead(userId: string): Promise<void> {
      notifications = notifications.map((n) =>
        n.recipientId === userId ? { ...n, item: { ...n.item, read: true } } : n
      );
    },
  };

  const findConversation = (viewerId: string, otherUserId: string) =>
    conversations.find(
      (c) => c.participantIds.includes(viewerId) && c.participantIds.includes(otherUserId)
    );

  const presentConversation = (
    conversation: MockConversation,
    viewerId: string
  ): Conversation => {
    const otherId =
      conversation.participantIds.find((id) => id !== viewerId) ?? viewerId;
    const participant = users.get(otherId);
    if (!participant) throw new Error(`Unknown participant: ${otherId}`);
    const lastMessage = conversation.messages[conversation.messages.length - 1] ?? null;
    const lastReadMs = Date.parse(conversation.lastReadAtBy[viewerId] ?? '');
    const unreadCount = conversation.messages.filter(
      (message) =>
        message.senderId !== viewerId &&
        (Number.isNaN(lastReadMs) || Date.parse(message.createdAt) > lastReadMs)
    ).length;
    return {
      id: conversation.id,
      participant: presentUser(participant, viewerId),
      lastMessage: lastMessage ? { ...lastMessage } : null,
      unreadCount,
      participantLastReadAt: conversation.lastReadAtBy[otherId],
      updatedAt: lastMessage?.createdAt ?? conversation.createdAt,
    };
  };

  const messageRepo = {
    async getConversations(viewerId: string): Promise<Conversation[]> {
      return conversations
        .filter((c) => c.participantIds.includes(viewerId) && c.messages.length > 0)
        .map((c) => presentConversation(c, viewerId))
        .filter((c) => !isHiddenAuthor(c.participant.id, viewerId))
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    },

    async getOrCreateConversation(
      viewerId: string,
      otherUserId: string
    ): Promise<Conversation> {
      if (viewerId === otherUserId) throw new Error('Cannot message yourself');
      if (!users.has(otherUserId)) throw new Error(`Unknown user: ${otherUserId}`);
      let conversation = findConversation(viewerId, otherUserId);
      if (!conversation) {
        conversation = {
          id: `dm_${[viewerId, otherUserId].sort().join('_')}`,
          participantIds: [viewerId, otherUserId],
          messages: [],
          lastReadAtBy: {},
          createdAt: new Date().toISOString(),
        };
        conversations = [...conversations, conversation];
      }
      return presentConversation(conversation, viewerId);
    },

    async getMessages(viewerId: string, otherUserId: string): Promise<DirectMessage[]> {
      const conversation = findConversation(viewerId, otherUserId);
      if (!conversation) return [];
      return conversation.messages.map((message) => ({ ...message }));
    },

    async sendMessage(
      viewerId: string,
      otherUserId: string,
      content: string
    ): Promise<DirectMessage> {
      const trimmed = content.trim();
      if (!trimmed) throw new Error('Message is empty');
      if (isBlockedBy(viewerId, otherUserId) || isBlockedBy(otherUserId, viewerId)) {
        throw new Error('Messaging is unavailable with this account');
      }
      if (isModerated(users.get(otherUserId))) {
        throw new Error('Messaging is unavailable with this account');
      }
      await messageRepo.getOrCreateConversation(viewerId, otherUserId);
      const conversation = findConversation(viewerId, otherUserId);
      if (!conversation) throw new Error('Conversation not found');
      messageCounter += 1;
      const message: DirectMessage = {
        id: `dm_local_${messageCounter}`,
        conversationId: conversation.id,
        senderId: viewerId,
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      conversation.messages = [...conversation.messages, message];
      conversation.lastReadAtBy[viewerId] = message.createdAt;
      return { ...message };
    },

    async markConversationRead(viewerId: string, otherUserId: string): Promise<void> {
      const conversation = findConversation(viewerId, otherUserId);
      if (!conversation) return;
      conversation.lastReadAtBy[viewerId] = new Date().toISOString();
    },
  };

  const discovery = {
    async getTrends() {
      // Same engine the cloud ranking service runs; the personalized
      // variant used by the UI goes through fetchTrends instead.
      const { trends } = computeTrends({
        items: toTrendItems(
          posts.filter((p) => !isHiddenAuthor(p.authorId)),
          articles.filter((a) => !isHiddenAuthor(a.authorId))
        ),
        nowMs: Date.now(),
      });
      return trends.map((trend) => ({
        id: `trend_${trend.key}`,
        category: trend.category,
        topic: `#${trend.name}`,
        tag: trend.name,
        postCount: trend.postCount,
        velocityScore: trend.velocityScore,
      }));
    },
  };

  const videoRepo = {
    async getVideos(_viewerId: string): Promise<VideoPost[]> {
      return videos
        .filter((v) => !isHiddenAuthor(v.authorId))
        .map((v) => cloneVideo(v, users));
    },

    async toggleLike(videoId: string, _userId: string): Promise<ToggleResult> {
      const video = videos.find((v) => v.id === videoId);
      if (!video) throw new Error('Video not found');
      video.viewerState.liked = !video.viewerState.liked;
      video.stats.likes = Math.max(
        0,
        video.stats.likes + (video.viewerState.liked ? 1 : -1)
      );
      return { active: video.viewerState.liked, count: video.stats.likes };
    },

    async toggleSave(videoId: string, _userId: string): Promise<ToggleResult> {
      const video = videos.find((v) => v.id === videoId);
      if (!video) throw new Error('Video not found');
      video.viewerState.saved = !video.viewerState.saved;
      return { active: video.viewerState.saved, count: video.viewerState.saved ? 1 : 0 };
    },
  };

  const fanClubRepo = {
    async getFanClubs(viewerId: string): Promise<FanClub[]> {
      return fanClubs
        .filter((c) => !isHiddenIdentity(c.ownerId, viewerId))
        .map((c) => presentClub(c, viewerId))
        .sort((a, b) => Number(b.isMember) - Number(a.isMember) || b.memberCount - a.memberCount);
    },

    async searchFanClubs(query: string, viewerId: string): Promise<FanClub[]> {
      const normalized = query.trim().toLowerCase();
      const all = await fanClubRepo.getFanClubs(viewerId);
      if (!normalized) return all;
      return all.filter((c) =>
        `${c.name} ${c.description} ${c.owner.displayName} ${c.owner.handle} ${c.category}`
          .toLowerCase()
          .includes(normalized)
      );
    },

    async createFanClub(ownerId: string, input: CreateFanClubInput): Promise<FanClub> {
      const owner = users.get(ownerId) ?? users.get(activeProfileId);
      if (!owner) throw new Error(`Unknown owner: ${ownerId}`);
      // Only creator-mode profiles may create a fan club. Joining and
      // discovering clubs stay open to every profile mode.
      if (resolveProfileMode(owner) !== 'creator') {
        throw new Error('Fan club creation is limited to creator profiles');
      }
      // One fan club per profile.
      if (fanClubs.some((c) => c.ownerId === owner.id)) {
        throw new Error('Fan club limit reached: one club per profile');
      }
      fanClubCounter += 1;
      const club: FanClub = {
        id: `club_local_${fanClubCounter}`,
        name: input.name.trim(),
        description: input.description.trim(),
        coverColors: [input.coverColors[0], input.coverColors[1]],
        coverImageUrl: input.coverImageUrl ?? undefined,
        iconColor: input.iconColor,
        ownerId: owner.id,
        owner: { ...owner },
        memberCount: 1,
        postCount: 0,
        category: input.category,
        createdAt: new Date().toISOString(),
        isMember: true,
        isOwner: true,
      };
      fanClubs = [club, ...fanClubs];
      fanClubMembers.add(`${club.id}->${owner.id}`);
      return presentClub(club, owner.id);
    },

    async toggleMembership(clubId: string, userId: string): Promise<FanClub> {
      const club = fanClubs.find((c) => c.id === clubId);
      if (!club) throw new Error(`Fan club not found: ${clubId}`);
      const edge = `${clubId}->${userId}`;
      if (fanClubMembers.has(edge)) {
        // Owners stay members of their own club.
        if (club.ownerId !== userId) {
          fanClubMembers.delete(edge);
          club.memberCount = Math.max(0, club.memberCount - 1);
        }
      } else {
        fanClubMembers.add(edge);
        club.memberCount += 1;
      }
      return presentClub(club, userId);
    },

    async getFanClubPosts(clubId: string, viewerId: string): Promise<FanClubPost[]> {
      // Members-only: non-members get an empty feed (preview is UI-side).
      if (!fanClubMembers.has(`${clubId}->${viewerId}`)) return [];
      return fanClubPosts
        .filter((p) => p.clubId === clubId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => cloneFanClubPost(p, users, videos, articles));
    },

    async createFanClubPost(
      clubId: string,
      authorId: string,
      input: CreateFanClubPostInput
    ): Promise<FanClubPost> {
      const club = fanClubs.find((c) => c.id === clubId);
      if (!club) throw new Error(`Fan club not found: ${clubId}`);
      // Only the club owner posts; members participate via comments.
      if (club.ownerId !== authorId) {
        throw new Error('Only the fan club owner can post');
      }
      const author = users.get(authorId) ?? users.get(activeProfileId);
      if (!author) throw new Error(`Unknown author: ${authorId}`);
      fanClubPostCounter += 1;
      const post: FanClubPost = {
        id: `fcpost_local_${fanClubPostCounter}`,
        clubId,
        authorId: author.id,
        author: { ...author },
        kind: input.kind,
        content: input.content.trim(),
        createdAt: new Date().toISOString(),
        imageUrl: input.kind === 'image' ? input.imageUrl : undefined,
        imageColors:
          input.kind === 'image' && !input.imageUrl ? club.coverColors : undefined,
        videoId: input.kind === 'video' ? input.videoId : undefined,
        articleId: input.kind === 'article' ? input.articleId : undefined,
        stats: { likes: 0, comments: 0 },
        viewerState: { liked: false },
      };
      fanClubPosts = [post, ...fanClubPosts];
      return cloneFanClubPost(post, users, videos, articles);
    },

    async toggleFanClubPostLike(postId: string, _userId: string): Promise<ToggleResult> {
      const post = fanClubPosts.find((p) => p.id === postId);
      if (!post) throw new Error(`Fan club post not found: ${postId}`);
      post.viewerState.liked = !post.viewerState.liked;
      post.stats.likes = Math.max(0, post.stats.likes + (post.viewerState.liked ? 1 : -1));
      return { active: post.viewerState.liked, count: post.stats.likes };
    },

    async getFanClubPostComments(
      postId: string,
      viewerId: string
    ): Promise<FanClubPostComment[]> {
      const post = fanClubPosts.find((p) => p.id === postId);
      if (!post) return [];
      // Members-only, same as the feed itself.
      if (!fanClubMembers.has(`${post.clubId}->${viewerId}`)) return [];
      return fanClubPostComments
        .filter((c) => c.postId === postId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .map((c) => cloneFanClubPostComment(c, users));
    },

    async createFanClubPostComment(
      postId: string,
      authorId: string,
      content: string
    ): Promise<FanClubPostComment> {
      const post = fanClubPosts.find((p) => p.id === postId);
      if (!post) throw new Error(`Fan club post not found: ${postId}`);
      if (!fanClubMembers.has(`${post.clubId}->${authorId}`)) {
        throw new Error('Only members can comment in this fan club');
      }
      const trimmed = content.trim();
      if (!trimmed) throw new Error('Comment is empty');
      const author = users.get(authorId) ?? users.get(activeProfileId);
      if (!author) throw new Error(`Unknown author: ${authorId}`);
      fanClubCommentCounter += 1;
      const comment: FanClubPostComment = {
        id: `fccomment_local_${fanClubCommentCounter}`,
        postId,
        clubId: post.clubId,
        authorId: author.id,
        author: { ...author },
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      fanClubPostComments = [...fanClubPostComments, comment];
      post.stats.comments += 1;
      return cloneFanClubPostComment(comment, users);
    },

    async deleteFanClubPostComment(commentId: string, authorId: string): Promise<void> {
      const comment = fanClubPostComments.find((c) => c.id === commentId);
      if (!comment) throw new Error(`Fan club comment not found: ${commentId}`);
      if (comment.authorId !== authorId) {
        throw new Error('Only the comment author can delete it');
      }
      fanClubPostComments = fanClubPostComments.filter((c) => c.id !== commentId);
      const post = fanClubPosts.find((p) => p.id === comment.postId);
      if (post) post.stats.comments = Math.max(0, post.stats.comments - 1);
    },
  };


  const safetyRepo = {
    async getSafetyState(viewerId: string): Promise<SafetyState> {
      return safetyStateFor(viewerId);
    },

    async reportPost(
      reporterId: string,
      postId: string,
      reason: ReportReason,
      detail?: string
    ): Promise<Report> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      return fileReport(reporterId, 'post', post.authorId, reason, detail, postId);
    },

    async reportLibepediaPage(
      reporterId: string,
      pageId: string,
      reason: ReportReason,
      detail?: string
    ): Promise<Report> {
      const page = libepediaPages.find((candidate) => candidate.id === pageId);
      if (!page) throw new Error(`LibePedia page not found: ${pageId}`);
      return fileReport(
        reporterId,
        'libepedia',
        page.createdById,
        reason,
        detail,
        undefined,
        pageId
      );
    },

    async reportUser(
      reporterId: string,
      targetUserId: string,
      reason: ReportReason,
      detail?: string
    ): Promise<Report> {
      if (!users.has(targetUserId)) throw new Error(`User not found: ${targetUserId}`);
      return fileReport(reporterId, 'user', targetUserId, reason, detail);
    },

    async blockUser(viewerId: string, targetUserId: string): Promise<SafetyState> {
      if (viewerId !== targetUserId && !isOwnProfile(targetUserId)) {
        blocks.add(`${viewerId}->${targetUserId}`);
        // Blocking severs the follow graph in both directions (X-style)
        // and drops any pending follow requests between the two.
        severFollow(viewerId, targetUserId);
        severFollow(targetUserId, viewerId);
        followRequests.delete(`${viewerId}->${targetUserId}`);
        followRequests.delete(`${targetUserId}->${viewerId}`);
      }
      return safetyStateFor(viewerId);
    },

    async unblockUser(viewerId: string, targetUserId: string): Promise<SafetyState> {
      blocks.delete(`${viewerId}->${targetUserId}`);
      return safetyStateFor(viewerId);
    },

    async muteUser(viewerId: string, targetUserId: string): Promise<SafetyState> {
      if (viewerId !== targetUserId && !isOwnProfile(targetUserId)) {
        mutes.add(`${viewerId}->${targetUserId}`);
      }
      return safetyStateFor(viewerId);
    },

    async unmuteUser(viewerId: string, targetUserId: string): Promise<SafetyState> {
      mutes.delete(`${viewerId}->${targetUserId}`);
      return safetyStateFor(viewerId);
    },
  };

  /** Store a report; an identical still-open report is returned as-is. */
  function fileReport(
    reporterId: string,
    targetType: Report['targetType'],
    targetUserId: string,
    reason: ReportReason,
    detail?: string,
    targetPostId?: string,
    targetLibepediaPageId?: string
  ): Report {
    const existing = reports.find(
      (r) =>
        r.reporterId === reporterId &&
        r.targetType === targetType &&
        r.targetUserId === targetUserId &&
        r.targetPostId === targetPostId &&
        r.targetLibepediaPageId === targetLibepediaPageId &&
        r.reason === reason &&
        (r.status === 'open' || r.status === 'reviewing')
    );
    if (existing) return { ...existing };
    reportCounter += 1;
    const report: Report = {
      id: `report_local_${reportCounter}`,
      reporterId,
      targetType,
      targetPostId,
      targetLibepediaPageId,
      targetUserId,
      reason,
      detail: detail?.trim() ? detail.trim() : undefined,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    reports = [...reports, report];
    return { ...report };
  }

  /** Remove one follow edge, keeping the denormalized counts in sync. */
  function severFollow(followerId: string, followeeId: string) {
    if (!follows.delete(`${followerId}->${followeeId}`)) return;
    const follower = users.get(followerId);
    const followee = users.get(followeeId);
    if (follower) follower.followingCount = Math.max(0, follower.followingCount - 1);
    if (followee) {
      followee.followersCount = Math.max(0, followee.followersCount - 1);
      followee.isFollowing = false;
    }
  }

  const accountRepo = {
    async getAccount() {
      return {
        account: { ...account },
        profiles: ownProfileIds
          .map((id) => users.get(id))
          .filter((u): u is UserProfile => Boolean(u))
          .map((u) => ({ ...u })),
        activeProfileId,
      };
    },

    async switchProfile(profileId: string): Promise<UserProfile> {
      if (!isOwnProfile(profileId)) {
        throw new Error('Profile does not belong to this account');
      }
      activeProfileId = profileId;
      const me = users.get(activeProfileId);
      if (!me) throw new Error('Active mock profile missing');
      return { ...me };
    },

    async createProfile(input: CreateProfileInput): Promise<UserProfile> {
      if (ownProfileIds.length >= MAX_PROFILES_PER_ACCOUNT) {
        throw new Error(
          `Profile limit reached: up to ${MAX_PROFILES_PER_ACCOUNT} profiles per account`
        );
      }
      const handle = input.handle.trim().replace(/^@/, '');
      if (!handle) throw new Error('Handle is required');
      const taken = Array.from(users.values()).some(
        (u) => u.handle.toLowerCase() === handle.toLowerCase()
      );
      if (taken) throw new Error(`Handle @${handle} is already taken`);
      profileCounter += 1;
      const profileMode = nextProfileMode({ isPrivate: false }, input);
      const profile: UserProfile = {
        id: `user_me_local_${profileCounter}`,
        accountId: account.id,
        handle,
        displayName: input.displayName.trim(),
        bio: input.bio.trim(),
        linkUrl: input.linkUrl?.trim() ? input.linkUrl.trim() : undefined,
        avatarColor: input.avatarColor ?? '#111111',
        avatarUrl: input.avatarUrl,
        bannerColor: input.bannerColor ?? '#2A2A2A',
        bannerUrl: input.bannerUrl,
        verified: false,
        profileMode,
        isPrivate: profileMode === 'private',
        followersCount: 0,
        followingCount: 0,
        postsCount: 0,
        joinedAt: new Date().toISOString(),
        isFollowing: false,
        interests: [],
      };
      users.set(profile.id, profile);
      ownProfileIds = [...ownProfileIds, profile.id];
      return { ...profile };
    },

    async deleteProfile(profileId: string): Promise<UserProfile> {
      if (!isOwnProfile(profileId)) {
        throw new Error('Profile does not belong to this account');
      }
      if (ownProfileIds.length <= 1) {
        throw new Error('Cannot delete the last profile on the account');
      }
      // Remove the profile and everything that belongs to it.
      const deletedPostIds = new Set(
        posts.filter((post) => post.authorId === profileId).map((post) => post.id)
      );
      posts = posts.filter(
        (post) =>
          post.authorId !== profileId &&
          !(post.replyToPostId && deletedPostIds.has(post.replyToPostId))
      );
      articles = articles.filter((a) => a.authorId !== profileId);
      videos = videos.filter((v) => v.authorId !== profileId);
      const ownedClubIds = new Set(
        fanClubs.filter((c) => c.ownerId === profileId).map((c) => c.id)
      );
      fanClubs = fanClubs.filter((c) => c.ownerId !== profileId);
      fanClubPosts = fanClubPosts.filter(
        (post) => post.authorId !== profileId && !ownedClubIds.has(post.clubId)
      );
      fanClubPostComments = fanClubPostComments.filter(
        (comment) => comment.authorId !== profileId && !ownedClubIds.has(comment.clubId)
      );
      for (const edge of Array.from(fanClubMembers)) {
        const [clubId, memberId] = edge.split('->');
        if (memberId === profileId || ownedClubIds.has(clubId)) {
          fanClubMembers.delete(edge);
          const club = fanClubs.find((c) => c.id === clubId);
          if (club && memberId === profileId) {
            club.memberCount = Math.max(0, club.memberCount - 1);
          }
        }
      }
      for (const edge of Array.from(follows)) {
        const [followerId, followingId] = edge.split('->');
        if (followerId === profileId || followingId === profileId) follows.delete(edge);
      }
      for (const edge of Array.from(followRequests)) {
        const [requesterId, targetId] = edge.split('->');
        if (requesterId === profileId || targetId === profileId) followRequests.delete(edge);
      }
      notifications = notifications.filter(
        (n) => n.recipientId !== profileId && n.item.actor.id !== profileId
      );
      conversations = conversations.filter((c) => !c.participantIds.includes(profileId));
      for (const edges of [blocks, mutes]) {
        for (const edge of Array.from(edges)) {
          const [viewerId, targetId] = edge.split('->');
          if (viewerId === profileId || targetId === profileId) edges.delete(edge);
        }
      }
      reports = reports.filter(
        (r) => r.reporterId !== profileId && r.targetUserId !== profileId
      );
      users.delete(profileId);
      ownProfileIds = ownProfileIds.filter((id) => id !== profileId);
      if (activeProfileId === profileId) {
        activeProfileId = ownProfileIds[0];
      }
      const me = users.get(activeProfileId);
      if (!me) throw new Error('Active mock profile missing');
      return { ...me };
    },
  };


  const libepediaRepo = {
    async listRecentPages(limit = 50): Promise<LibepediaPageSummary[]> {
      return [...libepediaPages]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, limit)
        .map(presentLibepediaSummary);
    },

    async searchPages(query: string): Promise<LibepediaPageSummary[]> {
      const normalized = query.trim().toLowerCase();
      if (!normalized) return [];
      return libepediaPages
        .filter((page) => {
          const current = libepediaCurrentRevision(page.id);
          return `${page.title} ${page.summary} ${current?.body ?? ''}`
            .toLowerCase()
            .includes(normalized);
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 50)
        .map(presentLibepediaSummary);
    },

    async getPageByTitle(title: string): Promise<LibepediaPage | null> {
      const normalized = normalizeLibepediaTitle(title);
      const page = libepediaPages.find(
        (candidate) => normalizeLibepediaTitle(candidate.title) === normalized
      );
      return page ? presentLibepediaPage(page) : null;
    },

    async getPageById(pageId: string): Promise<LibepediaPage | null> {
      const page = libepediaPages.find((candidate) => candidate.id === pageId);
      return page ? presentLibepediaPage(page) : null;
    },

    async checkTitlesExist(titles: string[]): Promise<string[]> {
      const existing = new Set(
        libepediaPages.map((page) => normalizeLibepediaTitle(page.title))
      );
      return titles
        .map(normalizeLibepediaTitle)
        .filter((normalized) => existing.has(normalized));
    },

    async createPage(
      editorId: string,
      input: CreateLibepediaPageInput
    ): Promise<LibepediaPage> {
      requireLibepediaEditor(editorId);
      validateLibepediaDraft(input);
      const title = cleanLibepediaTitle(input.title);
      const normalized = normalizeLibepediaTitle(title);
      if (
        libepediaPages.some(
          (candidate) => normalizeLibepediaTitle(candidate.title) === normalized
        )
      ) {
        throw new Error(LIBEPEDIA_ERROR.titleTaken);
      }
      libepediaCounter += 1;
      const now = new Date().toISOString();
      const page: MockLibepediaPage = {
        id: `libepedia_local_${libepediaCounter}`,
        title,
        summary: input.summary,
        protectionLevel: 'none',
        createdById: editorId,
        createdAt: now,
        updatedAt: now,
      };
      libepediaPages = [...libepediaPages, page];
      return appendLibepediaRevision(
        page,
        editorId,
        input.summary,
        input.body,
        input.editSummary ?? ''
      );
    },

    async editPage(
      editorId: string,
      pageId: string,
      input: EditLibepediaPageInput
    ): Promise<LibepediaPage> {
      requireLibepediaEditor(editorId);
      validateLibepediaDraft(input);
      const page = libepediaPages.find((candidate) => candidate.id === pageId);
      if (!page) throw new Error(LIBEPEDIA_ERROR.notFound);
      if (page.protectionLevel === 'full') {
        throw new Error(LIBEPEDIA_ERROR.protectedPage);
      }
      const current = libepediaCurrentRevision(page.id);
      if ((current?.revisionNumber ?? 0) !== input.expectedRevisionNumber) {
        throw new Error(LIBEPEDIA_ERROR.conflict);
      }
      return appendLibepediaRevision(
        page,
        editorId,
        input.summary,
        input.body,
        input.editSummary ?? ''
      );
    },

    async getRevisions(pageId: string): Promise<LibepediaRevision[]> {
      return libepediaRevisions
        .filter((revision) => revision.pageId === pageId)
        .sort((a, b) => b.revisionNumber - a.revisionNumber)
        .map((revision) => {
          const editor = users.get(revision.editorId);
          return {
            id: revision.id,
            pageId: revision.pageId,
            revisionNumber: revision.revisionNumber,
            editor: editor ? presentUser(editor) : undefined,
            editSummary: revision.editSummary,
            summary: revision.summary,
            body: revision.body,
            createdAt: revision.createdAt,
          };
        });
    },

    async revertToRevision(
      editorId: string,
      pageId: string,
      revisionNumber: number,
      expectedRevisionNumber: number,
      editSummary: string
    ): Promise<LibepediaPage> {
      requireLibepediaEditor(editorId);
      validateLibepediaDraft({ summary: '', body: '', editSummary });
      const page = libepediaPages.find((candidate) => candidate.id === pageId);
      if (!page) throw new Error(LIBEPEDIA_ERROR.notFound);
      if (page.protectionLevel === 'full') {
        throw new Error(LIBEPEDIA_ERROR.protectedPage);
      }
      const current = libepediaCurrentRevision(page.id);
      if ((current?.revisionNumber ?? 0) !== expectedRevisionNumber) {
        throw new Error(LIBEPEDIA_ERROR.conflict);
      }
      const target = libepediaRevisions.find(
        (revision) =>
          revision.pageId === pageId && revision.revisionNumber === revisionNumber
      );
      if (!target) throw new Error(LIBEPEDIA_ERROR.notFound);
      return appendLibepediaRevision(
        page,
        editorId,
        target.summary,
        target.body,
        editSummary
      );
    },
  };

  return {
    mode: 'mock',
    feed,
    articles: articleRepo,
    profiles,
    accounts: accountRepo,
    notifications: notificationRepo,
    messages: messageRepo,
    discovery,
    videos: videoRepo,
    fanClubs: fanClubRepo,
    safety: safetyRepo,
    libepedia: libepediaRepo,
  };
}
