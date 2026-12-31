import type { AppIconName } from '@/components/sns/AppIcon';
import type { Translation } from '@/i18n';

export interface TextSelection {
  start: number;
  end: number;
}

export interface EditResult {
  text: string;
  selection: TextSelection;
}

/** Wrap (or unwrap) the selection with an inline marker like ** or `. */
export function wrapInline(body: string, sel: TextSelection, marker: string, placeholder: string): EditResult {
  const selected = body.slice(sel.start, sel.end);
  const before = body.slice(0, sel.start);
  const after = body.slice(sel.end);
  // Toggle off when the selection is already wrapped.
  if (selected && before.endsWith(marker) && after.startsWith(marker)) {
    const text = before.slice(0, -marker.length) + selected + after.slice(marker.length);
    const start = sel.start - marker.length;
    return { text, selection: { start, end: start + selected.length } };
  }
  const inner = selected || placeholder;
  const text = `${before}${marker}${inner}${marker}${after}`;
  const start = sel.start + marker.length;
  return { text, selection: { start, end: start + inner.length } };
}

export function insertLink(body: string, sel: TextSelection, linkText: string): EditResult {
  const selected = body.slice(sel.start, sel.end);
  const before = body.slice(0, sel.start);
  const after = body.slice(sel.end);
  if (selected && /^https?:\/\/\S+$/.test(selected)) {
    const label = linkText;
    const text = `${before}[${label}](${selected})${after}`;
    return { text, selection: { start: sel.start + 1, end: sel.start + 1 + label.length } };
  }
  const label = selected || linkText;
  const url = 'https://';
  const text = `${before}[${label}](${url})${after}`;
  const urlStart = sel.start + label.length + 3;
  return { text, selection: { start: urlStart, end: urlStart + url.length } };
}

export type LineKind = 'h2' | 'h3' | 'quote' | 'bullet' | 'ordered';

const LINE_PREFIX: Record<LineKind, (index: number) => string> = {
  h2: () => '## ',
  h3: () => '### ',
  quote: () => '> ',
  bullet: () => '- ',
  ordered: (index) => `${index + 1}. `,
};

function stripLinePrefix(line: string): string {
  return line.replace(/^#{1,6}\s+/, '').replace(/^>\s?/, '').replace(/^[-*]\s+/, '').replace(/^\d+[.)]\s+/, '');
}

function hasLinePrefix(line: string, kind: LineKind): boolean {
  switch (kind) {
    case 'h2':
      return /^##\s/.test(line);
    case 'h3':
      return /^###\s/.test(line);
    case 'quote':
      return /^>\s?/.test(line);
    case 'bullet':
      return /^[-*]\s/.test(line);
    case 'ordered':
      return /^\d+[.)]\s/.test(line);
  }
}

/** Apply a line-level format to every line touched by the selection. */
export function applyLineFormat(
  body: string,
  sel: TextSelection,
  kind: LineKind,
  placeholder: string
): EditResult {
  const lineStart = body.lastIndexOf('\n', Math.max(0, sel.start - 1)) + 1;
  const selEndForLine = sel.end > sel.start && body[sel.end - 1] === '\n' ? sel.end - 1 : sel.end;
  let lineEnd = body.indexOf('\n', selEndForLine);
  if (lineEnd === -1) lineEnd = body.length;

  const block = body.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  // Empty cursor line: insert prefix + placeholder and select the placeholder.
  if (lines.length === 1 && lines[0].trim() === '' && sel.start === sel.end) {
    const prefix = LINE_PREFIX[kind](0);
    const text = body.slice(0, lineStart) + prefix + placeholder + body.slice(lineEnd);
    const start = lineStart + prefix.length;
    return { text, selection: { start, end: start + placeholder.length } };
  }

  const nonEmpty = lines.filter((line) => line.trim() !== '');
  const allFormatted = nonEmpty.length > 0 && nonEmpty.every((line) => hasLinePrefix(line, kind));

  let counter = 0;
  const nextLines = lines.map((line) => {
    if (line.trim() === '') return line;
    const stripped = stripLinePrefix(line);
    if (allFormatted) return stripped;
    const prefix = LINE_PREFIX[kind](counter);
    counter += 1;
    return prefix + stripped;
  });

  const nextBlock = nextLines.join('\n');
  const text = body.slice(0, lineStart) + nextBlock + body.slice(lineEnd);
  return {
    text,
    selection: { start: lineStart, end: lineStart + nextBlock.length },
  };
}

export function insertCodeBlock(body: string, sel: TextSelection, codeComment: string): EditResult {
  const selected = body.slice(sel.start, sel.end);
  const inner = selected || codeComment;
  const before = body.slice(0, sel.start);
  const after = body.slice(sel.end);
  const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trail = after === '' || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const fence = '```ts\n';
  const text = `${before}${lead}${fence}${inner}\n\`\`\`${trail}${after}`;
  const start = sel.start + lead.length + fence.length;
  return { text, selection: { start, end: start + inner.length } };
}

export function insertDivider(body: string, sel: TextSelection): EditResult {
  let lineEnd = body.indexOf('\n', sel.end);
  if (lineEnd === -1) lineEnd = body.length;
  const before = body.slice(0, lineEnd);
  const after = body.slice(lineEnd);
  const insert = `${before.trim() === '' ? '' : '\n\n'}---\n\n`;
  const text = before + insert + after.replace(/^\n+/, '');
  const cursor = before.length + insert.length;
  return { text, selection: { start: cursor, end: cursor } };
}

export interface ToolItem {
  id: string;
  label: string;
  icon: AppIconName;
  run: (body: string, sel: TextSelection) => EditResult;
}

/**
 * Toolbar tools for the article editor. Labels and inserted placeholder
 * text follow the UI language, so the list is built from `t` rather than
 * at module scope.
 */
export function buildEditorTools(t: Translation['t']): ToolItem[] {
return [
  {
    id: 'bold',
    label: t('editor.bold'),
    icon: 'bold',
    run: (b, s) => wrapInline(b, s, '**', t('editor.boldText')),
  },
  {
    id: 'italic',
    label: t('editor.italic'),
    icon: 'italic',
    run: (b, s) => wrapInline(b, s, '*', t('editor.italicText')),
  },
  {
    id: 'h2',
    label: t('editor.heading'),
    icon: 'heading',
    run: (b, s) => applyLineFormat(b, s, 'h2', t('editor.heading')),
  },
  {
    id: 'h3',
    label: t('editor.subheading'),
    icon: 'heading',
    run: (b, s) => applyLineFormat(b, s, 'h3', t('editor.subheading')),
  },
  {
    id: 'quote',
    label: t('editor.quote'),
    icon: 'quote',
    run: (b, s) => applyLineFormat(b, s, 'quote', t('editor.quoteText')),
  },
  {
    id: 'bullet',
    label: t('editor.bulletList'),
    icon: 'list',
    run: (b, s) => applyLineFormat(b, s, 'bullet', t('editor.listItem')),
  },
  {
    id: 'ordered',
    label: t('editor.numberedList'),
    icon: 'orderedList',
    run: (b, s) => applyLineFormat(b, s, 'ordered', t('editor.listItem')),
  },
  {
    id: 'link',
    label: t('editor.link'),
    icon: 'link',
    run: (b, s) => insertLink(b, s, t('editor.linkText')),
  },
  {
    id: 'code',
    label: t('editor.code'),
    icon: 'code',
    run: (b, s) => wrapInline(b, s, '`', 'code'),
  },
  {
    id: 'codeBlock',
    label: t('editor.codeBlock'),
    icon: 'code',
    run: (b, s) => insertCodeBlock(b, s, t('editor.codeComment')),
  },
  { id: 'divider', label: t('editor.divider'), icon: 'divider', run: insertDivider },
];
}
