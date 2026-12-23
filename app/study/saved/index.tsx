import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '@/lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export default function SavedItemsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const bookmarks = useAppStore(s => s.bookmarks);
  const mistakes = useAppStore(s => s.mistakes);

  const entries: {
    title: string;
    desc: string;
    count: number;
    icon: IconName;
    color: string;
    route: string;
  }[] = [
    {
      title: 'Bookmarks',
      desc: 'Questions you saved for later revision',
      count: bookmarks.length,
      icon: 'bookmark',
      color: '#2563eb',
      route: '/study/bookmarks',
    },
    {
      title: 'Mistakes',
      desc: 'Wrong answers with spaced-repetition review',
      count: Object.keys(mistakes).length,
      icon: 'alert-circle',
      color: '#ef4444',
      route: '/study/mistakes',
    },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Saved Items' }} />
      <Text style={styles.subtitle}>
        Everything you saved or got wrong, in one place. Both lists are stored on this device only.
      </Text>
      {entries.map(entry => (
        <TouchableOpacity
          key={entry.title}
          style={styles.card}
          onPress={() => router.push(entry.route as never)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`Open ${entry.title}`}
        >
          <View style={[styles.iconWrap, { backgroundColor: `${entry.color}18` }]}>
            <Ionicons name={entry.icon} size={24} color={entry.color} />
          </View>
          <View style={styles.body}>
            <Text style={styles.title}>{entry.title}</Text>
            <Text style={styles.desc}>{entry.desc}</Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{entry.count}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  subtitle: { fontSize: 13, color: t.textSub, lineHeight: 19, marginBottom: 16 },
  card: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 10,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  body: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '700' as const, color: t.text },
  desc: { fontSize: 12, color: t.textSub, marginTop: 2 },
  countPill: {
    minWidth: 26,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: t.elevated,
    borderWidth: 1,
    borderColor: t.border,
    alignItems: 'center' as const,
  },
  countText: { fontSize: 12, fontWeight: '700' as const, color: t.textSub },
});
