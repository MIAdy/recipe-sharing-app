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
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import AppButton from '../components/AppButton';
import { FadeInItem, RecipeDetailSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { uploadRecipeImage } from '../services/recipes';
import { fonts, type AppColors } from '../theme/colors';

type PickedImage = { uri: string; base64: string; mimeType: string };

export default function EditProfileScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [openField, setOpenField] = useState<'name' | 'description' | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .select('username, full_name, avatar_url, bio')
      .eq('id', user.id)
      .single();
    setFullName(data?.full_name ?? '');
    setUsername(data?.username ?? '');
    setBio(data?.bio ?? '');
    setAvatarUrl(data?.avatar_url ?? null);
    setLoading(false);
  }, [user]);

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
      aspect: [1, 1],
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
    if (fullName.trim().length < 3) {
      Alert.alert('Nama terlalu pendek', 'Nama minimal 3 karakter ya.');
      return;
    }
    const cleanUsername = username.trim().toLowerCase().replace(/^@/, '');
    if (cleanUsername && (cleanUsername.length < 3 || cleanUsername.length > 30)) {
      Alert.alert('Username tidak valid', 'Username harus 3 sampai 30 karakter.');
      return;
    }
    setSaving(true);
    try {
      const finalAvatarUrl = photo
        ? await uploadRecipeImage(user.id, photo.base64, photo.mimeType)
        : avatarUrl;
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          username: cleanUsername || null,
          bio: bio.trim() || null,
          avatar_url: finalAvatarUrl,
        })
        .eq('id', user.id);
      if (error) throw error;
      Alert.alert('Profile saved', 'Profil kamu sudah diperbarui.');
      navigation.goBack();
    } catch (error: any) {
      Alert.alert(
        'Gagal menyimpan',
        error.message?.includes('duplicate')
          ? 'Username itu sudah dipakai orang lain.'
          : error.message ?? 'Coba lagi ya.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.screen}>
        <RecipeDetailSkeleton />
      </View>
    );
  }

  const displayAvatar = photo?.uri ?? avatarUrl;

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
          <Text style={styles.title}>Settings</Text>
        </View>
        <Text style={styles.sectionTitle}>Account</Text>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <FadeInItem index={0}>
            <View style={styles.avatarWrap}>
              {displayAvatar ? (
                <Image source={{ uri: displayAvatar }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Ionicons name="person" size={130} color={colors.muted} />
                </View>
              )}
            </View>
          </FadeInItem>

          <FadeInItem index={1}>
            <Pressable style={styles.row} onPress={changePhoto}>
              <Text style={styles.rowText}>Change Profile</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          </FadeInItem>

          <FadeInItem index={2}>
            <View style={styles.identity}>
              <Text style={styles.name}>{fullName || 'Chef'}</Text>
              {!!bio && <Text style={styles.bio}>{bio}</Text>}
            </View>
          </FadeInItem>

          <FadeInItem index={3}>
            <Pressable
              style={styles.row}
              onPress={() => setOpenField(openField === 'name' ? null : 'name')}
            >
              <Text style={styles.rowText}>Edit Name</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          </FadeInItem>
          {openField === 'name' && (
            <View style={styles.form}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
              <Text style={styles.label}>Username</Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                placeholder="adycooks"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
            </View>
          )}

          <FadeInItem index={4}>
            <Pressable
              style={styles.row}
              onPress={() =>
                setOpenField(openField === 'description' ? null : 'description')
              }
            >
              <Text style={styles.rowText}>Edit Description</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          </FadeInItem>
          {openField === 'description' && (
            <View style={styles.form}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Jakarta home cook..."
                placeholderTextColor={colors.muted}
                style={[styles.input, styles.textArea]}
                multiline
                textAlignVertical="top"
              />
            </View>
          )}

          <FadeInItem index={5}>
            {saving ? (
              <ActivityIndicator color={colors.primary} size="large" />
            ) : (
              <AppButton title="Save Changes" onPress={save} />
            )}
          </FadeInItem>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 26,
      fontWeight: '700',
    },
    sectionTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 24,
      fontWeight: '700',
      marginTop: 24,
    },
    content: { gap: 14, paddingTop: 20, paddingBottom: 40 },
    avatarWrap: { alignItems: 'center' },
    avatar: {
      width: 250,
      height: 250,
      borderRadius: 125,
      borderWidth: 2,
      borderColor: colors.primary,
    },
    avatarPlaceholder: {
      backgroundColor: colors.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingHorizontal: 18,
      height: 58,
    },
    rowText: { color: colors.text, fontSize: 15, fontWeight: '600' },
    identity: { gap: 6, marginVertical: 4 },
    name: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 26,
      fontWeight: '700',
    },
    bio: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    form: { gap: 10 },
    label: { color: colors.text, fontSize: 14, fontWeight: '600' },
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
  });