import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import type { AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';

export function FadeInItem({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: ReactNode;
  style?: ViewStyle;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 420,
        delay: index * 130,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 420,
        delay: index * 130,
        useNativeDriver: true,
      }),
    ]).start();
  }, [index, opacity, translateY]);

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

export function SkeletonBlock({ style }: { style?: ViewStyle }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.8,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 650,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return <Animated.View style={[styles.block, { opacity }, style]} />;
}

export function RecipeListSkeleton() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.list}>
      {[0, 1, 2, 3].map((index) => (
        <FadeInItem key={index} index={index}>
          <View style={styles.card}>
            <SkeletonBlock style={styles.image} />
            <View style={styles.body}>
              <SkeletonBlock style={styles.title} />
              <SkeletonBlock style={styles.line} />
              <SkeletonBlock style={styles.shortLine} />
            </View>
          </View>
        </FadeInItem>
      ))}
    </View>
  );
}

export function RecipeGridSkeleton() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.grid}>
      {[0, 1, 2, 3].map((index) => (
        <FadeInItem key={index} index={index} style={styles.gridItem}>
          <View style={styles.gridCard}>
            <SkeletonBlock style={styles.gridImage} />
            <SkeletonBlock style={styles.title} />
            <SkeletonBlock style={styles.line} />
            <SkeletonBlock style={styles.shortLine} />
          </View>
        </FadeInItem>
      ))}
    </View>
  );
}

export function CommentsSkeleton() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.list}>
      {[0, 1, 2, 3].map((index) => (
        <FadeInItem key={index} index={index}>
          <View style={styles.commentRow}>
            <SkeletonBlock style={styles.avatar} />
            <View style={styles.body}>
              <SkeletonBlock style={styles.line} />
              <SkeletonBlock style={styles.title} />
              <SkeletonBlock style={styles.shortLine} />
            </View>
          </View>
        </FadeInItem>
      ))}
    </View>
  );
}

export function RecipeDetailSkeleton() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View>
      <FadeInItem index={0}>
        <SkeletonBlock style={styles.hero} />
      </FadeInItem>
      <View style={styles.detailBody}>
        {[1, 2, 3, 4, 5].map((index) => (
          <FadeInItem key={index} index={index}>
            <SkeletonBlock
              style={
                index === 1
                  ? styles.chip
                  : index === 2
                    ? styles.detailTitle
                    : index === 4
                      ? styles.stats
                      : styles.line
              }
            />
          </FadeInItem>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  block: { backgroundColor: colors.input, borderRadius: 12 },
  list: { gap: 14, paddingTop: 16 },
  card: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 12,
  },
  image: { width: 86, height: 86, borderRadius: 14 },
  body: { flex: 1, justifyContent: 'center', gap: 10 },
  title: { width: '78%', height: 18 },
  line: { width: '55%', height: 14 },
  shortLine: { width: '38%', height: 14 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
    paddingTop: 16,
  },
  gridItem: { width: '48.5%' },
  gridCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 12,
    gap: 10,
  },
  gridImage: { width: '100%', height: 110, borderRadius: 14 },
  commentRow: { flexDirection: 'row', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21 },
  hero: { width: '100%', height: 300, borderRadius: 0 },
  detailBody: { padding: 20, gap: 14 },
  chip: { width: 110, height: 26, borderRadius: 999 },
  detailTitle: { width: '82%', height: 34 },
  stats: { width: '100%', height: 86, borderRadius: 20 },
});