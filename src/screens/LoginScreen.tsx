import { useState } from 'react';
import {
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import BackButton from '../components/BackButton';
import Logo from '../components/Logo';
import { useTheme } from '../context/ThemeContext';
import { fonts, type AppColors } from '../theme/colors';
import { supabase } from '../../lib/supabase';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleLogin() {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail.includes('@')) {
      setErrorMessage('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password minimal 8 karakter.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    setLoading(false);

    if (error) {
      setErrorMessage(
        error.message === 'Invalid login credentials'
          ? 'Email atau password salah.'
          : error.message,
      );
      return;
    }

    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <ImageBackground
          source={require('../../assets/login-food.png')}
          style={styles.photo}
          resizeMode="cover"
        >
          <View style={styles.backButton}>
            <BackButton />
          </View>
        </ImageBackground>

        <View style={styles.content}>
          <Logo size={34} />
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Sign in to see what’s cooking today.</Text>

          <View style={styles.form}>
            <AppInput
              label="Email Address"
              icon="mail-outline"
              placeholder="ady@example.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
            />
            <AppInput
              label="Password"
              icon="lock-closed-outline"
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              helper="Use at least 8 characters."
              textContentType="password"
            />
          </View>

          <Pressable
            style={styles.keepRow}
            onPress={() => setKeepSignedIn((value) => !value)}
          >
            <Ionicons
              name={keepSignedIn ? 'checkmark' : 'square-outline'}
              size={20}
              color={colors.primary}
            />
            <Text style={styles.keepText}>Keep me signed in</Text>
          </Pressable>

          {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}

          <AppButton title="Sign In" loading={loading} onPress={handleLogin} />

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don’t have an account?</Text>
            <Pressable onPress={() => navigation.navigate('Register')}>
              <Text style={styles.footerLink}>Register</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flexGrow: 1,
      backgroundColor: colors.background,
      paddingBottom: 28,
    },
    photo: {
      height: 210,
    },
    backButton: {
      position: 'absolute',
      top: 52,
      left: 20,
    },
    content: {
      backgroundColor: colors.background,
      paddingHorizontal: 20,
      paddingTop: 18,
    },
    title: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 36,
      fontWeight: '700',
      marginTop: 16,
    },
    subtitle: {
      color: colors.muted,
      fontSize: 15,
      marginTop: 6,
    },
    form: {
      gap: 18,
      marginTop: 28,
    },
    keepRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginVertical: 22,
    },
    keepText: {
      color: colors.text,
      fontSize: 14,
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