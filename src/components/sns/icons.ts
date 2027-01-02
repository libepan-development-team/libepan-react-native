/**
 * Libepan custom icon set.
 *
 * Hand-drawn SVG paths on a 24x24 grid so every platform renders the
 * exact same glyphs (no SF Symbols / Material Symbols). Design rules:
 * - stroke width 1.9 (relative to the 24 grid), round caps and joins
 * - geometric shapes with restrained corner rounding, minimal padding
 * - filled variants are solid silhouettes of the same outline
 */

export type IconElement =
  | { type: 'path'; d: string; filled?: boolean; evenOdd?: boolean }
  | { type: 'circle'; cx: number; cy: number; r: number; filled?: boolean }
  | { type: 'rect'; x: number; y: number; width: number; height: number; rx?: number; filled?: boolean }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; filled?: never };

export type AppIconName =
  | 'home'
  | 'homeFilled'
  | 'search'
  | 'notifications'
  | 'notificationsFilled'
  | 'person'
  | 'personFilled'
  | 'reply'
  | 'repost'
  | 'like'
  | 'likeFilled'
  | 'bookmark'
  | 'bookmarkFilled'
  | 'share'
  | 'views'
  | 'tune'
  | 'add'
  | 'close'
  | 'back'
  | 'verified'
  | 'trending'
  | 'sparkles'
  | 'clock'
  | 'edit'
  | 'check'
  | 'send'
  | 'personAdd'
  | 'mention'
  | 'tag'
  | 'refresh'
  | 'minus'
  | 'reset'
  | 'database'
  | 'layers'
  | 'article'
  | 'quote'
  | 'list'
  | 'code'
  | 'heading'
  | 'divider'
  | 'bold'
  | 'italic'
  | 'link'
  | 'orderedList'
  | 'book'
  | 'editNote'
  | 'save'
  | 'menu'
  | 'chevronRight'
  | 'settings'
  | 'sidebarOpen'
  | 'sidebarClose'
  | 'more'
  | 'play'
  | 'video'
  | 'pin'
  | 'pinFilled'
  | 'trash'
  | 'chevronLeft'
  | 'shield'
  | 'lock'
  | 'display'
  | 'language'
  | 'info'
  | 'mute'
  | 'block'
  | 'logout'
  | 'image'
  | 'camera'
  | 'poll'
  | 'fanClub'
  | 'users'
  | 'switchProfile'
  | 'insights'
  | 'insightsFilled'
  | 'flag'
  | 'mail'
  | 'mailFilled'
  | 'folder'
  | 'libepedia';

const p = (d: string): IconElement => ({ type: 'path', d });
const f = (d: string): IconElement => ({ type: 'path', d, filled: true });
const fe = (d: string): IconElement => ({ type: 'path', d, filled: true, evenOdd: true });
const c = (cx: number, cy: number, r: number): IconElement => ({ type: 'circle', cx, cy, r });
const cf = (cx: number, cy: number, r: number): IconElement => ({
  type: 'circle',
  cx,
  cy,
  r,
  filled: true,
});
const l = (x1: number, y1: number, x2: number, y2: number): IconElement => ({
  type: 'line',
  x1,
  y1,
  x2,
  y2,
});
const r = (x: number, y: number, width: number, height: number, rx = 2): IconElement => ({
  type: 'rect',
  x,
  y,
  width,
  height,
  rx,
});

const HEART =
  'M12 20.4C6.4 16.7 3.4 13.5 3.4 9.7 3.4 6.7 5.6 4.5 8.4 4.5c1.5 0 2.9.8 3.6 2 .7-1.2 2.1-2 3.6-2 2.8 0 5 2.2 5 5.2 0 3.8-3 7-8.6 10.7Z';
const BOOKMARK = 'M6.4 3.6h11.2v17.2L12 16.4l-5.6 4.4Z';
const BELL =
  'M6.2 16.2v-4.9a5.8 5.8 0 0 1 11.6 0v4.9l1.6 3.2H4.6Z M9.7 21.6a2.5 2.5 0 0 0 4.6 0';
const PIN =
  'M14.8 3.6a1.6 1.6 0 0 1 2.3 0l3.3 3.3a1.6 1.6 0 0 1 0 2.3l-2 2-1.1 5.2-3.4-1.7-4.6 4.6a1.2 1.2 0 0 1-1.7-1.7l4.6-4.6-1.7-3.4 5.2-1.1Z';

export const ICONS: Record<AppIconName, IconElement[]> = {
  home: [p('M4.2 10.6 12 3.6l7.8 7'), p('M6.2 9.2v11.3h11.6V9.2'), p('M10 20.5v-5.2h4v5.2')],
  homeFilled: [
    fe('M12 3.2 21 11h-2.4v9.8H5.4V11H3Z M10 20.8v-5.4h4v5.4Z'),
  ],
  search: [c(10.8, 10.8, 6.4), l(15.6, 15.6, 20.6, 20.6)],
  notifications: [p(BELL)],
  notificationsFilled: [
    f('M6.2 16.2v-4.9a5.8 5.8 0 0 1 11.6 0v4.9l1.6 3.2H4.6Z'),
    p('M9.7 21.6a2.5 2.5 0 0 0 4.6 0'),
  ],
  person: [c(12, 8, 3.7), p('M5 20.6c.9-3.7 3.6-5.6 7-5.6s6.1 1.9 7 5.6')],
  personFilled: [
    cf(12, 8, 3.9),
    f('M12 14.3c-4 0-7 2.3-7.8 6.5h15.6c-.8-4.2-3.8-6.5-7.8-6.5Z'),
  ],
  reply: [
    p('M7 3.6h10A2.6 2.6 0 0 1 19.6 6.2v6.6A2.6 2.6 0 0 1 17 15.4H9.4L4.4 19.6V6.2A2.6 2.6 0 0 1 7 3.6Z'),
  ],
  repost: [
    p('M16.8 3.8 19.8 6.8l-3 3'),
    p('M19.8 6.8H8.4a3.4 3.4 0 0 0-3.4 3.4v1.2'),
    p('M7.2 14.2l-3 3 3 3'),
    p('M4.2 17.2h11.4a3.4 3.4 0 0 0 3.4-3.4v-1.2'),
  ],
  like: [p(HEART)],
  likeFilled: [f(HEART)],
  bookmark: [p(BOOKMARK)],
  bookmarkFilled: [f(BOOKMARK)],
  share: [
    p('M12 15.4V4.2'),
    p('M7.4 8.4 12 3.8l4.6 4.6'),
    p('M4.6 13.6v5.6A1.8 1.8 0 0 0 6.4 21h11.2a1.8 1.8 0 0 0 1.8-1.8v-5.6'),
  ],
  views: [l(5.6, 20.4, 5.6, 13.6), l(12, 20.4, 12, 4.6), l(18.4, 20.4, 18.4, 9.8)],
  tune: [
    l(4, 7, 6.8, 7),
    l(11.2, 7, 20, 7),
    c(9, 7, 2.2),
    l(4, 12, 12.8, 12),
    l(17.2, 12, 20, 12),
    c(15, 12, 2.2),
    l(4, 17, 5.8, 17),
    l(10.2, 17, 20, 17),
    c(8, 17, 2.2),
  ],
  add: [l(12, 5, 12, 19), l(5, 12, 19, 12)],
  close: [l(6, 6, 18, 18), l(18, 6, 6, 18)],
  back: [l(20.4, 12, 4.6, 12), p('M10.6 5.8 4.4 12l6.2 6.2')],
  verified: [
    fe(
      'M12 2.8 L14.04 4.37 L16.6 4.03 L17.59 6.41 L19.97 7.4 L19.63 9.96 L21.2 12 L19.63 14.04 L19.97 16.6 L17.59 17.59 L16.6 19.97 L14.04 19.63 L12 21.2 L9.96 19.63 L7.4 19.97 L6.41 17.59 L4.03 16.6 L4.37 14.04 L2.8 12 L4.37 9.96 L4.03 7.4 L6.41 6.41 L7.4 4.03 L9.96 4.37 Z ' +
        'M10.9 15.9 7.7 12.7l1.5-1.5 1.7 1.7 4-4 1.5 1.5Z',
    ),
  ],
  trending: [p('M3.8 17.2 8.8 12l3.8 3 6.2-7.2'), p('M14.6 7.6h4.4V12')],
  sparkles: [
    p('M10.8 3.4l1.7 4.9 4.9 1.7-4.9 1.7-1.7 4.9-1.7-4.9L4.2 10l4.9-1.7Z'),
    p('M18.6 15.4l.9 2.5 2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9Z'),
  ],
  clock: [c(12, 12, 8.4), p('M12 7.4V12l3.4 2')],
  edit: [
    p('M4.4 20.2h3.9L19.7 8.8a2.15 2.15 0 0 0-3-3L5.3 17.2Z'),
    p('M14.6 7l3 3'),
    l(4, 21.2, 20, 21.2),
  ],
  check: [p('M4.6 12.8 9.6 17.8 19.4 6.4')],
  send: [p('M21 3.4 10.4 13.8'), p('M21 3.4l-6.6 17.2-3.9-7.4L3.2 9.6Z')],
  personAdd: [
    c(10.4, 8.2, 3.5),
    p('M3.8 20.4c.8-3.4 3.3-5.1 6.6-5.1 1.2 0 2.3.2 3.2.7'),
    l(18.6, 15.4, 18.6, 20.6),
    l(16, 18, 21.2, 18),
  ],
  mention: [
    c(12, 12, 3.6),
    p('M15.6 8.6v5.2a2.9 2.9 0 0 0 5.8 0V12a9.4 9.4 0 1 0-3.7 7.4'),
  ],
  tag: [
    l(9.4, 4, 7.6, 20),
    l(16.4, 4, 14.6, 20),
    l(4.4, 9.2, 20, 9.2),
    l(4, 14.8, 19.6, 14.8),
  ],
  refresh: [p('M20 12a8 8 0 1 1-2.3-5.6'), p('M20.2 3.8v4.6h-4.6')],
  minus: [l(5, 12, 19, 12)],
  reset: [p('M4 12a8 8 0 1 0 2.3-5.6'), p('M3.8 3.8v4.6h4.6')],
  database: [
    p('M12 3.6c4.4 0 8 1.2 8 2.7s-3.6 2.7-8 2.7-8-1.2-8-2.7 3.6-2.7 8-2.7Z'),
    p('M4 6.3v11.4c0 1.5 3.6 2.7 8 2.7s8-1.2 8-2.7V6.3'),
    p('M4 12c0 1.5 3.6 2.7 8 2.7s8-1.2 8-2.7'),
  ],
  layers: [
    p('M12 3.8 21 8.6l-9 4.8-9-4.8Z'),
    p('M4.2 12.8 12 17l7.8-4.2'),
    p('M4.2 16.6 12 20.8l7.8-4.2'),
  ],
  article: [
    p('M7 3.6h7.4L19 8.2v11a1.6 1.6 0 0 1-1.6 1.6H7A1.6 1.6 0 0 1 5.4 19.2V5.2A1.6 1.6 0 0 1 7 3.6Z'),
    p('M14.2 3.8v4.6h4.6'),
    l(8.6, 12.4, 15.4, 12.4),
    l(8.6, 16.2, 13.4, 16.2),
  ],
  quote: [
    f('M9.6 6.4C6.6 7.4 4.8 9.8 4.8 13v4.6h5.6V12H7.2c.2-1.6 1.1-2.7 2.9-3.4Z'),
    f('M19 6.4c-3 1-4.8 3.4-4.8 6.6v4.6h5.6V12h-3.2c.2-1.6 1.1-2.7 2.9-3.4Z'),
  ],
  list: [
    cf(5.2, 6.4, 1.3),
    cf(5.2, 12, 1.3),
    cf(5.2, 17.6, 1.3),
    l(9.4, 6.4, 20, 6.4),
    l(9.4, 12, 20, 12),
    l(9.4, 17.6, 20, 17.6),
  ],
  code: [p('M8.6 7 4 12l4.6 5'), p('M15.4 7 20 12l-4.6 5'), l(13.4, 4.6, 10.6, 19.4)],
  heading: [l(6.4, 5, 6.4, 19), l(17.6, 5, 17.6, 19), l(6.4, 12, 17.6, 12)],
  divider: [l(4, 12, 20, 12), cf(12, 6.4, 1.2), cf(12, 17.6, 1.2)],
  bold: [
    p('M7.4 4.6h5.6a3.8 3.8 0 0 1 0 7.6H7.4Z'),
    p('M7.4 12.2h6.4a3.8 3.8 0 0 1 0 7.6H7.4Z'),
    l(7.4, 4.6, 7.4, 19.8),
  ],
  italic: [l(15.4, 4.8, 8.6, 19.2), l(9.8, 4.8, 16.4, 4.8), l(7.6, 19.2, 14.2, 19.2)],
  link: [
    p('M10.2 13.8a4.2 4.2 0 0 0 6 0l3-3a4.24 4.24 0 1 0-6-6l-1.6 1.6'),
    p('M13.8 10.2a4.2 4.2 0 0 0-6 0l-3 3a4.24 4.24 0 1 0 6 6l1.6-1.6'),
  ],
  orderedList: [
    p('M5.6 4.8 7 4v4.6'),
    p('M4.6 13.4c.4-1 1.2-1.5 2.2-1.5 1.1 0 1.9.7 1.9 1.7 0 1.4-1.8 2-4.1 3.8h4.3'),
    l(11.6, 6.4, 20, 6.4),
    l(11.6, 14.8, 20, 14.8),
    l(11.6, 19.6, 17, 19.6),
  ],
  book: [
    p('M12 6.4C10.2 4.9 7.4 4.4 4.4 4.8v14.4c3-.4 5.8.1 7.6 1.6 1.8-1.5 4.6-2 7.6-1.6V4.8c-3-.4-5.8.1-7.6 1.6Z'),
    l(12, 6.4, 12, 20.8),
  ],
  editNote: [
    p('M13.8 4.2H7A1.8 1.8 0 0 0 5.2 6v12A1.8 1.8 0 0 0 7 19.8h6.4'),
    p('M17.8 13.6l2.6 2.6-5.8 5.8H12v-2.6Z'),
    l(8.6, 8.6, 13.4, 8.6),
    l(8.6, 12.4, 11.4, 12.4),
  ],
  save: [
    p('M12 4v10.6'),
    p('M7.6 10.4 12 14.8l4.4-4.4'),
    p('M4.6 16.8v2.4A1.8 1.8 0 0 0 6.4 21h11.2a1.8 1.8 0 0 0 1.8-1.8v-2.4'),
  ],
  menu: [l(4.4, 7, 19.6, 7), l(4.4, 12, 19.6, 12), l(4.4, 17, 19.6, 17)],
  chevronRight: [p('M9.2 5 16.2 12l-7 7')],
  settings: [
    c(12, 12, 3.2),
    l(18.2, 12, 20.6, 12),
    l(16.38, 16.38, 18.08, 18.08),
    l(12, 18.2, 12, 20.6),
    l(7.62, 16.38, 5.92, 18.08),
    l(5.8, 12, 3.4, 12),
    l(7.62, 7.62, 5.92, 5.92),
    l(12, 5.8, 12, 3.4),
    l(16.38, 7.62, 18.08, 5.92),
  ],
  sidebarOpen: [r(3.6, 5, 16.8, 14, 2.4), l(9.4, 5, 9.4, 19), p('M12.6 9.6 15 12l-2.4 2.4')],
  sidebarClose: [
    r(3.6, 5, 16.8, 14, 2.4),
    { type: 'rect', x: 3.6, y: 5, width: 5.8, height: 14, rx: 2.4, filled: true },
    p('M15.4 9.6 13 12l2.4 2.4'),
  ],
  more: [cf(5.4, 12, 1.5), cf(12, 12, 1.5), cf(18.6, 12, 1.5)],
  play: [f('M8 5.4v13.2c0 .9 1 1.5 1.8 1L20 13a1.2 1.2 0 0 0 0-2L9.8 4.4C9 3.9 8 4.5 8 5.4Z')],
  video: [r(3.4, 5.6, 17.2, 12.8, 2.6), f('M10.2 9.4v5.2c0 .7.8 1.2 1.4.8l4-2.6c.5-.4.5-1.2 0-1.6l-4-2.6c-.6-.4-1.4.1-1.4.8Z')],
  pin: [p(PIN)],
  pinFilled: [f(PIN)],
  trash: [
    l(4.4, 6.6, 19.6, 6.6),
    p('M9.4 6.4V4.8A1.2 1.2 0 0 1 10.6 3.6h2.8a1.2 1.2 0 0 1 1.2 1.2v1.6'),
    p('M6.2 6.6l1 13A1.6 1.6 0 0 0 8.8 21h6.4a1.6 1.6 0 0 0 1.6-1.4l1-13'),
    l(10, 10.6, 10.3, 17),
    l(14, 10.6, 13.7, 17),
  ],
  chevronLeft: [p('M14.8 5 7.8 12l7 7')],
  shield: [
    p('M12 3.6 19 6v5.4c0 4.6-3 7.7-7 9.2-4-1.5-7-4.6-7-9.2V6Z'),
    p('M9.2 11.8l2 2 3.8-4'),
  ],
  lock: [
    r(5.4, 10.6, 13.2, 9.8, 2.2),
    p('M8.4 10.6V8a3.6 3.6 0 0 1 7.2 0v2.6'),
    cf(12, 15.4, 1.5),
  ],
  display: [
    c(12, 12, 3.8),
    l(12, 3.4, 12, 5.6),
    l(12, 18.4, 12, 20.6),
    l(3.4, 12, 5.6, 12),
    l(18.4, 12, 20.6, 12),
    l(5.9, 5.9, 7.5, 7.5),
    l(16.5, 16.5, 18.1, 18.1),
    l(18.1, 5.9, 16.5, 7.5),
    l(7.5, 16.5, 5.9, 18.1),
  ],
  language: [
    c(12, 12, 8.6),
    p('M3.4 12h17.2'),
    p('M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.3-3.6-8.6s1.2-6.2 3.6-8.6Z'),
  ],
  info: [c(12, 12, 8.6), l(12, 11, 12, 16.4), cf(12, 7.8, 1.3)],
  mute: [
    p('M4.4 9.6v4.8h3.4L13 19V5L7.8 9.6Z'),
    l(16.4, 9.8, 20.6, 14.2),
    l(20.6, 9.8, 16.4, 14.2),
  ],
  block: [c(12, 12, 8.6), l(6, 6, 18, 18)],
  logout: [
    p('M14.6 4.6H7A1.8 1.8 0 0 0 5.2 6.4v11.2A1.8 1.8 0 0 0 7 19.4h7.6'),
    p('M10.4 12h10'),
    p('M16.6 8.2 20.4 12l-3.8 3.8'),
  ],
  image: [
    r(3.6, 5, 16.8, 14, 2.4),
    cf(9, 10, 1.5),
    p('M4.8 17.6 10 12.8l3.2 2.9 2.6-2.3 3.4 3.1'),
  ],
  camera: [
    p('M4 8.2A1.8 1.8 0 0 1 5.8 6.4h1.7l1.6-2.2h5.8l1.6 2.2h1.7A1.8 1.8 0 0 1 20 8.2v9.4a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 17.6Z'),
    c(12, 13, 3.4),
  ],
  poll: [
    l(4.6, 20.4, 19.4, 20.4),
    l(7.2, 20.4, 7.2, 13.4),
    l(12, 20.4, 12, 6.4),
    l(16.8, 20.4, 16.8, 10.2),
  ],
  // Fan club: a heart held inside a ring (members-only circle).
  fanClub: [
    c(12, 12, 8.8),
    f('M12 16.6c-2.9-1.9-4.4-3.5-4.4-5.4 0-1.5 1.1-2.6 2.5-2.6.8 0 1.5.4 1.9 1 .4-.6 1.1-1 1.9-1 1.4 0 2.5 1.1 2.5 2.6 0 1.9-1.5 3.5-4.4 5.4Z'),
  ],
  // Profile switch: two opposing arrows.
  switchProfile: [
    p('M4.6 8.2h12.6'),
    p('M14.4 4.8 17.8 8.2l-3.4 3.4'),
    p('M19.4 15.8H6.8'),
    p('M9.6 12.4l-3.4 3.4 3.4 3.4'),
  ],
  // Creator insights: axis with three rising bars.
  insights: [
    l(4.2, 4.2, 4.2, 19.8),
    l(4.2, 19.8, 20.4, 19.8),
    l(8.6, 19.8, 8.6, 14.6),
    l(13.2, 19.8, 13.2, 10.2),
    l(17.8, 19.8, 17.8, 6.4),
  ],
  insightsFilled: [
    { type: 'rect', x: 6.9, y: 13.8, width: 3.4, height: 6.6, rx: 1, filled: true },
    { type: 'rect', x: 11.5, y: 9.4, width: 3.4, height: 11, rx: 1, filled: true },
    { type: 'rect', x: 16.1, y: 5.4, width: 3.4, height: 15, rx: 1, filled: true },
  ],
  // Report flag: pole with a waving pennant.
  flag: [
    l(5.6, 3.8, 5.6, 20.6),
    p('M5.6 4.6h11.8l-2.6 3.6 2.6 3.6H5.6'),
  ],
  // Direct messages: an envelope, flap line meeting at the center.
  mail: [r(3.4, 5.6, 17.2, 12.8, 2.2), p('M4.2 7.2 12 13l7.8-5.8')],
  mailFilled: [
    fe(
      'M5.6 5.6h12.8A2.2 2.2 0 0 1 20.6 7.8v8.4a2.2 2.2 0 0 1-2.2 2.2H5.6a2.2 2.2 0 0 1-2.2-2.2V7.8A2.2 2.2 0 0 1 5.6 5.6Z ' +
        'M12 13.4 4.6 7.4h14.8Z'
    ),
  ],
  // Bookmark folder: a tabbed folder outline.
  folder: [
    p('M3.6 7.4A1.8 1.8 0 0 1 5.4 5.6h3.8l2 2.4h7.4a1.8 1.8 0 0 1 1.8 1.8v6.8a1.8 1.8 0 0 1-1.8 1.8H5.4a1.8 1.8 0 0 1-1.8-1.8Z'),
  ],
  users: [
    c(9.2, 8.6, 3.4),
    p('M3.6 19.6c.7-3.1 2.9-4.8 5.6-4.8s4.9 1.7 5.6 4.8'),
    p('M15.8 5.6a3.4 3.4 0 0 1 0 6.2'),
    p('M17.4 15c1.6.6 2.7 2 3.1 4.2'),
  ],
  // LibePedia: a bound encyclopedia volume with a spine and text lines.
  libepedia: [
    p('M7.2 3.8h10.2A1.8 1.8 0 0 1 19.2 5.6v14.6H7.2A1.8 1.8 0 0 1 5.4 18.4V5.6A1.8 1.8 0 0 1 7.2 3.8Z'),
    l(9.4, 3.8, 9.4, 20.2),
    l(12.4, 8.2, 16.4, 8.2),
    l(12.4, 11.6, 16.4, 11.6),
    l(12.4, 15, 15, 15),
  ],
};
