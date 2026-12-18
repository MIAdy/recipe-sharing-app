import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { fonts, type AppColors } from '../theme/colors';
import type { RecipeListItem } from '../types/recipe';

type Props = {
  recipe: RecipeListItem;
  variant?: 'large' | 'medium' | 'list';
  onPress: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
};

export default function RecipeCard({ recipe, variant = 'list', onPress, onToggleLike, onToggleBookmark }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const total = (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0);
  const meta = `${total} min · ${recipe.difficulty[0].toUpperCase() + recipe.difficulty.slice(1)}${recipe.categoryName ? ` · ${recipe.categoryName}` : ''}`;
  return (
    <Pressable onPress={onPress} style={[styles.card, variant === 'large' && styles.large, variant === 'medium' && styles.medium, variant === 'list' && styles.list]}>
      {recipe.imageUrl ? (
        <Image source={{ uri: recipe.imageUrl }} style={[styles.image, variant === 'list' && styles.listImage]} />
      ) : (
        <View style={[styles.image, styles.placeholder, variant === 'list' && styles.listImage]}>
          <Ionicons name="restaurant-outline" size={34} color={colors.primary} />
        </View>
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>{recipe.title}</Text>
        <Text style={styles.meta} numberOfLines={1}>{meta}</Text>
        <View style={styles.actions}>
          <Pressable onPress={onToggleLike} hitSlop={8} style={styles.action}>
            <Ionicons name={recipe.likedByMe ? 'heart' : 'heart-outline'} size={20} color={recipe.likedByMe ? colors.primary : colors.text} />
            <Text style={styles.actionText}>{recipe.likeCount}</Text>
          </Pressable>
          <Pressable onPress={onToggleBookmark} hitSlop={8}>
            <Ionicons name={recipe.bookmarkedByMe ? 'bookmark' : 'bookmark-outline'} size={20} color={recipe.bookmarkedByMe ? colors.primary : colors.text} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 20, overflow: 'hidden' },
  large: { width: 300 },
  medium: { width: 220 },
  list: { flexDirection: 'row' },
  image: { width: '100%', height: 170, backgroundColor: colors.input },
  listImage: { width: 110, height: '100%', minHeight: 110 },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, padding: 14, gap: 6 },
  title: { color: colors.text, fontFamily: fonts.heading, fontSize: 19, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 13 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { color: colors.text, fontSize: 14, fontWeight: '600' },
});