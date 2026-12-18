import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import type { AppColors, ThemeMode } from '../theme/colors';

type Props = TextInputProps & {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  helper?: string;
};

export default function AppInput({
  label,
  icon,
  error,
  helper,
  secureTextEntry,
  ...props
}: Props) {
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, error ? styles.inputError : null]}>
        <Ionicons name={icon} size={19} color={colors.muted} />
        <TextInput
          {...props}
          secureTextEntry={hidden}
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        {secureTextEntry ? (
          <Pressable onPress={() => setHidden((value) => !value)} hitSlop={10}>
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.muted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
}

const makeStyles = (colors: AppColors, mode: ThemeMode) =>
  StyleSheet.create({
    wrapper: {
      gap: 8,
    },
    label: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '600',
    },
    inputBox: {
      height: 56,
      borderRadius: 14,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
    },
    inputError: {
      borderColor: colors.danger,
    },
    input: {
      flex: 1,
      color: colors.text,
      fontSize: 15,
      paddingVertical: 0,
    },
    error: {
      color: colors.danger,
      fontSize: 13,
    },
    helper: {
      color: mode === 'dark' ? '#D8A679' : '#B85C38',
      fontSize: 13,
    },
  });