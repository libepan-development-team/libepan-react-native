import type {
  Article,
  LibepanAccount,
  ArticleCoverTheme,
  DirectMessage,
  FanClub,
  FanClubPost,
  FanClubPostComment,
  NotificationItem,
  Post,
  UserProfile,
  VideoPost,
} from '@/types/sns';

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

export const CURRENT_USER_ID = 'user_me';

/**
 * The signed-in person: one Libepan account (one Libepan ID) owning
 * several profiles. `CURRENT_USER_ID` is the initially active profile;
 * the extra profiles below live under the same account and can be
 * switched to from the profile switcher / account center.
 */
export const MOCK_ACCOUNT: LibepanAccount = {
  id: 'account_me',
  libepanId: 'libepan-7f3k9',
  email: 'you@example.com',
  createdAt: '2025-04-12T00:00:00.000Z',
};

/** Additional profiles owned by MOCK_ACCOUNT (besides CURRENT_USER_ID). */
export const MOCK_OWN_PROFILES: UserProfile[] = [
  {
    id: 'user_me_daily',
    accountId: MOCK_ACCOUNT.id,
    handle: 'libepan_life',
    displayName: 'Libepan 日常',
    bio: '開発の合間の日常と、散歩で見つけたもの。こちらはゆるく使います。',
    profileMode: 'public',
    avatarColor: '#DB2777',
    bannerColor: '#831843',
    verified: false,
    followersCount: 214,
    followingCount: 2,
    postsCount: 0,
    joinedAt: '2025-08-03T00:00:00.000Z',
    isFollowing: false,
    interests: ['coffee', 'camera', 'tokyo', 'design'],
  },
  {
    id: 'user_me_photo',
    accountId: MOCK_ACCOUNT.id,
    handle: 'libepan_photo',
    displayName: 'Libepan Photo',
    bio: '写真だけを置く非公開プロフィール。承認したフォロワーだけが見られます。',
    avatarColor: '#059669',
    bannerColor: '#064E3B',
    verified: false,
    isPrivate: true,
    profileMode: 'private',
    followersCount: 58,
    followingCount: 1,
    postsCount: 0,
    joinedAt: '2025-11-20T00:00:00.000Z',
    isFollowing: false,
    interests: ['camera', 'tokyo'],
  },
];

export const MOCK_USERS: UserProfile[] = [
  {
    id: CURRENT_USER_ID,
    accountId: MOCK_ACCOUNT.id,
    handle: 'libepan_dev',
    displayName: 'Libepan Dev',
    bio: 'Expo / React Native で次世代SNSを開発中。UI設計とタイムラインアルゴリズムを研究しています。 #ReactNative #Supabase',
    profileMode: 'public',
    avatarColor: '#1D9BF0',
    bannerColor: '#0F4C81',
    verified: true,
    followersCount: 1280,
    followingCount: 4,
    postsCount: 42,
    joinedAt: '2025-04-12T00:00:00.000Z',
    isFollowing: false,
    interests: ['react-native', 'expo', 'typescript', 'algorithm', 'supabase', 'design'],
  },
  {
    id: 'user_aoi',
    handle: 'aoi_design',
    displayName: '高橋 葵',
    bio: 'モバイルプロダクトデザイナー / UIモーションとマイクロインタラクションが好物。',
    linkUrl: 'https://example.com/aoi-design',
    profileMode: 'creator',
    avatarColor: '#E11D48',
    bannerColor: '#881337',
    verified: true,
    followersCount: 18400,
    followingCount: 312,
    postsCount: 890,
    joinedAt: '2023-09-01T00:00:00.000Z',
    isFollowing: true,
    interests: ['design', 'ui', 'react-native', 'expo'],
  },
  {
    id: 'user_ren',
    handle: 'ren_systems',
    displayName: '佐藤 蓮',
    bio: '分散システム・Postgres・推薦アルゴリズム。Bluesky と X のフィード設計を追いかけているエンジニア。',
    linkUrl: 'https://example.com/ren-systems',
    avatarColor: '#059669',
    bannerColor: '#064E3B',
    verified: true,
    followersCount: 9520,
    followingCount: 198,
    postsCount: 1240,
    joinedAt: '2022-11-18T00:00:00.000Z',
    isFollowing: true,
    interests: ['algorithm', 'supabase', 'postgres', 'backend'],
  },
  {
    id: 'user_yui',
    handle: 'yui_mobile',
    displayName: '山本 結衣',
    bio: 'React Native / Expo SDK コントリビューター志望。iOSとAndroidのネイティブ挙動を比較するのが趣味。',
    avatarColor: '#7C3AED',
    bannerColor: '#4C1D95',
    verified: false,
    followersCount: 3420,
    followingCount: 410,
    postsCount: 512,
    joinedAt: '2024-02-04T00:00:00.000Z',
    isFollowing: true,
    interests: ['react-native', 'expo', 'typescript', 'ios'],
  },
  {
    id: 'user_ken',
    handle: 'ken_ai_lab',
    displayName: '鈴木 健太',
    bio: 'ML / レコメンド基盤とLLM応用。エンゲージメント最適化と多様性のバランスについて発信中。',
    avatarColor: '#D97706',
    bannerColor: '#78350F',
    verified: true,
    isPrivate: true,
    profileMode: 'private',
    linkUrl: 'https://example.com/ken-ai-lab',
    followersCount: 42100,
    followingCount: 284,
    postsCount: 2150,
    joinedAt: '2021-06-22T00:00:00.000Z',
    isFollowing: false,
    interests: ['ai', 'algorithm', 'ranking', 'python'],
  },
  {
    id: 'user_hana',
    handle: 'hana_coffee',
    displayName: '中村 花',
    bio: '東京のスペシャルティコーヒーとフィルムカメラ。休日はカフェでコードを書いてます。',
    avatarColor: '#0EA5E9',
    bannerColor: '#0C4A6E',
    verified: false,
    isPrivate: true,
    profileMode: 'private',
    followersCount: 6810,
    followingCount: 530,
    postsCount: 640,
    joinedAt: '2023-01-15T00:00:00.000Z',
    isFollowing: false,
    interests: ['coffee', 'camera', 'tokyo'],
  },
  {
    id: 'user_sora',
    handle: 'sora_ts',
    displayName: '伊藤 空',
    bio: 'TypeScript 6 / 設計 / フロントエンドパフォーマンス。型安全なリポジトリ層が大好き。',
    linkUrl: 'https://example.com/sora-ts',
    avatarColor: '#2563EB',
    bannerColor: '#1E3A8A',
    verified: true,
    followersCount: 14700,
    followingCount: 260,
    postsCount: 980,
    joinedAt: '2022-03-10T00:00:00.000Z',
    isFollowing: true,
    interests: ['typescript', 'supabase', 'architecture', 'react-native'],
  },
  {
    // Operator-moderated samples: content is hidden everywhere and the
    // profile shows a notice. Reachable only by direct profile URL.
    id: 'user_banned',
    handle: 'banned_sample',
    displayName: '利用停止サンプル',
    bio: '運営により利用停止されたアカウントの表示確認用モックです。',
    avatarColor: '#525252',
    bannerColor: '#262626',
    verified: false,
    moderationStatus: 'banned',
    followersCount: 12,
    followingCount: 340,
    postsCount: 128,
    joinedAt: '2025-10-02T00:00:00.000Z',
    isFollowing: false,
    interests: ['spam'],
  },
  {
    id: 'user_suspended',
    handle: 'suspended_sample',
    displayName: '一時停止サンプル',
    bio: '運営により一時停止されたアカウントの表示確認用モックです。',
    avatarColor: '#737373',
    bannerColor: '#404040',
    verified: false,
    moderationStatus: 'suspended',
    followersCount: 98,
    followingCount: 120,
    postsCount: 45,
    joinedAt: '2025-06-18T00:00:00.000Z',
    isFollowing: false,
    interests: ['sample'],
  },
];

const userById = new Map(MOCK_USERS.map((u) => [u.id, u]));

/** Follow graph edges as [followerId, followeeId] pairs (mock only). */
export const MOCK_FOLLOWS: [string, string][] = [
  [CURRENT_USER_ID, 'user_aoi'],
  [CURRENT_USER_ID, 'user_ren'],
  [CURRENT_USER_ID, 'user_yui'],
  [CURRENT_USER_ID, 'user_sora'],
  ['user_aoi', CURRENT_USER_ID],
  ['user_aoi', 'user_yui'],
  ['user_aoi', 'user_sora'],
  ['user_ren', CURRENT_USER_ID],
  ['user_ren', 'user_ken'],
  ['user_ren', 'user_sora'],
  ['user_yui', CURRENT_USER_ID],
  ['user_yui', 'user_aoi'],
  ['user_ken', CURRENT_USER_ID],
  ['user_ken', 'user_ren'],
  ['user_hana', CURRENT_USER_ID],
  ['user_hana', 'user_aoi'],
  ['user_sora', 'user_ren'],
  ['user_sora', 'user_yui'],
  // Extra profiles under the same account have their own follow graph.
  ['user_me_daily', 'user_aoi'],
  ['user_me_daily', 'user_hana'],
  ['user_aoi', 'user_me_daily'],
  ['user_ren', 'user_me_daily'],
  ['user_me_photo', 'user_aoi'],
  ['user_yui', 'user_me_photo'],
];

function requireUser(id: string): UserProfile {
  const user = userById.get(id);
  if (!user) throw new Error(`Missing mock user: ${id}`);
  return user;
}

export const INITIAL_POSTS: Post[] = [
  {
    id: 'post_1',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    content:
      'SNSのタイムラインアルゴリズム、最初は「返信・リポスト・保存・いいね」に重みを付けて log1p で正規化するだけでも一気に質が上がる。フォロワー数の多いアカウントが全部埋めるのを防ぎつつ、会話が盛り上がっている投稿を拾いやすい。参考にした公開資料はこちら https://example.com/feed-ranking 。\n\n#algorithm #SNS設計',
    createdAt: minutesAgo(24),
    pinned: true,
    media: [],
    hashtags: ['#algorithm', '#SNS設計'],
    mentions: [],
    topics: ['algorithm', 'ranking', 'architecture'],
    language: 'ja',
    stats: { replies: 26, reposts: 84, likes: 342, bookmarks: 118, views: 8920 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_2',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    content:
      'X系のフィードUIを作るときに一番効くのは「1pxのヘアライン区切り」と「余白のリズム」。カードを箱で囲うのをやめるだけで一気にタイムラインの読みやすさが出る。ライト/ダーク両方きれいに決まる。\n\n#design #UI',
    createdAt: minutesAgo(48),
    editedAt: minutesAgo(31),
    editHistory: [
      {
        content:
          'X系のフィードUIを作るときに一番効くのは「1pxのヘアライン区切り」と「余白のリズム」。カードを箱で囲うのをやめるだけで一気にタイムラインの読みやすさが出る。\n\n#design #UI',
        createdAt: minutesAgo(48),
      },
    ],
    media: [
      {
        id: 'media_1',
        type: 'image',
        accentColors: ['#0F172A', '#1D9BF0'],
        caption: 'UI Spec · Timeline Density & Hairline Grid',
        aspectRatio: 16 / 9,
        altText: 'タイムライン密度とヘアライングリッドのコンセプトカード',
      },
    ],
    hashtags: ['#design', '#UI'],
    mentions: [],
    topics: ['design', 'ui', 'react-native'],
    language: 'ja',
    stats: { replies: 19, reposts: 112, likes: 580, bookmarks: 204, views: 14300 },
    viewerState: { liked: true, reposted: false, bookmarked: true },
  },
  {
    id: 'post_3',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    content:
      'おすすめフィードで意外と大事なのが「著者ダイバーシティ（fatigue penalty）」。同じ人の投稿が上位に3連続で並ぶと、たとえ全部スコアが高くても体感の満足度はガクッと落ちる。\n\n2件目は 0.72倍、3件目は 0.52倍みたいに減衰させると自然に多様になる。\n\n#algorithm #ranking',
    createdAt: minutesAgo(155),
    media: [],
    hashtags: ['#algorithm', '#ranking'],
    mentions: [],
    topics: ['algorithm', 'ai', 'ranking'],
    language: 'ja',
    stats: { replies: 44, reposts: 238, likes: 1290, bookmarks: 486, views: 38400 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_4',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    content:
      'Expo SDK 58 + expo-router、ネイティブタブとJavaScriptタブの使い分けが整理されてて気持ちいい。`expo-symbols` で iOS の SF Symbols と Android/Web の Material Symbols を共通ラップできるのも最高。\n\n#Expo #ReactNative',
    createdAt: minutesAgo(11),
    media: [],
    hashtags: ['#Expo', '#ReactNative'],
    mentions: [],
    topics: ['expo', 'react-native', 'typescript'],
    language: 'ja',
    stats: { replies: 7, reposts: 18, likes: 96, bookmarks: 31, views: 2150 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_5',
    authorId: 'user_sora',
    author: requireUser('user_sora'),
    content:
      '後々 Supabase を繋ぐなら、最初から Repository インターフェースを切って `mockRepository` と `supabaseRepository` を差し替えられる形にしておくのが正解。UI側がDBのスネークケースやSDKに一切依存しない。\n\n#TypeScript #Supabase',
    createdAt: minutesAgo(210),
    media: [
      {
        id: 'media_2',
        type: 'image',
        accentColors: ['#064E3B', '#10B981'],
        caption: 'Architecture · Repository Adapter Pattern for Supabase',
        aspectRatio: 16 / 9,
        altText: 'Supabaseアダプターパターンの構成イメージ',
      },
    ],
    hashtags: ['#TypeScript', '#Supabase'],
    mentions: [],
    topics: ['typescript', 'supabase', 'architecture'],
    language: 'ja',
    stats: { replies: 31, reposts: 145, likes: 624, bookmarks: 312, views: 19600 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_6',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    content:
      '2つ目の投稿テスト（同じ著者の連続表示ペナルティ確認用）。PostgresのGINインデックスを `topics` と `hashtags` に貼っておくと、将来の Supabase 移行後も興味タグ検索が速い。 #postgres #supabase',
    createdAt: minutesAgo(62),
    media: [],
    hashtags: ['#postgres', '#supabase'],
    mentions: [],
    topics: ['supabase', 'postgres', 'algorithm'],
    language: 'ja',
    stats: { replies: 12, reposts: 40, likes: 185, bookmarks: 73, views: 5400 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_7',
    authorId: 'user_hana',
    author: requireUser('user_hana'),
    content:
      '朝一の浅煎りエチオピアをハンドドリップしてからコード書く時間がいちばん幸せ。今日は清澄白河のロースタリーに寄って帰ろう。 #coffee #tokyo',
    createdAt: minutesAgo(95),
    media: [
      {
        id: 'media_3',
        type: 'image',
        accentColors: ['#451A03', '#D97706'],
        caption: 'Morning Brew · Ethiopia Washed',
        aspectRatio: 4 / 3,
        altText: '朝のハンドドリップコーヒーのカード',
      },
    ],
    hashtags: ['#coffee', '#tokyo'],
    mentions: [],
    topics: ['coffee', 'tokyo', 'camera'],
    language: 'ja',
    stats: { replies: 15, reposts: 28, likes: 412, bookmarks: 44, views: 9800 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_8',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    content:
      'アルゴリズムのデバッグモードをUIに入れて「なぜこの投稿が上位に来たのか」をチップで可視化すると、プロダクト開発が一気に楽しくなる。透明性の高いSNS、Blueskyっぽくていいよね。\n\n@ren_systems のスコア式かなり参考になった！ #design #algorithm',
    createdAt: minutesAgo(340),
    media: [],
    hashtags: ['#design', '#algorithm'],
    mentions: ['ren_systems'],
    topics: ['design', 'algorithm', 'ui'],
    language: 'ja',
    stats: { replies: 22, reposts: 67, likes: 389, bookmarks: 95, views: 11200 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_9',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    content:
      '時間減衰（Recency Decay）の半減期をどう設定するかでSNSの性格が決まる。ニュース系なら3〜6時間、コミュニティ系なら12〜24時間が心地いい。右上のチューナーから切り替えて試してみて。 #ranking #ai',
    createdAt: minutesAgo(510),
    media: [],
    hashtags: ['#ranking', '#ai'],
    mentions: [],
    topics: ['ai', 'ranking', 'algorithm'],
    language: 'ja',
    stats: { replies: 29, reposts: 156, likes: 812, bookmarks: 274, views: 25100 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_10',
    authorId: 'user_me',
    author: requireUser('user_me'),
    content:
      'Libepan SNS の開発をスタート！まずは X / Bluesky を目指して、基礎UIとカスタマイズ可能なタイムラインランキングアルゴリズムを実装中。バックエンドは後々 Supabase に差し替えできる設計にしています。\n\n#ReactNative #Expo #Supabase',
    createdAt: minutesAgo(190),
    pinned: true,
    media: [],
    hashtags: ['#ReactNative', '#Expo', '#Supabase'],
    mentions: [],
    topics: ['react-native', 'expo', 'supabase', 'algorithm'],
    language: 'ja',
    stats: { replies: 8, reposts: 24, likes: 138, bookmarks: 42, views: 3840 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  // Replies to post_1
  {
    id: 'reply_1_1',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    content:
      '返信の重みを一番高くするの賛成！単純な「いいね数順」よりタイムラインの温度感が全然違いますね。',
    createdAt: minutesAgo(18),
    replyToPostId: 'post_1',
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['algorithm', 'design'],
    language: 'ja',
    stats: { replies: 1, reposts: 3, likes: 29, bookmarks: 4, views: 640 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'reply_1_2',
    authorId: 'user_sora',
    author: requireUser('user_sora'),
    content:
      'さらに `engagement / views` の反応率も少し足すと、小さいアカウントの良質な投稿も拾えて最高です。',
    createdAt: minutesAgo(12),
    replyToPostId: 'post_1',
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['algorithm', 'typescript'],
    language: 'ja',
    stats: { replies: 0, reposts: 5, likes: 41, bookmarks: 11, views: 510 },
    viewerState: { liked: true, reposted: false, bookmarked: false },
  },
  // Reply to post_5
  {
    id: 'reply_5_1',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    content:
      'Row型からドメイン型へのmapper関数も最初から分離しておくと、あとで Supabase を接続するとき事故らないですね！',
    createdAt: minutesAgo(140),
    replyToPostId: 'post_5',
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['supabase', 'typescript'],
    language: 'ja',
    stats: { replies: 0, reposts: 2, likes: 33, bookmarks: 9, views: 780 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
];

export function buildInitialNotifications(posts: Post[]): NotificationItem[] {
  const byId = new Map(posts.map((p) => [p.id, p]));
  const make = (
    id: string,
    type: NotificationItem['type'],
    actorId: string,
    minutes: number,
    read: boolean,
    postId?: string
  ): NotificationItem => ({
    id,
    type,
    actor: requireUser(actorId),
    post: postId ? byId.get(postId) : undefined,
    createdAt: minutesAgo(minutes),
    read,
  });
  // Enough repeated reactions to one post (and a burst of follows) for
  // notification grouping to be visible: 4 likes and 2 reposts on post_10,
  // 3 follows within a day, plus a mention and a reply that stay single.
  return [
    make('notif_1', 'like', 'user_aoi', 9, false, 'post_10'),
    make('notif_6', 'like', 'user_hana', 26, false, 'post_10'),
    make('notif_2', 'repost', 'user_ren', 32, false, 'post_10'),
    make('notif_7', 'like', 'user_sora', 48, true, 'post_10'),
    make('notif_3', 'follow', 'user_yui', 75, false),
    make('notif_8', 'repost', 'user_yui', 95, true, 'post_10'),
    make('notif_9', 'like', 'user_ken', 130, true, 'post_10'),
    make('notif_10', 'follow', 'user_hana', 170, true),
    make('notif_4', 'mention', 'user_sora', 195, true, 'post_5'),
    make('notif_11', 'follow', 'user_aoi', 260, true),
    make('notif_5', 'reply', 'user_ken', 320, true, 'post_3'),
  ];
}

export const ARTICLE_COVER_THEMES: ArticleCoverTheme[] = [
  { id: 'sky', label: 'スカイ', colors: ['#0C4A6E', '#1D9BF0'] },
  { id: 'emerald', label: 'エメラルド', colors: ['#064E3B', '#10B981'] },
  { id: 'violet', label: 'バイオレット', colors: ['#3B0764', '#8B5CF6'] },
  { id: 'crimson', label: 'クリムゾン', colors: ['#4C0519', '#F43F5E'] },
  { id: 'amber', label: 'アンバー', colors: ['#451A03', '#F59E0B'] },
  { id: 'slate', label: 'スレート', colors: ['#0F172A', '#475569'] },
];

export const INITIAL_ARTICLES: Article[] = [
  {
    id: 'article_1',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    title: 'X と Bluesky から学ぶ、個人開発 SNS のタイムライン設計入門',
    subtitle: '単なる時系列でもいいね数順でもない、「読後感の良いフィード」を作るための重み設計と多様性ペナルティ。',
    body: `# はじめに

SNS を作るとき、最初の分岐点になるのがタイムラインの表示順です。時系列順は透明ですがフォロー数が増えると追いきれなくなり、逆に単純ないいね数順だと大きなアカウントのバズ投稿で画面が埋まってしまいます。

この記事では、**Libepan** で採用している軽量かつ説明可能な多段ランキングパイプラインを解説します。

## 1. 反応の種類ごとに重みを分ける

同じ 1 アクションでも「会話や共有への熱量」は大きく異なります。

- **返信 (4.6)**: 議論や関係性を生む最も強いシグナル
- **リポスト (3.2)**: フォロワーへ推薦する強い共感
- **ブックマーク (2.5)**: 後で読み返したい実用性・保存価値
- **いいね (1.0)**: 最も気軽でベースラインになる反応

> 合計スコアをそのまま使わず \`log1p\` で圧縮することで、フォロワー数 100 倍の差を健全な範囲に抑えられます。

## 2. 時間減衰と長文記事の扱い

ニュースや雑談は半減期 6〜12 時間程度で新陳代謝させると気持ちよく読めます。一方で**長文記事**は数日かけて発見される価値があるため、半減期を通常の \`1.6 倍\` に延ばしています。

## 3. 著者ダイバーシティ再ランキング

\`\`\`ts
const diversityMultiplier =
  seenCount === 0 ? 1.0 : Math.pow(weights.diversityPenalty, seenCount);
\`\`\`

同じ著者の投稿が 2 件目・3 件目と続くたびに係数を掛けることで、自然と多様な声が並ぶタイムラインに仕上がります。

---

今後は Supabase 接続時に \`user_interactions\` テーブルへログを集約し、パーソナライズをさらに強化していく予定です。`,
    coverColors: ['#064E3B', '#10B981'],
    tags: ['algorithm', 'ranking', 'architecture'],
    readingMinutes: 3,
    status: 'published',
    createdAt: minutesAgo(38),
    updatedAt: minutesAgo(38),
    publishedAt: minutesAgo(38),
    stats: { replies: 18, reposts: 92, likes: 428, bookmarks: 265, views: 15800 },
    viewerState: { liked: false, reposted: false, bookmarked: true },
  },
  {
    id: 'article_2',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    title: 'iOS・Android・Web を 1 つのコードベースで美しく仕上げる設計メモ',
    subtitle: 'Web はレスポンシブな左サイドバー、モバイルはネイティブタブバー。プラットフォームらしさを損なわない SNS UI。',
    body: `# 「同じ見た目」より「同じ使い心地」

クロスプラットフォーム開発でありがちな落とし穴は、Web の UI をそのままスマホへ持ち込んだり、逆にモバイルのボトムタブをデスクトップ Web に広げすぎてしまうことです。

## プラットフォーム別の最適化ポイント

- **iOS / Android**: \`NativeTabs\` で OS 標準のタブバー・SF Symbols / Material Symbols を使用
- **Web（ワイド画面）**: X のような左サイドバーと中央 \`620px\` のタイムラインカラム
- **ダークモード**: 完全黒 \`#000000\` と \`1px\` ヘアライン区切りで高い視認性を確保

> 大事なのは見た目を無理に揃えることではなく、どの端末から開いても「自然に指が動く」体験にすることです。

## 記事（ロングフォーム）を読む余白設計

タイムラインでは情報密度が正義ですが、記事リーダーは**読みやすさ**が最優先。本文の行間はフォントサイズの \`1.75 倍\` 前後を取り、見出し・引用・コードブロックにしっかり余白を与えています。`,
    coverColors: ['#0C4A6E', '#1D9BF0'],
    tags: ['design', 'react-native', 'expo'],
    readingMinutes: 2,
    status: 'published',
    createdAt: minutesAgo(125),
    updatedAt: minutesAgo(125),
    publishedAt: minutesAgo(125),
    stats: { replies: 11, reposts: 64, likes: 312, bookmarks: 190, views: 11200 },
    viewerState: { liked: true, reposted: false, bookmarked: false },
  },
  {
    id: 'article_me_1',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    title: 'Libepan のデザインを白黒に削いだ理由',
    subtitle: '色を足すより、余白と整列と動きの質で勝負する。モノクロ基調へ寄せた判断メモ。',
    body: `# 色を削ぐ\n\nアクセントカラーを白黒に寄せると、いいねの赤やリポストの緑のような意味のある色だけが残ります。\n\n## 効いたこと\n\n- 画面全体が静かになり、本文と写真が主役になった\n- ダークモードとの反転が単純になった\n- 状態表現を色だけに頼らなくなり、形と太さで伝えるようになった`,
    coverColors: ['#111111', '#3A3A3A'],
    tags: ['design', 'libepan'],
    readingMinutes: 2,
    status: 'published',
    createdAt: minutesAgo(60 * 24 * 4),
    updatedAt: minutesAgo(60 * 24 * 4),
    publishedAt: minutesAgo(60 * 24 * 4),
    stats: { replies: 9, reposts: 41, likes: 268, bookmarks: 132, views: 9400 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'article_me_2',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    title: '1人1アカウント・複数プロフィールという設計',
    subtitle: 'Xのようにアカウントを増やすのではなく、1つのLibepan IDの下にプロフィールを分ける。',
    body: `# アカウントとプロフィールを分ける\n\n認証の単位はアカウント、社交の単位はプロフィール。フォローも投稿もファンクラブもプロフィールごとに分かれます。\n\n## なぜ分けるのか\n\n- 仕事用と日常用を、ログインし直さずに切り替えられる\n- 非公開プロフィールだけを鍵付きにできる\n- 将来の課金や本人確認はアカウント側に寄せられる`,
    coverColors: ['#1F1F1F', '#111111'],
    tags: ['libepan', 'architecture'],
    readingMinutes: 3,
    status: 'published',
    createdAt: minutesAgo(60 * 24 * 16),
    updatedAt: minutesAgo(60 * 24 * 16),
    publishedAt: minutesAgo(60 * 24 * 16),
    stats: { replies: 14, reposts: 58, likes: 342, bookmarks: 210, views: 12700 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'article_draft_1',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    title: 'Supabase 移行チェックリスト（下書き）',
    subtitle: 'モックデータから実バックエンドへ切り替える際に確認したい RLS とインデックス設計。',
    body: `# 移行ステップ

- Supabase プロジェクトを作成する
- \`src/services/supabase/schema.sql\` を SQL Editor で実行する
- \`.env\` に \`EXPO_PUBLIC_SUPABASE_URL\` と anon key を設定する

## 次に書くこと

認証フロー（メールリンク / OAuth）とリアルタイム購読の組み込み方をまとめる。`,
    coverColors: ['#3B0764', '#8B5CF6'],
    tags: ['supabase', 'typescript'],
    readingMinutes: 1,
    status: 'draft',
    createdAt: minutesAgo(50),
    updatedAt: minutesAgo(15),
    stats: { replies: 0, reposts: 0, likes: 0, bookmarks: 0, views: 0 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
];

// Inject poll posts so voting/results are visible in the initial timeline.
INITIAL_POSTS.unshift(
  {
    id: 'post_poll_1',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    content:
      'SNSのホームタブ、最初に開いたときに見たいのはどっち？Libepanのデフォルトを決める参考にしたいので投票お願いします！\n\n#design #SNS設計',
    createdAt: minutesAgo(18),
    poll: {
      options: [
        { id: 'poll_1_a', label: 'おすすめ（アルゴリズム）', votes: 1284 },
        { id: 'poll_1_b', label: 'フォロー中（時系列）', votes: 967 },
        { id: 'poll_1_c', label: '最後に見たタブを記憶', votes: 743 },
      ],
      endsAt: minutesAgo(-60 * 11),
    },
    media: [],
    hashtags: ['#design', '#SNS設計'],
    mentions: [],
    topics: ['design', 'ui'],
    language: 'ja',
    stats: { replies: 64, reposts: 38, likes: 412, bookmarks: 29, views: 28400 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_poll_2',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    content: '開発中のアプリ、ダークモードの背景は純黒とダークグレーのどっち派？結果出ました。',
    createdAt: minutesAgo(60 * 30),
    poll: {
      options: [
        { id: 'poll_2_a', label: '純黒 (#000000)', votes: 2103 },
        { id: 'poll_2_b', label: 'ダークグレー', votes: 1588 },
      ],
      endsAt: minutesAgo(60 * 6),
      viewerChoiceId: 'poll_2_a',
    },
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['design'],
    language: 'ja',
    stats: { replies: 41, reposts: 22, likes: 356, bookmarks: 18, views: 19200 },
    viewerState: { liked: true, reposted: false, bookmarked: false },
  }
);

// Inject embedded article preview posts into the initial timeline.
INITIAL_POSTS.unshift(
  {
    id: 'post_article_1',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    content:
      '長文記事を公開しました！Libepan で実装したタイムラインランキングと多様性ペナルティの設計をまとめています。\n\n#algorithm #SNS設計',
    createdAt: minutesAgo(38),
    articleId: 'article_1',
    media: [],
    hashtags: ['#algorithm', '#SNS設計'],
    mentions: [],
    topics: ['algorithm', 'ranking', 'architecture'],
    language: 'ja',
    stats: { replies: 18, reposts: 92, likes: 428, bookmarks: 265, views: 15800 },
    viewerState: { liked: false, reposted: false, bookmarked: true },
  },
  {
    id: 'post_article_2',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    content:
      'NativeTabs とレスポンシブ Web を両立させた UI 設計メモを記事にしました。 #design #ReactNative #Expo',
    createdAt: minutesAgo(125),
    articleId: 'article_2',
    media: [],
    hashtags: ['#design', '#ReactNative', '#Expo'],
    mentions: [],
    topics: ['design', 'react-native', 'expo'],
    language: 'ja',
    stats: { replies: 11, reposts: 64, likes: 312, bookmarks: 190, views: 11200 },
    viewerState: { liked: true, reposted: false, bookmarked: false },
  }
);

// Quote-post examples so the embedded quote card is visible in the feed.
INITIAL_POSTS.unshift(
  {
    id: 'post_quote_1',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    content: 'これ、モバイルでも同じで「返信の重み」が効いてる感ある。引用で感想を付けられるのも良い。',
    createdAt: minutesAgo(12),
    quoteOfPostId: 'post_1',
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['algorithm', 'react-native'],
    language: 'ja',
    stats: { replies: 3, reposts: 8, likes: 96, bookmarks: 21, views: 4200 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_quote_2',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'Libepan でも引用投稿を実装しました。元の文脈ごと共有できるのが強い。',
    createdAt: minutesAgo(6),
    quoteOfPostId: 'post_article_1',
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['design', 'react-native'],
    language: 'ja',
    stats: { replies: 1, reposts: 4, likes: 58, bookmarks: 12, views: 2100 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  }
);


// Posts by moderated accounts: present in the data but filtered out of
// every feed/search/profile list by the repository safety layer.
INITIAL_POSTS.push(
  {
    id: 'post_banned_1',
    authorId: 'user_banned',
    author: requireUser('user_banned'),
    content: 'この投稿は利用停止アカウントのものなので、どこにも表示されません。',
    createdAt: minutesAgo(90),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['spam'],
    language: 'ja',
    stats: { replies: 0, reposts: 0, likes: 1, bookmarks: 0, views: 40 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_suspended_1',
    authorId: 'user_suspended',
    author: requireUser('user_suspended'),
    content: 'この投稿は一時停止アカウントのものなので、どこにも表示されません。',
    createdAt: minutesAgo(150),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['sample'],
    language: 'ja',
    stats: { replies: 2, reposts: 0, likes: 5, bookmarks: 0, views: 210 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  }
);

// The active profile's own posts, spread over ~2 months so Creator Hub
// insights visibly change between the 7-day / 28-day / all-time periods.
INITIAL_POSTS.push(
  {
    id: 'post_me_1',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'プロフィールの区分を「非公開 / 公開 / クリエイター」の3つに分けました。クリエイターにするとインサイトが見られるタブが出ます。',
    createdAt: minutesAgo(60 * 26),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['libepan', 'design'],
    language: 'ja',
    stats: { replies: 6, reposts: 18, likes: 164, bookmarks: 37, views: 5200 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_me_2',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: '投稿画面は削ぐほど使いやすくなる。枠を消して、入力と送信だけ残すのがいちばん強い。 #UI設計',
    createdAt: minutesAgo(60 * 24 * 3),
    media: [],
    hashtags: ['#UI設計'],
    mentions: [],
    topics: ['design', 'ui'],
    language: 'ja',
    stats: { replies: 11, reposts: 29, likes: 231, bookmarks: 64, views: 7800 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_me_3',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'ファンクラブは投稿できるのがオーナーだけ、メンバーはコメント。Weverse式の権限分けがしっくり来てる。',
    createdAt: minutesAgo(60 * 24 * 6),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['libepan'],
    language: 'ja',
    stats: { replies: 4, reposts: 12, likes: 118, bookmarks: 25, views: 4100 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_me_4',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: '検索演算子 from: と since: を入れたら、自分の過去投稿の掘り返しが一気に楽になった。',
    createdAt: minutesAgo(60 * 24 * 10),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['libepan', 'search'],
    language: 'ja',
    stats: { replies: 8, reposts: 22, likes: 187, bookmarks: 91, views: 6600 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_me_5',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'Liquid Glass は iOS だけ。Android と Web は同じ形・同じ色のソリッド描画で揃える。見た目は統一、操作感は各OSに寄せる。',
    createdAt: minutesAgo(60 * 24 * 18),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['design', 'ios'],
    language: 'ja',
    stats: { replies: 15, reposts: 47, likes: 356, bookmarks: 118, views: 11200 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_me_6',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'タイムラインのランキングは固定重みで十分だった。カスタマイズUIを消したら画面も思考もすっきりした。',
    createdAt: minutesAgo(60 * 24 * 35),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['algorithm', 'libepan'],
    language: 'ja',
    stats: { replies: 19, reposts: 63, likes: 429, bookmarks: 176, views: 14800 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  },
  {
    id: 'post_me_7',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'Libepan、まずはモックデータで体験を磨き切る。バックエンド接続は体験が固まってから。',
    createdAt: minutesAgo(60 * 24 * 60),
    media: [],
    hashtags: [],
    mentions: [],
    topics: ['libepan'],
    language: 'ja',
    stats: { replies: 7, reposts: 25, likes: 203, bookmarks: 58, views: 7300 },
    viewerState: { liked: false, reposted: false, bookmarked: false },
  }
);

const SAMPLE_VIDEO_BASE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample';

export const INITIAL_VIDEOS: VideoPost[] = [
  {
    id: 'video_1',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    title: 'SNSのUIを1週間で作り直してみた【デザイン過程を全部見せます】',
    description:
      'LibepanのタイムラインUIをゼロから見直した1週間の記録です。ヘアライン区切りと余白のリズムで、読みやすさがどう変わるかを画面収録で解説します。\n\n#design #UI #Libepan',
    accentColors: ['#881337', '#E11D48'],
    durationSec: 596,
    videoUrl: `${SAMPLE_VIDEO_BASE}/BigBuckBunny.mp4`,
    stats: { views: 48200, likes: 3120, comments: 214 },
    viewerState: { liked: false, saved: false },
    createdAt: minutesAgo(180),
    tags: ['design', 'ui', 'libepan'],
    category: 'デザイン',
  },
  {
    id: 'video_2',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    title: 'おすすめフィードのランキング設計をホワイトボードで解説',
    description:
      'エンゲージメントの重み付け、時間減衰、著者ダイバーシティ。Libepanのランキングがどう決まっているかを図解します。\n\n#algorithm #SNS設計',
    accentColors: ['#064E3B', '#059669'],
    durationSec: 888,
    videoUrl: `${SAMPLE_VIDEO_BASE}/Sintel.mp4`,
    stats: { views: 31900, likes: 2040, comments: 167 },
    viewerState: { liked: true, saved: false },
    createdAt: minutesAgo(420),
    tags: ['algorithm', 'ranking'],
    category: 'テクノロジー',
  },
  {
    id: 'video_3',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    title: 'ExpoでiOSとAndroidの見た目を統一するコツ',
    description:
      'React Nativeで全プラットフォームのUIを揃えつつ、操作感は各OSに寄せるための実装テクニック集です。Liquid Glassの使いどころも紹介。\n\n#ReactNative #Expo',
    accentColors: ['#4C1D95', '#7C3AED'],
    durationSec: 653,
    videoUrl: `${SAMPLE_VIDEO_BASE}/ElephantsDream.mp4`,
    stats: { views: 18700, likes: 1180, comments: 92 },
    viewerState: { liked: false, saved: true },
    createdAt: minutesAgo(900),
    tags: ['react-native', 'expo'],
    category: 'テクノロジー',
  },
  {
    id: 'video_4',
    authorId: 'user_hana',
    author: requireUser('user_hana'),
    title: '東京カフェ巡り Vlog｜フィルムカメラを持って週末さんぽ',
    description:
      'スペシャルティコーヒーのお店を3軒まわって、フィルムで撮った写真も紹介します。作業がはかどる席の選び方も。\n\n#coffee #tokyo #vlog',
    accentColors: ['#0C4A6E', '#0EA5E9'],
    durationSec: 60,
    videoUrl: `${SAMPLE_VIDEO_BASE}/ForBiggerFun.mp4`,
    stats: { views: 96400, likes: 8210, comments: 503 },
    viewerState: { liked: false, saved: false },
    createdAt: minutesAgo(1500),
    tags: ['coffee', 'tokyo', 'vlog'],
    category: '日常',
  },
  {
    id: 'video_5',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    title: 'レコメンド基盤のA/Bテストで分かった意外な結果',
    description:
      '多様性ペナルティを強めたら滞在時間が伸びた話。実験設計と指標の読み方を実例で話します。\n\n#ai #ranking',
    accentColors: ['#78350F', '#D97706'],
    durationSec: 734,
    videoUrl: `${SAMPLE_VIDEO_BASE}/TearsOfSteel.mp4`,
    stats: { views: 22100, likes: 1490, comments: 121 },
    viewerState: { liked: false, saved: false },
    createdAt: minutesAgo(2100),
    tags: ['ai', 'algorithm'],
    category: 'テクノロジー',
  },
  {
    id: 'video_6',
    authorId: 'user_sora',
    author: requireUser('user_sora'),
    title: 'TypeScriptの型でリポジトリ層を固める【実況コーディング】',
    description:
      'mockとSupabaseを差し替え可能にする型設計を、実際にコードを書きながら解説します。\n\n#TypeScript #Supabase',
    accentColors: ['#1E3A8A', '#2563EB'],
    durationSec: 596,
    videoUrl: `${SAMPLE_VIDEO_BASE}/BigBuckBunny.mp4`,
    stats: { views: 12400, likes: 860, comments: 64 },
    viewerState: { liked: false, saved: false },
    createdAt: minutesAgo(2900),
    tags: ['typescript', 'supabase'],
    category: 'テクノロジー',
  },
  {
    id: 'video_7',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    title: '作業用BGMと一緒に見る、モーション設計の基礎',
    description:
      'マイクロインタラクションの気持ちよさはイージングと時間で決まります。作例を見ながらポイントを整理。\n\n#design #motion',
    accentColors: ['#831843', '#DB2777'],
    durationSec: 15,
    videoUrl: `${SAMPLE_VIDEO_BASE}/ForBiggerJoyrides.mp4`,
    stats: { views: 54300, likes: 4020, comments: 188 },
    viewerState: { liked: false, saved: false },
    createdAt: minutesAgo(3600),
    tags: ['design', 'motion', 'bgm'],
    category: '音楽',
  },
  {
    id: 'video_8',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    title: 'インディーゲーム開発日誌 #12｜ステージギミック追加',
    description:
      '週末に作っている2Dアクションの進捗です。物理演算のバグとの戦いも含めてどうぞ。\n\n#gamedev #indiegame',
    accentColors: ['#14532D', '#16A34A'],
    durationSec: 15,
    videoUrl: `${SAMPLE_VIDEO_BASE}/ForBiggerBlazes.mp4`,
    stats: { views: 78100, likes: 6930, comments: 412 },
    viewerState: { liked: true, saved: false },
    createdAt: minutesAgo(4400),
    tags: ['gamedev', 'indiegame'],
    category: 'ゲーム',
  },
  {
    id: 'video_9',
    authorId: 'user_hana',
    author: requireUser('user_hana'),
    title: '朝のルーティン｜コーヒーを淹れてコードを書くまでの30分',
    description:
      '平日の朝の過ごし方をそのまま撮りました。静かな時間の使い方の参考にどうぞ。\n\n#routine #coffee',
    accentColors: ['#713F12', '#CA8A04'],
    durationSec: 15,
    videoUrl: `${SAMPLE_VIDEO_BASE}/ForBiggerEscapes.mp4`,
    stats: { views: 112000, likes: 9840, comments: 621 },
    viewerState: { liked: false, saved: false },
    createdAt: minutesAgo(5700),
    tags: ['routine', 'coffee'],
    category: '日常',
  },
  {
    id: 'video_10',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    title: 'ゲームAIの敵キャラはどうやって賢くなるのか',
    description:
      '経路探索から行動木まで、ゲームAIの基本を実例つきで。レコメンドとの共通点も話します。\n\n#ai #gamedev',
    accentColors: ['#111827', '#6D28D9'],
    durationSec: 15,
    videoUrl: `${SAMPLE_VIDEO_BASE}/ForBiggerMeltdowns.mp4`,
    stats: { views: 39600, likes: 2710, comments: 203 },
    viewerState: { liked: false, saved: false },
    createdAt: minutesAgo(7200),
    tags: ['ai', 'gamedev'],
    category: 'ゲーム',
  },
];

/** Fan clubs (Weverse-style). isMember/isOwner are viewer-relative and
 *  recomputed by the mock repository from MOCK_FAN_CLUB_MEMBERS. */
export const INITIAL_FAN_CLUBS: FanClub[] = [
  {
    id: 'club_libepan',
    name: 'Libepan 開発室',
    description:
      'Libepanの開発裏話をファンとだけ共有する場所。新機能の先行プレビュー、設計メモ、ボツ案まで全部ここで公開します。',
    coverColors: ['#0F4C81', '#1D9BF0'],
    iconColor: '#1D9BF0',
    ownerId: CURRENT_USER_ID,
    owner: requireUser(CURRENT_USER_ID),
    memberCount: 1284,
    postCount: 4,
    category: 'tech',
    createdAt: '2025-11-02T00:00:00.000Z',
    isMember: true,
    isOwner: true,
  },
  {
    id: 'club_aoi',
    name: '葵のモーション研究室',
    description:
      'UIモーションと作業用BGMの実験場。作りかけのアニメーションや、デザイン過程の未公開カットをメンバー限定で出します。',
    coverColors: ['#881337', '#E11D48'],
    iconColor: '#E11D48',
    ownerId: 'user_aoi',
    owner: requireUser('user_aoi'),
    memberCount: 8420,
    postCount: 4,
    category: 'music',
    createdAt: '2025-08-14T00:00:00.000Z',
    isMember: true,
    isOwner: false,
  },
  {
    id: 'club_hana',
    name: '花のカフェ＆フィルム部',
    description:
      '東京のカフェ巡りとフィルム写真の部室。未公開のフィルムスキャンや、お店の裏メニュー情報をメンバーだけに。',
    coverColors: ['#0C4A6E', '#0EA5E9'],
    iconColor: '#0EA5E9',
    ownerId: 'user_hana',
    owner: requireUser('user_hana'),
    memberCount: 3910,
    postCount: 3,
    category: 'lifestyle',
    createdAt: '2025-09-21T00:00:00.000Z',
    isMember: true,
    isOwner: false,
  },
  {
    id: 'club_ken',
    name: '健太のAIラボ',
    description:
      'レコメンド基盤とLLM応用の実験ノート。A/Bテストの生データや、論文の読み合わせをメンバー限定で共有します。',
    coverColors: ['#78350F', '#D97706'],
    iconColor: '#D97706',
    ownerId: 'user_ken',
    owner: requireUser('user_ken'),
    memberCount: 15230,
    postCount: 3,
    category: 'tech',
    createdAt: '2025-06-30T00:00:00.000Z',
    isMember: false,
    isOwner: false,
  },
  {
    id: 'club_yui',
    name: '結衣のゲーム開発室',
    description:
      '週末2Dアクションの開発日誌。テストビルドの先行配布や、没ステージの供養はここで。',
    coverColors: ['#14532D', '#16A34A'],
    iconColor: '#16A34A',
    ownerId: 'user_yui',
    owner: requireUser('user_yui'),
    memberCount: 2675,
    postCount: 3,
    category: 'game',
    createdAt: '2025-10-05T00:00:00.000Z',
    isMember: false,
    isOwner: false,
  },
  {
    id: 'club_ren',
    name: '蓮のアルゴリズム研究会',
    description:
      'フィードランキングの設計を深掘りする研究会。ホワイトボードの写真や、重み付けの実験結果をメンバー限定で。',
    coverColors: ['#064E3B', '#059669'],
    iconColor: '#059669',
    ownerId: 'user_ren',
    owner: requireUser('user_ren'),
    memberCount: 4980,
    postCount: 3,
    category: 'tech',
    createdAt: '2025-07-19T00:00:00.000Z',
    isMember: false,
    isOwner: false,
  },
  {
    id: 'club_sora',
    name: '空のTypeScript道場',
    description:
      '型安全な設計の稽古場。実況コーディングの未編集版や、型パズルの出題はメンバーだけのお楽しみ。',
    coverColors: ['#1E3A8A', '#2563EB'],
    iconColor: '#2563EB',
    ownerId: 'user_sora',
    owner: requireUser('user_sora'),
    memberCount: 6115,
    postCount: 3,
    category: 'creator',
    createdAt: '2025-08-27T00:00:00.000Z',
    isMember: false,
    isOwner: false,
  },
];

/** Membership edges as [clubId, userId] pairs (mock only). */
export const MOCK_FAN_CLUB_MEMBERS: [string, string][] = [
  ['club_libepan', CURRENT_USER_ID],
  ['club_libepan', 'user_aoi'],
  ['club_libepan', 'user_yui'],
  ['club_aoi', 'user_aoi'],
  ['club_aoi', CURRENT_USER_ID],
  ['club_aoi', 'user_hana'],
  ['club_hana', 'user_hana'],
  ['club_hana', CURRENT_USER_ID],
  ['club_ken', 'user_ken'],
  ['club_ken', 'user_ren'],
  ['club_yui', 'user_yui'],
  ['club_yui', 'user_aoi'],
  ['club_ren', 'user_ren'],
  ['club_ren', 'user_ken'],
  ['club_sora', 'user_sora'],
  ['club_sora', 'user_yui'],
  // Membership is per profile: the daily profile joined Aoi's club,
  // the photo profile has joined none.
  ['club_aoi', 'user_me_daily'],
];

/** Members-only posts. Video/article kinds link existing mock content;
 *  the repository hydrates the linked objects on read. */
export const INITIAL_FAN_CLUB_POSTS: FanClubPost[] = [
  {
    id: 'fcpost_1',
    clubId: 'club_libepan',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    kind: 'text',
    content:
      'メンバー限定で先行公開。次のアップデートで入るファンクラブ機能そのものの設計メモを、ここでだけ共有します。感想はコメントでどうぞ。',
    createdAt: minutesAgo(95),
    stats: { likes: 214, comments: 38 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_2',
    clubId: 'club_libepan',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    kind: 'image',
    content: '新しいホーム画面のモック、ボツ案も含めて全部見せます。どれが好き？',
    createdAt: minutesAgo(720),
    imageColors: ['#0F4C81', '#38BDF8'],
    stats: { likes: 486, comments: 92 },
    viewerState: { liked: true },
  },
  {
    id: 'fcpost_3',
    clubId: 'club_libepan',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    kind: 'video',
    content: '開発室メンバー向けに、UIを作り直した過程の未編集版を置いておきます。葵さんにも手伝ってもらった部分です。',
    createdAt: minutesAgo(1560),
    videoId: 'video_1',
    stats: { likes: 358, comments: 47 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_4',
    clubId: 'club_libepan',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    kind: 'article',
    content: 'タイムライン設計の記事、メンバーには公開前のドラフト段階で読んでもらっていました。正式版はこちら。',
    createdAt: minutesAgo(2880),
    articleId: 'article_1',
    stats: { likes: 297, comments: 41 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_5',
    clubId: 'club_aoi',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    kind: 'video',
    content: '作業用BGMプレイリストの新作、メンバー先行で公開します。モーション設計の話も少し。',
    createdAt: minutesAgo(240),
    videoId: 'video_7',
    stats: { likes: 1204, comments: 156 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_6',
    clubId: 'club_aoi',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    kind: 'image',
    content: 'イージング曲線の比較シート、未公開カットです。保存して使ってOK。',
    createdAt: minutesAgo(1100),
    imageColors: ['#881337', '#FB7185'],
    stats: { likes: 842, comments: 73 },
    viewerState: { liked: true },
  },
  {
    id: 'fcpost_7',
    clubId: 'club_aoi',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    kind: 'text',
    content: '今週のモーション実験: いいねボタンのバースト、粒子を増やすと気持ちいいけど重い。バランス探ってます。',
    createdAt: minutesAgo(2300),
    stats: { likes: 517, comments: 88 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_8',
    clubId: 'club_aoi',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    kind: 'article',
    content: 'プラットフォーム統一の設計メモ、メンバー向けに裏話を足した版を共有します。',
    createdAt: minutesAgo(4200),
    articleId: 'article_2',
    stats: { likes: 689, comments: 64 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_9',
    clubId: 'club_hana',
    authorId: 'user_hana',
    author: requireUser('user_hana'),
    kind: 'image',
    content: '先週のフィルム、現像上がりました。メンバー限定で全カット公開します。',
    createdAt: minutesAgo(380),
    imageColors: ['#0C4A6E', '#7DD3FC'],
    stats: { likes: 934, comments: 121 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_10',
    clubId: 'club_hana',
    authorId: 'user_hana',
    author: requireUser('user_hana'),
    kind: 'video',
    content: '朝のルーティン動画のロング版。カフェの席選びの話はメンバーだけに。',
    createdAt: minutesAgo(1900),
    videoId: 'video_9',
    stats: { likes: 1108, comments: 143 },
    viewerState: { liked: true },
  },
  {
    id: 'fcpost_11',
    clubId: 'club_hana',
    authorId: 'user_hana',
    author: requireUser('user_hana'),
    kind: 'text',
    content: '来月の部室オフ会、候補のお店を3つに絞りました。投票はコメントで！',
    createdAt: minutesAgo(3600),
    stats: { likes: 402, comments: 217 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_12',
    clubId: 'club_ken',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    kind: 'video',
    content: 'A/Bテストの生データ付き解説、メンバー限定です。',
    createdAt: minutesAgo(640),
    videoId: 'video_5',
    stats: { likes: 764, comments: 98 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_13',
    clubId: 'club_ken',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    kind: 'text',
    content: '今週の論文読み合わせは多様性ペナルティの話。資料はメンバーだけに配ります。',
    createdAt: minutesAgo(2700),
    stats: { likes: 431, comments: 56 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_14',
    clubId: 'club_ken',
    authorId: 'user_ken',
    author: requireUser('user_ken'),
    kind: 'image',
    content: '実験ダッシュボードのスクショ、未公開の指標も写ってます。',
    createdAt: minutesAgo(5100),
    imageColors: ['#78350F', '#FBBF24'],
    stats: { likes: 388, comments: 42 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_15',
    clubId: 'club_yui',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    kind: 'video',
    content: '開発日誌のメンバー限定カット。物理演算バグの供養映像つき。',
    createdAt: minutesAgo(520),
    videoId: 'video_8',
    stats: { likes: 655, comments: 104 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_16',
    clubId: 'club_yui',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    kind: 'image',
    content: '没ステージのラフ、メンバーだけに見せます。復活希望が多ければ戻すかも。',
    createdAt: minutesAgo(2100),
    imageColors: ['#14532D', '#4ADE80'],
    stats: { likes: 529, comments: 167 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_17',
    clubId: 'club_yui',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    kind: 'text',
    content: 'テストビルド配布のお知らせ。参加メンバーはコメントで機種を教えてください。',
    createdAt: minutesAgo(4300),
    stats: { likes: 312, comments: 189 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_18',
    clubId: 'club_ren',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    kind: 'video',
    content: 'ランキング設計ホワイトボード解説の完全版、メンバー限定です。',
    createdAt: minutesAgo(860),
    videoId: 'video_2',
    stats: { likes: 598, comments: 71 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_19',
    clubId: 'club_ren',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    kind: 'image',
    content: '重み付け実験のグラフ、未公開データです。',
    createdAt: minutesAgo(3200),
    imageColors: ['#064E3B', '#34D399'],
    stats: { likes: 276, comments: 39 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_20',
    clubId: 'club_ren',
    authorId: 'user_ren',
    author: requireUser('user_ren'),
    kind: 'text',
    content: '研究会の次回テーマ投票。時間減衰か著者ダイバーシティか、コメントで。',
    createdAt: minutesAgo(5600),
    stats: { likes: 198, comments: 84 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_21',
    clubId: 'club_sora',
    authorId: 'user_sora',
    author: requireUser('user_sora'),
    kind: 'video',
    content: '実況コーディング未編集版、型パズルの答え合わせつき。',
    createdAt: minutesAgo(980),
    videoId: 'video_6',
    stats: { likes: 447, comments: 63 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_22',
    clubId: 'club_sora',
    authorId: 'user_sora',
    author: requireUser('user_sora'),
    kind: 'text',
    content: '今週の型パズル出題。解けた人はコメントに型を貼ってください。',
    createdAt: minutesAgo(2900),
    stats: { likes: 365, comments: 142 },
    viewerState: { liked: false },
  },
  {
    id: 'fcpost_23',
    clubId: 'club_sora',
    authorId: 'user_sora',
    author: requireUser('user_sora'),
    kind: 'image',
    content: 'リポジトリ層の設計図、メンバー限定で高解像度版をどうぞ。',
    createdAt: minutesAgo(4800),
    imageColors: ['#1E3A8A', '#60A5FA'],
    stats: { likes: 289, comments: 35 },
    viewerState: { liked: false },
  },
];

/** Comments on members-only posts. Members (owner included) comment;
 *  only the owner creates the posts themselves. */
export const INITIAL_FAN_CLUB_POST_COMMENTS: FanClubPostComment[] = [
  {
    id: 'fccomment_1',
    postId: 'fcpost_1',
    clubId: 'club_libepan',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    content: '設計メモ、読みました！メンバー限定の見せ方、すごくいいと思います。',
    createdAt: minutesAgo(80),
  },
  {
    id: 'fccomment_2',
    postId: 'fcpost_1',
    clubId: 'club_libepan',
    authorId: 'user_yui',
    author: requireUser('user_yui'),
    content: '先行公開ありがとうございます。次のアップデート楽しみにしてます！',
    createdAt: minutesAgo(64),
  },
  {
    id: 'fccomment_3',
    postId: 'fcpost_1',
    clubId: 'club_libepan',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: '感想ありがとう！気になるところがあったらどんどんコメントしてね。',
    createdAt: minutesAgo(52),
  },
  {
    id: 'fccomment_4',
    postId: 'fcpost_2',
    clubId: 'club_libepan',
    authorId: 'user_aoi',
    author: requireUser('user_aoi'),
    content: '2枚目のモックが好きです。余白の取り方が気持ちいい。',
    createdAt: minutesAgo(600),
  },
  {
    id: 'fccomment_5',
    postId: 'fcpost_5',
    clubId: 'club_aoi',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: '作業用BGM、早速聴いてます。モーションの話も面白かった！',
    createdAt: minutesAgo(200),
  },
  {
    id: 'fccomment_6',
    postId: 'fcpost_5',
    clubId: 'club_aoi',
    authorId: 'user_hana',
    author: requireUser('user_hana'),
    content: 'プレイリストの流れが最高です。次の新作も待ってます。',
    createdAt: minutesAgo(150),
  },
  {
    id: 'fccomment_7',
    postId: 'fcpost_7',
    clubId: 'club_aoi',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: '粒子のバランス、うちの実装でも参考にさせてください。',
    createdAt: minutesAgo(2100),
  },
  {
    id: 'fccomment_8',
    postId: 'fcpost_9',
    clubId: 'club_hana',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'フィルムの色味、やっぱりいいですね。全カット見ました。',
    createdAt: minutesAgo(300),
  },
  {
    id: 'fccomment_9',
    postId: 'fcpost_11',
    clubId: 'club_hana',
    authorId: CURRENT_USER_ID,
    author: requireUser(CURRENT_USER_ID),
    content: 'オフ会、2つ目のお店に一票です！',
    createdAt: minutesAgo(3300),
  },
];

/** Raw 1:1 conversation seed; the mock repository presents it per viewer. */
export interface MockConversationSeed {
  id: string;
  participantIds: [string, string];
  messages: DirectMessage[];
  /** Last-read instant per participant id; drives unread counts/receipts. */
  lastReadAtBy: Record<string, string>;
}

function dm(
  id: string,
  conversationId: string,
  senderId: string,
  content: string,
  minutes: number
): DirectMessage {
  return { id, conversationId, senderId, content, createdAt: minutesAgo(minutes) };
}

export const INITIAL_CONVERSATIONS: MockConversationSeed[] = [
  {
    id: 'dm_me_aoi',
    participantIds: [CURRENT_USER_ID, 'user_aoi'],
    messages: [
      dm('dm_aoi_1', 'dm_me_aoi', 'user_aoi', '新しいタブバーの余白、すごく良くなったね。', 60 * 26),
      dm('dm_aoi_2', 'dm_me_aoi', CURRENT_USER_ID, 'ありがとう！アイコンの線の太さも揃えたんだ。', 60 * 25),
      dm('dm_aoi_3', 'dm_me_aoi', 'user_aoi', 'あと、投稿ボタンの押し心地が気持ちいい。バネの強さ変えた？', 95),
      dm('dm_aoi_4', 'dm_me_aoi', 'user_aoi', '週末にモーションのレビュー会しない？', 92),
    ],
    lastReadAtBy: { [CURRENT_USER_ID]: minutesAgo(60 * 24), user_aoi: minutesAgo(60 * 24) },
  },
  {
    id: 'dm_me_yui',
    participantIds: [CURRENT_USER_ID, 'user_yui'],
    messages: [
      dm('dm_yui_1', 'dm_me_yui', CURRENT_USER_ID, 'Expo SDK 58 のアップグレード、手元では問題なかったよ。', 60 * 8),
      dm('dm_yui_2', 'dm_me_yui', 'user_yui', 'よかった！Android 側のキーボード挙動だけ後で見てほしいかも。', 38),
    ],
    lastReadAtBy: { [CURRENT_USER_ID]: minutesAgo(60 * 7), user_yui: minutesAgo(60 * 7) },
  },
  {
    id: 'dm_me_ren',
    participantIds: [CURRENT_USER_ID, 'user_ren'],
    messages: [
      dm('dm_ren_1', 'dm_me_ren', 'user_ren', 'ランキングの velocity 計算、減衰の半減期はどれくらいに置いてる？', 60 * 30),
      dm('dm_ren_2', 'dm_me_ren', CURRENT_USER_ID, '今は6時間。トレンドの鮮度と安定性のバランスを見てる。', 60 * 29),
      dm('dm_ren_3', 'dm_me_ren', 'user_ren', 'なるほど、Bluesky のフィードより少し長めだね。', 60 * 28),
      dm('dm_ren_4', 'dm_me_ren', CURRENT_USER_ID, 'そう、その分だけ話題が長持ちする想定。', 60 * 27),
    ],
    // Ren has read the viewer's last message: the thread shows a receipt.
    lastReadAtBy: { [CURRENT_USER_ID]: minutesAgo(60 * 27), user_ren: minutesAgo(60 * 26) },
  },
  {
    id: 'dm_me_sora',
    participantIds: [CURRENT_USER_ID, 'user_sora'],
    messages: [
      dm('dm_sora_1', 'dm_me_sora', 'user_sora', 'リポジトリ層の型、ジェネリクスでまとめると楽になるよ。', 60 * 50),
      dm('dm_sora_2', 'dm_me_sora', CURRENT_USER_ID, 'Supabase 接続のときに試してみる。ありがとう！', 60 * 49),
    ],
    lastReadAtBy: { [CURRENT_USER_ID]: minutesAgo(60 * 48), user_sora: minutesAgo(60 * 48) },
  },
  {
    // The daily-life profile has its own inbox, separate from the main one.
    id: 'dm_daily_hana',
    participantIds: ['user_me_daily', 'user_hana'],
    messages: [
      dm('dm_hana_1', 'dm_daily_hana', 'user_hana', '今日の浅煎り、柑橘みたいな香りで最高だったよ。', 180),
    ],
    lastReadAtBy: { user_me_daily: minutesAgo(60 * 12), user_hana: minutesAgo(180) },
  },
];
