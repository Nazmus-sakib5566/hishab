import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/constants/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'পাওয়া যায়নি' }} />
      <View style={styles.container}>
        <Text style={styles.title}>পৃষ্ঠাটি পাওয়া যায়নি।</Text>
        <Link href="/(tabs)" style={styles.link}>
          <Text style={styles.linkText}>হোম স্ক্রিনে ফিরে যান</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: Colors.background,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  link: {
    marginTop: 15,
    paddingVertical: 12,
  },
  linkText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primaryBlue,
  },
});
