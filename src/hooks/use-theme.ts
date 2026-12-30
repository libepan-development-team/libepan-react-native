import { Colors } from '@/constants/theme';
import { useResolvedColorScheme } from '@/context/AppSettingsContext';

export function useTheme() {
  const scheme = useResolvedColorScheme();
  return Colors[scheme];
}
