import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RecipeDetailSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  deleteRecipe,
  fetchCategories,
  fetchRecipeDetail,
  updateRecipe,
  uploadRecipeImage,
  type NewIngredient,
} from '../services/recipes';
import { fonts, type AppColors, type ThemeMode } from '../theme/colors';
import type { Category, Difficulty } from '../types/recipe';
import type { RootStackParamList } from '../navigation/types';

type EditRoute = RouteProp<RootStackParamList, 'EditRecipe'>;
type PickedImage = { uri: string; base64: string; mimeType: string };
type DraftStep = { instruction: string; imageUrl: string | null };

// Warna difficulty semantik: shade terang digelapkan supaya tetap
// terbaca di atas input/panel mode terang.
const difficultyColors: Record<ThemeMode, Record<Difficulty, string>> = {
  dark: { easy: '#5FB878', medium: '#D9A441', hard: '#E07A5F' },
  light: { easy: '#2F7D4F', medium: '#9A6B12', hard: '#C2410C' },
};

export default function EditRecipeScreen() {
  const route = useRoute<EditRoute>();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [prepTime, setPrepTime] = useState('0');
  const [cookTime, setCookTime] = useState('0');
  const [servings, setServings] = useState(1);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [ingredients, setIngredients] = useState<NewIngredient[]>([]);
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [openPanel, setOpenPanel] = useState<'category' | 'difficulty' | null>(null);

  const load = useCallback(async () => {
    try {
      const [recipe, categoryData] = await Promise.all([
        fetchRecipeDetail(route.params.recipeId, user?.id),
        fetchCategories(),
      ]);
      setImageUrl(recipe.imageUrl);
      setTitle(recipe.title);
      setDescription(recipe.description ?? '');
      setCategories(categoryData);
      setCategoryId(recipe.categoryId);
      setPrepTime(String(recipe.prepTimeMinutes ?? 0));
      setCookTime(String(recipe.cookTimeMinutes ?? 0));
      setServings(recipe.servings ?? 1);
      setDifficulty(recipe.difficulty);
      setIngredients(
        recipe.ingredients.map((item) => ({
          name: item.name,
          amount: item.amount,
          unit: item.unit,
        })),
      );
      setSteps(
        recipe.steps.map((step) => ({
          instruction: step.instruction,
          imageUrl: step.imageUrl,
        })),
      );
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

  async function changePhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Izin foto dibutuhkan', 'Izinkan akses galeri untuk memilih foto.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      const asset = result.assets[0];
      setPhoto({
        uri: asset.uri,
        base64: asset.base64!,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
    }
  }

  async function save() {
    if (!user) return;
    if (!title.trim()) {
      Alert.alert('Nama resep kosong', 'Isi Recipe Name dulu ya.');
      return;
    }
    setSaving(true);
    try {
      const finalImageUrl = photo
        ? await uploadRecipeImage(user.id, photo.base64, photo.mimeType)
        : imageUrl;
      await updateRecipe(route.params.recipeId, {
        userId: user.id,
        categoryId,
        title: title.trim(),
        description: description.trim(),
        imageUrl: finalImageUrl,
        prepTimeMinutes: Number(prepTime) || 0,
        cookTimeMinutes: Number(cookTime) || 0,
        servings,
        difficulty,
        ingredients: ingredients.filter((item) => item.name.trim()),
        steps: steps
          .filter((step) => step.instruction.trim())
          .map((step) => ({
            instruction: step.instruction.trim(),
            imageUrl: step.imageUrl,
          })),
      });
      Alert.alert('Changes saved', 'Resep kamu sudah diperbarui.');
      navigation.goBack();
    } catch (error: any) {
      Alert.alert('Gagal menyimpan', error.message ?? 'Coba lagi ya.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert('Delete Recipe?', 'Resep ini akan dihapus permanen.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteRecipe(route.params.recipeId);
          navigation.navigate('Main');
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.screen}>
        <RecipeDetailSkeleton />
      </View>
    );
  }

  const selectedCategory = categories.find((item) => item.id === categoryId);
  const displayImage = photo?.uri ?? imageUrl;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.pageTitle}>Edit Recipe</Text>
          <Pressable onPress={save} disabled={saving} style={styles.saveButton}>
            {saving ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={styles.saveText}>Save Changes</Text>
            )}
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.photoWrap} onPress={changePhoto}>
            {displayImage ? (
              <Image source={{ uri: displayImage }} style={styles.photo} />
            ) : (
              <View style={[styles.photo, styles.placeholder]}>
                <Ionicons name="restaurant-outline" size={48} color={colors.primary} />
              </View>
            )}
            <View style={styles.changePhoto}>
              <Ionicons name="camera-outline" size={20} color={colors.text} />
              <Text style={styles.changePhotoText}>Change Photo</Text>
            </View>
          </Pressable>

          <Text style={styles.label}>Recipe Name</Text>
          <TextInput value={title} onChangeText={setTitle} style={styles.input} />

          <Text style={styles.label}>Description</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            style={[styles.input, styles.textArea]}
            multiline
            textAlignVertical="top"
          />

          <Text style={styles.label}>Category</Text>
          <Pressable
            style={styles.dropdown}
            onPress={() => setOpenPanel(openPanel === 'category' ? null : 'category')}
          >
            <Text style={styles.dropdownText}>{selectedCategory?.name ?? 'Choose a category'}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </Pressable>
          {openPanel === 'category' && (
            <View style={styles.panel}>
              {categories.map((category) => (
                <Pressable
                  key={category.id}
                  style={styles.option}
                  onPress={() => {
                    setCategoryId(category.id);
                    setOpenPanel(null);
                  }}
                >
                  <Text style={styles.optionText}>{category.name}</Text>
                  {categoryId === category.id && (
                    <Ionicons name="checkmark" size={18} color={colors.primary} />
                  )}
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.twoColumns}>
            <View style={styles.column}>
              <Text style={styles.label}>Prep Time</Text>
              <View style={styles.timeBox}>
                <Ionicons name="time-outline" size={18} color={colors.muted} />
                <TextInput value={prepTime} onChangeText={setPrepTime} keyboardType="number-pad" style={styles.timeInput} />
                <Text style={styles.mins}>mins</Text>
              </View>
            </View>
            <View style={styles.column}>
              <Text style={styles.label}>Cook Time</Text>
              <View style={styles.timeBox}>
                <Ionicons name="time-outline" size={18} color={colors.muted} />
                <TextInput value={cookTime} onChangeText={setCookTime} keyboardType="number-pad" style={styles.timeInput} />
                <Text style={styles.mins}>mins</Text>
              </View>
            </View>
          </View>

          <View style={styles.twoColumns}>
            <View style={styles.column}>
              <Text style={styles.label}>Servings</Text>
              <View style={styles.stepper}>
                <Pressable onPress={() => setServings(Math.max(1, servings - 1))}>
                  <Ionicons name="remove" size={20} color={colors.primary} />
                </Pressable>
                <Text style={styles.stepperValue}>{servings}</Text>
                <Pressable onPress={() => setServings(servings + 1)}>
                  <Ionicons name="add" size={20} color={colors.primary} />
                </Pressable>
              </View>
            </View>
            <View style={styles.column}>
              <Text style={styles.label}>Difficulty</Text>
              <Pressable
                style={styles.dropdown}
                onPress={() => setOpenPanel(openPanel === 'difficulty' ? null : 'difficulty')}
              >
                <Text style={{ color: difficultyColors[mode][difficulty], fontWeight: '700' }}>
                  {difficulty[0].toUpperCase() + difficulty.slice(1)}
                </Text>
                <Ionicons name="chevron-down" size={18} color={colors.muted} />
              </Pressable>
            </View>
          </View>
          {openPanel === 'difficulty' && (
            <View style={styles.panel}>
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
                <Pressable
                  key={level}
                  style={styles.option}
                  onPress={() => {
                    setDifficulty(level);
                    setOpenPanel(null);
                  }}
                >
                  <Text style={{ color: difficultyColors[mode][level], fontWeight: '700' }}>
                    {level[0].toUpperCase() + level.slice(1)}
                  </Text>
                  {difficulty === level && (
                    <Ionicons name="checkmark" size={18} color={colors.primary} />
                  )}
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Ingredients</Text>
            <Text style={styles.sectionAction}>Edit list</Text>
          </View>
          {ingredients.map((item, index) => (
            <View key={index} style={styles.ingredientRow}>
              <TextInput
                value={item.amount ? String(item.amount) : ''}
                onChangeText={(text) =>
                  setIngredients((prev) =>
                    prev.map((ingredient, i) =>
                      i === index
                        ? { ...ingredient, amount: text ? Number(text.replace(',', '.')) : null }
                        : ingredient,
                    ),
                  )
                }
                keyboardType="decimal-pad"
                placeholder="Qty"
                placeholderTextColor={colors.muted}
                style={styles.amountInput}
              />
              <TextInput
                value={item.unit ?? ''}
                onChangeText={(text) =>
                  setIngredients((prev) =>
                    prev.map((ingredient, i) =>
                      i === index ? { ...ingredient, unit: text } : ingredient,
                    ),
                  )
                }
                placeholder="Unit"
                placeholderTextColor={colors.muted}
                style={styles.unitInput}
              />
              <TextInput
                value={item.name}
                onChangeText={(text) =>
                  setIngredients((prev) =>
                    prev.map((ingredient, i) =>
                      i === index ? { ...ingredient, name: text } : ingredient,
                    ),
                  )
                }
                style={styles.ingredientNameInput}
              />
              <Pressable
                onPress={() => setIngredients((prev) => prev.filter((_, i) => i !== index))}
              >
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          ))}
          <Pressable
            style={styles.addButton}
            onPress={() =>
              setIngredients((prev) => [...prev, { name: '', amount: null, unit: 'g' }])
            }
          >
            <Text style={styles.addButtonText}>+ Add Ingredient</Text>
          </Pressable>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Cooking Steps</Text>
            <Text style={styles.sectionAction}>Edit steps</Text>
          </View>
          {steps.map((step, index) => (
            <View key={index} style={styles.stepCard}>
              <Ionicons name="reorder-three-outline" size={20} color={colors.muted} />
              <Text style={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</Text>
              <TextInput
                value={step.instruction}
                onChangeText={(text) =>
                  setSteps((prev) =>
                    prev.map((item, i) =>
                      i === index ? { ...item, instruction: text } : item,
                    ),
                  )
                }
                style={styles.stepInput}
                multiline
              />
              <Pressable onPress={() => setSteps((prev) => prev.filter((_, i) => i !== index))}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          ))}
          <Pressable
            style={styles.addButton}
            onPress={() => setSteps((prev) => [...prev, { instruction: '', imageUrl: null }])}
          >
            <Text style={styles.addButtonText}>+ Add Cooking Step</Text>
          </Pressable>

          <Pressable style={styles.deleteButton} onPress={confirmDelete}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={styles.deleteText}>Delete Recipe</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors, mode: ThemeMode) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      marginTop: 10,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pageTitle: {
      flex: 1,
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 26,
      fontWeight: '700',
    },
    saveButton: { minWidth: 92, alignItems: 'flex-end' },
    saveText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
    content: { gap: 14, paddingTop: 18, paddingBottom: 40 },
    photoWrap: { position: 'relative' },
    photo: { width: '100%', height: 210, borderRadius: 20 },
    placeholder: {
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    changePhoto: {
      position: 'absolute',
      alignSelf: 'center',
      bottom: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor:
        mode === 'dark' ? 'rgba(18,17,16,0.82)' : 'rgba(255,255,255,0.92)',
      borderRadius: 999,
      paddingHorizontal: 18,
      paddingVertical: 12,
    },
    changePhotoText: { color: colors.text, fontWeight: '700' },
    label: { color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 4 },
    input: {
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      height: 54,
      color: colors.text,
      fontSize: 15,
    },
    textArea: { height: 104, paddingTop: 14 },
    dropdown: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      height: 54,
    },
    dropdownText: { color: colors.text, fontSize: 15 },
    panel: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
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
    twoColumns: { flexDirection: 'row', gap: 14 },
    column: { flex: 1, gap: 8 },
    timeBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      height: 54,
    },
    timeInput: { flex: 1, color: colors.text, fontSize: 15 },
    mins: { color: colors.muted, fontSize: 13 },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      height: 54,
    },
    stepperValue: { color: colors.text, fontSize: 16, fontWeight: '700' },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 10,
    },
    sectionTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 24,
      fontWeight: '700',
    },
    sectionAction: { color: colors.primary, fontSize: 14, fontWeight: '600' },
    ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    amountInput: {
      width: 58,
      color: mode === 'dark' ? '#D9A441' : '#B85C38',
      fontSize: 15,
      fontWeight: '700',
      paddingVertical: 8,
    },
    unitInput: { width: 52, color: mode === 'dark' ? '#D9A441' : '#B85C38', fontSize: 15, paddingVertical: 8 },
    ingredientNameInput: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: 8 },
    addButton: {
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.border,
      borderRadius: 14,
      height: 50,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addButtonText: { color: colors.text, fontWeight: '700' },
    stepCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      padding: 16,
    },
    stepNumber: {
      color: colors.primary,
      fontFamily: fonts.heading,
      fontSize: 18,
      fontWeight: '700',
    },
    stepInput: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22, minHeight: 54 },
    deleteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.dangerBackground,
      borderRadius: 16,
      height: 56,
      marginTop: 10,
    },
    deleteText: { color: colors.danger, fontSize: 16, fontWeight: '700' },
  });