import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppButton from '../components/AppButton';
import { FadeInItem, RecipeDetailSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import {
  fetchRecipeDetail,
  toggleBookmark,
  toggleLike,
  type RecipeDetail,
} from '../services/recipes';
import {
  addShoppingItems,
  convertAmount,
  fetchRatingSummary,
  formatAmount,
  rateRecipe,
  type MeasurementSystem,
  type RecipeRatingSummary,
} from '../services/social';
import { fonts, type AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import type { RootStackParamList } from '../navigation/types';

type DetailRoute = RouteProp<RootStackParamList, 'RecipeDetail'>;

export default function RecipeDetailScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const route = useRoute<DetailRoute>();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isGuest } = useAuth();
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState<RecipeRatingSummary>({
    average: null,
    count: 0,
    myRating: null,
  });
  const [servings, setServings] = useState(1);
  const [units, setUnits] = useState<MeasurementSystem>('metric');
  const [addingToList, setAddingToList] = useState(false);
  const loadedRecipeId = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [data, ratingData, savedUnits] = await Promise.all([
        fetchRecipeDetail(route.params.recipeId, user?.id),
        fetchRatingSummary(route.params.recipeId, user?.id),
        AsyncStorage.getItem('saji:units'),
      ]);
      setRecipe(data);
      setRating(ratingData);
      setUnits(savedUnits === 'Imperial' ? 'imperial' : 'metric');
      if (data && loadedRecipeId.current !== data.id) {
        loadedRecipeId.current = data.id;
        setServings(data.servings ?? 1);
      }
    } catch (error: any) {
      Alert.alert('Gagal memuat resep', error.message ?? 'Coba lagi ya.');
    } finally {
      setLoading(false);
    }
  }, [route.params.recipeId, user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function requireLogin() {
    Alert.alert('Login dulu ya', 'Fitur ini hanya untuk pengguna yang sudah login.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Log-in', onPress: () => navigation.navigate('Login') },
    ]);
  }

  async function handleLike() {
    if (!recipe) return;
    if (!user) return requireLogin();
    const liked = !recipe.likedByMe;
    setRecipe({
      ...recipe,
      likedByMe: liked,
      likeCount: recipe.likeCount + (liked ? 1 : -1),
    });
    try {
      await toggleLike(user.id, recipe.id, recipe.likedByMe);
    } catch {
      load();
    }
  }

  async function handleBookmark() {
    if (!recipe) return;
    if (!user) return requireLogin();
    setRecipe({ ...recipe, bookmarkedByMe: !recipe.bookmarkedByMe });
    try {
      await toggleBookmark(user.id, recipe.id, recipe.bookmarkedByMe);
    } catch {
      load();
    }
  }

  async function handleRate(value: number) {
    if (!recipe) return;
    if (!user) return requireLogin();
    if (user.id === recipe.userId) return;
    const previous = rating;
    const total = (previous.average ?? 0) * previous.count;
    const nextCount = previous.myRating ? previous.count : previous.count + 1;
    const nextTotal = previous.myRating
      ? total - previous.myRating + value
      : total + value;
    setRating({
      average: nextCount > 0 ? nextTotal / nextCount : value,
      count: nextCount,
      myRating: value,
    });
    try {
      await rateRecipe(user.id, recipe.id, value);
    } catch {
      setRating(previous);
      load();
    }
  }

  async function handleShare() {
    if (!recipe) return;
    try {
      await Share.share({
        title: recipe.title,
        message: recipe.description
          ? `${recipe.title}\n\n${recipe.description}\n\nShared from Saji`
          : `${recipe.title}\n\nShared from Saji`,
      });
    } catch {
      // Pengguna membatalkan share, tidak perlu pesan error.
    }
  }

  async function handleAddToShoppingList() {
    if (!recipe) return;
    if (!user) return requireLogin();
    if (addingToList) return;
    const scale = servings / (recipe.servings ?? 1);
    setAddingToList(true);
    try {
      await addShoppingItems(
        user.id,
        recipe.id,
        recipe.ingredients.map((item) => ({
          name: item.name,
          amount:
            item.amount === null
              ? null
              : Math.round(item.amount * scale * 100) / 100,
          unit: item.unit,
        })),
      );
      Alert.alert('Added to Shopping List', `${recipe.ingredients.length} ingredients for ${servings} servings are on your list.`, [
        { text: 'Stay here', style: 'cancel' },
        { text: 'View list', onPress: () => navigation.navigate('ShoppingList') },
      ]);
    } catch (error: any) {
      Alert.alert('Could not add ingredients', error.message ?? 'Please try again.');
    } finally {
      setAddingToList(false);
    }
  }

  if (loading || !recipe) {
    return (
      <View style={styles.screen}>
        <RecipeDetailSkeleton />
      </View>
    );
  }

  const isOwner = user?.id === recipe.userId;
  const servingScale = servings / (recipe.servings ?? 1);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <FadeInItem index={0}>
          <View style={styles.heroWrap}>
            {recipe.imageUrl ? (
              <Image source={{ uri: recipe.imageUrl }} style={styles.hero} />
            ) : (
              <View style={[styles.hero, styles.heroPlaceholder]}>
                <Ionicons name="restaurant-outline" size={56} color={colors.primary} />
              </View>
            )}
            <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={22} color="#F5F2EB" />
            </Pressable>
            <View style={styles.heroActions}>
              <Pressable style={styles.likePill} onPress={handleLike}>
                <Ionicons
                  name={recipe.likedByMe ? 'heart' : 'heart-outline'}
                  size={18}
                  color={colors.primary}
                />
                <Text style={styles.likeText}>{recipe.likeCount}</Text>
              </Pressable>
              <Pressable style={styles.roundButton} onPress={handleShare}>
                <Ionicons name="share-outline" size={20} color="#F5F2EB" />
              </Pressable>
              <Pressable style={styles.roundButton} onPress={handleBookmark}>
                <Ionicons
                  name={recipe.bookmarkedByMe ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={recipe.bookmarkedByMe ? colors.primary : '#F5F2EB'}
                />
              </Pressable>
            </View>
          </View>
        </FadeInItem>

        <View style={styles.body}>
          <FadeInItem index={1}>
            <View style={styles.titleBlock}>
              {!!recipe.categoryName && (
                <View style={styles.categoryChip}>
                  <Text style={styles.categoryText}>{recipe.categoryName}</Text>
                </View>
              )}
              <Text style={styles.title}>{recipe.title}</Text>
            </View>
          </FadeInItem>

          <FadeInItem index={2}>
            <Pressable
              style={styles.authorRow}
              onPress={() =>
                navigation.navigate('PublicProfile', { profileId: recipe.userId })
              }
            >
              {recipe.authorAvatarUrl ? (
                <Image
                  source={{ uri: recipe.authorAvatarUrl }}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {recipe.authorName.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <Text style={styles.author}>{recipe.authorName}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </Pressable>
          </FadeInItem>

          {!!recipe.description && (
            <FadeInItem index={3}>
              <Text style={styles.description}>{recipe.description}</Text>
            </FadeInItem>
          )}

          <FadeInItem index={4}>
            <View style={styles.ratingCard}>
              <View style={styles.ratingSummary}>
                <Ionicons name="star" size={22} color="#D9A441" />
                <Text style={styles.ratingAverage}>
                  {rating.average ? rating.average.toFixed(1) : '-'}
                </Text>
                <Text style={styles.ratingCount}>
                  ({rating.count} {rating.count === 1 ? 'rating' : 'ratings'})
                </Text>
              </View>
              {isOwner ? (
                <Text style={styles.ratingHint}>Your recipe rating</Text>
              ) : (
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <Pressable key={value} onPress={() => handleRate(value)}>
                      <Ionicons
                        name={
                          rating.myRating && value <= rating.myRating
                            ? 'star'
                            : 'star-outline'
                        }
                        size={28}
                        color="#D9A441"
                      />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </FadeInItem>

          <FadeInItem index={4}>
            <View style={styles.statsCard}>
              <View style={styles.stat}>
                <Ionicons name="timer-outline" size={20} color={colors.primary} />
                <Text style={styles.statLabel}>Prep</Text>
                <Text style={styles.statValue}>{recipe.prepTimeMinutes ?? 0}m</Text>
              </View>
              <View style={styles.stat}>
                <Ionicons name="time-outline" size={20} color={colors.primary} />
                <Text style={styles.statLabel}>Cook</Text>
                <Text style={styles.statValue}>{recipe.cookTimeMinutes ?? 0}m</Text>
              </View>
              <View style={styles.stat}>
                <Ionicons name="people-outline" size={20} color={colors.primary} />
                <Text style={styles.statLabel}>Servings</Text>
                <Text style={styles.statValue}>{servings} portions</Text>
              </View>
              <View style={styles.stat}>
                <Ionicons name="flame-outline" size={20} color={colors.primary} />
                <Text style={styles.statLabel}>Difficulty</Text>
                <Text style={styles.statValue}>
                  {recipe.difficulty[0].toUpperCase() + recipe.difficulty.slice(1)}
                </Text>
              </View>
            </View>
          </FadeInItem>

          {isOwner && (
            <FadeInItem index={5}>
              <AppButton
                title="Edit Recipe"
                onPress={() =>
                  navigation.navigate('EditRecipe', { recipeId: recipe.id })
                }
              />
            </FadeInItem>
          )}

          <FadeInItem index={5}>
            <View style={styles.servingsCard}>
              <View style={styles.servingsText}>
                <Text style={styles.servingsTitle}>Adjust servings</Text>
                <Text style={styles.servingsHint}>
                  Ingredient amounts update automatically.
                </Text>
              </View>
              <View style={styles.stepper}>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() => setServings((value) => Math.max(1, value - 1))}
                >
                  <Ionicons name="remove" size={20} color={colors.text} />
                </Pressable>
                <Text style={styles.stepperValue}>{servings}</Text>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() => setServings((value) => Math.min(99, value + 1))}
                >
                  <Ionicons name="add" size={20} color={colors.text} />
                </Pressable>
              </View>
            </View>
          </FadeInItem>

          <FadeInItem index={5}>
            <View style={styles.actionRow}>
              <Pressable
                style={[styles.actionButton, styles.actionButtonPrimary]}
                onPress={() =>
                  navigation.navigate('CookingMode', { recipeId: recipe.id })
                }
              >
                <Ionicons name="play-circle-outline" size={21} color="#1C1A18" />
                <Text style={styles.actionTextPrimary}>Start Cooking</Text>
              </Pressable>
              <Pressable
                style={styles.actionButton}
                onPress={handleAddToShoppingList}
                disabled={addingToList}
              >
                <Ionicons name="cart-outline" size={21} color={colors.primary} />
                <Text style={styles.actionText}>
                  {addingToList ? 'Adding...' : 'Shopping List'}
                </Text>
              </Pressable>
            </View>
          </FadeInItem>

          <FadeInItem index={6}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Ingredients</Text>
              <Text style={styles.sectionCount}>{recipe.ingredients.length} items</Text>
            </View>
          </FadeInItem>
          {recipe.ingredients.map((item, index) => {
            const converted = convertAmount(
              item.amount === null ? null : item.amount * servingScale,
              item.unit,
              units,
            );
            return (
              <FadeInItem key={item.id} index={7 + index}>
                <View style={styles.ingredientRow}>
                  <Text style={styles.ingredientName}>{item.name}</Text>
                  <Text style={styles.ingredientAmount}>
                    {converted.amount !== null
                      ? `${formatAmount(converted.amount)} `
                      : ''}
                    {converted.unit ?? ''}
                  </Text>
                </View>
              </FadeInItem>
            );
          })}

          <FadeInItem index={7 + recipe.ingredients.length}>
            <Text style={[styles.sectionTitle, styles.stepsTitle]}>Cooking Steps</Text>
          </FadeInItem>
          {recipe.steps.map((step, index) => (
            <FadeInItem
              key={step.id}
              index={8 + recipe.ingredients.length + index}
            >
              <View style={styles.stepCard}>
                <Text style={styles.stepNumber}>
                  {String(step.stepNumber).padStart(2, '0')}
                </Text>
                <Text style={styles.stepText}>{step.instruction}</Text>
              </View>
            </FadeInItem>
          ))}

          <FadeInItem
            index={8 + recipe.ingredients.length + recipe.steps.length}
          >
            {isGuest ? (
              <View style={styles.restrictedBox}>
                <View style={styles.banner}>
                  <Text style={styles.bannerText}>login for access this feature</Text>
                </View>
                <AppButton title="Log-in" onPress={() => navigation.navigate('Login')} />
              </View>
            ) : (
              <Pressable
                style={styles.commentsButton}
                onPress={() =>
                  navigation.navigate('Comments', { recipeId: recipe.id })
                }
              >
                <Ionicons name="chatbubble-outline" size={20} color={colors.text} />
                <Text style={styles.commentsText}>View comments</Text>
              </Pressable>
            )}
          </FadeInItem>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 40, backgroundColor: colors.background },
  heroWrap: { position: 'relative' },
  hero: { width: '100%', height: 300 },
  heroPlaceholder: {
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    top: 48,
    left: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(18,17,16,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroActions: {
    position: 'absolute',
    top: 48,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  likePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(18,17,16,0.75)',
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 42,
  },
  likeText: { color: '#F5F2EB', fontWeight: '700' },
  roundButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(18,17,16,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 20, paddingTop: 18, gap: 14 },
  titleBlock: { gap: 10 },
  categoryChip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  categoryText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  title: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 34,
    fontWeight: '700',
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: { width: 36, height: 36, borderRadius: 18 },
  avatarText: { color: '#1C1A18', fontWeight: '800' },
  author: { color: colors.text, fontSize: 15, fontWeight: '600' },
  description: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingVertical: 16,
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statLabel: { color: colors.muted, fontSize: 12 },
  statValue: { color: colors.text, fontSize: 14, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 24,
    fontWeight: '700',
  },
  sectionCount: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  ingredientName: { color: colors.text, fontSize: 15, flex: 1 },
  ingredientAmount: { color: '#D9A441', fontSize: 15, fontWeight: '600' },
  stepsTitle: { marginTop: 10 },
  stepCard: {
    flexDirection: 'row',
    gap: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 16,
  },
  stepNumber: {
    color: colors.primary,
    fontFamily: fonts.heading,
    fontSize: 20,
    fontWeight: '700',
  },
  stepText: { color: colors.text, fontSize: 15, lineHeight: 23, flex: 1 },
  ratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  ratingSummary: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingAverage: { color: colors.text, fontSize: 20, fontWeight: '800' },
  ratingCount: { color: colors.muted, fontSize: 13 },
  ratingHint: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  starsRow: { flexDirection: 'row', gap: 2 },
  servingsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 16,
  },
  servingsText: { flex: 1, gap: 3 },
  servingsTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  servingsHint: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
    minWidth: 28,
    textAlign: 'center',
  },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    height: 56,
  },
  actionButtonPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  actionText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  actionTextPrimary: { color: '#1C1A18', fontSize: 15, fontWeight: '700' },
  restrictedBox: { gap: 14, marginTop: 8 },
  banner: {
    backgroundColor: colors.dangerBackground,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  bannerText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  commentsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    height: 56,
    marginTop: 8,
  },
  commentsText: { color: colors.text, fontSize: 16, fontWeight: '600' },
});