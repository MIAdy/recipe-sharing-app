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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  createRecipe,
  fetchCategories,
  uploadRecipeImage,
  type NewIngredient,
} from '../services/recipes';
import { fonts, type AppColors, type ThemeMode } from '../theme/colors';
import type { Category, Difficulty } from '../types/recipe';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';

type PickedImage = { uri: string; base64: string; mimeType: string };
type DraftStep = { instruction: string; image: PickedImage | null };

const units = ['g', 'kg', 'ml', 'l', 'pcs', 'tbsp', 'tsp', 'cup'];
// Warna difficulty semantik: shade terang digelapkan supaya tetap
// terbaca di atas input/panel mode terang.
const difficultyColors: Record<ThemeMode, Record<Difficulty, string>> = {
  dark: { easy: '#5FB878', medium: '#D9A441', hard: '#E07A5F' },
  light: { easy: '#2F7D4F', medium: '#9A6B12', hard: '#C2410C' },
};

export default function CreateRecipeScreen() {
  const tabNavigation =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const rootNavigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isGuest } = useAuth();
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);

  const [step, setStep] = useState<1 | 2>(1);
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [prepTime, setPrepTime] = useState('15');
  const [cookTime, setCookTime] = useState('20');
  const [servings, setServings] = useState(2);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [openPanel, setOpenPanel] = useState<'category' | 'difficulty' | 'unit' | null>(null);

  const [ingredients, setIngredients] = useState<NewIngredient[]>([]);
  const [ingredientName, setIngredientName] = useState('');
  const [ingredientQty, setIngredientQty] = useState('');
  const [ingredientUnit, setIngredientUnit] = useState('g');
  const [steps, setSteps] = useState<DraftStep[]>([
    { instruction: '', image: null },
  ]);
  const [publishing, setPublishing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchCategories().then(setCategories).catch(() => {});
    }, []),
  );

  async function pickImage(): Promise<PickedImage | null> {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Izin foto dibutuhkan', 'Izinkan akses galeri untuk memilih foto resep.');
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
      base64: true,
    });
    if (result.canceled || !result.assets[0]?.base64) return null;
    const asset = result.assets[0];
    return {
      uri: asset.uri,
      base64: asset.base64!,
      mimeType: asset.mimeType ?? 'image/jpeg',
    };
  }

  function goNext() {
    if (!title.trim()) {
      Alert.alert('Nama resep kosong', 'Isi Recipe Name dulu ya.');
      return;
    }
    if (!categoryId) {
      Alert.alert('Kategori belum dipilih', 'Pilih kategori resep dulu ya.');
      return;
    }
    setStep(2);
  }

  function addIngredient() {
    if (!ingredientName.trim()) {
      Alert.alert('Nama bahan kosong', 'Isi nama bahan dulu ya.');
      return;
    }
    setIngredients((prev) => [
      ...prev,
      {
        name: ingredientName.trim(),
        amount: ingredientQty ? Number(ingredientQty.replace(',', '.')) : null,
        unit: ingredientUnit,
      },
    ]);
    setIngredientName('');
    setIngredientQty('');
  }

  function resetForm() {
    setStep(1);
    setPhoto(null);
    setTitle('');
    setDescription('');
    setCategoryId(null);
    setPrepTime('15');
    setCookTime('20');
    setServings(2);
    setDifficulty('medium');
    setIngredients([]);
    setSteps([{ instruction: '', image: null }]);
  }

  async function publish() {
    if (!user) return;
    const cleanSteps = steps.filter((item) => item.instruction.trim());
    if (ingredients.length === 0) {
      Alert.alert('Bahan masih kosong', 'Tambahkan minimal satu bahan.');
      return;
    }
    if (cleanSteps.length === 0) {
      Alert.alert('Langkah masih kosong', 'Isi minimal satu langkah memasak.');
      return;
    }

    setPublishing(true);
    try {
      const imageUrl = photo
        ? await uploadRecipeImage(user.id, photo.base64, photo.mimeType)
        : null;
      const uploadedSteps = [];
      for (const item of cleanSteps) {
        uploadedSteps.push({
          instruction: item.instruction.trim(),
          imageUrl: item.image
            ? await uploadRecipeImage(user.id, item.image.base64, item.image.mimeType)
            : null,
        });
      }
      await createRecipe({
        userId: user.id,
        categoryId,
        title: title.trim(),
        description: description.trim(),
        imageUrl,
        prepTimeMinutes: Number(prepTime) || 0,
        cookTimeMinutes: Number(cookTime) || 0,
        servings,
        difficulty,
        ingredients,
        steps: uploadedSteps,
      });
      resetForm();
      Alert.alert('Recipe published', 'Resep kamu sudah tampil di Home.');
      tabNavigation.navigate('Home');
    } catch (error: any) {
      Alert.alert('Gagal publish', error.message ?? 'Coba lagi ya.');
    } finally {
      setPublishing(false);
    }
  }

  if (isGuest || !user) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <Text style={styles.pageTitle}>Create New Recipe</Text>
        <View style={styles.banner}>
          <Text style={styles.bannerText}>login for access this feature</Text>
        </View>
        <AppButton title="Log-in" onPress={() => rootNavigation.navigate('Login')} />
      </SafeAreaView>
    );
  }

  const selectedCategory = categories.find((item) => item.id === categoryId);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => (step === 2 ? setStep(1) : tabNavigation.navigate('Home'))}
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.pageTitle}>
            {step === 1 ? 'Create New Recipe' : 'Ingredients & Steps'}
          </Text>
        </View>

        <View style={styles.progressRow}>
          <Text style={styles.progressText}>Step {step} of 2</Text>
          <View style={[styles.progressBar, styles.progressActive]} />
          <View style={[styles.progressBar, step === 2 && styles.progressActive]} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {step === 1 ? (
            <>
              <Pressable
                style={styles.uploadBox}
                onPress={async () => {
                  const image = await pickImage();
                  if (image) setPhoto(image);
                }}
              >
                {photo ? (
                  <Image source={{ uri: photo.uri }} style={styles.uploadImage} />
                ) : (
                  <>
                    <View style={styles.cameraCircle}>
                      <Ionicons name="camera-outline" size={26} color={colors.primary} />
                    </View>
                    <Text style={styles.uploadTitle}>Upload Food Photo</Text>
                    <Text style={styles.uploadSubtitle}>JPG or PNG</Text>
                  </>
                )}
              </Pressable>

              <Text style={styles.label}>Recipe Name</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Recipe Name"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Description"
                placeholderTextColor={colors.muted}
                style={[styles.input, styles.textArea]}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.label}>Category</Text>
              <Pressable
                style={styles.dropdown}
                onPress={() =>
                  setOpenPanel(openPanel === 'category' ? null : 'category')
                }
              >
                <Text style={selectedCategory ? styles.dropdownValue : styles.dropdownPlaceholder}>
                  {selectedCategory?.name ?? 'Choose a category'}
                </Text>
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
                    <TextInput
                      value={prepTime}
                      onChangeText={setPrepTime}
                      keyboardType="number-pad"
                      style={styles.timeInput}
                    />
                    <Text style={styles.mins}>mins</Text>
                  </View>
                </View>
                <View style={styles.column}>
                  <Text style={styles.label}>Cook Time</Text>
                  <View style={styles.timeBox}>
                    <Ionicons name="time-outline" size={18} color={colors.muted} />
                    <TextInput
                      value={cookTime}
                      onChangeText={setCookTime}
                      keyboardType="number-pad"
                      style={styles.timeInput}
                    />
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
                    onPress={() =>
                      setOpenPanel(openPanel === 'difficulty' ? null : 'difficulty')
                    }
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

              <AppButton title="Next: Ingredients & Steps" onPress={goNext} />
            </>
          ) : (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Ingredients</Text>
                <Text style={styles.sectionCount}>{ingredients.length} items</Text>
              </View>

              {ingredients.map((item, index) => (
                <View key={`${item.name}-${index}`} style={styles.ingredientRow}>
                  <Text style={styles.ingredientAmount}>
                    {item.amount ? `${item.amount} ` : ''}
                    {item.unit ?? ''}
                  </Text>
                  <Text style={styles.ingredientName}>{item.name}</Text>
                  <Pressable
                    onPress={() =>
                      setIngredients((prev) => prev.filter((_, i) => i !== index))
                    }
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.primary} />
                  </Pressable>
                </View>
              ))}

              <View style={styles.addIngredientRow}>
                <TextInput
                  value={ingredientName}
                  onChangeText={setIngredientName}
                  placeholder="Name"
                  placeholderTextColor={colors.muted}
                  style={[styles.smallInput, styles.nameInput]}
                />
                <TextInput
                  value={ingredientQty}
                  onChangeText={setIngredientQty}
                  placeholder="Qty"
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  style={[styles.smallInput, styles.qtyInput]}
                />
                <Pressable
                  style={[styles.smallInput, styles.unitButton]}
                  onPress={() => setOpenPanel(openPanel === 'unit' ? null : 'unit')}
                >
                  <Text style={styles.unitText}>{ingredientUnit}</Text>
                  <Ionicons name="chevron-down" size={14} color={colors.muted} />
                </Pressable>
                <Pressable style={styles.addButton} onPress={addIngredient}>
                  <Text style={styles.addButtonText}>+ Add</Text>
                </Pressable>
              </View>
              {openPanel === 'unit' && (
                <View style={styles.unitPanel}>
                  {units.map((unit) => (
                    <Pressable
                      key={unit}
                      style={[styles.unitChip, ingredientUnit === unit && styles.unitChipActive]}
                      onPress={() => {
                        setIngredientUnit(unit);
                        setOpenPanel(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          ingredientUnit === unit && styles.unitChipTextActive,
                        ]}
                      >
                        {unit}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={[styles.sectionTitle, styles.stepsTitle]}>Cooking Steps</Text>
              {steps.map((item, index) => (
                <View key={index} style={styles.stepCard}>
                  <View style={styles.stepHeader}>
                    <View style={styles.stepHeaderLeft}>
                      <Ionicons name="reorder-three-outline" size={20} color={colors.muted} />
                      <Text style={styles.stepLabel}>
                        Step {String(index + 1).padStart(2, '0')}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        setSteps((prev) =>
                          prev.length === 1
                            ? [{ instruction: '', image: null }]
                            : prev.filter((_, i) => i !== index),
                        )
                      }
                    >
                      <Ionicons name="trash-outline" size={20} color={colors.primary} />
                    </Pressable>
                  </View>
                  <TextInput
                    value={item.instruction}
                    onChangeText={(text) =>
                      setSteps((prev) =>
                        prev.map((stepItem, i) =>
                          i === index ? { ...stepItem, instruction: text } : stepItem,
                        ),
                      )
                    }
                    placeholder="Describe this step..."
                    placeholderTextColor={colors.muted}
                    style={[styles.input, styles.stepInput]}
                    multiline
                    textAlignVertical="top"
                  />
                  {item.image && (
                    <Image source={{ uri: item.image.uri }} style={styles.stepImage} />
                  )}
                  <Pressable
                    style={styles.stepPhotoButton}
                    onPress={async () => {
                      const image = await pickImage();
                      if (image) {
                        setSteps((prev) =>
                          prev.map((stepItem, i) =>
                            i === index ? { ...stepItem, image } : stepItem,
                          ),
                        );
                      }
                    }}
                  >
                    <Ionicons name="camera-outline" size={18} color={colors.primary} />
                    <Text style={styles.stepPhotoText}>Add Step Photo (Optional)</Text>
                  </Pressable>
                </View>
              ))}

              <Pressable
                style={styles.addStepButton}
                onPress={() =>
                  setSteps((prev) => [...prev, { instruction: '', image: null }])
                }
              >
                <Text style={styles.addStepText}>+ Add Cooking Step</Text>
              </Pressable>

              <Pressable
                style={[styles.publishButton, publishing && styles.disabled]}
                onPress={publish}
                disabled={publishing}
              >
                {publishing ? (
                  <ActivityIndicator color="#1C1A18" />
                ) : (
                  <Text style={styles.publishText}>Publish Recipe</Text>
                )}
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors, mode: ThemeMode) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 20,
    },
    header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pageTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 26,
      fontWeight: '700',
    },
    progressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 18,
    },
    progressText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
    progressBar: {
      flex: 1,
      height: 4,
      borderRadius: 999,
      backgroundColor: colors.border,
    },
    progressActive: { backgroundColor: colors.primary },
    content: { gap: 14, paddingTop: 20, paddingBottom: 120 },
    uploadBox: {
      height: 190,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.primary,
      borderRadius: 20,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      overflow: 'hidden',
    },
    uploadImage: { width: '100%', height: '100%' },
    cameraCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    uploadTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
    uploadSubtitle: { color: colors.muted, fontSize: 13 },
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
    textArea: { height: 110, paddingTop: 14 },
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
    dropdownValue: { color: colors.text, fontSize: 15 },
    dropdownPlaceholder: { color: colors.muted, fontSize: 15 },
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
    banner: {
      backgroundColor: colors.dangerBackground,
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      alignItems: 'center',
      marginVertical: 18,
    },
    bannerText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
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
      gap: 14,
      paddingVertical: 6,
    },
    ingredientAmount: { color: mode === 'dark' ? '#D9A441' : '#B85C38', fontSize: 15, fontWeight: '600', width: 64 },
    ingredientName: { color: colors.text, fontSize: 15, flex: 1 },
    addIngredientRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
    smallInput: {
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      height: 48,
      color: colors.text,
      fontSize: 14,
    },
    nameInput: { flex: 1 },
    qtyInput: { width: 58 },
    unitButton: {
      width: 70,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    unitText: { color: colors.text, fontSize: 14 },
    addButton: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingHorizontal: 16,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addButtonText: { color: '#1C1A18', fontWeight: '800' },
    unitPanel: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    unitChip: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    unitChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    unitChipText: { color: colors.text, fontWeight: '600' },
    unitChipTextActive: { color: '#1C1A18' },
    stepsTitle: { marginTop: 10 },
    stepCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      padding: 16,
      gap: 12,
    },
    stepHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    stepHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stepLabel: { color: mode === 'dark' ? '#D9A441' : '#B85C38', fontSize: 14, fontWeight: '700' },
    stepInput: { height: 84, paddingTop: 12 },
    stepImage: { width: '100%', height: 160, borderRadius: 14 },
    stepPhotoButton: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stepPhotoText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
    addStepButton: {
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.border,
      borderRadius: 16,
      height: 56,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addStepText: { color: colors.text, fontSize: 15, fontWeight: '700' },
    publishButton: {
      backgroundColor: colors.primary,
      borderRadius: 16,
      height: 58,
      alignItems: 'center',
      justifyContent: 'center',
    },
    publishText: { color: '#1C1A18', fontSize: 16, fontWeight: '800' },
    disabled: { opacity: 0.7 },
  });