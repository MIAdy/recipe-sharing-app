import { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import AppButton from '../components/AppButton';
import { FadeInItem, RecipeGridSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { fetchRecipes } from '../services/recipes';
import { fonts, type AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import type { RecipeListItem } from '../types/recipe';
import type { RootStackParamList } from '../navigation/types';

type Profile = {
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
};

export default function ProfileScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isGuest } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [myRecipes, setMyRecipes] = useState<RecipeListItem[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<RecipeListItem[]>([]);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const [{ data }, recipes, followers, following] = await Promise.all([
        supabase
          .from('profiles')
          .select('username, full_name, avatar_url, bio')
          .eq('id', user.id)
          .single(),
        fetchRecipes(user.id),
        supabase
          .from('user_follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', user.id),
        supabase
          .from('user_follows')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', user.id),
      ]);
      setProfile(data);
      setFollowerCount(followers.count ?? 0);
      setFollowingCount(following.count ?? 0);
      setMyRecipes(recipes.filter((recipe) => recipe.userId === user.id));
      setSavedRecipes(recipes.filter((recipe) => recipe.bookmarkedByMe));
    } catch (error) {
      Alert.alert(
        'Gagal memuat profil',
        error instanceof Error ? error.message : 'Coba lagi ya.',
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (isGuest || !user) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <Text style={styles.pageTitle}>Profile</Text>
        <View style={styles.banner}>
          <Text style={styles.bannerText}>login for access this feature</Text>
        </View>
        <AppButton title="Log-in" onPress={() => navigation.navigate('Login')} />
      </SafeAreaView>
    );
  }

  const displayName = profile?.full_name || 'Chef';
  const username =
    profile?.username || displayName.toLowerCase().replace(/\s+/g, '');
  const totalLikes = myRecipes.reduce(
    (sum, recipe) => sum + recipe.likeCount,
    0,
  );

  function renderRecipeCard(item: RecipeListItem, index: number) {
    return (
      <FadeInItem key={item.id} index={index} style={styles.gridItem}>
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
    );
  }

  function renderRecipeGrid(recipes: RecipeListItem[], startIndex: number) {
    const rows: RecipeListItem[][] = [];
    for (let i = 0; i < recipes.length; i += 2) {
      rows.push(recipes.slice(i, i + 2));
    }
    return rows.map((row, rowIndex) => (
      <View key={row[0].id} style={styles.gridRow}>
        {row.map((item, columnIndex) =>
          renderRecipeCard(item, startIndex + rowIndex * 2 + columnIndex),
        )}
        {row.length === 1 && <View style={styles.gridItem} />}
      </View>
    ));
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <FadeInItem index={0}>
          <View style={styles.topRow}>
            <Text style={styles.username} numberOfLines={1}>
              @{username}
            </Text>
            <Pressable
              style={styles.settingsButton}
              onPress={() => navigation.navigate('Settings')}
            >
              <Ionicons name="settings-outline" size={22} color={colors.text} />
            </Pressable>
          </View>
        </FadeInItem>

        <FadeInItem index={1}>
          <View style={styles.profileRow}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={46} color={colors.muted} />
              </View>
            )}
            <View style={styles.profileText}>
              <Text style={styles.name}>{displayName}</Text>
              {!!profile?.bio && <Text style={styles.bio}>{profile.bio}</Text>}
            </View>
          </View>
        </FadeInItem>

        <FadeInItem index={2}>
          <View style={styles.chipRow}>
            <View style={[styles.chip, styles.chipLikes]}>
              <Ionicons name="heart" size={16} color={colors.primary} />
              <Text style={styles.chipText} numberOfLines={1}>
                {totalLikes.toLocaleString()} Likes
              </Text>
            </View>
            <View style={[styles.chip, styles.chipWide]}>
              <Ionicons name="people-outline" size={17} color={colors.primary} />
              <Text style={styles.chipText} numberOfLines={1}>
                {followerCount.toLocaleString()} Followers
              </Text>
            </View>
            <View style={[styles.chip, styles.chipWide]}>
              <Ionicons
                name="person-add-outline"
                size={16}
                color={colors.primary}
              />
              <Text style={styles.chipText} numberOfLines={1}>
                {followingCount.toLocaleString()} Following
              </Text>
            </View>
          </View>
        </FadeInItem>

        <FadeInItem index={3}>
          <View style={styles.buttonRow}>
            <Pressable
              style={styles.editButton}
              onPress={() => navigation.navigate('EditProfile')}
            >
              <Ionicons name="pencil-outline" size={18} color={colors.text} />
              <Text style={styles.editText} numberOfLines={1}>
                Edit Profile
              </Text>
            </Pressable>
            <Pressable
              style={styles.editButton}
              onPress={() => navigation.navigate('ShoppingList')}
            >
              <Ionicons name="cart-outline" size={18} color={colors.primary} />
              <Text style={styles.editText} numberOfLines={1}>
                Shopping List
              </Text>
            </Pressable>
          </View>
        </FadeInItem>

        {loading ? (
          <View style={styles.skeletonWrap}>
            <RecipeGridSkeleton />
          </View>
        ) : (
          <>
            <FadeInItem index={4}>
              <Text style={styles.sectionTitle}>
                Total Recipes ({myRecipes.length})
              </Text>
            </FadeInItem>
            {myRecipes.length > 0 ? (
              renderRecipeGrid(myRecipes, 5)
            ) : (
              <Text style={styles.empty}>
                Belum ada resep. Ketuk tombol + untuk membuat resep pertamamu.
              </Text>
            )}

            <FadeInItem index={5 + myRecipes.length}>
              <Text style={styles.sectionTitle}>
                Total Saved ({savedRecipes.length})
              </Text>
            </FadeInItem>
            {savedRecipes.length > 0 ? (
              renderRecipeGrid(savedRecipes, 6 + myRecipes.length)
            ) : (
              <Text style={styles.empty}>
                Belum ada resep tersimpan. Ketuk ikon bookmark pada resep untuk
                menyimpannya di sini.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
    content: { paddingTop: 10, paddingBottom: 110 },
    pageTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 34,
      fontWeight: '700',
      marginTop: 10,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    username: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700' },
    settingsButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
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
      backgroundColor: colors.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileText: { flex: 1, minWidth: 0, gap: 6 },
    name: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 30,
      fontWeight: '700',
    },
    bio: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    chipRow: { flexDirection: 'row', gap: 8, marginTop: 20 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 10,
      height: 40,
      minWidth: 0,
    },
    chipLikes: { flex: 0.92 },
    chipWide: { flex: 1.15 },
    chipText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      flexShrink: 1,
    },
    buttonRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
    editButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      height: 54,
      paddingHorizontal: 8,
      minWidth: 0,
    },
    editText: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
      flexShrink: 1,
    },
    skeletonWrap: { marginTop: 24 },
    sectionTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 26,
      fontWeight: '700',
      marginTop: 26,
      marginBottom: 14,
    },
    gridRow: { flexDirection: 'row', gap: 14, marginBottom: 14 },
    gridItem: { flex: 1, minWidth: 0 },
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
    banner: {
      backgroundColor: colors.dangerBackground,
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      alignItems: 'center',
      marginVertical: 18,
    },
    bannerText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
    empty: { color: colors.muted, lineHeight: 22 },
  });