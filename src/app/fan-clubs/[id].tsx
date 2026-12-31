import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import {
  FAN_CLUB_CATEGORY_KEYS,
  FanClubCover,
  FanClubIcon,
} from '@/components/sns/FanClubCard';
import { FanClubPostCard } from '@/components/sns/FanClubPostCard';
import { Radius } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { FanClubPostKind } from '@/types/sns';
import { formatCount } from '@/utils/format';

type FeedFilter = 'all' | 'video' | 'article' | 'image';

const KIND_OPTIONS: { kind: FanClubPostKind; icon: AppIconName; labelKey: 'fanClub.kindText' | 'fanClub.kindImage' | 'fanClub.kindVideo' | 'fanClub.kindArticle' }[] = [
  { kind: 'text', icon: 'editNote', labelKey: 'fanClub.kindText' },
  { kind: 'image', icon: 'image', labelKey: 'fanClub.kindImage' },
  { kind: 'video', icon: 'video', labelKey: 'fanClub.kindVideo' },
  { kind: 'article', icon: 'article', labelKey: 'fanClub.kindArticle' },
];

export default function FanClubDetailScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const params = useLocalSearchParams<{ id: string }>();
  const clubId = typeof params.id === 'string' ? params.id : '';
  const {
    currentUser,
    getFanClubById,
    fanClubPostsByClub,
    toggleFanClubMembership,
    createFanClubPost,
    videos,
    publishedArticles,
  } = useFeed();

  const club = getFanClubById(clubId);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [membershipBusy, setMembershipBusy] = useState(false);

  // Composer state (owner only; members comment instead)
  const [kind, setKind] = useState<FanClubPostKind>('text');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [articleId, setArticleId] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const posts = useMemo(() => fanClubPostsByClub[clubId] ?? [], [clubId, fanClubPostsByClub]);
  const visiblePosts = useMemo(
    () => (filter === 'all' ? posts : posts.filter((p) => p.kind === filter)),
    [filter, posts]
  );

  if (!club) {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={8}
              onPress={() => router.back()}>
              <AppIcon name="back" size={22} color={theme.text} />
            </Pressable>
          </View>
          <EmptyState icon="fanClub" title={t('fanClub.emptySearch')} />
        </SafeAreaView>
      </ColumnShell>
    );
  }

  const membersLabel = t('fanClub.membersCount', { count: club.memberCount }).replace(
    String(club.memberCount),
    formatCount(club.memberCount, locale)
  );

  const handleMembership = async () => {
    if (membershipBusy || club.isOwner) return;
    setMembershipBusy(true);
    try {
      await toggleFanClubMembership(club.id);
    } finally {
      setMembershipBusy(false);
    }
  };

  const pickImage = async () => {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.85,
      });
      if (!result.canceled && result.assets.length > 0) {
        setImageUrl(result.assets[0].uri);
      }
    } catch {
      // Picker unavailable; the post can still use the gradient placeholder.
    }
  };

  const canPost =
    club.isOwner &&
    !posting &&
    (kind === 'text'
      ? content.trim().length > 0
      : kind === 'image'
        ? content.trim().length > 0 || imageUrl !== null
        : kind === 'video'
          ? videoId !== null
          : articleId !== null);

  const handlePost = async () => {
    if (!canPost) return;
    setPosting(true);
    try {
      await createFanClubPost(club.id, {
        kind,
        content: content.trim(),
        imageUrl: kind === 'image' ? (imageUrl ?? undefined) : undefined,
        videoId: kind === 'video' ? (videoId ?? undefined) : undefined,
        articleId: kind === 'article' ? (articleId ?? undefined) : undefined,
      });
      setContent('');
      setImageUrl(null);
      setVideoId(null);
      setArticleId(null);
      setKind('text');
      setFilter('all');
    } finally {
      setPosting(false);
    }
  };

  const filterTabs: { id: FeedFilter; label: string }[] = [
    { id: 'all', label: t('common.all') },
    { id: 'video', label: t('home.videos') },
    { id: 'article', label: t('home.articles') },
    { id: 'image', label: t('fanClub.images') },
  ];

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.coverWrap}>
              <FanClubCover club={club} height={150} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                hitSlop={8}
                onPress={() => router.back()}
                style={({ pressed }) => [
                  styles.backButton,
                  pressed && { opacity: 0.7 },
                ]}>
                <AppIcon name="back" size={20} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={styles.profileBlock}>
              <View style={styles.iconRow}>
                <View style={styles.iconOverlap}>
                  <FanClubIcon club={club} size={72} />
                </View>
                {club.isOwner ? (
                  <View style={[styles.ownerBadge, { backgroundColor: theme.accentSoft }]}>
                    <AppIcon name="fanClub" size={14} color={theme.accent} />
                    <Text style={[styles.ownerBadgeText, { color: theme.accent }]}>
                      {t('fanClub.owner')}
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={club.isMember ? t('fanClub.leave') : t('fanClub.join')}
                    accessibilityState={{ disabled: membershipBusy, selected: club.isMember }}
                    disabled={membershipBusy}
                    onPress={handleMembership}
                    style={({ pressed }) => [
                      styles.joinButton,
                      club.isMember
                        ? { borderColor: theme.borderStrong, borderWidth: 1 }
                        : { backgroundColor: theme.accent },
                      pressed && { opacity: 0.8 },
                    ]}>
                    {membershipBusy ? (
                      <ActivityIndicator
                        size="small"
                        color={club.isMember ? theme.text : '#FFFFFF'}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.joinText,
                          { color: club.isMember ? theme.text : '#FFFFFF' },
                        ]}>
                        {club.isMember ? t('fanClub.leave') : t('fanClub.join')}
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>

              <Text style={[styles.name, { color: theme.text }]}>{club.name}</Text>
              <Text style={[styles.ownerLine, { color: theme.textSecondary }]}>
                {club.owner.displayName} · @{club.owner.handle} ·{' '}
                {t(FAN_CLUB_CATEGORY_KEYS[club.category])}
              </Text>
              {club.description ? (
                <Text style={[styles.description, { color: theme.text }]}>{club.description}</Text>
              ) : null}
              <View style={styles.metaRow}>
                <AppIcon name="users" size={16} color={theme.textSecondary} />
                <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                  {membersLabel}
                </Text>
                <AppIcon name="lock" size={15} color={theme.textSecondary} />
                <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                  {t('fanClub.postCount', { count: club.postCount })}
                </Text>
                {club.isMember && (
                  <>
                    <AppIcon name="check" size={15} color={theme.accent} />
                    <Text style={[styles.metaText, { color: theme.accent }]}>
                      {t('fanClub.joinedBadge')}
                    </Text>
                  </>
                )}
              </View>
            </View>

            {!club.isMember ? (
              <View style={[styles.lockedBlock, { borderTopColor: theme.border }]}>
                <View style={[styles.lockedIcon, { backgroundColor: theme.backgroundElement }]}>
                  <AppIcon name="lock" size={28} color={theme.textSecondary} />
                </View>
                <Text style={[styles.lockedTitle, { color: theme.text }]}>
                  {t('fanClub.lockedTitle')}
                </Text>
                <Text style={[styles.lockedBody, { color: theme.textSecondary }]}>
                  {t('fanClub.lockedBody')}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('fanClub.join')}
                  disabled={membershipBusy}
                  onPress={handleMembership}
                  style={({ pressed }) => [
                    styles.lockedJoinButton,
                    { backgroundColor: theme.accent },
                    pressed && { opacity: 0.8 },
                  ]}>
                  <Text style={styles.joinText}>{t('fanClub.join')}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                {club.isOwner ? (
                <View style={[styles.composer, { borderTopColor: theme.border }]}>
                  <View style={styles.composerRow}>
                    {currentUser && (
                      <Avatar
                        name={currentUser.displayName}
                        color={currentUser.avatarColor}
                        uri={currentUser.avatarUrl}
                        size={38}
                      />
                    )}
                    <TextInput
                      value={content}
                      onChangeText={setContent}
                      placeholder={t('fanClub.composerPlaceholder')}
                      placeholderTextColor={theme.textSecondary}
                      multiline
                      style={[styles.composerInput, { color: theme.text }]}
                    />
                  </View>

                  {kind === 'image' &&
                    (imageUrl ? (
                      <Image
                        source={{ uri: imageUrl }}
                        style={styles.composerImage}
                        contentFit="cover"
                      />
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('fanClub.pickImage')}
                        onPress={pickImage}
                        style={({ pressed }) => [
                          styles.pickArea,
                          { borderColor: theme.borderStrong },
                          pressed && { backgroundColor: theme.backgroundElement },
                        ]}>
                        <AppIcon name="image" size={26} color={theme.accent} />
                        <Text style={[styles.pickText, { color: theme.accent }]}>
                          {t('fanClub.pickImage')}
                        </Text>
                      </Pressable>
                    ))}

                  {kind === 'video' && (
                    <View style={styles.pickList}>
                      <Text style={[styles.pickLabel, { color: theme.textSecondary }]}>
                        {t('fanClub.pickVideo')}
                      </Text>
                      {videos.slice(0, 6).map((video) => {
                        const active = video.id === videoId;
                        return (
                          <Pressable
                            key={video.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() => setVideoId(active ? null : video.id)}
                            style={({ pressed }) => [
                              styles.pickRow,
                              {
                                backgroundColor: active
                                  ? theme.accentSoft
                                  : theme.backgroundElement,
                              },
                              pressed && { opacity: 0.8 },
                            ]}>
                            <AppIcon
                              name="video"
                              size={18}
                              color={active ? theme.accent : theme.textSecondary}
                            />
                            <Text
                              style={[styles.pickRowText, { color: theme.text }]}
                              numberOfLines={1}>
                              {video.title}
                            </Text>
                            {active && <AppIcon name="check" size={16} color={theme.accent} />}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}

                  {kind === 'article' && (
                    <View style={styles.pickList}>
                      <Text style={[styles.pickLabel, { color: theme.textSecondary }]}>
                        {t('fanClub.pickArticle')}
                      </Text>
                      {publishedArticles.slice(0, 6).map((article) => {
                        const active = article.id === articleId;
                        return (
                          <Pressable
                            key={article.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() => setArticleId(active ? null : article.id)}
                            style={({ pressed }) => [
                              styles.pickRow,
                              {
                                backgroundColor: active
                                  ? theme.accentSoft
                                  : theme.backgroundElement,
                              },
                              pressed && { opacity: 0.8 },
                            ]}>
                            <AppIcon
                              name="article"
                              size={18}
                              color={active ? theme.accent : theme.textSecondary}
                            />
                            <Text
                              style={[styles.pickRowText, { color: theme.text }]}
                              numberOfLines={1}>
                              {article.title}
                            </Text>
                            {active && <AppIcon name="check" size={16} color={theme.accent} />}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}

                  <View style={styles.composerFooter}>
                    <View style={styles.kindRow}>
                      {KIND_OPTIONS.map((option) => {
                        const active = option.kind === kind;
                        return (
                          <Pressable
                            key={option.kind}
                            accessibilityRole="button"
                            accessibilityLabel={t(option.labelKey)}
                            accessibilityState={{ selected: active }}
                            onPress={() => setKind(option.kind)}
                            style={({ pressed }) => [
                              styles.kindChip,
                              {
                                backgroundColor: active
                                  ? theme.accentSoft
                                  : theme.backgroundElement,
                              },
                              pressed && { opacity: 0.8 },
                            ]}>
                            <AppIcon
                              name={option.icon}
                              size={16}
                              color={active ? theme.accent : theme.textSecondary}
                            />
                            <Text
                              style={[
                                styles.kindChipText,
                                { color: active ? theme.accent : theme.textSecondary },
                              ]}>
                              {t(option.labelKey)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('fanClub.postButton')}
                      accessibilityState={{ disabled: !canPost }}
                      disabled={!canPost}
                      onPress={handlePost}
                      style={({ pressed }) => [
                        styles.postButton,
                        { backgroundColor: canPost ? theme.accent : theme.backgroundSelected },
                        pressed && canPost && { opacity: 0.8 },
                      ]}>
                      {posting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text
                          style={[
                            styles.postButtonText,
                            { color: canPost ? '#FFFFFF' : theme.textSecondary },
                          ]}>
                          {t('fanClub.postButton')}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
                ) : (
                  <View style={[styles.ownerOnlyNotice, { borderTopColor: theme.border }]}>
                    <AppIcon name="fanClub" size={16} color={theme.textSecondary} />
                    <Text style={[styles.ownerOnlyText, { color: theme.textSecondary }]}>
                      {t('fanClub.ownerOnlyPosting')}
                    </Text>
                  </View>
                )}

                <View
                  accessibilityRole="tablist"
                  style={[styles.filterBar, { borderBottomColor: theme.border }]}>
                  {filterTabs.map((tab) => {
                    const selected = filter === tab.id;
                    return (
                      <Pressable
                        key={tab.id}
                        accessibilityRole="tab"
                        accessibilityState={{ selected }}
                        onPress={() => setFilter(tab.id)}
                        style={({ pressed }) => [
                          styles.filterTab,
                          pressed && { backgroundColor: theme.backgroundElement },
                        ]}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.filterTabText,
                            {
                              color: selected ? theme.text : theme.textSecondary,
                              fontWeight: selected ? '800' : '600',
                            },
                          ]}>
                          {tab.label}
                        </Text>
                        <View
                          style={[
                            styles.filterIndicator,
                            { backgroundColor: selected ? theme.accent : 'transparent' },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>

                {visiblePosts.length === 0 ? (
                  <EmptyState icon="fanClub" title={t('fanClub.emptyFeed')} />
                ) : (
                  visiblePosts.map((post) => <FanClubPostCard key={post.id} post={post} />)
                )}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scrollContent: {
    paddingBottom: 48,
  },
  coverWrap: {
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 14,
    top: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15,20,25,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBlock: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 4,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  iconOverlap: {
    marginTop: -36,
  },
  ownerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  ownerBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  joinButton: {
    minWidth: 92,
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  joinText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 8,
  },
  ownerLine: {
    fontSize: 13,
  },
  description: {
    fontSize: 15,
    lineHeight: 21,
    marginTop: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  metaText: {
    fontSize: 13,
    marginRight: 10,
  },
  lockedBlock: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
    paddingVertical: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  lockedIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  lockedBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  lockedJoinButton: {
    marginTop: 10,
    paddingHorizontal: 28,
    paddingVertical: 11,
    borderRadius: Radius.pill,
  },
  composer: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  composerRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  composerInput: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 44,
    paddingTop: 8,
    textAlignVertical: 'top',
  },
  composerImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.medium,
  },
  pickArea: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 26,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.medium,
  },
  pickText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pickList: {
    gap: 6,
  },
  pickLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.medium,
  },
  pickRowText: {
    flex: 1,
    fontSize: 14,
  },
  composerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  kindRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  kindChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  kindChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  postButton: {
    minWidth: 72,
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  postButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  ownerOnlyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  ownerOnlyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  filterBar: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  filterTab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 12,
  },
  filterTabText: {
    fontSize: 14,
  },
  filterIndicator: {
    marginTop: 10,
    height: 3,
    width: 44,
    borderRadius: 2,
  },
});
