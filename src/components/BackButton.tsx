import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import type { AppColors, ThemeMode } from '../theme/colors';

export default function BackButton() {
  const navigation = useNavigation();
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);

  return (
    <Pressable
      onPress={() => navigation.goBack()}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      hitSlop={8}
    >
      <Ionicons name="arrow-back" size={20} color={colors.text} />
    </Pressable>
  );
}

const makeStyles = (colors: AppColors, mode: ThemeMode) =>
  StyleSheet.create({
    button: {
      width: 40,
      height: 40,
      borderRadius: 20,
      // Sedikit transparan karena tombol ini juga tampil di atas foto.
      backgroundColor:
        mode === 'dark' ? 'rgba(28, 26, 24, 0.85)' : 'rgba(255, 255, 255, 0.92)',
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      opacity: 0.8,
    },
  });