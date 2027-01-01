import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

interface CoverBackgroundProps {
  coverColors: [string, string];
  coverImageUrl?: string | null;
  /** Darken the image so white text on top stays readable. */
  dimmed?: boolean;
}

/**
 * Absolute-fill cover backdrop shared by articles and fan clubs.
 * Shows the uploaded image when present and falls back to the legacy
 * color gradient when there is none or the image fails to load, so
 * existing content without an image renders exactly as before.
 */
export function CoverBackground({ coverColors, coverImageUrl, dimmed }: CoverBackgroundProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (coverImageUrl && failedUrl !== coverImageUrl) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={{ uri: coverImageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          onError={() => setFailedUrl(coverImageUrl)}
        />
        {dimmed && <View style={[StyleSheet.absoluteFill, styles.dim]} />}
      </View>
    );
  }

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: coverColors[0] }]}
      pointerEvents="none">
      <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  coverGlow: {
    position: 'absolute',
    right: -60,
    top: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    opacity: 0.42,
  },
  dim: {
    backgroundColor: 'rgba(0,0,0,0.38)',
  },
});
