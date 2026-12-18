import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import BackButton from '../components/BackButton';
import Logo from '../components/Logo';
import { useTheme } from '../context/ThemeContext';
import { fonts, type AppColors, type ThemeMode } from '../theme/colors';
import { supabase } from '../../lib/supabase';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export default function RegisterScreen({ navigation }: Props) {
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const strength =
    (password.length >= 8 ? 1 : 0) +
    (/\d/.test(password) ? 1 : 0) +
    (password.length >= 12 ? 1 : 0);

  async function handleRegister() {
    const cleanEmail = email.trim().toLowerCase();

    if (fullName.trim().length < 3) {
      setErrorMessage('Nama lengkap minimal 3 karakter.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setErrorMessage('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 8 || !/\d/.test(password)) {
      setErrorMessage('Password minimal 8 karakter dan mengandung angka.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi password tidak sama.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });

    setLoading(false);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    if (data.session) {
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } else {
      Alert.alert(
        'Cek email kamu',
        'Akun dibuat. Buka tautan konfirmasi di email, lalu login.',
      );
      navigation.navigate('Login');
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <BackButton />
            <Logo size={28} />
          </View>

          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>
            Join the community and share your first recipe.
          </Text>

          <View style={styles.form}>
            <AppInput
              label="Full Name"
              icon="person-outline"
              placeholder="Full Name"
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
              textContentType="name"
            />
            <AppInput
              label="Email Address"
              icon="mail-outline"
              placeholder="Email Address"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
            />
            <View>
              <AppInput
                label="Password"
                icon="lock-closed-outline"
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                textContentType="newPassword"
              />
              <View style={styles.strengthRow}>
                {[0, 1, 2].map((index) => (
                  <View
                    key={index}
                    style={[
                      styles.strengthBar,
                      index < strength && styles.strengthActive,
                    ]}
                  />
                ))}
                <Text style={styles.strengthText}>
                  8+ characters, including a number
                </Text>
              </View>
            </View>
            <AppInput
              label="Confirm Password"
              icon="lock-closed-outline"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              textContentType="newPassword"
            />
          </View>

          {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}

          <AppButton
            title="Create Account"
            loading={loading}
            onPress={handleRegister}
          />

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Pressable onPress={() => navigation.navigate('Login')}>
              <Text style={styles.footerLink}>Sign In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors, mode: ThemeMode) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flex: {
      flex: 1,
    },
    scroll: {
      flexGrow: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 28,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 36,
      fontWeight: '700',
      marginTop: 28,
    },
    subtitle: {
      color: colors.muted,
      fontSize: 15,
      lineHeight: 22,
      marginTop: 8,
    },
    form: {
      gap: 18,
      marginTop: 28,
      marginBottom: 24,
    },
    strengthRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
    },
    strengthBar: {
      width: 20,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
    },
    strengthActive: {
      backgroundColor: mode === 'dark' ? '#D8A679' : '#B85C38',
    },
    strengthText: {
      color: colors.muted,
      fontSize: 12,
      marginLeft: 4,
    },
    error: {
      color: colors.danger,
      fontSize: 14,
      marginBottom: 14,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 6,
      marginTop: 24,
    },
    footerText: {
      color: colors.muted,
      fontSize: 14,
    },
    footerLink: {
      color: colors.primary,
      fontSize: 14,
      fontWeight: '700',
    },
  });