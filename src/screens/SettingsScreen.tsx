import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import AppButton from '../components/AppButton';
import { FadeInItem } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { fonts, type AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import type { RootStackParamList } from '../navigation/types';

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const styles = makeStyles(colors);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { signOut } = useAuth();
  const [notifications, setNotifications] = useState(true);
  const [units, setUnits] = useState<'Metric' | 'Imperial'>('Metric');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    AsyncStorage.multiGet(['saji:notifications', 'saji:units']).then((entries) => {
      entries.forEach(([key, value]) => {
        if (key === 'saji:notifications' && value !== null) {
          setNotifications(value === 'true');
        }
        if (key === 'saji:units' && (value === 'Metric' || value === 'Imperial')) {
          setUnits(value);
        }
      });
    });
  }, []);

  async function toggleNotifications(value: boolean) {
    setNotifications(value);
    await AsyncStorage.setItem('saji:notifications', String(value));
  }

  async function toggleUnits() {
    const next = units === 'Metric' ? 'Imperial' : 'Metric';
    setUnits(next);
    await AsyncStorage.setItem('saji:units', next);
  }

  async function changePassword() {
    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      Alert.alert('Password belum valid', 'Password minimal 8 karakter dan ada angkanya.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Password tidak sama', 'Konfirmasi password harus sama ya.');
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      Alert.alert('Gagal mengganti password', error.message);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswordForm(false);
    Alert.alert('Password changed', 'Password kamu sudah diganti.');
  }

  function confirmLogout() {
    Alert.alert('Log Out?', 'Kamu akan keluar dari akun Saji.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          navigation.reset({ index: 0, routes: [{ name: 'Landing' }] });
        },
      },
    ]);
  }

  function Row({
    icon,
    label,
    value,
    onPress,
    last = false,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    value?: string;
    onPress?: () => void;
    last?: boolean;
  }) {
    return (
      <Pressable
        style={[styles.row, !last && styles.rowBorder]}
        onPress={onPress}
        disabled={!onPress}
      >
        <Ionicons name={icon} size={20} color={colors.primary} />
        <Text style={styles.rowLabel}>{label}</Text>
        {!!value && <Text style={styles.rowValue}>{value}</Text>}
        <Ionicons name="chevron-forward" size={17} color={colors.muted} />
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <FadeInItem index={0}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.card}>
            <Row
              icon="lock-closed-outline"
              label="Change Password"
              last
              onPress={() => setShowPasswordForm(!showPasswordForm)}
            />
          </View>
          {showPasswordForm && (
            <View style={styles.form}>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="New password"
                placeholderTextColor={colors.muted}
                secureTextEntry
                style={styles.input}
              />
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Confirm new password"
                placeholderTextColor={colors.muted}
                secureTextEntry
                style={styles.input}
              />
              <AppButton title="Save New Password" onPress={changePassword} />
            </View>
          )}
        </FadeInItem>

        <FadeInItem index={1}>
          <Text style={styles.sectionTitle}>App Preferences</Text>
          <View style={styles.card}>
            <View style={[styles.row, styles.rowBorder]}>
              <Ionicons name="notifications-outline" size={20} color={colors.primary} />
              <Text style={styles.rowLabel}>Notifications</Text>
              <Switch
                value={notifications}
                onValueChange={toggleNotifications}
                trackColor={{ false: colors.input, true: colors.primary }}
                thumbColor={colors.text}
              />
            </View>
            <Row
              icon="scale-outline"
              label="Measurement Units"
              value={units}
              onPress={toggleUnits}
            />
            <Row
              icon="moon-outline"
              label="Theme"
              value={mode === 'dark' ? 'Dark' : 'Light'}
              last
              onPress={() => setMode(mode === 'dark' ? 'light' : 'dark')}
            />
          </View>
        </FadeInItem>

        <FadeInItem index={2}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.card}>
            <Row
              icon="information-circle-outline"
              label="App Information"
              value="v1.0.0"
              onPress={() =>
                Alert.alert('Saji v1.0.0', 'Recipe Sharing App untuk berbagi dan menemukan resep.')
              }
            />
            <Row
              icon="document-text-outline"
              label="Terms of Service"
              onPress={() =>
                Alert.alert('Terms of Service', 'Gunakan Saji untuk berbagi resep dengan sopan dan aman.')
              }
            />
            <Row
              icon="shield-outline"
              label="Privacy Policy"
              last
              onPress={() =>
                Alert.alert('Privacy Policy', 'Data akun dan resepmu hanya dipakai untuk menjalankan aplikasi Saji.')
              }
            />
          </View>
        </FadeInItem>
      </ScrollView>

      <FadeInItem index={3}>
        <Pressable style={styles.logoutButton} onPress={confirmLogout}>
          <Ionicons name="log-out-outline" size={20} color="#E0655A" />
          <Text style={styles.logoutText}>Log Out</Text>
        </Pressable>
      </FadeInItem>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 26,
    fontWeight: '700',
  },
  content: { gap: 22, paddingTop: 10, paddingBottom: 24 },
  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 14,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 62,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  rowValue: { color: colors.muted, fontSize: 14 },
  form: { gap: 12, marginTop: 14 },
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
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#2B1B16',
    borderRadius: 16,
    height: 58,
    marginBottom: 12,
  },
  logoutText: { color: '#E0655A', fontSize: 16, fontWeight: '700' },
});