import type { Article, FanClub, Post, PostStats } from '@/types/sns';

export type CreatorPeriod = '7d' | '28d' | 'all';

export const CREATOR_PERIOD_DAYS: Record<CreatorPeriod, number | null> = {
  '7d': 7,
  '28d': 28,
  all: null,
};

export interface CreatorDayBucket {
  /** Local calendar day key, yyyy-mm-dd. */
  dayKey: string;
  date: Date;
  engagement: number;
  views: number;
}

export interface CreatorInsights {
  period: CreatorPeriod;
  postCount: number;
  articleCount: number;
  totalViews: number;
  postViews: number;
  articleViews: number;
  totalEngagement: number;
  /** Engagement / views, 0..1 (0 when there are no views). */
  engagementRate: number;
  likes: number;
  reposts: number;
  replies: number;
  bookmarks: number;
  /** Trailing daily buckets (7 for 7d, 28 for 28d and for all-time). */
  daily: CreatorDayBucket[];
  topPosts: Post[];
  topArticles: Article[];
  fanClub: FanClub | null;
}

export function engagementOf(stats: PostStats): number {
  return stats.likes + stats.reposts + stats.replies + stats.bookmarks;
}

function dayKeyOf(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/**
 * Aggregate the active profile's own posts and published articles.
 * Stats are cumulative per item, so a period filters by the item's
 * createdAt (publishedAt for articles) and sums its current stats.
 */
export function computeCreatorInsights({
  currentUserId,
  allPosts,
  myArticles,
  fanClubs,
  period,
  now = new Date(),
}: {
  currentUserId: string;
  allPosts: Post[];
  myArticles: Article[];
  fanClubs: FanClub[];
  period: CreatorPeriod;
  now?: Date;
}): CreatorInsights {
  const days = CREATOR_PERIOD_DAYS[period];
  const cutoffMs =
    days === null ? null : startOfDay(now).getTime() - (days - 1) * 86_400_000;
  const inPeriod = (iso: string) => {
    if (cutoffMs === null) return true;
    const ms = Date.parse(iso);
    return !Number.isNaN(ms) && ms >= cutoffMs;
  };

  const articles = myArticles.filter(
    (article) =>
      article.authorId === currentUserId &&
      article.status === 'published' &&
      inPeriod(article.publishedAt ?? article.createdAt)
  );
  // Article share posts mirror the article's stats; counting both would
  // double-count, so the article itself is the single source for those.
  const countedArticleIds = new Set(articles.map((article) => article.id));
  const posts = allPosts.filter(
    (post) =>
      post.authorId === currentUserId &&
      inPeriod(post.createdAt) &&
      !(post.articleId && countedArticleIds.has(post.articleId))
  );

  const sum = (items: { stats: PostStats }[], pick: (stats: PostStats) => number) =>
    items.reduce((total, item) => total + pick(item.stats), 0);

  const postViews = sum(posts, (s) => s.views);
  const articleViews = sum(articles, (s) => s.views);
  const totalViews = postViews + articleViews;
  const likes = sum(posts, (s) => s.likes) + sum(articles, (s) => s.likes);
  const reposts = sum(posts, (s) => s.reposts) + sum(articles, (s) => s.reposts);
  const replies = sum(posts, (s) => s.replies) + sum(articles, (s) => s.replies);
  const bookmarks = sum(posts, (s) => s.bookmarks) + sum(articles, (s) => s.bookmarks);
  const totalEngagement = likes + reposts + replies + bookmarks;

  // Daily buckets over the trailing window (all-time shows the last 28
  // days so the chart stays readable).
  const bucketDays = days ?? 28;
  const daily: CreatorDayBucket[] = [];
  const bucketByKey = new Map<string, CreatorDayBucket>();
  for (let offset = bucketDays - 1; offset >= 0; offset -= 1) {
    const date = startOfDay(now);
    date.setDate(date.getDate() - offset);
    const bucket: CreatorDayBucket = {
      dayKey: dayKeyOf(date),
      date,
      engagement: 0,
      views: 0,
    };
    daily.push(bucket);
    bucketByKey.set(bucket.dayKey, bucket);
  }
  const addToBucket = (iso: string, stats: PostStats) => {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return;
    const bucket = bucketByKey.get(dayKeyOf(new Date(ms)));
    if (!bucket) return;
    bucket.engagement += engagementOf(stats);
    bucket.views += stats.views;
  };
  for (const post of posts) addToBucket(post.createdAt, post.stats);
  for (const article of articles) {
    addToBucket(article.publishedAt ?? article.createdAt, article.stats);
  }

  const byEngagement = <T extends { stats: PostStats }>(a: T, b: T) =>
    engagementOf(b.stats) - engagementOf(a.stats) || b.stats.views - a.stats.views;

  return {
    period,
    postCount: posts.length,
    articleCount: articles.length,
    totalViews,
    postViews,
    articleViews,
    totalEngagement,
    engagementRate: totalViews > 0 ? totalEngagement / totalViews : 0,
    likes,
    reposts,
    replies,
    bookmarks,
    daily,
    topPosts: [...posts].sort(byEngagement).slice(0, 5),
    topArticles: [...articles].sort(byEngagement).slice(0, 5),
    fanClub: fanClubs.find((club) => club.ownerId === currentUserId) ?? null,
  };
}
