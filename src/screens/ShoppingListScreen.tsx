import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import { FadeInItem, SkeletonBlock } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  addShoppingItems,
  clearCheckedShoppingItems,
  convertAmount,
  deleteShoppingItem,
  fetchShoppingList,
  formatAmount,
  toggleShoppingItem,
  type MeasurementSystem,
  type ShoppingItem,
} from '../services/social';
import { fonts, type AppColors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/types';

function sortItems(items: ShoppingItem[]): ShoppingItem[] {
  return [...items].sort((a, b) => {
    if (a.isChecked !== b.isChecked) return a.isChecked ? 1 : -1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export default function ShoppingListScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isGuest } = useAuth();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [units, setUnits] = useState<MeasurementSystem>('metric');
  const [newItemName, setNewItemName] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const savedUnits = await AsyncStorage.getItem('saji:units');
      setUnits(savedUnits === 'Imperial' ? 'imperial' : 'metric');
      if (user) {
        setItems(sortItems(await fetchShoppingList(user.id)));
      }
    } catch (error) {
      Alert.alert(
        'Could not load shopping list',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleToggle(item: ShoppingItem) {
    const nextChecked = !item.isChecked;
    setItems((current) =>
      sortItems(
        current.map((entry) =>
          entry.id === item.id ? { ...entry, isChecked: nextChecked } : entry,
        ),
      ),
    );
    try {
      await toggleShoppingItem(item.id, nextChecked);
    } catch {
      load();
    }
  }

  async function handleDelete(item: ShoppingItem) {
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    try {
      await deleteShoppingItem(item.id);
    } catch {
      load();
    }
  }

  async function handleClearChecked() {
    if (!user) return;
    setItems((current) => current.filter((entry) => !entry.isChecked));
    try {
      await clearCheckedShoppingItems(user.id);
    } catch {
      load();
    }
  }

  async function handleAdd() {
    const name = newItemName.trim();
    if (!user || !name || adding) return;
    setAdding(true);
    try {
      await addShoppingItems(user.id, null, [
        { name, amount: null, unit: null },
      ]);
      setNewItemName('');
      setItems(sortItems(await fetchShoppingList(user.id)));
    } catch (error) {
      Alert.alert(
        'Could not add item',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setAdding(false);
    }
  }

  const checkedCount = items.filter((item) => item.isChecked).length;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.iconButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Shopping List</Text>
        <View style={styles.iconSpacer} />
      </View>

      {isGuest || !user ? (
        <View style={styles.guestBox}>
          <View style={styles.banner}>
            <Text style={styles.bannerText}>login for access this feature</Text>
          </View>
          <AppButton title="Log-in" onPress={() => navigation.navigate('Login')} />
        </View>
      ) : (
        <>
          <FadeInItem index={0}>
            <View style={styles.addRow}>
              <TextInput
                style={styles.input}
                value={newItemName}
                onChangeText={setNewItemName}
                placeholder="Add an item, e.g. Eggs"
                placeholderTextColor={colors.muted}
                returnKeyType="done"
                onSubmitEditing={handleAdd}
              />
              <Pressable
                style={[styles.addButton, adding && styles.addButtonDisabled]}
                onPress={handleAdd}
                disabled={adding}
              >
                <Ionicons name="add" size={20} color="#1C1A18" />
                <Text style={styles.addButtonText}>Add</Text>
              </Pressable>
            </View>
          </FadeInItem>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>
              {items.length} items · {checkedCount} checked
            </Text>
            {checkedCount > 0 && (
              <Pressable onPress={handleClearChecked}>
                <Text style={styles.clearText}>Clear checked</Text>
              </Pressable>
            )}
          </View>

          <FlatList
            data={loading ? [] : items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={() =>
              loading ? (
                <View style={styles.skeletonList}>
                  {[0, 1, 2, 3].map((index) => (
                    <FadeInItem key={index} index={index}>
                      <SkeletonBlock style={styles.skeletonRow} />
                    </FadeInItem>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyBox}>
                  <Ionicons name="cart-outline" size={48} color={colors.muted} />
                  <Text style={styles.emptyTitle}>Your list is empty</Text>
                  <Text style={styles.emptyText}>
                    Add items above, or open a recipe and tap Add to Shopping
                    List.
                  </Text>
                </View>
              )
            }
            renderItem={({ item, index }) => {
              const converted = convertAmount(item.amount, item.unit, units);
              const amountText =
                converted.amount !== null
                  ? `${formatAmount(converted.amount)} ${converted.unit ?? ''}`.trim()
                  : '';
              return (
                <FadeInItem index={index}>
                  <View style={styles.card}>
                    <Pressable
                      style={[
                        styles.checkbox,
                        item.isChecked && styles.checkboxChecked,
                      ]}
                      onPress={() => handleToggle(item)}
                    >
                      {item.isChecked && (
                        <Ionicons name="checkmark" size={18} color="#1C1A18" />
                      )}
                    </Pressable>
                    <View style={styles.itemBody}>
                      <Text
                        style={[
                          styles.itemName,
                          item.isChecked && styles.itemNameChecked,
                        ]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      {!!amountText && (
                        <Text style={styles.itemAmount}>{amountText}</Text>
                      )}
                    </View>
                    <Pressable
                      style={styles.deleteButton}
                      onPress={() => handleDelete(item)}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={20}
                        color={colors.danger}
                      />
                    </Pressable>
                  </View>
                </FadeInItem>
              );
            }}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 14,
      gap: 12,
    },
    iconButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconSpacer: { width: 44 },
    title: {
      flex: 1,
      textAlign: 'center',
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 26,
      fontWeight: '700',
    },
    guestBox: { paddingHorizontal: 20, gap: 14, marginTop: 10 },
    banner: {
      backgroundColor: colors.dangerBackground,
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      alignItems: 'center',
    },
    bannerText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
    addRow: {
      flexDirection: 'row',
      gap: 10,
      paddingHorizontal: 20,
      marginTop: 6,
    },
    input: {
      flex: 1,
      height: 52,
      borderRadius: 16,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      color: colors.text,
      fontSize: 15,
    },
    addButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primary,
      borderRadius: 16,
      paddingHorizontal: 18,
      height: 52,
    },
    addButtonDisabled: { opacity: 0.5 },
    addButtonText: { color: '#1C1A18', fontSize: 15, fontWeight: '700' },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      marginTop: 16,
      marginBottom: 12,
    },
    summaryText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
    clearText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
    list: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      padding: 14,
    },
    checkbox: {
      width: 28,
      height: 28,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: { backgroundColor: colors.primary },
    itemBody: { flex: 1, minWidth: 0, gap: 2 },
    itemName: { color: colors.text, fontSize: 16, fontWeight: '600' },
    itemNameChecked: {
      color: colors.muted,
      textDecorationLine: 'line-through',
    },
    itemAmount: { color: colors.primary, fontSize: 13, fontWeight: '600' },
    deleteButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    skeletonList: { gap: 12 },
    skeletonRow: { height: 62, borderRadius: 18 },
    emptyBox: { alignItems: 'center', gap: 8, marginTop: 50, paddingHorizontal: 30 },
    emptyTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 22,
      fontWeight: '700',
    },
    emptyText: {
      color: colors.muted,
      fontSize: 14,
      lineHeight: 21,
      textAlign: 'center',
    },
  });