import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { fetchCategories, fetchRecipes, toggleBookmark } from '../services/recipes';
import { fonts, type AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import type { Category, RecipeListItem } from '../types/recipe';
import type { RootStackParamList } from '../navigation/types';

export default function FavoritesScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isGuest } = useAuth();
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const [recipeData, categoryData, profiles] = await Promise.all([
        fetchRecipes(user.id),
        fetchCategories(),
        supabase.from('profiles').select('id, full_name, username'),
      ]);
      setRecipes(recipeData.filter((recipe) => recipe.bookmarkedByMe));
      setCategories(categoryData);
      const map: Record<string, string> = {};
      (profiles.data ?? []).forEach((profile: any) => {
        map[profile.id] = profile.full_name || profile.username || 'Chef';
      });
      setAuthors(map);
    } catch (error: any) {
      Alert.alert('Gagal memuat favorit', error.message ?? 'Coba lagi ya.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const results = useMemo(
    () =>
      categoryId
        ? recipes.filter((recipe) => recipe.categoryId === categoryId)
        : recipes,
    [recipes, categoryId],
  );

  async function removeBookmark(recipe: RecipeListItem) {
    if (!user) return;
    setRecipes((prev) => prev.filter((item) => item.id !== recipe.id));
    try {
      await toggleBookmark(user.id, recipe.id, true);
    } catch {
      load();
    }
  }

  if (isGuest || !user) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <Text style={styles.title}>My Favorites</Text>
        <View style={styles.banner}>
          <Text style={styles.bannerText}>login for access this feature</Text>
        </View>
        <AppButton title="Log-in" onPress={() => navigation.navigate('Login')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>My Favorites</Text>
        <View style={styles.savedBadge}>
          <Text style={styles.savedText}>{recipes.length} saved</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipRow}
      >
        <Pressable
          onPress={() => setCategoryId(null)}
          style={[styles.chip, !categoryId && styles.chipActive]}
        >
          <Text style={[styles.chipText, !categoryId && styles.chipTextActive]}>All</Text>
        </Pressable>
        {categories.map((category) => (
          <Pressable
            key={category.id}
            onPress={() => setCategoryId(category.id)}
            style={[styles.chip, categoryId === category.id && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                categoryId === category.id && styles.chipTextActive,
              ]}
            >
              {category.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? (
        <RecipeGridSkeleton />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Belum ada resep favorit. Ketuk ikon bookmark di resep untuk menyimpannya.
            </Text>
          }
          renderItem={({ item, index }) => {
            const totalTime =
              (item.prepTimeMinutes ?? 0) + (item.cookTimeMinutes ?? 0);
            return (
              <FadeInItem index={index} style={styles.gridItem}>
                <Pressable
                  style={styles.card}
                  onPress={() =>
                    navigation.navigate('RecipeDetail', { recipeId: item.id })
                  }
                >
                  <View>
                    {item.imageUrl ? (
                      <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />
                    ) : (
                      <View style={[styles.cardImage, styles.placeholder]}>
                        <Ionicons name="restaurant-outline" size={34} color={colors.primary} />
                      </View>
                    )}
                    <Pressable
                      style={styles.bookmarkButton}
                      onPress={() => removeBookmark(item)}
                    >
                      <Ionicons name="bookmark" size={18} color={colors.primary} />
                    </Pressable>
                  </View>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardAuthor}>{authors[item.userId] ?? 'Chef'}</Text>
                  <View style={styles.cardMeta}>
                    <View style={styles.timeRow}>
                      <Ionicons name="time-outline" size={15} color={colors.muted} />
                      <Text style={styles.timeText}>{totalTime} min</Text>
                    </View>
                    <Ionicons name="arrow-up-outline" size={16} color={colors.muted} style={styles.arrow} />
                  </View>
                </Pressable>
              </FadeInItem>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 34,
    fontWeight: '700',
  },
  savedBadge: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  savedText: { color: '#D9A441', fontSize: 13, fontWeight: '700' },
  chipScroll: { flexGrow: 0, height: 44, marginTop: 16 },
  chipRow: { gap: 8, alignItems: 'center', paddingRight: 4 },
  chip: {
    height: 38,
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 16,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  chipTextActive: { color: '#1C1A18' },
  list: { paddingTop: 16, paddingBottom: 110 },
  gridRow: { justifyContent: 'space-between', marginBottom: 14 },
  gridItem: { width: '48.5%' },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 10,
    gap: 6,
  },
  cardImage: { width: '100%', height: 112, borderRadius: 14 },
  placeholder: {
    backgroundColor: colors.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(18,17,16,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700', minHeight: 40 },
  cardAuthor: { color: colors.muted, fontSize: 13 },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timeText: { color: colors.muted, fontSize: 13 },
  arrow: { transform: [{ rotate: '45deg' }] },
  banner: {
    backgroundColor: colors.dangerBackground,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginVertical: 18,
  },
  bannerText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 50, lineHeight: 22 },
});