import {
  buildInitialNotifications,
  CURRENT_USER_ID,
  INITIAL_POSTS,
  INITIAL_TRENDS,
  MOCK_USERS,
} from '@/data/mockData';
import type {
  CreatePostInput,
  EngagementEvent,
  NotificationItem,
  Post,
  UserProfile,
} from '@/types/sns';
import { extractHashtags, extractMentions } from '@/utils/format';

import type { DataRepositories, FeedQueryOptions, ToggleResult } from './types';

function clonePost(post: Post, users: Map<string, UserProfile>): Post {
  const author = users.get(post.authorId) ?? post.author;
  return {
    ...post,
    author: { ...author },
    stats: { ...post.stats },
    viewerState: { ...post.viewerState },
    media: [...post.media],
    hashtags: [...post.hashtags],
    mentions: [...post.mentions],
    topics: [...post.topics],
  };
}

export function createMockRepositories(): DataRepositories {
  const users = new Map<string, UserProfile>(MOCK_USERS.map((u) => [u.id, { ...u }]));
  let posts: Post[] = INITIAL_POSTS.map((p) => clonePost(p, users));
  let notifications: NotificationItem[] = buildInitialNotifications(posts);
  const engagementLog: EngagementEvent[] = [];
  let postCounter = 100;

  const feed = {
    async getCandidatePosts(_options: FeedQueryOptions): Promise<Post[]> {
      return posts.map((p) => clonePost(p, users));
    },

    async getPostById(postId: string): Promise<Post | null> {
      const found = posts.find((p) => p.id === postId);
      return found ? clonePost(found, users) : null;
    },

    async getReplies(postId: string): Promise<Post[]> {
      return posts
        .filter((p) => p.replyToPostId === postId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .map((p) => clonePost(p, users));
    },

    async getPostsByAuthor(authorId: string): Promise<Post[]> {
      return posts
        .filter((p) => p.authorId === authorId && !p.replyToPostId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => clonePost(p, users));
    },

    async getLikedPostsByUser(_userId: string): Promise<Post[]> {
      return posts
        .filter((p) => p.viewerState.liked)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => clonePost(p, users));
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
      const newPost: Post = {
        id: `post_local_${postCounter}`,
        authorId: author.id,
        author: { ...author },
        content: input.content.trim(),
        createdAt: new Date().toISOString(),
        replyToPostId: input.replyToPostId,
        media: input.media ?? [],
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

      return clonePost(newPost, users);
    },

    async toggleLike(postId: string, _userId: string): Promise<ToggleResult> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      post.viewerState.liked = !post.viewerState.liked;
      post.stats.likes = Math.max(0, post.stats.likes + (post.viewerState.liked ? 1 : -1));
      return { active: post.viewerState.liked, count: post.stats.likes };
    },

    async toggleRepost(postId: string, _userId: string): Promise<ToggleResult> {
      const post = posts.find((p) => p.id === postId);
      if (!post) throw new Error(`Post not found: ${postId}`);
      post.viewerState.reposted = !post.viewerState.reposted;
      post.stats.reposts = Math.max(0, post.stats.reposts + (post.viewerState.reposted ? 1 : -1));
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
      return { active: post.viewerState.bookmarked, count: post.stats.bookmarks };
    },

    async searchPosts(query: string): Promise<Post[]> {
      const normalized = query.trim().toLowerCase();
      if (!normalized) {
        return posts
          .filter((p) => !p.replyToPostId)
          .sort((a, b) => b.stats.likes - a.stats.likes)
          .map((p) => clonePost(p, users));
      }

      return posts
        .filter((p) => {
          const haystack = [
            p.content,
            p.author.displayName,
            p.author.handle,
            ...p.hashtags,
            ...p.topics,
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(normalized);
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => clonePost(p, users));
    },

    async recordEngagement(event: Omit<EngagementEvent, 'id' | 'timestamp'>): Promise<void> {
      engagementLog.push({
        ...event,
        id: `eng_${engagementLog.length + 1}`,
        timestamp: Date.now(),
      });
    },
  };

  const profiles = {
    async getCurrentUser(): Promise<UserProfile> {
      const me = users.get(CURRENT_USER_ID);
      if (!me) throw new Error('Current mock user missing');
      return { ...me };
    },

    async getProfileById(userId: string): Promise<UserProfile | null> {
      const found = users.get(userId);
      return found ? { ...found } : null;
    },

    async getSuggestedUsers(viewerId: string): Promise<UserProfile[]> {
      return Array.from(users.values())
        .filter((u) => u.id !== viewerId)
        .map((u) => ({ ...u }));
    },

    async toggleFollow(viewerId: string, targetUserId: string): Promise<ToggleResult> {
      const target = users.get(targetUserId);
      const viewer = users.get(viewerId);
      if (!target || !viewer) throw new Error('User not found');

      target.isFollowing = !target.isFollowing;
      target.followersCount = Math.max(0, target.followersCount + (target.isFollowing ? 1 : -1));
      viewer.followingCount = Math.max(0, viewer.followingCount + (target.isFollowing ? 1 : -1));

      return { active: Boolean(target.isFollowing), count: target.followersCount };
    },

    async searchUsers(query: string): Promise<UserProfile[]> {
      const normalized = query.trim().toLowerCase();
      return Array.from(users.values())
        .filter((u) => {
          if (!normalized) return u.id !== CURRENT_USER_ID;
          return `${u.displayName} ${u.handle} ${u.bio}`.toLowerCase().includes(normalized);
        })
        .map((u) => ({ ...u }));
    },
  };

  const notificationRepo = {
    async getNotifications(_userId: string): Promise<NotificationItem[]> {
      return notifications.map((n) => ({
        ...n,
        actor: { ...(users.get(n.actor.id) ?? n.actor) },
        post: n.post ? clonePost(n.post, users) : undefined,
      }));
    },

    async markAllRead(_userId: string): Promise<void> {
      notifications = notifications.map((n) => ({ ...n, read: true }));
    },
  };

  const discovery = {
    async getTrends() {
      return INITIAL_TRENDS.map((t) => ({ ...t }));
    },
  };

  return {
    mode: 'mock',
    feed,
    profiles,
    notifications: notificationRepo,
    discovery,
  };
}
