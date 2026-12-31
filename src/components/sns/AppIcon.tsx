import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { loadAsync } from 'expo-font';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

// SymbolView loads the Material Symbols font per instance on web/Android.
// Icons that mount later (e.g. inside a dropdown menu) could briefly render
// as tofu boxes while Safari re-registers the font, so load it once up front.
if (Platform.OS !== 'ios') {
  void loadAsync({ MaterialSymbols_400Regular }).catch(() => {
    // SymbolView retries per instance; a preload failure is not fatal.
  });
}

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
  | 'logout';

const ICON_MAP: Record<AppIconName, SymbolViewProps['name']> = {
  home: { ios: 'house', android: 'home', web: 'home' },
  homeFilled: { ios: 'house.fill', android: 'home', web: 'home' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  notifications: { ios: 'bell', android: 'notifications', web: 'notifications' },
  notificationsFilled: { ios: 'bell.fill', android: 'notifications', web: 'notifications' },
  person: { ios: 'person', android: 'person', web: 'person' },
  personFilled: { ios: 'person.fill', android: 'person', web: 'person' },
  reply: { ios: 'bubble.left', android: 'chat_bubble_outline', web: 'chat_bubble_outline' },
  repost: { ios: 'arrow.2.squarepath', android: 'repeat', web: 'repeat' },
  like: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
  likeFilled: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  bookmark: { ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' },
  bookmarkFilled: { ios: 'bookmark.fill', android: 'bookmark', web: 'bookmark' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  views: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
  tune: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  back: { ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' },
  verified: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
  trending: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  edit: { ios: 'square.and.pencil', android: 'edit', web: 'edit' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  send: { ios: 'paperplane.fill', android: 'send', web: 'send' },
  personAdd: { ios: 'person.badge.plus', android: 'person_add', web: 'person_add' },
  mention: { ios: 'at', android: 'alternate_email', web: 'alternate_email' },
  tag: { ios: 'number', android: 'tag', web: 'tag' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  minus: { ios: 'minus', android: 'remove', web: 'remove' },
  reset: { ios: 'arrow.counterclockwise', android: 'restart_alt', web: 'restart_alt' },
  database: { ios: 'externaldrive', android: 'storage', web: 'storage' },
  layers: { ios: 'square.stack.3d.up', android: 'layers', web: 'layers' },
  article: { ios: 'doc.text', android: 'article', web: 'article' },
  quote: { ios: 'text.quote', android: 'format_quote', web: 'format_quote' },
  list: { ios: 'list.bullet', android: 'format_list_bulleted', web: 'format_list_bulleted' },
  code: { ios: 'chevron.left.forwardslash.chevron.right', android: 'code', web: 'code' },
  heading: { ios: 'textformat.size', android: 'title', web: 'title' },
  divider: { ios: 'minus', android: 'horizontal_rule', web: 'horizontal_rule' },
  bold: { ios: 'bold', android: 'format_bold', web: 'format_bold' },
  italic: { ios: 'italic', android: 'format_italic', web: 'format_italic' },
  link: { ios: 'link', android: 'link', web: 'link' },
  orderedList: { ios: 'list.number', android: 'format_list_numbered', web: 'format_list_numbered' },
  book: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  editNote: { ios: 'doc.badge.plus', android: 'edit_note', web: 'edit_note' },
  save: { ios: 'square.and.arrow.down', android: 'save', web: 'save' },
  menu: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  sidebarOpen: { ios: 'sidebar.left', android: 'left_panel_open', web: 'left_panel_open' },
  sidebarClose: { ios: 'sidebar.leading', android: 'left_panel_close', web: 'left_panel_close' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  video: { ios: 'play.rectangle', android: 'smart_display', web: 'smart_display' },
  pin: { ios: 'pin', android: 'push_pin', web: 'push_pin' },
  pinFilled: { ios: 'pin.fill', android: 'push_pin', web: 'push_pin' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  shield: { ios: 'shield', android: 'shield', web: 'shield' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  display: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' },
  language: { ios: 'globe', android: 'language', web: 'language' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  mute: { ios: 'speaker.slash', android: 'volume_off', web: 'volume_off' },
  block: { ios: 'nosign', android: 'block', web: 'block' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
};

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<ViewStyle>;
}

export function AppIcon({ name, size = 20, color, style }: AppIconProps) {
  return <SymbolView name={ICON_MAP[name]} size={size} tintColor={color} style={style} />;
}
