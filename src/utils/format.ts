export function formatRelativeTime(isoDate: string, nowMs = Date.now()): string {
  const createdMs = Date.parse(isoDate);
  if (Number.isNaN(createdMs)) return '';

  const diffSeconds = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}秒`;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}分`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}時間`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}日`;

  const date = new Date(createdMs);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatCount(count: number): string {
  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 10000) {
    return `${(count / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(count);
}

export function formatFullDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}年${m}月${d}日 ${hh}:${mm}`;
}

export function extractHashtags(content: string): string[] {
  const matches = content.match(/#[^\s#]+/g) ?? [];
  return Array.from(new Set(matches.map((tag) => tag.trim())));
}

export function extractMentions(content: string): string[] {
  const matches = content.match(/@[a-zA-Z0-9_]+/g) ?? [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

export function getInitials(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return '?';
  const chars = Array.from(trimmed);
  return chars.slice(0, 2).join('').toUpperCase();
}

export function estimateReadingMinutes(text: string): number {
  const cleaned = text.replace(/\s+/g, '');
  if (!cleaned) return 1;
  // ~450 Japanese characters per minute is comfortable long-form reading speed.
  return Math.max(1, Math.ceil(cleaned.length / 450));
}

export function stripMarkdownSyntax(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/---+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
