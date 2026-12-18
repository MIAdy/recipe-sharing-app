import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { FadeInItem, RecipeListSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import {
  fetchCategories,
  fetchRecipes,
  toggleBookmark,
} from '../services/recipes';
import { fonts, type AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import type { Category, RecipeListItem } from '../types/recipe';
import type { RootStackParamList } from '../navigation/types';

type SortMode = 'latest' | 'popular';
type Panel = 'category' | 'time' | 'difficulty' | null;

const difficultyStyle: Record<string, { bg: string; text: string }> = {
  easy: { bg: '#1E3A2A', text: '#5FB878' },
  medium: { bg: '#3A2E14', text: '#D9A441' },
  hard: { bg: '#3A1E1E', text: '#E07A5F' },
};

export default function SearchScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [maxTime, setMaxTime] = useState<number | null>(null);
  const [difficulty, setDifficulty] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>('latest');
  const [panel, setPanel] = useState<Panel>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [recipeData, categoryData, profileResult] = await Promise.all([
        fetchRecipes(user?.id),
        fetchCategories(),
        supabase.from('profiles').select('id, full_name, username'),
      ]);
      setRecipes(recipeData);
      setCategories(categoryData);
      const map: Record<string, string> = {};
      (profileResult.data ?? []).forEach((profile: any) => {
        map[profile.id] = profile.full_name || profile.username || 'Chef';
      });
      setAuthors(map);
    } catch (error: any) {
      Alert.alert('Gagal memuat resep', error.message ?? 'Coba lagi ya.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const results = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const filtered = recipes.filter((recipe) => {
      const totalTime =
        (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0);
      const matchesQuery =
        !keyword ||
        recipe.title.toLowerCase().includes(keyword) ||
        (recipe.description ?? '').toLowerCase().includes(keyword);
      const matchesCategory = !categoryId || recipe.categoryId === categoryId;
      const matchesTime = !maxTime || totalTime <= maxTime;
      const matchesDifficulty =
        !difficulty || recipe.difficulty === difficulty;
      return matchesQuery && matchesCategory && matchesTime && matchesDifficulty;
    });

    return [...filtered].sort((a, b) =>
      sort === 'popular'
        ? b.likeCount - a.likeCount
        : +new Date(b.createdAt) - +new Date(a.createdAt),
    );
  }, [recipes, query, categoryId, maxTime, difficulty, sort]);

  async function handleBookmark(recipe: RecipeListItem) {
    if (!user) {
      Alert.alert('Login dulu ya', 'Fitur ini hanya untuk pengguna yang sudah login.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Log-in', onPress: () => navigation.navigate('Login') },
      ]);
      return;
    }
    setRecipes((prev) =>
      prev.map((item) =>
        item.id === recipe.id
          ? { ...item, bookmarkedByMe: !item.bookmarkedByMe }
          : item,
      ),
    );
    try {
      await toggleBookmark(user.id, recipe.id, recipe.bookmarkedByMe);
    } catch {
      load();
    }
  }

  function FilterButton({
    label,
    value,
    active,
    onPress,
  }: {
    label: string;
    value?: string;
    active: boolean;
    onPress: () => void;
  }) {
    return (
      <Pressable
        onPress={onPress}
        style={[styles.filterButton, active && styles.filterButtonActive]}
      >
        <Text
          numberOfLines={1}
          style={[styles.filterText, active && styles.filterTextActive]}
        >
          {value ?? label}
        </Text>
        <Ionicons
          name="chevron-down"
          size={15}
          color={active ? '#1C1A18' : colors.text}
        />
      </Pressable>
    );
  }

  function Option({
    label,
    selected,
    onPress,
  }: {
    label: string;
    selected: boolean;
    onPress: () => void;
  }) {
    return (
      <Pressable onPress={onPress} style={styles.option}>
        <Text style={[styles.optionText, selected && styles.optionTextActive]}>
          {label}
        </Text>
        {selected && (
          <Ionicons name="checkmark" size={18} color={colors.primary} />
        )}
      </Pressable>
    );
  }

  const selectedCategory = categories.find((item) => item.id === categoryId);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.title}>Search</Text>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={20} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search recipes (e.g. Nasi Goreng)..."
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')}>
            <Ionicons name="close" size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <View style={styles.filterRow}>
        <FilterButton
          label="Category"
          value={selectedCategory?.name}
          active={!!categoryId}
          onPress={() => setPanel(panel === 'category' ? null : 'category')}
        />
        <FilterButton
          label="Cook time"
          value={maxTime ? `≤ ${maxTime} min` : undefined}
          active={!!maxTime}
          onPress={() => setPanel(panel === 'time' ? null : 'time')}
        />
        <FilterButton
          label="Difficulty"
          value={difficulty ?? undefined}
          active={!!difficulty}
          onPress={() => setPanel(panel === 'difficulty' ? null : 'difficulty')}
        />
      </View>

      {panel === 'category' && (
        <View style={styles.panel}>
          <Option
            label="All categories"
            selected={!categoryId}
            onPress={() => {
              setCategoryId(null);
              setPanel(null);
            }}
          />
          {categories.map((category) => (
            <Option
              key={category.id}
              label={category.name}
              selected={categoryId === category.id}
              onPress={() => {
                setCategoryId(category.id);
                setPanel(null);
              }}
            />
          ))}
        </View>
      )}

      {panel === 'time' && (
        <View style={styles.panel}>
          {[
            { label: 'Any time', value: null },
            { label: '≤ 15 min', value: 15 },
            { label: '≤ 30 min', value: 30 },
            { label: '≤ 60 min', value: 60 },
          ].map((item) => (
            <Option
              key={item.label}
              label={item.label}
              selected={maxTime === item.value}
              onPress={() => {
                setMaxTime(item.value);
                setPanel(null);
              }}
            />
          ))}
        </View>
      )}

      {panel === 'difficulty' && (
        <View style={styles.panel}>
          {[
            { label: 'All levels', value: null },
            { label: 'Easy', value: 'easy' },
            { label: 'Medium', value: 'medium' },
            { label: 'Hard', value: 'hard' },
          ].map((item) => (
            <Option
              key={item.label}
              label={item.label}
              selected={difficulty === item.value}
              onPress={() => {
                setDifficulty(item.value);
                setPanel(null);
              }}
            />
          ))}
        </View>
      )}

      <View style={styles.resultHeader}>
        <Text style={styles.resultCount}>{results.length} recipes</Text>
        <View style={styles.sortRow}>
          <Pressable
            onPress={() => setSort('latest')}
            style={[styles.sortButton, sort === 'latest' && styles.sortActive]}
          >
            <Text style={[styles.sortText, sort === 'latest' && styles.sortTextActive]}>
              Latest
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSort('popular')}
            style={[styles.sortButton, sort === 'popular' && styles.sortActive]}
          >
            <Text style={[styles.sortText, sort === 'popular' && styles.sortTextActive]}>
              Popular
            </Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <RecipeListSkeleton />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>No recipes found. Try another keyword.</Text>
          }
          renderItem={({ item, index }) => {
            const totalTime =
              (item.prepTimeMinutes ?? 0) + (item.cookTimeMinutes ?? 0);
            const badge = difficultyStyle[item.difficulty];
            return (
              <FadeInItem index={index}>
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
                      <Ionicons name="restaurant-outline" size={30} color={colors.primary} />
                    </View>
                  )}
                  <View style={styles.cardBody}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.cardAuthor}>
                      {authors[item.userId] ?? 'Chef'}
                    </Text>
                    <View style={styles.cardMeta}>
                      <Ionicons name="time-outline" size={15} color={colors.muted} />
                      <Text style={styles.cardTime}>{totalTime} min</Text>
                      <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.badgeText, { color: badge.text }]}>
                          {item.difficulty[0].toUpperCase() + item.difficulty.slice(1)}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => handleBookmark(item)}
                    hitSlop={10}
                    style={styles.bookmark}
                  >
                    <Ionicons
                      name={item.bookmarkedByMe ? 'bookmark' : 'bookmark-outline'}
                      size={22}
                      color={item.bookmarkedByMe ? colors.primary : colors.text}
                    />
                  </Pressable>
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
  title: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 34,
    fontWeight: '700',
    marginTop: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 54,
    marginTop: 16,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  filterRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  filterButton: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 8,
  },
  filterButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  filterTextActive: { color: '#1C1A18' },
  panel: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    marginTop: 10,
    paddingVertical: 6,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  optionText: { color: colors.text, fontSize: 15 },
  optionTextActive: { color: colors.primary, fontWeight: '700' },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  resultCount: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortButton: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  sortActive: { backgroundColor: colors.primary },
  sortText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  sortTextActive: { color: '#1C1A18' },
  list: { gap: 14, paddingTop: 16, paddingBottom: 110 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
  card: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 12,
  },
  cardImage: { width: 86, height: 86, borderRadius: 14 },
  cardPlaceholder: {
    backgroundColor: colors.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, justifyContent: 'center', gap: 4 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  cardAuthor: { color: colors.muted, fontSize: 14 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  cardTime: { color: colors.muted, fontSize: 13 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  bookmark: { paddingTop: 4 },
});