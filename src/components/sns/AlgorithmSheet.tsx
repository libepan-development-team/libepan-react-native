import { BottomSheet, BottomSheetScrollView } from '@expo/ui/community/bottom-sheet';
import { Slider } from '@expo/ui/community/slider';
import { useEffect, useRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { RANKING_PRESET_LIST } from '@/services/algorithm';
import type { AlgorithmWeights } from '@/types/sns';

import { AppIcon } from './AppIcon';
import { NativeSwitch } from './NativeSwitch';

interface WeightControlSpec {
  key: keyof AlgorithmWeights;
  label: string;
  hint: string;
  step: number;
  min: number;
  max: number;
  format: (v: number) => string;
}

const WEIGHT_CONTROLS: WeightControlSpec[] = [
  {
    key: 'engagement',
    label: 'エンゲージメント',
    hint: '返信・リポスト・保存・いいねの重み',
    step: 0.1,
    min: 0,
    max: 3.5,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'recency',
    label: '新しさ（Recency）',
    hint: '投稿直後のスコア加算',
    step: 0.1,
    min: 0,
    max: 4.5,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'halfLifeHours',
    label: '時間減衰の半減期',
    hint: 'スコアが半減するまでの時間',
    step: 1,
    min: 2,
    max: 36,
    format: (v) => `${Math.round(v)}h`,
  },
  {
    key: 'affinity',
    label: '親密度（Affinity）',
    hint: 'フォロー関係・過去の反応履歴',
    step: 0.1,
    min: 0,
    max: 2.5,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'topicMatch',
    label: '興味タグ一致',
    hint: 'ユーザーの関心トピックとの一致度',
    step: 0.1,
    min: 0,
    max: 2.8,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'diversityPenalty',
    label: '著者ダイバーシティ係数',
    hint: '小さいほど同じ著者の連続表示を抑制',
    step: 0.05,
    min: 0.3,
    max: 1.0,
    format: (v) => `×${v.toFixed(2)}`,
  },
];

export interface AlgorithmSheetProps {
  visible: boolean;
  onClose: () => void;
}

function AlgorithmSheetContent({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  const {
    dataSourceMode,
    presetId,
    selectPreset,
    weights,
    updateWeight,
    resetWeights,
    showAlgorithmDebug,
    setShowAlgorithmDebug,
  } = useFeed();

  const ScrollComponent = Platform.OS === 'web' ? ScrollView : BottomSheetScrollView;

  return (
    <View style={[styles.contentRoot, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.headerTitleRow}>
          <AppIcon name="tune" size={20} color={theme.accent} />
          <Text style={[styles.title, { color: theme.text }]}>タイムライン調整</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={resetWeights} hitSlop={8} style={styles.resetBtn}>
            <AppIcon name="reset" size={16} color={theme.textSecondary} />
            <Text style={[styles.resetText, { color: theme.textSecondary }]}>リセット</Text>
          </Pressable>
          <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="閉じる">
            <AppIcon name="close" size={22} color={theme.text} />
          </Pressable>
        </View>
      </View>

      <ScrollComponent
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled>
        <View
          style={[
            styles.statusCard,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <AppIcon name="database" size={16} color={theme.accent} />
          <Text style={[styles.statusText, { color: theme.textSecondary }]}>
            データソース:{' '}
            <Text style={{ color: theme.text, fontWeight: '700' }}>
              {dataSourceMode === 'supabase' ? 'Supabase' : 'Mock（ローカル）'}
            </Text>
            {' '}— 後で `.env` から切替可能
          </Text>
        </View>

        <View
          style={[
            styles.toggleRow,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <View style={styles.toggleTextCol}>
            <Text style={[styles.toggleTitle, { color: theme.text }]}>
              スコア内訳を投稿に表示
            </Text>
            <Text style={[styles.toggleHint, { color: theme.textSecondary }]}>
              順位理由チップと各要素の寄与度を可視化します
            </Text>
          </View>
          <NativeSwitch value={showAlgorithmDebug} onValueChange={setShowAlgorithmDebug} />
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>ランキングプリセット</Text>
        <View style={styles.presetGrid}>
          {RANKING_PRESET_LIST.map((preset) => {
            const active = presetId === preset.id;
            return (
              <Pressable
                key={preset.id}
                onPress={() => selectPreset(preset.id)}
                style={[
                  styles.presetCard,
                  {
                    backgroundColor: active ? theme.accentSoft : theme.backgroundElement,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}>
                <View style={styles.presetHeader}>
                  <Text
                    style={[
                      styles.presetLabel,
                      { color: active ? theme.accent : theme.text },
                    ]}>
                    {preset.label}
                  </Text>
                  {active && <AppIcon name="check" size={15} color={theme.accent} />}
                </View>
                <Text style={[styles.presetDesc, { color: theme.textSecondary }]}>
                  {preset.description}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>重みパラメータ調整</Text>
        <View
          style={[
            styles.controlsBox,
            { borderColor: theme.border, backgroundColor: theme.background },
          ]}>
          {WEIGHT_CONTROLS.map((ctrl, idx) => {
            const value = weights[ctrl.key];
            return (
              <View
                key={ctrl.key}
                style={[
                  styles.controlRow,
                  idx < WEIGHT_CONTROLS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.border,
                  },
                ]}>
                <View style={styles.controlTopRow}>
                  <View style={styles.controlLabelCol}>
                    <Text style={[styles.controlLabel, { color: theme.text }]}>{ctrl.label}</Text>
                    <Text style={[styles.controlHint, { color: theme.textSecondary }]}>
                      {ctrl.hint}
                    </Text>
                  </View>
                  <Text style={[styles.stepValue, { color: theme.accent }]}>
                    {ctrl.format(value)}
                  </Text>
                </View>
                <Slider
                  value={value}
                  minimumValue={ctrl.min}
                  maximumValue={ctrl.max}
                  step={ctrl.step}
                  minimumTrackTintColor={theme.accent}
                  maximumTrackTintColor={theme.borderStrong}
                  thumbTintColor={theme.accent}
                  onValueChange={(nextValue) =>
                    updateWeight(
                      ctrl.key,
                      Number(
                        Math.max(ctrl.min, Math.min(ctrl.max, nextValue)).toFixed(2)
                      )
                    )
                  }
                />
              </View>
            );
          })}
        </View>
      </ScrollComponent>
    </View>
  );
}

/**
 * Uses true native @expo/ui BottomSheet (SwiftUI on iOS / Jetpack Compose ModalBottomSheet on Android)
 * and native Sliders/Switch on mobile, with a centered dialog Modal on web.
 */
export function AlgorithmSheet({ visible, onClose }: AlgorithmSheetProps) {
  const theme = useTheme();
  const sheetRef = useRef<BottomSheet>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (visible) {
      sheetRef.current?.snapToIndex(0);
    } else {
      sheetRef.current?.close();
    }
  }, [visible]);

  if (Platform.OS === 'web') {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={[styles.backdrop, { backgroundColor: theme.overlay }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View
            style={[
              styles.webSheet,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}>
            <View style={[styles.handleBar, { backgroundColor: theme.borderStrong }]} />
            <AlgorithmSheetContent onClose={onClose} />
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <BottomSheet
      ref={sheetRef}
      index={visible ? 0 : -1}
      snapPoints={['88%']}
      enablePanDownToClose
      onClose={onClose}>
      <AlgorithmSheetContent onClose={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  webSheet: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '86%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  contentRoot: {
    flex: 1,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resetText: {
    fontSize: 13,
    fontWeight: '600',
  },
  body: {
    padding: 16,
    gap: 14,
    paddingBottom: 38,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusText: {
    fontSize: 12,
    flex: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  toggleTextCol: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  toggleHint: {
    fontSize: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  presetCard: {
    width: '48%',
    flexGrow: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  presetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  presetLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  presetDesc: {
    fontSize: 11,
    lineHeight: 16,
  },
  controlsBox: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  controlRow: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 6,
  },
  controlTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  controlLabelCol: {
    flex: 1,
    gap: 2,
  },
  controlLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  controlHint: {
    fontSize: 11,
  },
  stepValue: {
    minWidth: 46,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
