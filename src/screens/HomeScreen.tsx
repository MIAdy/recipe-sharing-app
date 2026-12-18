import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import RecipeCard from '../components/RecipeCard';
import { FadeInItem, RecipeListSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import {
  fetchCategories,
  fetchRecipes,
  toggleBookmark,
  toggleLike,
} from '../services/recipes';
import { fonts, type AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import type { Category, RecipeListItem } from '../types/recipe';
import { supabase } from '../../lib/supabase';

type TabNavigation = BottomTabNavigationProp<MainTabParamList, 'Home'>;
type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'Good Morning';
  if (hour < 15) return 'Good Afternoon';
  if (hour < 19) return 'Good Evening';
  return 'Good Night';
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user, isGuest } = useAuth();
  const tabNavigation = useNavigation<TabNavigation>();
  const rootNavigation = useNavigation<RootNavigation>();

  const [categories, setCategories] = useState<Category[]>([]);
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setErrorMessage('');
      const [categoryData, recipeData] = await Promise.all([
        fetchCategories(),
        fetchRecipes(user?.id),
      ]);
      setCategories(categoryData);
      setRecipes(recipeData);

      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('full_name, username, avatar_url')
          .eq('id', user.id)
          .single();
        setDisplayName(data?.full_name || data?.username || 'Chef');
        setAvatarUrl(data?.avatar_url ?? null);
        const { count } = await supabase.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',user.id).eq('is_read',false);
        setUnreadCount(count ?? 0);
      }
    } catch (error: any) {
      setErrorMessage(error.message ?? 'Gagal memuat resep.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const filtered = useMemo(
    () =>
      selectedCategory === null
        ? recipes
        : recipes.filter((recipe) => recipe.categoryId === selectedCategory),
    [recipes, selectedCategory],
  );

  const popular = useMemo(
    () => [...filtered].sort((a, b) => b.likeCount - a.likeCount).slice(0, 6),
    [filtered],
  );

  const latest = useMemo(
    () => [...filtered].sort((a,b)=>+new Date(b.createdAt)-+new Date(a.createdAt)).slice(0,10),
    [filtered],
  );
  // Recommended: resep lama berperforma bagus dari user lain.
  // Resep yang baru dibuat (termasuk milik sendiri) hanya masuk Latest.
  const recommended = useMemo(() => {
    const threeDaysAgo = Date.now() - 3*24*60*60*1000;
    return [...filtered]
      .filter(r => r.userId !== user?.id && +new Date(r.createdAt) < threeDaysAgo)
      .sort((a,b)=>b.likeCount-a.likeCount).slice(0,6);
  }, [filtered, user?.id]);

  function requireLogin() {
    Alert.alert('Login dulu ya', 'Fitur ini hanya untuk pengguna yang sudah login.', [
      { text: 'Nanti saja', style: 'cancel' },
      { text: 'Log-in', onPress: () => rootNavigation.navigate('Login') },
    ]);
  }

  async function handleToggleLike(recipe: RecipeListItem) {
    if (!user) return requireLogin();
    try {
      const liked = await toggleLike(user.id, recipe.id, recipe.likedByMe);
      setRecipes((current) =>
        current.map((item) =>
          item.id === recipe.id
            ? {
                ...item,
                likedByMe: liked,
                likeCount: item.likeCount + (liked ? 1 : -1),
              }
            : item,
        ),
      );
    } catch (error: any) {
      Alert.alert('Gagal', error.message);
    }
  }

  async function handleToggleBookmark(recipe: RecipeListItem) {
    if (!user) return requireLogin();
    try {
      const bookmarked = await toggleBookmark(
        user.id,
        recipe.id,
        recipe.bookmarkedByMe,
      );
      setRecipes((current) =>
        current.map((item) =>
          item.id === recipe.id ? { ...item, bookmarkedByMe: bookmarked } : item,
        ),
      );
    } catch (error: any) {
      Alert.alert('Gagal', error.message);
    }
  }

  function renderCard(
    recipe: RecipeListItem,
    variant: 'large' | 'medium' | 'list',
    index: number,
  ) {
    return (
      <FadeInItem key={`${variant}-${recipe.id}`} index={index}>
        <RecipeCard
          recipe={recipe}
          variant={variant}
          onPress={() =>
            rootNavigation.navigate('RecipeDetail', { recipeId: recipe.id })
          }
          onToggleLike={() => handleToggleLike(recipe)}
          onToggleBookmark={() => handleToggleBookmark(recipe)}
        />
      </FadeInItem>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {isGuest ? (
          <View>
            <Text style={styles.title}>Discover Recipes</Text>
            <Text style={styles.subtitle}>Lihat-lihat dulu, login untuk ikut berbagi.</Text>
          </View>
        ) : (
          <View style={styles.headerRow}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(displayName || 'S').charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.headerText}>
              <Text style={styles.greeting} numberOfLines={1}>{greeting()}, Chef</Text>
              <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
                {(displayName || 'Chef').split(' ')[0]}
              </Text>
            </View>
            <Pressable style={styles.iconButton} onPress={() => rootNavigation.navigate('Notifications')}>
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        )}

        <Pressable style={styles.searchBar} onPress={() => tabNavigation.navigate('Search')}>
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <Text style={styles.searchText}>Search recipes...</Text>
        </Pressable>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Pressable
            onPress={() => setSelectedCategory(null)}
            style={[styles.chip, selectedCategory === null && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedCategory === null && styles.chipTextActive]}>
              All
            </Text>
          </Pressable>
          {categories.map((category) => (
            <Pressable
              key={category.id}
              onPress={() => setSelectedCategory(category.id)}
              style={[styles.chip, selectedCategory === category.id && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedCategory === category.id && styles.chipTextActive,
                ]}
              >
                {category.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? (
          <RecipeListSkeleton />
        ) : errorMessage ? (
          <Text style={styles.error}>{errorMessage}</Text>
        ) : filtered.length === 0 ? (
          <Text style={styles.empty}>Belum ada resep di kategori ini.</Text>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Recommended</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.row}
            >
              {recommended.map((recipe, index) => renderCard(recipe, 'large', index))}
            </ScrollView>

            <Text style={styles.sectionTitle}>Popular Recipes</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.row}
            >
              {popular.map((recipe, index) => renderCard(recipe, 'medium', index))}
            </ScrollView>

            <Text style={styles.sectionTitle}>Latest Recipes</Text>
            <View style={styles.list}>
              {latest.map((recipe, index) => renderCard(recipe, 'list', index))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 110 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, minWidth: 0 },
  avatarImage: { width: 48, height: 48, borderRadius: 24 },
  badge: { position:'absolute', top:-4, right:-4, minWidth:20, height:20, borderRadius:10, paddingHorizontal:5, backgroundColor: colors.danger, alignItems:'center', justifyContent:'center' },
  badgeText: { color:'#fff', fontSize:11, fontWeight:'700' },
  greeting: { color: colors.muted, fontSize: 15 },
  title: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 26,
    fontWeight: '700',
    marginTop: 2,
  },
  subtitle: { color: colors.muted, fontSize: 15, marginTop: 6 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#1C1A18', fontSize: 18, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.input,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 15,
    marginTop: 22,
  },
  searchText: { color: colors.muted, fontSize: 15 },
  chips: { gap: 10, paddingVertical: 18 },
  chip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  chipTextActive: { color: '#1C1A18' },
  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 24,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 14,
  },
  row: { gap: 14, paddingRight: 4, paddingBottom: 8 },
  list: { gap: 14 },
  error: { color: colors.danger, fontSize: 15, marginTop: 30 },
  empty: { color: colors.muted, fontSize: 15, marginTop: 30 },
});