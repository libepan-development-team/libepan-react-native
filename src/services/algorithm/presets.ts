import type { RankingPreset, RankingPresetId, RankReasonCode } from '@/types/sns';

export const RANKING_PRESETS: Record<RankingPresetId, RankingPreset> = {
  balanced: {
    id: 'balanced',
    label: 'バランス',
    description: '親密度・話題性・新しさ・興味一致をバランスよく配分',
    weights: {
      engagement: 1.0,
      halfLifeHours: 10,
      recency: 1.1,
      affinity: 1.35,
      topicMatch: 1.15,
      mediaBonus: 0.28,
      diversityPenalty: 0.72,
      outOfNetworkFactor: 0.88,
    },
  },
  latest: {
    id: 'latest',
    label: '最新重視',
    description: '投稿時刻の新しさを最優先し、時系列に近い表示にする',
    weights: {
      engagement: 0.15,
      halfLifeHours: 3,
      recency: 4.0,
      affinity: 0.35,
      topicMatch: 0.15,
      mediaBonus: 0.05,
      diversityPenalty: 0.92,
      outOfNetworkFactor: 0.95,
    },
  },
  trending: {
    id: 'trending',
    label: '話題重視',
    description: '返信・リポスト・保存が多い活発な投稿を優先表示',
    weights: {
      engagement: 2.35,
      halfLifeHours: 18,
      recency: 0.45,
      affinity: 0.55,
      topicMatch: 0.65,
      mediaBonus: 0.35,
      diversityPenalty: 0.65,
      outOfNetworkFactor: 1.0,
    },
  },
  discovery: {
    id: 'discovery',
    label: '発見重視',
    description: '未フォローでも興味タグに一致する多様な投稿を広めに発掘',
    weights: {
      engagement: 0.95,
      halfLifeHours: 20,
      recency: 0.8,
      affinity: 0.45,
      topicMatch: 2.2,
      mediaBonus: 0.45,
      diversityPenalty: 0.55,
      outOfNetworkFactor: 1.15,
    },
  },
};

export const RANKING_PRESET_LIST: RankingPreset[] = [
  RANKING_PRESETS.balanced,
  RANKING_PRESETS.latest,
  RANKING_PRESETS.trending,
  RANKING_PRESETS.discovery,
];

export const REASON_LABELS_JA: Record<RankReasonCode, string> = {
  following: 'フォロー中',
  fresh: '新着',
  trending: '急上昇',
  high_conversation: '会話が活発',
  interest_match: '興味に一致',
  media: 'メディア付き',
  article: '長文記事',
  self: 'あなたの投稿',
};
