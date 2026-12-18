import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import { FadeInItem, RecipeDetailSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fetchRecipeDetail, type RecipeDetail } from '../services/recipes';
import { fonts, type AppColors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/types';

type CookingRoute = RouteProp<RootStackParamList, 'CookingMode'>;

// Cari pola waktu di teks langkah, mis. "10 menit", "5 minutes", "30 detik".
function parseStepSeconds(instruction: string): number | null {
  const match = instruction.match(
    /(\d+(?:[.,]\d+)?)\s*(jam|hours?|hrs?|menit|minutes?|mins?|detik|seconds?|secs?)/i,
  );
  if (!match) return null;
  const value = parseFloat(match[1].replace(',', '.'));
  const unit = match[2].toLowerCase();
  if (unit.startsWith('jam') || unit.startsWith('hour') || unit.startsWith('hr')) {
    return Math.round(value * 3600);
  }
  if (unit.startsWith('detik') || unit.startsWith('second') || unit.startsWith('sec')) {
    return Math.round(value);
  }
  return Math.round(value * 60);
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function CookingModeScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const route = useRoute<CookingRoute>();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [doneSteps, setDoneSteps] = useState<number[]>([]);
  const [showIngredients, setShowIngredients] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [timerRunning, setTimerRunning] = useState(false);
  const finishedAlertShown = useRef(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchRecipeDetail(route.params.recipeId, user?.id);
      setRecipe(data);
    } catch (error) {
      Alert.alert(
        'Could not load recipe',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [route.params.recipeId, user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const steps = useMemo(
    () =>
      recipe
        ? [...recipe.steps].sort((a, b) => a.stepNumber - b.stepNumber)
        : [],
    [recipe],
  );
  const currentStep = steps[stepIndex];
  const isFinished = recipe !== null && stepIndex >= steps.length;
  const stepSeconds = currentStep
    ? parseStepSeconds(currentStep.instruction)
    : null;

  // Timer reset setiap pindah langkah.
  useEffect(() => {
    setSecondsLeft(stepSeconds);
    setTimerRunning(false);
    finishedAlertShown.current = false;
  }, [stepIndex, stepSeconds]);

  useEffect(() => {
    if (!timerRunning || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      if (!finishedAlertShown.current) {
        finishedAlertShown.current = true;
        Alert.alert('Time is up!', 'Your cooking timer has finished.');
      }
      return;
    }
    const timeout = setTimeout(
      () => setSecondsLeft((value) => (value === null ? null : value - 1)),
      1000,
    );
    return () => clearTimeout(timeout);
  }, [timerRunning, secondsLeft]);

  function toggleDone(index: number) {
    setDoneSteps((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index],
    );
  }

  if (loading || !recipe) {
    return (
      <View style={styles.screen}>
        <RecipeDetailSkeleton />
      </View>
    );
  }

  const progress =
    steps.length > 0 ? Math.min(stepIndex, steps.length) / steps.length : 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.iconButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>Cooking Mode</Text>
          <Text style={styles.title} numberOfLines={1}>
            {recipe.title}
          </Text>
        </View>
        <View style={styles.iconSpacer} />
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[styles.progressFill, { width: `${progress * 100}%` }]}
        />
      </View>
      <Text style={styles.progressLabel}>
        {isFinished
          ? 'All steps finished'
          : `Step ${stepIndex + 1} of ${steps.length} · ${doneSteps.length} done`}
      </Text>

      <ScrollView contentContainerStyle={styles.content}>
        {isFinished ? (
          <FadeInItem index={0}>
            <View style={styles.finishCard}>
              <View style={styles.finishIcon}>
                <Ionicons name="restaurant" size={40} color="#1C1A18" />
              </View>
              <Text style={styles.finishTitle}>Enjoy your meal!</Text>
              <Text style={styles.finishText}>
                You finished every step of {recipe.title}. Do not forget to
                rate it and share your result with the community.
              </Text>
              <View style={styles.finishButtonWrap}><AppButton title="Back to Recipe" onPress={() => navigation.goBack()} /></View>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => {
                  setStepIndex(0);
                  setDoneSteps([]);
                }}
              >
                <Text style={styles.secondaryText}>Cook Again</Text>
              </Pressable>
            </View>
          </FadeInItem>
        ) : currentStep ? (
          <>
            <FadeInItem key={`step-${stepIndex}`} index={0}>
              <View style={styles.stepCard}>
                <View style={styles.stepTopRow}>
                  <Text style={styles.stepNumber}>
                    {String(currentStep.stepNumber).padStart(2, '0')}
                  </Text>
                  <Pressable
                    style={[
                      styles.doneButton,
                      doneSteps.includes(stepIndex) && styles.doneButtonActive,
                    ]}
                    onPress={() => toggleDone(stepIndex)}
                  >
                    <Ionicons
                      name={
                        doneSteps.includes(stepIndex)
                          ? 'checkmark-circle'
                          : 'ellipse-outline'
                      }
                      size={20}
                      color={
                        doneSteps.includes(stepIndex)
                          ? '#1C1A18'
                          : colors.primary
                      }
                    />
                    <Text
                      style={[
                        styles.doneText,
                        doneSteps.includes(stepIndex) && styles.doneTextActive,
                      ]}
                    >
                      {doneSteps.includes(stepIndex) ? 'Done' : 'Mark done'}
                    </Text>
                  </Pressable>
                </View>
                {!!currentStep.imageUrl && (
                  <Image
                    source={{ uri: currentStep.imageUrl }}
                    style={styles.stepImage}
                  />
                )}
                <Text style={styles.stepText}>{currentStep.instruction}</Text>
              </View>
            </FadeInItem>

            {stepSeconds !== null && secondsLeft !== null && (
              <FadeInItem index={1}>
                <View
                  style={[
                    styles.timerCard,
                    secondsLeft === 0 && styles.timerFinished,
                  ]}
                >
                  <Ionicons
                    name="timer-outline"
                    size={26}
                    color={secondsLeft === 0 ? colors.danger : colors.primary}
                  />
                  <Text
                    style={[
                      styles.timerText,
                      secondsLeft === 0 && styles.timerTextFinished,
                    ]}
                  >
                    {formatClock(secondsLeft)}
                  </Text>
                  <View style={styles.timerActions}>
                    <Pressable
                      style={styles.timerButton}
                      onPress={() => {
                        if (secondsLeft === 0) {
                          setSecondsLeft(stepSeconds);
                          finishedAlertShown.current = false;
                        }
                        setTimerRunning((value) => !value);
                      }}
                    >
                      <Ionicons
                        name={timerRunning ? 'pause' : 'play'}
                        size={18}
                        color="#1C1A18"
                      />
                      <Text style={styles.timerButtonText}>
                        {timerRunning ? 'Pause' : 'Start'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.timerReset}
                      onPress={() => {
                        setTimerRunning(false);
                        setSecondsLeft(stepSeconds);
                        finishedAlertShown.current = false;
                      }}
                    >
                      <Ionicons name="refresh" size={18} color={colors.text} />
                    </Pressable>
                  </View>
                </View>
              </FadeInItem>
            )}

            <FadeInItem index={2}>
              <Pressable
                style={styles.ingredientsToggle}
                onPress={() => setShowIngredients((value) => !value)}
              >
                <Ionicons name="list-outline" size={20} color={colors.primary} />
                <Text style={styles.ingredientsToggleText}>
                  Ingredients ({recipe.ingredients.length})
                </Text>
                <Ionicons
                  name={showIngredients ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={colors.muted}
                />
              </Pressable>
              {showIngredients && (
                <View style={styles.ingredientsCard}>
                  {recipe.ingredients.map((item) => (
                    <View key={item.id} style={styles.ingredientRow}>
                      <Text style={styles.ingredientName}>{item.name}</Text>
                      <Text style={styles.ingredientAmount}>
                        {item.amount ? `${item.amount} ` : ''}
                        {item.unit ?? ''}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </FadeInItem>

            <FadeInItem index={3}>
              <View style={styles.navRow}>
                <Pressable
                  style={[
                    styles.navButton,
                    stepIndex === 0 && styles.navButtonDisabled,
                  ]}
                  disabled={stepIndex === 0}
                  onPress={() => setStepIndex((value) => Math.max(0, value - 1))}
                >
                  <Ionicons name="chevron-back" size={20} color={colors.text} />
                  <Text style={styles.navText}>Previous</Text>
                </Pressable>
                <Pressable
                  style={[styles.navButton, styles.navButtonPrimary]}
                  onPress={() => {
                    if (!doneSteps.includes(stepIndex)) toggleDone(stepIndex);
                    setStepIndex((value) => value + 1);
                  }}
                >
                  <Text style={styles.navTextPrimary}>
                    {stepIndex === steps.length - 1 ? 'Finish' : 'Next'}
                  </Text>
                  <Ionicons name="chevron-forward" size={20} color="#1C1A18" />
                </Pressable>
              </View>
            </FadeInItem>
          </>
        ) : (
          <Text style={styles.empty}>This recipe has no cooking steps yet.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 14,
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
    headerText: { flex: 1, alignItems: 'center', gap: 2 },
    eyebrow: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    title: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 22,
      fontWeight: '700',
    },
    progressTrack: {
      height: 8,
      borderRadius: 999,
      backgroundColor: colors.input,
      marginHorizontal: 20,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 999,
      backgroundColor: colors.primary,
    },
    progressLabel: {
      color: colors.muted,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
      marginTop: 8,
    },
    content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40, gap: 16 },
    stepCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 24,
      padding: 22,
      gap: 16,
    },
    stepTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    stepNumber: {
      color: colors.primary,
      fontFamily: fonts.heading,
      fontSize: 40,
      fontWeight: '700',
    },
    doneButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 999,
      paddingHorizontal: 14,
      height: 40,
    },
    doneButtonActive: { backgroundColor: colors.primary },
    doneText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
    doneTextActive: { color: '#1C1A18' },
    stepImage: { width: '100%', height: 200, borderRadius: 18 },
    stepText: { color: colors.text, fontSize: 20, lineHeight: 30 },
    timerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      padding: 16,
    },
    timerFinished: {
      backgroundColor: colors.dangerBackground,
      borderColor: colors.danger,
    },
    timerText: {
      flex: 1,
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 32,
      fontWeight: '700',
    },
    timerTextFinished: { color: colors.danger },
    timerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    timerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      borderRadius: 999,
      paddingHorizontal: 16,
      height: 42,
    },
    timerButtonText: { color: '#1C1A18', fontSize: 14, fontWeight: '700' },
    timerReset: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ingredientsToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 54,
    },
    ingredientsToggleText: {
      flex: 1,
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
    },
    ingredientsCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 8,
      marginTop: 10,
    },
    ingredientRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 7,
    },
    ingredientName: { color: colors.text, fontSize: 15, flex: 1 },
    ingredientAmount: { color: colors.primary, fontSize: 15, fontWeight: '600' },
    navRow: { flexDirection: 'row', gap: 12 },
    navButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      height: 56,
    },
    navButtonPrimary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    navButtonDisabled: { opacity: 0.4 },
    navText: { color: colors.text, fontSize: 16, fontWeight: '700' },
    navTextPrimary: { color: '#1C1A18', fontSize: 16, fontWeight: '700' },
    finishCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 24,
      padding: 26,
      alignItems: 'center',
      gap: 14,
    },
    finishIcon: {
      width: 84,
      height: 84,
      borderRadius: 42,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    finishTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 30,
      fontWeight: '700',
      textAlign: 'center',
    },
    finishText: {
      color: colors.muted,
      fontSize: 15,
      lineHeight: 23,
      textAlign: 'center',
    },
    finishButtonWrap: { alignSelf: 'stretch' },
    secondaryButton: {
      alignItems: 'center',
      justifyContent: 'center',
      height: 50,
      alignSelf: 'stretch',
    },
    secondaryText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
    empty: {
      color: colors.muted,
      textAlign: 'center',
      marginTop: 40,
      fontSize: 15,
    },
  });