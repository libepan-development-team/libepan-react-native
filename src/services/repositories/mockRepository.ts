import {
  buildInitialNotifications,
  CURRENT_USER_ID,
  INITIAL_ARTICLES,
  INITIAL_FAN_CLUBS,
  INITIAL_FAN_CLUB_POSTS,
  INITIAL_FAN_CLUB_POST_COMMENTS,
  INITIAL_POSTS,
  INITIAL_VIDEOS,
  MOCK_FAN_CLUB_MEMBERS,
  MOCK_FOLLOWS,
  MOCK_USERS,
} from '@/data/mockData';
import type {
  Article,
  CreateFanClubInput,
  CreateFanClubPostInput,
  CreatePostInput,
  FanClub,
  FanClubPost,
  FanClubPostComment,
  EngagementEvent,
  NotificationItem,
  Post,
  SaveArticleInput,
  UpdateProfileInput,
  UserProfile,
  VideoPost,
} from '@/types/sns';
import { estimateReadingMinutes } from '@/utils/format';
import { buildHashtagTrends, extractHashtags, extractMentions } from '@/utils/hashtag';
import { isPollEnded, normalizePollOptions } from '@/utils/poll';
import { sortProfilePosts } from '@/utils/posts';

import type { DataRepositories, FeedQueryOptions, ToggleResult } from './types';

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
  const users = new Map<string, UserProfile>(MOCK_USERS.map((u) => [u.id, { ...u }]));
  let articles: Article[] = INITIAL_ARTICLES.map((a) => cloneArticle(a, users));
  const articlesMap = () => new Map(articles.map((a) => [a.id, a]));
  let posts: Post[] = INITIAL_POSTS.map((p) => clonePost(p, users, articlesMap()));
  let notifications: NotificationItem[] = buildInitialNotifications(posts);
  let videos: VideoPost[] = INITIAL_VIDEOS.map((v) => cloneVideo(v, users));
  const engagementLog: EngagementEvent[] = [];
  const follows = new Set(MOCK_FOLLOWS.map(([a, b]) => `${a}->${b}`));
  /** Pending follow requests to private accounts, `${requesterId}->${targetId}`. */
  const followRequests = new Set<string>();
  /** Viewer-relative profile: follow state comes from the graph, not the row. */
  const presentUser = (user: UserProfile, viewerId: string = CURRENT_USER_ID): UserProfile => ({
    ...user,
    isFollowing: follows.has(`${viewerId}->${user.id}`),
    followRequestPending: followRequests.has(`${viewerId}->${user.id}`),
  });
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

  const feed = {
    async getCandidatePosts(_options: FeedQueryOptions): Promise<Post[]> {
      const map = articlesMap();
      return posts.map((p) => clonePost(p, users, map, posts));
    },

    async getPostById(postId: string): Promise<Post | null> {
      const found = posts.find((p) => p.id === postId);
      return found ? clonePost(found, users, articlesMap(), posts) : null;
    },

    async getReplies(postId: string): Promise<Post[]> {
      const map = articlesMap();
      return posts
        .filter((p) => p.replyToPostId === postId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .map((p) => clonePost(p, users, map, posts));
    },

    async getPostsByAuthor(authorId: string): Promise<Post[]> {
      const map = articlesMap();
      return sortProfilePosts(
        posts.filter((p) => p.authorId === authorId && !p.replyToPostId)
      ).map((p) => clonePost(p, users, map, posts));
    },

    async getLikedPostsByUser(_userId: string): Promise<Post[]> {
      const map = articlesMap();
      return posts
        .filter((p) => p.viewerState.liked)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => clonePost(p, users, map, posts));
    },

    async createPost(authorId: string, input: CreatePostInput): Promise<Post> {
      const author = users.get(authorId) ?? users.get(CURRENT_USER_ID);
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
      notifications = notifications.filter((n) => !n.post || !deletedIds.has(n.post.id));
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
          .filter((p) => !p.replyToPostId)
          .sort((a, b) => b.stats.likes - a.stats.likes)
          .map((p) => clonePost(p, users, map, posts));
      }

      return posts
        .filter((p) => {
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
        .map((p) => clonePost(p, users, map, posts));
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
        .filter((a) => a.status === 'published')
        .sort(
          (a, b) =>
            Date.parse(b.publishedAt ?? b.createdAt) - Date.parse(a.publishedAt ?? a.createdAt)
        )
        .map((a) => cloneArticle(a, users));
    },

    async getArticlesByAuthor(authorId: string, includeDrafts = false): Promise<Article[]> {
      return articles
        .filter((a) => a.authorId === authorId && (includeDrafts || a.status === 'published'))
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .map((a) => cloneArticle(a, users));
    },

    async getArticleById(articleId: string): Promise<Article | null> {
      const found = articles.find((a) => a.id === articleId);
      return found ? cloneArticle(found, users) : null;
    },

    async saveArticle(authorId: string, input: SaveArticleInput): Promise<Article> {
      const author = users.get(authorId) ?? users.get(CURRENT_USER_ID);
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
          if (a.status !== 'published') return false;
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
      const me = users.get(CURRENT_USER_ID);
      if (!me) throw new Error('Current mock user missing');
      return { ...me };
    },

    async updateCurrentUser(input: UpdateProfileInput): Promise<UserProfile> {
      const me = users.get(CURRENT_USER_ID);
      if (!me) throw new Error('Current mock user missing');
      const updated: UserProfile = {
        ...me,
        displayName: input.displayName.trim(),
        handle: input.handle.trim().replace(/^@/, ''),
        bio: input.bio.trim(),
        avatarColor: input.avatarColor,
        avatarUrl:
          input.avatarUrl === undefined ? me.avatarUrl : (input.avatarUrl ?? undefined),
        bannerColor: input.bannerColor,
        bannerUrl:
          input.bannerUrl === undefined ? me.bannerUrl : (input.bannerUrl ?? undefined),
        isPrivate: input.isPrivate === undefined ? me.isPrivate : input.isPrivate,
      };
      users.set(CURRENT_USER_ID, updated);
      return { ...updated };
    },

    async getProfileById(userId: string): Promise<UserProfile | null> {
      const found = users.get(userId);
      return found ? presentUser(found) : null;
    },

    async getSuggestedUsers(viewerId: string): Promise<UserProfile[]> {
      return Array.from(users.values())
        .filter((u) => u.id !== viewerId)
        .map((u) => presentUser(u, viewerId));
    },

    async toggleFollow(viewerId: string, targetUserId: string): Promise<ToggleResult> {
      const target = users.get(targetUserId);
      const viewer = users.get(viewerId);
      if (!target || !viewer) throw new Error('User not found');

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
      if (target.isPrivate && viewerId !== targetUserId) {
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
        .filter((u) => follows.has(`${userId}->${u.id}`))
        .map((u) => presentUser(u));
    },

    async getFollowers(userId: string): Promise<UserProfile[]> {
      return Array.from(users.values())
        .filter((u) => follows.has(`${u.id}->${userId}`))
        .map((u) => presentUser(u));
    },

    async searchUsers(query: string): Promise<UserProfile[]> {
      const normalized = query.trim().toLowerCase();
      return Array.from(users.values())
        .filter((u) => {
          if (!normalized) return u.id !== CURRENT_USER_ID;
          return `${u.displayName} ${u.handle} ${u.bio}`.toLowerCase().includes(normalized);
        })
        .map((u) => presentUser(u));
    },
  };

  const notificationRepo = {
    async getNotifications(_userId: string): Promise<NotificationItem[]> {
      const map = articlesMap();
      return notifications.map((n) => ({
        ...n,
        actor: { ...(users.get(n.actor.id) ?? n.actor) },
        post: n.post ? clonePost(n.post, users, map, posts) : undefined,
      }));
    },

    async markAllRead(_userId: string): Promise<void> {
      notifications = notifications.map((n) => ({ ...n, read: true }));
    },
  };

  const discovery = {
    async getTrends() {
      return buildHashtagTrends(posts, articles);
    },
  };

  const videoRepo = {
    async getVideos(_viewerId: string): Promise<VideoPost[]> {
      return videos.map((v) => cloneVideo(v, users));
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
      const owner = users.get(ownerId) ?? users.get(CURRENT_USER_ID);
      if (!owner) throw new Error(`Unknown owner: ${ownerId}`);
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
      const author = users.get(authorId) ?? users.get(CURRENT_USER_ID);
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
      const author = users.get(authorId) ?? users.get(CURRENT_USER_ID);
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

  return {
    mode: 'mock',
    feed,
    articles: articleRepo,
    profiles,
    notifications: notificationRepo,
    discovery,
    videos: videoRepo,
    fanClubs: fanClubRepo,
  };
}
