import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { AppColors, ThemeMode } from '../theme/colors';

type Props = PressableProps & {
  title: string;
  variant?: 'primary' | 'white';
  loading?: boolean;
};

export default function AppButton({
  title,
  variant = 'primary',
  loading = false,
  disabled,
  ...props
}: Props) {
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);
  const isDisabled = disabled || loading;

  return (
    <Pressable
      {...props}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'white' ? styles.white : styles.primary,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#1C1A18" />
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
    </Pressable>
  );
}

const makeStyles = (colors: AppColors, mode: ThemeMode) =>
  StyleSheet.create({
    button: {
      height: 56,
      borderRadius: 16,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    primary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    // Varian putih tetap terang di kedua mode. Di mode terang diberi
    // border halus supaya tidak menyatu dengan background.
    white: {
      backgroundColor: mode === 'dark' ? '#F5F2EB' : '#FFFFFF',
      borderColor: colors.border,
    },
    pressed: {
      opacity: 0.85,
    },
    disabled: {
      opacity: 0.5,
    },
    text: {
      color: '#1C1A18',
      fontSize: 16,
      fontWeight: '700',
    },
  });