import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import {
  FadeInItem,
  RecipeGridSkeleton,
  SkeletonBlock,
} from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  fetchPublicProfile,
  fetchUserRecipes,
  followUser,
  unfollowUser,
  type PublicProfile,
} from '../services/social';
import { fonts, type AppColors } from '../theme/colors';
import type { RecipeListItem } from '../types/recipe';
import type { RootStackParamList } from '../navigation/types';

type PublicProfileRoute = RouteProp<RootStackParamList, 'PublicProfile'>;

export default function PublicProfileScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const route = useRoute<PublicProfileRoute>();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [followBusy, setFollowBusy] = useState(false);

  const profileId = route.params.profileId;
  const isOwnProfile = user?.id === profileId;

  const load = useCallback(async () => {
    try {
      const [profileData, recipeData] = await Promise.all([
        fetchPublicProfile(profileId, user?.id),
        fetchUserRecipes(profileId, user?.id),
      ]);
      setProfile(profileData);
      setRecipes(recipeData);
    } catch (error) {
      Alert.alert(
        'Could not load profile',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [profileId, user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleFollow() {
    if (!profile) return;
    if (!user) {
      Alert.alert('Log in first', 'You need an account to follow chefs.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log-in', onPress: () => navigation.navigate('Login') },
      ]);
      return;
    }
    if (followBusy) return;
    const nextFollowing = !profile.isFollowing;
    setFollowBusy(true);
    setProfile({
      ...profile,
      isFollowing: nextFollowing,
      followerCount: profile.followerCount + (nextFollowing ? 1 : -1),
    });
    try {
      if (nextFollowing) {
        await followUser(user.id, profile.id);
      } else {
        await unfollowUser(user.id, profile.id);
      }
    } catch {
      load();
    } finally {
      setFollowBusy(false);
    }
  }

  const displayName = profile?.fullName || 'Chef';
  const username =
    profile?.username || displayName.toLowerCase().replace(/\s+/g, '');

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={loading ? [] : recipes}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <FadeInItem index={0}>
              <View style={styles.topRow}>
                <Pressable
                  style={styles.iconButton}
                  onPress={() => navigation.goBack()}
                >
                  <Ionicons name="arrow-back" size={22} color={colors.text} />
                </Pressable>
                <Text style={styles.username} numberOfLines={1}>
                  @{username}
                </Text>
                <View style={styles.iconSpacer} />
              </View>
            </FadeInItem>

            {loading ? (
              <View>
                <View style={styles.profileRow}>
                  <SkeletonBlock style={styles.avatarSkeleton} />
                  <View style={styles.profileText}>
                    <SkeletonBlock style={styles.nameSkeleton} />
                    <SkeletonBlock style={styles.bioSkeleton} />
                  </View>
                </View>
                <RecipeGridSkeleton />
              </View>
            ) : !profile ? (
              <Text style={styles.empty}>This chef could not be found.</Text>
            ) : (
              <>
                <FadeInItem index={1}>
                  <View style={styles.profileRow}>
                    {profile.avatarUrl ? (
                      <Image
                        source={{ uri: profile.avatarUrl }}
                        style={styles.avatar}
                      />
                    ) : (
                      <View style={[styles.avatar, styles.avatarPlaceholder]}>
                        <Text style={styles.avatarText}>
                          {displayName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.profileText}>
                      <Text style={styles.name}>{displayName}</Text>
                      {!!profile.bio && (
                        <Text style={styles.bio}>{profile.bio}</Text>
                      )}
                    </View>
                  </View>
                </FadeInItem>

                <FadeInItem index={2}>
                  <View style={styles.statsCard}>
                    <View style={styles.stat}>
                      <Text style={styles.statValue}>{profile.recipeCount}</Text>
                      <Text style={styles.statLabel}>Recipes</Text>
                    </View>
                    <View style={styles.stat}>
                      <Text style={styles.statValue}>
                        {profile.totalLikes.toLocaleString()}
                      </Text>
                      <Text style={styles.statLabel}>Likes</Text>
                    </View>
                    <View style={styles.stat}>
                      <Text style={styles.statValue}>
                        {profile.followerCount.toLocaleString()}
                      </Text>
                      <Text style={styles.statLabel}>Followers</Text>
                    </View>
                    <View style={styles.stat}>
                      <Text style={styles.statValue}>
                        {profile.followingCount.toLocaleString()}
                      </Text>
                      <Text style={styles.statLabel}>Following</Text>
                    </View>
                  </View>
                </FadeInItem>

                <FadeInItem index={3}>
                  {isOwnProfile ? (
                    <Pressable
                      style={styles.editButton}
                      onPress={() => navigation.navigate('EditProfile')}
                    >
                      <Ionicons
                        name="pencil-outline"
                        size={18}
                        color={colors.text}
                      />
                      <Text style={styles.editText}>Edit Profile</Text>
                    </Pressable>
                  ) : profile.isFollowing ? (
                    <Pressable
                      style={styles.followingButton}
                      onPress={handleFollow}
                    >
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={colors.primary}
                      />
                      <Text style={styles.followingText}>Following</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.followWrap}><AppButton title="Follow" onPress={handleFollow} /></View>
                  )}
                </FadeInItem>

                <FadeInItem index={4}>
                  <Text style={styles.sectionTitle}>Recipes</Text>
                </FadeInItem>
              </>
            )}
          </View>
        }
        ListEmptyComponent={() =>
          loading || !profile ? null : (
            <Text style={styles.empty}>No recipes yet.</Text>
          )
        }
        renderItem={({ item, index }) => (
          <FadeInItem index={index} style={styles.gridItem}>
            <Pressable
              style={styles.card}
              onPress={() =>
                navigation.navigate('RecipeDetail', { recipeId: item.id })
              }
            >
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />
              ) : (
                <View style={[styles.cardImage, styles.cardPlaceholder]}>
                  <Ionicons
                    name="restaurant-outline"
                    size={34}
                    color={colors.primary}
                  />
                </View>
              )}
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <View style={styles.likesRow}>
                <Ionicons name="heart-outline" size={15} color={colors.primary} />
                <Text style={styles.likesText}>{item.likeCount} likes</Text>
              </View>
            </Pressable>
          </FadeInItem>
        )}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
    content: { paddingTop: 10, paddingBottom: 40 },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    iconButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconSpacer: { width: 44 },
    username: {
      flex: 1,
      textAlign: 'center',
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
    },
    profileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 18,
      marginTop: 18,
    },
    avatar: {
      width: 92,
      height: 92,
      borderRadius: 46,
      borderWidth: 2,
      borderColor: colors.primary,
    },
    avatarPlaceholder: {
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { color: '#1C1A18', fontSize: 36, fontWeight: '800' },
    avatarSkeleton: { width: 92, height: 92, borderRadius: 46 },
    profileText: { flex: 1, gap: 6 },
    name: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 30,
      fontWeight: '700',
    },
    nameSkeleton: { width: '70%', height: 26 },
    bioSkeleton: { width: '90%', height: 16 },
    bio: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    statsCard: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingVertical: 18,
      marginTop: 22,
    },
    stat: { flex: 1, alignItems: 'center', gap: 4 },
    statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
    statLabel: { color: colors.muted, fontSize: 12 },
    editButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      height: 54,
      marginTop: 16,
    },
    editText: { color: colors.text, fontSize: 16, fontWeight: '700' },
    followWrap: { marginTop: 16 },
    followingButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 16,
      height: 54,
      marginTop: 16,
    },
    followingText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
    sectionTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 26,
      fontWeight: '700',
      marginTop: 24,
      marginBottom: 14,
    },
    gridRow: { justifyContent: 'space-between', marginBottom: 14 },
    gridItem: { width: '48.5%' },
    card: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      padding: 10,
      gap: 7,
    },
    cardImage: { width: '100%', height: 104, borderRadius: 14 },
    cardPlaceholder: {
      backgroundColor: colors.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
    likesRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    likesText: { color: colors.muted, fontSize: 13 },
    empty: {
      color: colors.muted,
      textAlign: 'center',
      marginTop: 30,
      lineHeight: 22,
    },
  });