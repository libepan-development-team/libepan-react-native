export {
  computeTrends,
  engagementPoints,
  ENGAGEMENT_POINTS,
  generateCandidates,
  normalizeTopicKey,
  rankCandidates,
} from './engine';
export {
  applySignal,
  markSeen,
  seedProfileSignals,
  toProfileSignals,
  type ProfileSignalState,
  type SignalAction,
  type SignalEvent,
} from './signals';
export {
  fetchTrends,
  getLastRankingSource,
  getLastTrendingSource,
  rankFeedPosts,
  toRankingCandidates,
  toTrendItems,
  type RankingSource,
} from './client';
export type {
  CandidateSource,
  ProfileSignals,
  RankedItem,
  RankOptions,
  RankRequest,
  RankResponse,
  RankingCandidate,
  RankingStats,
  TrendInputItem,
  TrendRequest,
  TrendResponse,
  TrendResult,
} from './types';
