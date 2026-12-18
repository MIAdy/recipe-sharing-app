import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { fonts, type AppColors } from '../theme/colors';

type Props = {
  size?: number;
};

export default function Logo({ size = 34 }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);

  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name="chef-hat" size={size} color={colors.primary} />
      <Text style={[styles.text, { fontSize: size }]}>Saji</Text>
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    text: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontWeight: '700',
    },
  });