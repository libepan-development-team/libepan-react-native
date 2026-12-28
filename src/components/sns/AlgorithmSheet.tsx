import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { RANKING_PRESET_LIST } from '@/services/algorithm';
import type { AlgorithmWeights } from '@/types/sns';

import { AppIcon } from './AppIcon';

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
    step: 0.25,
    min: 0,
    max: 3.5,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'recency',
    label: '新しさ（Recency）',
    hint: '投稿直後のスコア加算',
    step: 0.25,
    min: 0,
    max: 4.5,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'halfLifeHours',
    label: '時間減衰の半減期',
    hint: 'スコアが半減するまでの時間',
    step: 2,
    min: 2,
    max: 36,
    format: (v) => `${v}h`,
  },
  {
    key: 'affinity',
    label: '親密度（Affinity）',
    hint: 'フォロー関係・過去の反応履歴',
    step: 0.2,
    min: 0,
    max: 2.5,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'topicMatch',
    label: '興味タグ一致',
    hint: 'ユーザーの関心トピックとの一致度',
    step: 0.2,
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

export function AlgorithmSheet({ visible, onClose }: AlgorithmSheetProps) {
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

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.background, borderColor: theme.border },
          ]}>
          <View style={[styles.handleBar, { backgroundColor: theme.borderStrong }]} />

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
              <Pressable onPress={onClose} hitSlop={8}>
                <AppIcon name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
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
              <Switch
                value={showAlgorithmDebug}
                onValueChange={setShowAlgorithmDebug}
                trackColor={{ false: theme.borderStrong, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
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

            <Text style={[styles.sectionTitle, { color: theme.text }]}>重みパラメータ微調整</Text>
            <View
              style={[
                styles.controlsBox,
                { borderColor: theme.border, backgroundColor: theme.background },
              ]}>
              {WEIGHT_CONTROLS.map((ctrl, idx) => {
                const value = weights[ctrl.key];
                const canDec = value > ctrl.min + 1e-6;
                const canInc = value < ctrl.max - 1e-6;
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
                    <View style={styles.controlLabelCol}>
                      <Text style={[styles.controlLabel, { color: theme.text }]}>{ctrl.label}</Text>
                      <Text style={[styles.controlHint, { color: theme.textSecondary }]}>
                        {ctrl.hint}
                      </Text>
                    </View>
                    <View style={styles.stepper}>
                      <Pressable
                        disabled={!canDec}
                        onPress={() =>
                          updateWeight(
                            ctrl.key,
                            Number(Math.max(ctrl.min, value - ctrl.step).toFixed(2))
                          )
                        }
                        style={[
                          styles.stepBtn,
                          {
                            backgroundColor: theme.backgroundElement,
                            opacity: canDec ? 1 : 0.35,
                          },
                        ]}>
                        <AppIcon name="minus" size={16} color={theme.text} />
                      </Pressable>
                      <Text style={[styles.stepValue, { color: theme.text }]}>
                        {ctrl.format(value)}
                      </Text>
                      <Pressable
                        disabled={!canInc}
                        onPress={() =>
                          updateWeight(
                            ctrl.key,
                            Number(Math.min(ctrl.max, value + ctrl.step).toFixed(2))
                          )
                        }
                        style={[
                          styles.stepBtn,
                          {
                            backgroundColor: theme.backgroundElement,
                            opacity: canInc ? 1 : 0.35,
                          },
                        ]}>
                        <AppIcon name="add" size={16} color={theme.text} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '86%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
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
    paddingBottom: 32,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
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
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 46,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
