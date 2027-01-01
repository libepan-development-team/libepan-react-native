import { NativeTabs } from 'expo-router/native-tabs';

import { useAppSettings } from '@/context/AppSettingsContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { resolveProfileMode } from '@/utils/profileMode';

/** HIG tab-bar label size; smaller than the caption text style on purpose. */
const TAB_LABEL_SIZE = 10;

/**
 * Native tab bar, Apple HIG style: a translucent material (blurred on iOS,
 * hairline shadow separator) over scrolling content, with the selected tab
 * called out by the monochrome accent plus a heavier label weight — never by
 * color alone, since the filled SF Symbol / Android indicator carry it too.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { currentUser } = useFeed();
  const { profileMode } = useAppSettings();
  // Persisted mode covers the brief load before currentUser arrives.
  const isCreator =
    (currentUser ? resolveProfileMode(currentUser) : profileMode) === 'creator';

  return (
    <NativeTabs
      backgroundColor={theme.headerBg}
      blurEffect="systemChromeMaterial"
      shadowColor={theme.border}
      disableTransparentOnScrollEdge
      tintColor={theme.accent}
      indicatorColor={theme.accentSoft}
      rippleColor={theme.accentSoft}
      badgeBackgroundColor={theme.accent}
      iconColor={{ default: theme.textSecondary, selected: theme.accent }}
      labelStyle={{
        default: {
          color: theme.textSecondary,
          fontSize: TAB_LABEL_SIZE,
          fontWeight: '500',
        },
        selected: {
          color: theme.accent,
          fontSize: TAB_LABEL_SIZE,
          fontWeight: '600',
        },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('nav.home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'house', selected: 'house.fill' }}
          md="home"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Label>{t('nav.search')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'magnifyingglass', selected: 'magnifyingglass' }}
          md="search"
        />
      </NativeTabs.Trigger>

      {/* Creator Hub: only in creator mode (hidden removes it from the bar). */}
      <NativeTabs.Trigger name="creator" hidden={!isCreator}>
        <NativeTabs.Trigger.Label>{t('nav.creator')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }}
          md="bar_chart"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>{t('nav.profile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person', selected: 'person.fill' }}
          md="person"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
