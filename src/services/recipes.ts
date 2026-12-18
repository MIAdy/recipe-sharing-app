import { supabase } from '../../lib/supabase';
import type { Category, Difficulty, RecipeListItem } from '../types/recipe';

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug')
    .order('name');

  if (error) throw error;
  return data ?? [];
}

export async function fetchRecipes(
  currentUserId?: string | null,
): Promise<RecipeListItem[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select(
      'id, user_id, category_id, title, description, image_url, prep_time_minutes, cook_time_minutes, servings, difficulty, created_at, categories(name), recipe_likes(count)',
    )
    .order('created_at', { ascending: false });

  if (error) throw error;

  let likedIds = new Set<string>();
  let bookmarkedIds = new Set<string>();

  if (currentUserId) {
    const [likesResult, bookmarksResult] = await Promise.all([
      supabase
        .from('recipe_likes')
        .select('recipe_id')
        .eq('user_id', currentUserId),
      supabase
        .from('recipe_bookmarks')
        .select('recipe_id')
        .eq('user_id', currentUserId),
    ]);

    if (likesResult.error) throw likesResult.error;
    if (bookmarksResult.error) throw bookmarksResult.error;

    likedIds = new Set((likesResult.data ?? []).map((row) => row.recipe_id));
    bookmarkedIds = new Set(
      (bookmarksResult.data ?? []).map((row) => row.recipe_id),
    );
  }

  return (data ?? []).map((row: any) => ({
    id: row.id,
    userId: row.user_id,
    categoryId: row.category_id,
    categoryName: row.categories?.name ?? null,
    title: row.title,
    description: row.description,
    imageUrl: row.image_url,
    prepTimeMinutes: row.prep_time_minutes,
    cookTimeMinutes: row.cook_time_minutes,
    servings: row.servings,
    difficulty: row.difficulty,
    createdAt: row.created_at,
    likeCount: row.recipe_likes?.[0]?.count ?? 0,
    likedByMe: likedIds.has(row.id),
    bookmarkedByMe: bookmarkedIds.has(row.id),
  }));
}

export async function toggleLike(
  userId: string,
  recipeId: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  if (currentlyLiked) {
    const { error } = await supabase
      .from('recipe_likes')
      .delete()
      .eq('user_id', userId)
      .eq('recipe_id', recipeId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from('recipe_likes')
    .insert({ user_id: userId, recipe_id: recipeId });
  if (error) throw error;
  return true;
}

export async function toggleBookmark(
  userId: string,
  recipeId: string,
  currentlyBookmarked: boolean,
): Promise<boolean> {
  if (currentlyBookmarked) {
    const { error } = await supabase
      .from('recipe_bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('recipe_id', recipeId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from('recipe_bookmarks')
    .insert({ user_id: userId, recipe_id: recipeId });
  if (error) throw error;
  return true;
}

export type RecipeIngredient = {
  id: string;
  name: string;
  amount: number | null;
  unit: string | null;
  sortOrder: number;
};

export type RecipeStep = {
  id: string;
  stepNumber: number;
  instruction: string;
  imageUrl: string | null;
};

export type RecipeDetail = RecipeListItem & {
  authorName: string;
  authorAvatarUrl: string | null;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
};

export async function fetchRecipeDetail(
  recipeId: string,
  currentUserId?: string | null,
): Promise<RecipeDetail> {
  const recipes = await fetchRecipes(currentUserId);
  const recipe = recipes.find((item) => item.id === recipeId);
  if (!recipe) throw new Error('Resep tidak ditemukan.');

  const [authorResult, ingredientsResult, stepsResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name, username, avatar_url')
      .eq('id', recipe.userId)
      .single(),
    supabase
      .from('recipe_ingredients')
      .select('id, name, amount, unit, sort_order')
      .eq('recipe_id', recipeId)
      .order('sort_order'),
    supabase
      .from('recipe_steps')
      .select('id, step_number, instruction, image_url')
      .eq('recipe_id', recipeId)
      .order('step_number'),
  ]);

  if (ingredientsResult.error) throw ingredientsResult.error;
  if (stepsResult.error) throw stepsResult.error;

  return {
    ...recipe,
    authorName:
      authorResult.data?.full_name || authorResult.data?.username || 'Chef',
    authorAvatarUrl: authorResult.data?.avatar_url ?? null,
    ingredients: (ingredientsResult.data ?? []).map((row: any) => ({
      id: row.id,
      name: row.name,
      amount: row.amount,
      unit: row.unit,
      sortOrder: row.sort_order,
    })),
    steps: (stepsResult.data ?? []).map((row: any) => ({
      id: row.id,
      stepNumber: row.step_number,
      instruction: row.instruction,
      imageUrl: row.image_url,
    })),
  };
}

export type NewIngredient = {
  name: string;
  amount: number | null;
  unit: string | null;
};

export type NewStep = {
  instruction: string;
  imageUrl: string | null;
};

export type NewRecipe = {
  userId: string;
  categoryId: number | null;
  title: string;
  description: string;
  imageUrl: string | null;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  difficulty: Difficulty;
  ingredients: NewIngredient[];
  steps: NewStep[];
};

function decodeBase64(base64: string): Uint8Array {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = chars.indexOf(clean[i]);
    const b = chars.indexOf(clean[i + 1]);
    const c = clean[i + 2] === '=' ? 0 : chars.indexOf(clean[i + 2]);
    const d = clean[i + 3] === '=' ? 0 : chars.indexOf(clean[i + 3]);
    bytes.push((a << 2) | (b >> 4));
    if (clean[i + 2] !== '=') bytes.push(((b & 15) << 4) | (c >> 2));
    if (clean[i + 3] !== '=') bytes.push(((c & 3) << 6) | d);
  }
  return new Uint8Array(bytes);
}

export async function uploadRecipeImage(
  userId: string,
  base64: string,
  mimeType: string,
): Promise<string> {
  const extension = mimeType.includes('png') ? 'png' : 'jpg';
  const path = `${userId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${extension}`;
  const { error } = await supabase.storage
    .from('recipe-images')
    .upload(path, decodeBase64(base64), { contentType: mimeType });
  if (error) throw error;
  const { data } = supabase.storage.from('recipe-images').getPublicUrl(path);
  return data.publicUrl;
}

export async function createRecipe(input: NewRecipe): Promise<string> {
  const { data: recipe, error } = await supabase
    .from('recipes')
    .insert({
      user_id: input.userId,
      category_id: input.categoryId,
      title: input.title,
      description: input.description || null,
      image_url: input.imageUrl,
      prep_time_minutes: input.prepTimeMinutes,
      cook_time_minutes: input.cookTimeMinutes,
      servings: input.servings,
      difficulty: input.difficulty,
    })
    .select('id')
    .single();
  if (error) throw error;

  if (input.ingredients.length > 0) {
    const { error: ingredientError } = await supabase
      .from('recipe_ingredients')
      .insert(
        input.ingredients.map((item, index) => ({
          recipe_id: recipe.id,
          name: item.name,
          amount: item.amount,
          unit: item.unit,
          sort_order: index + 1,
        })),
      );
    if (ingredientError) throw ingredientError;
  }

  if (input.steps.length > 0) {
    const { error: stepError } = await supabase.from('recipe_steps').insert(
      input.steps.map((step, index) => ({
        recipe_id: recipe.id,
        step_number: index + 1,
        instruction: step.instruction,
        image_url: step.imageUrl,
      })),
    );
    if (stepError) throw stepError;
  }

  return recipe.id;
}

export type RecipeComment = {
  id: string;
  userId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  content: string;
  createdAt: string;
};

export async function fetchComments(recipeId: string): Promise<RecipeComment[]> {
  const [{ data, error }, profiles] = await Promise.all([
    supabase
      .from('recipe_comments')
      .select('id, user_id, content, created_at')
      .eq('recipe_id', recipeId)
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name, username, avatar_url'),
  ]);
  if (error) throw error;
  const names: Record<string, string> = {};
  const avatars: Record<string, string | null> = {};
  (profiles.data ?? []).forEach((profile: any) => {
    names[profile.id] = profile.full_name || profile.username || 'Chef';
    avatars[profile.id] = profile.avatar_url ?? null;
  });
  return (data ?? []).map((row: any) => ({
    id: row.id,
    userId: row.user_id,
    authorName: names[row.user_id] ?? 'Chef',
    authorAvatarUrl: avatars[row.user_id] ?? null,
    content: row.content,
    createdAt: row.created_at,
  }));
}

export async function addComment(recipeId: string, userId: string, content: string) {
  const { error } = await supabase
    .from('recipe_comments')
    .insert({ recipe_id: recipeId, user_id: userId, content });
  if (error) throw error;
}

export async function updateComment(commentId: string, content: string) {
  const { error } = await supabase
    .from('recipe_comments')
    .update({ content })
    .eq('id', commentId);
  if (error) throw error;
}

export async function deleteComment(commentId: string) {
  const { error } = await supabase
    .from('recipe_comments')
    .delete()
    .eq('id', commentId);
  if (error) throw error;
}

export async function updateRecipe(recipeId: string, input: NewRecipe) {
  const { error } = await supabase
    .from('recipes')
    .update({
      category_id: input.categoryId,
      title: input.title,
      description: input.description || null,
      image_url: input.imageUrl,
      prep_time_minutes: input.prepTimeMinutes,
      cook_time_minutes: input.cookTimeMinutes,
      servings: input.servings,
      difficulty: input.difficulty,
    })
    .eq('id', recipeId);
  if (error) throw error;

  await supabase.from('recipe_ingredients').delete().eq('recipe_id', recipeId);
  await supabase.from('recipe_steps').delete().eq('recipe_id', recipeId);

  if (input.ingredients.length > 0) {
    const { error: ingredientError } = await supabase
      .from('recipe_ingredients')
      .insert(
        input.ingredients.map((item, index) => ({
          recipe_id: recipeId,
          name: item.name,
          amount: item.amount,
          unit: item.unit,
          sort_order: index + 1,
        })),
      );
    if (ingredientError) throw ingredientError;
  }

  if (input.steps.length > 0) {
    const { error: stepError } = await supabase.from('recipe_steps').insert(
      input.steps.map((step, index) => ({
        recipe_id: recipeId,
        step_number: index + 1,
        instruction: step.instruction,
        image_url: step.imageUrl,
      })),
    );
    if (stepError) throw stepError;
  }
}

export async function deleteRecipe(recipeId: string) {
  const { error } = await supabase.from('recipes').delete().eq('id', recipeId);
  if (error) throw error;
}