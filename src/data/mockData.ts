import type {
  Article,
  ArticleCoverTheme,
  NotificationItem,
  Post,
  TrendTopic,
  UserProfile,
} from '@/types/sns';

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

export const CURRENT_USER_ID = 'user_me';

export const MOCK_USERS: UserProfile[] = [
  {
    id: CURRENT_USER_ID,
    handle: 'libepan_dev',
    displayName: 'Libepan Dev',
    bio: 'Expo / React Native で次世代SNSを開発中。UI設計とタイムラインアルゴリズムを研究しています。 #ReactNative #Supabase',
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
      'SNSのタイムラインアルゴリズム、最初は「返信・リポスト・保存・いいね」に重みを付けて log1p で正規化するだけでも一気に質が上がる。フォロワー数の多いアカウントが全部埋めるのを防ぎつつ、会話が盛り上がっている投稿を拾いやすい。\n\n#algorithm #SNS設計',
    createdAt: minutesAgo(24),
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

export const INITIAL_TRENDS: TrendTopic[] = [
  { id: 't1', category: 'テクノロジー · トレンド', topic: '#algorithm', postCount: 14200, velocityScore: 98 },
  { id: 't2', category: '開発 · 急上昇', topic: '#Expo', postCount: 9840, velocityScore: 92 },
  { id: 't3', category: 'バックエンド · トレンド', topic: '#Supabase', postCount: 18600, velocityScore: 89 },
  { id: 't4', category: 'デザイン · トレンド', topic: '#design', postCount: 24100, velocityScore: 84 },
  { id: 't5', category: 'モバイル開発', topic: '#ReactNative', postCount: 11300, velocityScore: 81 },
  { id: 't6', category: 'ライフスタイル', topic: '#coffee', postCount: 6420, velocityScore: 68 },
];

export function buildInitialNotifications(posts: Post[]): NotificationItem[] {
  const byId = new Map(posts.map((p) => [p.id, p]));
  return [
    {
      id: 'notif_1',
      type: 'like',
      actor: requireUser('user_aoi'),
      post: byId.get('post_10'),
      createdAt: minutesAgo(9),
      read: false,
    },
    {
      id: 'notif_2',
      type: 'repost',
      actor: requireUser('user_ren'),
      post: byId.get('post_10'),
      createdAt: minutesAgo(32),
      read: false,
    },
    {
      id: 'notif_3',
      type: 'follow',
      actor: requireUser('user_yui'),
      createdAt: minutesAgo(75),
      read: false,
    },
    {
      id: 'notif_4',
      type: 'mention',
      actor: requireUser('user_sora'),
      post: byId.get('post_5'),
      createdAt: minutesAgo(195),
      read: true,
    },
    {
      id: 'notif_5',
      type: 'reply',
      actor: requireUser('user_ken'),
      post: byId.get('post_3'),
      createdAt: minutesAgo(320),
      read: true,
    },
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
