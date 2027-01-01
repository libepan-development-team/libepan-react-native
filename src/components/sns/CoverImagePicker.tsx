import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { CoverBackground } from '@/components/sns/CoverBackground';
import { useTranslation } from '@/i18n';
import { validateCoverImageAsset } from '@/utils/coverImage';

interface CoverImagePickerProps {
  coverColors: [string, string];
  coverImageUrl: string | null;
  onChange: (uri: string | null) => void;
  height?: number;
}

/**
 * Optional cover image band shared by the article editor and fan club
 * creation. Tap to pick an image (3:1 crop, like the profile banner);
 * with no image the legacy color gradient shows through. Change and
 * remove actions sit on the band once an image is set.
 */
export function CoverImagePicker({
  coverColors,
  coverImageUrl,
  onChange,
  height = 196,
}: CoverImagePickerProps) {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);

  const pickImage = async () => {
    setError(null);
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError(t('profileEdit.photoPermissionDenied'));
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [3, 1],
        quality: 0.85,
      });
      if (result.canceled || result.assets.length === 0) return;
      const asset = result.assets[0];
      const validationError = validateCoverImageAsset(asset);
      if (validationError === 'invalid') {
        setError(t('cover.imageInvalid'));
        return;
      }
      if (validationError === 'tooLarge') {
        setError(t('cover.imageTooLarge'));
        return;
      }
      onChange(asset.uri);
    } catch {
      setError(t('profileEdit.photoPickFailed'));
    }
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={coverImageUrl ? t('cover.changeImage') : t('cover.addImage')}
        onPress={() => void pickImage()}
        style={[styles.coverBand, { height }]}>
        <CoverBackground coverColors={coverColors} coverImageUrl={coverImageUrl} dimmed />
        {!coverImageUrl && (
          <View style={styles.coverCenter}>
            <AppIcon name="image" size={34} color="rgba(255,255,255,0.92)" />
            <Text style={styles.coverTitle}>{t('cover.addImage')}</Text>
            <Text style={styles.coverNote}>{t('cover.addImageNote')}</Text>
          </View>
        )}
        {coverImageUrl && (
          <View style={styles.actionRow}>
            <View style={styles.actionPill}>
              <AppIcon name="camera" size={14} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('cover.changeImage')}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('cover.removeImage')}
              hitSlop={8}
              onPress={(event) => {
                event.stopPropagation();
                setError(null);
                onChange(null);
              }}
              style={styles.actionPill}>
              <AppIcon name="trash" size={14} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('cover.removeImage')}</Text>
            </Pressable>
          </View>
        )}
      </Pressable>
      {error && (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  coverBand: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverCenter: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 24,
  },
  coverTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  coverNote: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    textAlign: 'center',
  },
  actionRow: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    gap: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  errorText: {
    color: '#E0245E',
    fontSize: 13,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
});
