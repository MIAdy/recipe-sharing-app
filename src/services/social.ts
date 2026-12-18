import { supabase } from '../../lib/supabase';
import { fetchRecipes } from './recipes';
import type { RecipeListItem } from '../types/recipe';

// ============================================================
// Saji: service fitur tambahan (profil publik, follow, rating,
// shopping list, konversi satuan). Terpisah dari recipes.ts.
// ============================================================

// ---------- Profil publik & follow ----------

export type PublicProfile = {
  id: string;
  username: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  recipeCount: number;
  totalLikes: number;
  followerCount: number;
  followingCount: number;
  isFollowing: boolean;
};

type ProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
};

export async function fetchPublicProfile(
  profileId: string,
  currentUserId?: string,
): Promise<PublicProfile | null> {
  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url, bio')
    .eq('id', profileId)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profileData) return null;
  const profile = profileData as ProfileRow;

  const { data: recipeRows, error: recipeError } = await supabase
    .from('recipes')
    .select('id')
    .eq('user_id', profileId);
  if (recipeError) throw recipeError;
  const recipeIds = (recipeRows as { id: string }[]).map((row) => row.id);

  const likesQuery =
    recipeIds.length > 0
      ? supabase
          .from('recipe_likes')
          .select('*', { count: 'exact', head: true })
          .in('recipe_id', recipeIds)
      : Promise.resolve({ count: 0, error: null });

  const followingQuery = currentUserId
    ? supabase
        .from('user_follows')
        .select('follower_id')
        .eq('follower_id', currentUserId)
        .eq('following_id', profileId)
        .maybeSingle()
    : Promise.resolve({ data: null, error: null });

  const [likesResult, followersResult, followingCountResult, isFollowingResult] =
    await Promise.all([
      likesQuery,
      supabase
        .from('user_follows')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', profileId),
      supabase
        .from('user_follows')
        .select('*', { count: 'exact', head: true })
        .eq('follower_id', profileId),
      followingQuery,
    ]);
  if (likesResult.error) throw likesResult.error;
  if (followersResult.error) throw followersResult.error;
  if (followingCountResult.error) throw followingCountResult.error;
  if (isFollowingResult.error) throw isFollowingResult.error;

  return {
    id: profile.id,
    username: profile.username,
    fullName: profile.full_name,
    avatarUrl: profile.avatar_url,
    bio: profile.bio,
    recipeCount: recipeIds.length,
    totalLikes: likesResult.count ?? 0,
    followerCount: followersResult.count ?? 0,
    followingCount: followingCountResult.count ?? 0,
    isFollowing: Boolean(isFollowingResult.data),
  };
}

export async function fetchUserRecipes(
  profileId: string,
  currentUserId?: string,
): Promise<RecipeListItem[]> {
  const recipes = await fetchRecipes(currentUserId);
  return recipes.filter((recipe) => recipe.userId === profileId);
}

export async function followUser(
  followerId: string,
  followingId: string,
): Promise<void> {
  const { error } = await supabase
    .from('user_follows')
    .insert({ follower_id: followerId, following_id: followingId });
  if (error) throw error;
}

export async function unfollowUser(
  followerId: string,
  followingId: string,
): Promise<void> {
  const { error } = await supabase
    .from('user_follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('following_id', followingId);
  if (error) throw error;
}

// ---------- Rating ----------

export type RecipeRatingSummary = {
  average: number | null;
  count: number;
  myRating: number | null;
};

type RatingRow = {
  recipe_id: string;
  user_id: string;
  rating: number;
};

export async function fetchRatingSummary(
  recipeId: string,
  currentUserId?: string,
): Promise<RecipeRatingSummary> {
  const { data, error } = await supabase
    .from('recipe_ratings')
    .select('recipe_id, user_id, rating')
    .eq('recipe_id', recipeId);
  if (error) throw error;
  const rows = data as RatingRow[];

  const count = rows.length;
  const average =
    count > 0 ? rows.reduce((sum, row) => sum + row.rating, 0) / count : null;
  const mine = currentUserId
    ? rows.find((row) => row.user_id === currentUserId)
    : undefined;

  return { average, count, myRating: mine ? mine.rating : null };
}

export async function rateRecipe(
  userId: string,
  recipeId: string,
  rating: number,
): Promise<void> {
  const { error } = await supabase
    .from('recipe_ratings')
    .upsert(
      { user_id: userId, recipe_id: recipeId, rating },
      { onConflict: 'user_id,recipe_id' },
    );
  if (error) throw error;
}

export async function fetchRatingSummaries(
  recipeIds: string[],
): Promise<Record<string, { average: number | null; count: number }>> {
  const summaries: Record<string, { average: number | null; count: number }> =
    {};
  if (recipeIds.length === 0) return summaries;

  const { data, error } = await supabase
    .from('recipe_ratings')
    .select('recipe_id, user_id, rating')
    .in('recipe_id', recipeIds);
  if (error) throw error;
  const rows = data as RatingRow[];

  const totals: Record<string, { sum: number; count: number }> = {};
  for (const row of rows) {
    const entry = totals[row.recipe_id] ?? { sum: 0, count: 0 };
    entry.sum += row.rating;
    entry.count += 1;
    totals[row.recipe_id] = entry;
  }
  for (const recipeId of recipeIds) {
    const entry = totals[recipeId];
    summaries[recipeId] = entry
      ? { average: entry.sum / entry.count, count: entry.count }
      : { average: null, count: 0 };
  }
  return summaries;
}

// ---------- Shopping list ----------

export type ShoppingItem = {
  id: string;
  recipeId: string | null;
  name: string;
  amount: number | null;
  unit: string | null;
  isChecked: boolean;
  createdAt: string;
};

export type NewShoppingItem = {
  name: string;
  amount: number | null;
  unit: string | null;
};

type ShoppingRow = {
  id: string;
  recipe_id: string | null;
  name: string;
  amount: number | string | null;
  unit: string | null;
  is_checked: boolean;
  created_at: string;
};

function mapShoppingRow(row: ShoppingRow): ShoppingItem {
  return {
    id: row.id,
    recipeId: row.recipe_id,
    name: row.name,
    amount: row.amount === null ? null : Number(row.amount),
    unit: row.unit,
    isChecked: row.is_checked,
    createdAt: row.created_at,
  };
}

export async function fetchShoppingList(
  userId: string,
): Promise<ShoppingItem[]> {
  const { data, error } = await supabase
    .from('shopping_list_items')
    .select('id, recipe_id, name, amount, unit, is_checked, created_at')
    .eq('user_id', userId)
    .order('is_checked', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as ShoppingRow[]).map(mapShoppingRow);
}

export async function addShoppingItems(
  userId: string,
  recipeId: string | null,
  items: NewShoppingItem[],
): Promise<void> {
  if (items.length === 0) return;
  const { error } = await supabase.from('shopping_list_items').insert(
    items.map((item) => ({
      user_id: userId,
      recipe_id: recipeId,
      name: item.name,
      amount: item.amount,
      unit: item.unit,
    })),
  );
  if (error) throw error;
}

export async function toggleShoppingItem(
  id: string,
  isChecked: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('shopping_list_items')
    .update({ is_checked: isChecked })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteShoppingItem(id: string): Promise<void> {
  const { error } = await supabase
    .from('shopping_list_items')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

export async function clearCheckedShoppingItems(
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('shopping_list_items')
    .delete()
    .eq('user_id', userId)
    .eq('is_checked', true);
  if (error) throw error;
}

// ---------- Konversi satuan ----------

export type MeasurementSystem = 'metric' | 'imperial';

const IMPERIAL_CONVERSIONS: Record<string, { factor: number; unit: string }> =
  {
    g: { factor: 0.035274, unit: 'oz' },
    kg: { factor: 2.20462, unit: 'lb' },
    ml: { factor: 0.033814, unit: 'fl oz' },
    l: { factor: 4.22675, unit: 'cup' },
  };

export function convertAmount(
  amount: number | null,
  unit: string | null,
  system: MeasurementSystem,
): { amount: number | null; unit: string | null } {
  if (amount === null || unit === null || system === 'metric') {
    return { amount, unit };
  }
  const conversion = IMPERIAL_CONVERSIONS[unit.trim().toLowerCase()];
  if (!conversion) return { amount, unit };
  return { amount: amount * conversion.factor, unit: conversion.unit };
}

export function formatAmount(amount: number | null): string {
  if (amount === null || Number.isNaN(amount)) return '';
  const rounded = Math.round(amount * 100) / 100;
  return String(rounded);
}