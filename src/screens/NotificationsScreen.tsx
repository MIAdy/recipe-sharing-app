import { useCallback, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInItem } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import { fonts, type AppColors } from '../theme/colors';
import { supabase } from '../../lib/supabase';

type NotificationItem = {
  id: string; type: string; title: string; body: string | null;
  recipe_id: string | null; actor_id: string | null;
  is_read: boolean; created_at: string;
  actorName: string; actorAvatar: string | null;
};

type NotificationRow = Omit<NotificationItem, 'actorName' | 'actorAvatar'>;
type ActorProfile = {
  id: string; full_name: string | null;
  username: string | null; avatar_url: string | null;
};

const TYPE_ICONS: Record<string, { icon: 'heart' | 'bookmark' | 'chatbubble' | 'person-add' | 'star' | 'notifications'; color: string }> = {
  like: { icon: 'heart', color: '#E07A5F' },
  bookmark: { icon: 'bookmark', color: '#D9A441' },
  comment: { icon: 'chatbubble', color: '#5FB878' },
  follow: { icon: 'person-add', color: '#7FB3D5' },
  rating: { icon: 'star', color: '#D9A441' },
};

function relativeTime(date: string) {
  const m = Math.max(1, Math.floor((Date.now() - +new Date(date)) / 60000));
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data } = await supabase
      .from('notifications')
      .select('id,type,title,body,recipe_id,is_read,created_at,actor_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);
    const rows = (data ?? []) as NotificationRow[];
    const actorIds = [
      ...new Set(rows.map((r) => r.actor_id).filter((id): id is string => Boolean(id))),
    ];
    const { data: profiles } = actorIds.length
      ? await supabase.from('profiles').select('id,full_name,username,avatar_url').in('id', actorIds)
      : { data: [] as ActorProfile[] };
    const map: Record<string, ActorProfile> = {};
    ((profiles ?? []) as ActorProfile[]).forEach((profile) => { map[profile.id] = profile; });
    setItems(rows.map((r) => ({
      ...r,
      actorName: (r.actor_id && (map[r.actor_id]?.full_name || map[r.actor_id]?.username)) || 'Chef',
      actorAvatar: (r.actor_id && map[r.actor_id]?.avatar_url) || null,
    })));
    setLoading(false);
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function open(item: NotificationItem) {
    if (!item.is_read) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', item.id);
      setItems((cur) => cur.map((i) => (i.id === item.id ? { ...i, is_read: true } : i)));
    }
    if (item.type === 'follow' && item.actor_id) {
      navigation.navigate('PublicProfile', { profileId: item.actor_id });
    } else if (item.recipe_id) {
      navigation.navigate('RecipeDetail', { recipeId: item.recipe_id });
    }
  }

  async function markAllRead() {
    if (!user) return;
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    setItems((cur) => cur.map((i) => ({ ...i, is_read: true })));
  }

  const unread = items.filter((i) => !i.is_read).length;
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.iconButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Notifications</Text>
        {unread > 0 ? (
          <Pressable onPress={markAllRead}><Text style={styles.markAll}>Mark all read</Text></Pressable>
        ) : <View style={{ width: 44 }} />}
      </View>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={() => (
          <Text style={styles.empty}>{loading ? 'Memuat notifikasi...' : user ? 'Belum ada notifikasi.' : 'Login dulu untuk melihat notifikasi.'}</Text>
        )}
        renderItem={({ item, index }) => (
          <FadeInItem index={index}>
            <Pressable onPress={() => open(item)} style={[styles.card, !item.is_read && styles.unread]}>
              <View style={styles.avatarWrap}>
                {item.actorAvatar ? (
                  <Image source={{ uri: item.actorAvatar }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarText}>{item.actorName.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <View style={[styles.typeBadge, { backgroundColor: (TYPE_ICONS[item.type] ?? { color: colors.primary }).color }]}>
                  <Ionicons name={(TYPE_ICONS[item.type] ?? { icon: 'notifications' as const }).icon} size={12} color="#1C1A18" />
                </View>
              </View>
              <View style={styles.body}>
                <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
                {item.body ? <Text style={styles.itemBody} numberOfLines={2}>{item.body}</Text> : null}
                <Text style={styles.time}>{relativeTime(item.created_at)}</Text>
              </View>
              {!item.is_read && <View style={styles.dot} />}
            </Pressable>
          </FadeInItem>
        )}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, gap: 12 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: colors.text, fontFamily: fonts.heading, fontSize: 26, fontWeight: '700' },
  markAll: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  list: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
  card: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 14, alignItems: 'center' },
  unread: { borderColor: colors.primary },
  avatarWrap: { position: 'relative' },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  typeBadge: { position: 'absolute', right: -3, bottom: -3, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  avatarFallback: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#1C1A18', fontWeight: '700', fontSize: 18 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  itemTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  itemBody: { color: colors.muted, fontSize: 14 },
  time: { color: colors.muted, fontSize: 12, marginTop: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40, fontSize: 15 },
});