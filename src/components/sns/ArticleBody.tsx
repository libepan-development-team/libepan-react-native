import { StyleSheet, Text, View } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { tokenizeRichText } from '@/utils/hashtag';
import { cleanLibepediaTitle, normalizeLibepediaTitle } from '@/utils/libepedia';
import { openExternalUrl, validateExternalUrl } from '@/utils/linkify';

/**
 * Optional [[wiki link]] support (LibePedia). `existingTitles` holds
 * normalized titles that exist; anything else renders as a red link
 * that leads to page creation, Wikipedia-style.
 */
export interface WikiLinkOptions {
  existingTitles: ReadonlySet<string>;
  onOpenPage: (title: string) => void;
  onCreatePage: (title: string) => void;
}

type Block =
  | { type: 'h1'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'orderedList'; items: string[] }
  | { type: 'code'; language: string; code: string }
  | { type: 'divider' }
  | { type: 'paragraph'; text: string };

function parseMarkdownBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: 'divider' });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
      i += 1;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
      i += 1;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'h1', text: trimmed.slice(2).trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push({ type: 'quote', text: quoteLines.join('\n') });
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'orderedList', items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('#') ||
        next.startsWith('> ') ||
        next.startsWith('```') ||
        /^[-*]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(next) ||
        /^---+$/.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
  }

  return blocks;
}

const INLINE_PATTERN =
  /(\[\[[^\[\]|]+(?:\|[^\[\]]+)?\]\]|\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;

function InlineText({
  text,
  baseColor,
  codeBg,
  accentColor,
  missingLinkColor,
  wikiLinks,
}: {
  text: string;
  baseColor: string;
  codeBg: string;
  accentColor: string;
  missingLinkColor: string;
  wikiLinks?: WikiLinkOptions;
}) {
  const parts = text.split(INLINE_PATTERN);
  return (
    <>
      {parts.map((part, idx) => {
        const wikiMatch = wikiLinks
          ? part.match(/^\[\[([^\[\]|]+)(?:\|([^\[\]]+))?\]\]$/)
          : null;
        if (wikiMatch && wikiLinks) {
          const target = cleanLibepediaTitle(wikiMatch[1]);
          const label = (wikiMatch[2] ?? wikiMatch[1]).trim() || target;
          const exists = wikiLinks.existingTitles.has(
            normalizeLibepediaTitle(target)
          );
          return (
            <Text
              key={idx}
              accessibilityRole="link"
              accessibilityLabel={target}
              onPress={() =>
                exists ? wikiLinks.onOpenPage(target) : wikiLinks.onCreatePage(target)
              }
              style={[
                styles.link,
                { color: exists ? accentColor : missingLinkColor },
              ]}>
              {label}
            </Text>
          );
        }
        const linkMatch = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (linkMatch) {
          const [, label, url] = linkMatch;
          const href = validateExternalUrl(url);
          // Non-http(s) or credential-bearing destinations are not links.
          if (!href) return <Text key={idx}>{label}</Text>;
          const host = new URL(href).hostname;
          // Anti-phishing: a URL-looking label pointing at a different
          // host shows the real destination host next to it.
          const labelHref = validateExternalUrl(
            /^www\./i.test(label) || /^https?:\/\//i.test(label)
              ? label
              : `https://${label}`
          );
          const labelHost = labelHref ? new URL(labelHref).hostname : null;
          const showHost = labelHost !== null && labelHost !== host;
          return (
            <Text
              key={idx}
              accessibilityRole="link"
              accessibilityLabel={href}
              onPress={() => openExternalUrl(href)}
              style={[styles.link, { color: accentColor }]}>
              {label}
              {showHost ? ` (${host})` : ''}
            </Text>
          );
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <Text key={idx} style={styles.bold}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (
          part.startsWith('*') &&
          part.endsWith('*') &&
          !part.startsWith('**') &&
          part.length > 2
        ) {
          return (
            <Text key={idx} style={styles.italic}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <Text
              key={idx}
              style={[
                styles.inlineCode,
                { backgroundColor: codeBg, color: baseColor },
              ]}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        // Bare URLs in prose become links; the text shown is the
        // destination itself, so there is no label/href mismatch.
        return (
          <Text key={idx}>
            {tokenizeRichText(part).map((token, tokenIdx) =>
              token.type === 'url' ? (
                <Text
                  key={tokenIdx}
                  accessibilityRole="link"
                  accessibilityLabel={token.value}
                  onPress={() => openExternalUrl(token.value)}
                  style={[styles.link, { color: accentColor }]}>
                  {token.text}
                </Text>
              ) : (
                <Text key={tokenIdx}>{token.text}</Text>
              )
            )}
          </Text>
        );
      })}
    </>
  );
}

export function ArticleBody({
  body,
  wikiLinks,
}: {
  body: string;
  wikiLinks?: WikiLinkOptions;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const blocks = parseMarkdownBlocks(body);

  if (blocks.length === 0) {
    return (
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        {t('article.emptyBody')}
      </Text>
    );
  }

  return (
    <View style={styles.container}>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'h1':
            return (
              <Text key={index} style={[styles.h1, { color: theme.text }]}>
                <InlineText
                  text={block.text}
                  baseColor={theme.text}
                  codeBg={theme.backgroundElement}
                  accentColor={theme.accent}
                  missingLinkColor={theme.like}
                  wikiLinks={wikiLinks}
                />
              </Text>
            );
          case 'h2':
            return (
              <Text key={index} style={[styles.h2, { color: theme.text }]}>
                <InlineText
                  text={block.text}
                  baseColor={theme.text}
                  codeBg={theme.backgroundElement}
                  accentColor={theme.accent}
                  missingLinkColor={theme.like}
                  wikiLinks={wikiLinks}
                />
              </Text>
            );
          case 'h3':
            return (
              <Text key={index} style={[styles.h3, { color: theme.text }]}>
                <InlineText
                  text={block.text}
                  baseColor={theme.text}
                  codeBg={theme.backgroundElement}
                  accentColor={theme.accent}
                  missingLinkColor={theme.like}
                  wikiLinks={wikiLinks}
                />
              </Text>
            );
          case 'quote':
            return (
              <View
                key={index}
                style={[
                  styles.quoteBox,
                  {
                    borderLeftColor: theme.accent,
                    backgroundColor: theme.backgroundElement,
                  },
                ]}>
                <Text style={[styles.quoteText, { color: theme.text }]}>
                  <InlineText
                    text={block.text}
                    baseColor={theme.text}
                    codeBg={theme.backgroundSelected}
                    accentColor={theme.accent}
                    missingLinkColor={theme.like}
                    wikiLinks={wikiLinks}
                  />
                </Text>
              </View>
            );
          case 'list':
            return (
              <View key={index} style={styles.list}>
                {block.items.map((item, itemIdx) => (
                  <View key={itemIdx} style={styles.listItem}>
                    <Text style={[styles.bullet, { color: theme.accent }]}>•</Text>
                    <Text style={[styles.listText, { color: theme.text }]}>
                      <InlineText
                        text={item}
                        baseColor={theme.text}
                        codeBg={theme.backgroundElement}
                        accentColor={theme.accent}
                        missingLinkColor={theme.like}
                        wikiLinks={wikiLinks}
                      />
                    </Text>
                  </View>
                ))}
              </View>
            );
          case 'orderedList':
            return (
              <View key={index} style={styles.list}>
                {block.items.map((item, itemIdx) => (
                  <View key={itemIdx} style={styles.listItem}>
                    <Text style={[styles.orderedMarker, { color: theme.accent }]}>
                      {itemIdx + 1}.
                    </Text>
                    <Text style={[styles.listText, { color: theme.text }]}>
                      <InlineText
                        text={item}
                        baseColor={theme.text}
                        codeBg={theme.backgroundElement}
                        accentColor={theme.accent}
                        missingLinkColor={theme.like}
                        wikiLinks={wikiLinks}
                      />
                    </Text>
                  </View>
                ))}
              </View>
            );
          case 'code':
            return (
              <View
                key={index}
                style={[
                  styles.codeBlock,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}>
                {block.language.length > 0 && (
                  <Text style={[styles.codeLang, { color: theme.textSecondary }]}>
                    {block.language}
                  </Text>
                )}
                <Text style={[styles.codeText, { color: theme.text }]}>{block.code}</Text>
              </View>
            );
          case 'divider':
            return (
              <View
                key={index}
                style={[styles.divider, { backgroundColor: theme.borderStrong }]}
              />
            );
          case 'paragraph':
            return (
              <Text key={index} style={[styles.paragraph, { color: theme.text }]}>
                <InlineText
                  text={block.text}
                  baseColor={theme.text}
                  codeBg={theme.backgroundElement}
                  accentColor={theme.accent}
                  missingLinkColor={theme.like}
                  wikiLinks={wikiLinks}
                />
              </Text>
            );
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  emptyText: {
    fontSize: 15,
    fontStyle: 'italic',
  },
  h1: {
    fontSize: 23,
    fontWeight: '800',
    lineHeight: 32,
    marginTop: 6,
  },
  h2: {
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 28,
    marginTop: 8,
  },
  h3: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 25,
    marginTop: 4,
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 28,
  },
  bold: {
    fontWeight: '800',
  },
  italic: {
    fontStyle: 'italic',
  },
  link: {
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  orderedMarker: {
    fontSize: 15,
    lineHeight: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  inlineCode: {
    fontFamily: Fonts.mono,
    fontSize: 14,
  },
  quoteBox: {
    borderLeftWidth: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
  },
  quoteText: {
    fontSize: 15,
    lineHeight: 25,
  },
  list: {
    gap: 8,
    paddingLeft: 4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bullet: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '800',
  },
  listText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 26,
  },
  codeBlock: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
  },
  codeLang: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  codeText: {
    fontFamily: Fonts.mono,
    fontSize: 13,
    lineHeight: 20,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '45%',
    alignSelf: 'center',
    marginVertical: 6,
  },
});
