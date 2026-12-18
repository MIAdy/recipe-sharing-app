export type Category = {
  id: number;
  name: string;
  slug: string;
};

export type Difficulty = 'easy' | 'medium' | 'hard';

export type RecipeListItem = {
  id: string;
  userId: string;
  categoryId: number | null;
  categoryName: string | null;
  title: string;
  description: string | null;
  imageUrl: string | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  servings: number | null;
  difficulty: Difficulty;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
};