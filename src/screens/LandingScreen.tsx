import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import Logo from '../components/Logo';
import { useTheme } from '../context/ThemeContext';
import { fonts, type AppColors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Landing'>;

export default function LandingScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);

  return (
    <View style={styles.container}>
      <ImageBackground
        source={require('../../assets/landing-food.png')}
        style={styles.photo}
        resizeMode="cover"
      >
        <View style={styles.photoOverlay} />
      </ImageBackground>

      <SafeAreaView style={styles.content} edges={['bottom']}>
        <Logo size={36} />
        <Text style={styles.title}>Welcome to Saji</Text>
        <Text style={styles.subtitle}>
          Discover recipes and share your culinary creations.
        </Text>

        <View style={styles.buttons}>
          <AppButton
            title="Explore Recipes"
            variant="white"
            onPress={() => navigation.navigate('Main')}
          />
          <AppButton title="Log-in" onPress={() => navigation.navigate('Login')} />
          <AppButton
            title="Register"
            onPress={() => navigation.navigate('Register')}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    photo: {
      height: 300,
    },
    photoOverlay: {
      flex: 1,
      backgroundColor: 'rgba(18, 17, 16, 0.25)',
    },
    content: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 20,
      paddingTop: 24,
      paddingBottom: 24,
    },
    title: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 36,
      fontWeight: '700',
      marginTop: 18,
    },
    subtitle: {
      color: colors.muted,
      fontSize: 15,
      lineHeight: 22,
      marginTop: 8,
    },
    buttons: {
      gap: 14,
      marginTop: 28,
    },
  });