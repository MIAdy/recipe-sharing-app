export type RootStackParamList = {
  Landing: undefined; Login: undefined; Register: undefined; Main: undefined;
  RecipeDetail: { recipeId: string }; EditRecipe: { recipeId: string };
  Comments: { recipeId: string }; Settings: undefined; EditProfile: undefined;
  Notifications: undefined;
  PublicProfile: { profileId: string };
  CookingMode: { recipeId: string };
  ShoppingList: undefined;
};
export type MainTabParamList = {
  Home: undefined; Search: undefined; Create: undefined; Favorites: undefined; Profile: undefined;
};