import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommentsSkeleton, FadeInItem } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import {
  addComment,
  deleteComment,
  fetchComments,
  fetchRecipeDetail,
  updateComment,
  type RecipeComment,
} from '../services/recipes';
import { fonts, type AppColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import type { RootStackParamList } from '../navigation/types';

type CommentsRoute = RouteProp<RootStackParamList, 'Comments'>;

function relativeTime(date: string) {
  const minutes = Math.max(1, Math.floor((Date.now() - +new Date(date)) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

export default function CommentsScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const route = useRoute<CommentsRoute>();
  const navigation = useNavigation();
  const { user } = useAuth();
  const [comments, setComments] = useState<RecipeComment[]>([]);
  const [recipeTitle, setRecipeTitle] = useState('');
  const [recipeImage, setRecipeImage] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [commentData, recipe] = await Promise.all([
        fetchComments(route.params.recipeId),
        fetchRecipeDetail(route.params.recipeId, user?.id),
      ]);
      setComments(commentData);
      setRecipeTitle(recipe.title);
      setRecipeImage(recipe.imageUrl);
    } catch (error: any) {
      Alert.alert('Gagal memuat komentar', error.message ?? 'Coba lagi ya.');
    } finally {
      setLoading(false);
    }
  }, [route.params.recipeId, user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function send() {
    if (!user || !draft.trim()) return;
    setSending(true);
    try {
      if (editingId) {
        await updateComment(editingId, draft.trim());
      } else {
        await addComment(route.params.recipeId, user.id, draft.trim());
      }
      setDraft('');
      setEditingId(null);
      await load();
    } catch (error: any) {
      Alert.alert('Gagal mengirim komentar', error.message ?? 'Coba lagi ya.');
    } finally {
      setSending(false);
    }
  }

  function confirmDelete(comment: RecipeComment) {
    Alert.alert('Delete comment?', 'Komentar ini akan dihapus.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteComment(comment.id);
          load();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.title}>Comments ({comments.length})</Text>
        </View>

        <View style={styles.recipeCard}>
          {recipeImage ? (
            <Image source={{ uri: recipeImage }} style={styles.recipeImage} />
          ) : (
            <View style={[styles.recipeImage, styles.placeholder]}>
              <Ionicons name="restaurant-outline" size={24} color={colors.primary} />
            </View>
          )}
          <Text style={styles.recipeTitle} numberOfLines={2}>
            {recipeTitle}
          </Text>
        </View>

        {loading ? (
          <CommentsSkeleton />
        ) : (
          <FlatList
            data={comments}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>Belum ada komentar. Jadi yang pertama ya.</Text>
            }
            renderItem={({ item, index }) => {
              const mine = item.userId === user?.id;
              return (
                <FadeInItem index={index}>
                  <View style={[styles.comment, mine && styles.myComment]}>
                    {item.authorAvatarUrl ? (
                      <Image
                        source={{ uri: item.authorAvatarUrl }}
                        style={styles.avatarImage}
                      />
                    ) : (
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                          {item.authorName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.commentBody}>
                      <View style={styles.commentHeader}>
                        <View style={styles.nameRow}>
                          <Text style={styles.author}>{item.authorName}</Text>
                          {mine && (
                            <View style={styles.youBadge}>
                              <Text style={styles.youText}>You</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.time}>{relativeTime(item.createdAt)}</Text>
                      </View>
                      <Text style={styles.content}>{item.content}</Text>
                      {mine && (
                        <View style={styles.actions}>
                          <Pressable
                            style={styles.action}
                            onPress={() => {
                              setEditingId(item.id);
                              setDraft(item.content);
                            }}
                          >
                            <Ionicons name="pencil-outline" size={16} color={colors.primary} />
                            <Text style={styles.editText}>Edit</Text>
                          </Pressable>
                          <Pressable style={styles.action} onPress={() => confirmDelete(item)}>
                            <Ionicons name="trash-outline" size={16} color={colors.danger} />
                            <Text style={styles.deleteText}>Delete</Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  </View>
                </FadeInItem>
              );
            }}
          />
        )}

        <View style={styles.composer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.email ?? 'C').charAt(0).toUpperCase()}
            </Text>
          </View>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a comment..."
            placeholderTextColor={colors.muted}
            style={styles.input}
            multiline
          />
          <Pressable
            style={[styles.sendButton, (!draft.trim() || sending) && styles.disabled]}
            onPress={send}
            disabled={!draft.trim() || sending}
          >
            <Ionicons name="send" size={20} color="#1C1A18" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  flex: { flex: 1 },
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
    fontSize: 28,
    fontWeight: '700',
  },
  recipeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 12,
    marginTop: 18,
  },
  recipeImage: { width: 56, height: 56, borderRadius: 12 },
  placeholder: {
    backgroundColor: colors.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipeTitle: { color: colors.text, fontSize: 17, fontWeight: '700', flex: 1 },
  list: { gap: 18, paddingTop: 20, paddingBottom: 20 },
  comment: { flexDirection: 'row', gap: 12 },
  myComment: {
    backgroundColor: colors.dangerBackground,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 20,
    padding: 14,
    marginHorizontal: -6,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: { width: 42, height: 42, borderRadius: 21 },
  avatarText: { color: '#1C1A18', fontWeight: '800' },
  commentBody: { flex: 1, gap: 5 },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  author: { color: colors.text, fontSize: 15, fontWeight: '700' },
  youBadge: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  youText: { color: '#1C1A18', fontSize: 11, fontWeight: '700' },
  time: { color: colors.muted, fontSize: 12 },
  content: { color: colors.text, fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 18, marginTop: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  editText: { color: colors.primary, fontWeight: '600' },
  deleteText: { color: colors.danger, fontWeight: '600' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    minHeight: 52,
    maxHeight: 110,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 15,
  },
  sendButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.55 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 50 },
});