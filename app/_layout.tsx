import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { Providers } from '../components/Providers';
import { useTheme } from '../lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export default function RootLayout() {
  const theme = useTheme();
  return (
    <Providers>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.headerBg },
          headerTintColor: theme.headerText,
          headerTitleStyle: { fontWeight: '700', fontSize: 18 },
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="about" options={{ title: 'About' }} />
        <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />

        <Stack.Screen name="topics/[topicId]/index" options={{ title: 'Topic' }} />
        <Stack.Screen name="chapter/[topicId]/[chapterId]/index" options={{ title: 'Chapter' }} />

        <Stack.Screen name="quiz/[topicId]/[chapterId]/[setIndex]/index" options={{ title: 'Practice Set' }} />
        <Stack.Screen name="quiz/daily/index" options={{ title: 'Daily Quiz' }} />
        <Stack.Screen name="quiz/daily/play" options={{ title: 'Daily Quiz' }} />
        <Stack.Screen name="quiz/marathon" options={{ title: 'Marathon' }} />
        <Stack.Screen name="quiz/custom" options={{ title: 'Custom Quiz' }} />
        <Stack.Screen
          name="quiz/result/index"
          options={{ title: 'Quiz Result', headerBackVisible: false, gestureEnabled: false }}
        />

        <Stack.Screen name="mock/[mockId]" options={{ title: 'Mock Test' }} />

        <Stack.Screen name="study/master-notes/index" options={{ title: 'Master Notes' }} />
        <Stack.Screen name="study/master-notes/[subjectId]/index" options={{ title: 'Master Notes' }} />
        <Stack.Screen name="study/master-notes/[subjectId]/[chapterId]" options={{ title: 'Master Notes' }} />

        <Stack.Screen name="study/oneliners/index" options={{ title: 'One-Liners' }} />
        <Stack.Screen name="study/oneliners/[subjectId]/index" options={{ title: 'One-Liners' }} />
        <Stack.Screen name="study/oneliners/[subjectId]/[chapterId]" options={{ title: 'One-Liners' }} />

        <Stack.Screen name="study/flashcards/index" options={{ title: 'Flashcards' }} />
        <Stack.Screen name="study/flashcards/[topicId]/index" options={{ title: 'Flashcards' }} />
        <Stack.Screen name="study/flashcards/[topicId]/[chapterId]" options={{ title: 'Flashcards' }} />

        <Stack.Screen name="study/aptitude/index" options={{ title: 'Aptitude' }} />
        <Stack.Screen name="study/aptitude/[subjectId]/index" options={{ title: 'Aptitude' }} />
        <Stack.Screen name="study/aptitude/[subjectId]/[chapterId]" options={{ title: 'Aptitude' }} />
        <Stack.Screen name="study/aptitude/play" options={{ title: 'Aptitude Practice' }} />

        <Stack.Screen name="study/pyq/index" options={{ title: 'Previous Papers' }} />
        <Stack.Screen name="study/pyq/[examId]/index" options={{ title: 'Previous Papers' }} />
        <Stack.Screen name="study/pyq/[examId]/[paperIndex]" options={{ title: 'Previous Paper' }} />
        <Stack.Screen name="study/pyq/[examId]/set/[setIdx]" options={{ title: 'Previous Paper' }} />

        <Stack.Screen name="improve/index" options={{ title: 'Improve' }} />
        <Stack.Screen name="improve/weak-areas" options={{ title: 'Weak Areas' }} />
        <Stack.Screen name="improve/pattern" options={{ title: 'Exam Pattern' }} />
        <Stack.Screen name="improve/tricks" options={{ title: 'Shortcuts & Tricks' }} />
        <Stack.Screen name="improve/history" options={{ title: 'Mock & CBAT History' }} />

        <Stack.Screen name="study/tracker/index" options={{ title: 'Study Tracker' }} />
        <Stack.Screen name="study/tracker/history" options={{ title: 'Study History' }} />
        <Stack.Screen name="study/gk-recall/index" options={{ title: 'GK Recall' }} />
        <Stack.Screen name="study/reminders/index" options={{ title: 'Reminder Centre' }} />
        <Stack.Screen name="study/saved/index" options={{ title: 'Saved Items' }} />

        <Stack.Screen name="study/mistakes/index" options={{ title: 'My Mistakes' }} />
        <Stack.Screen name="study/bookmarks/index" options={{ title: 'Bookmarks' }} />
        <Stack.Screen name="study/current-affairs/index" options={{ title: 'Current Affairs' }} />
        <Stack.Screen name="study/search" options={{ title: 'Search' }} />
        <Stack.Screen name="study/speed-math" options={{ title: 'Speed Math' }} />
        <Stack.Screen name="study/cbat/index" options={{ title: 'Station Master CBAT' }} />
        <Stack.Screen name="study/cbat/play" options={{ title: 'CBAT Drill' }} />
      </Stack>
    </Providers>
  );
}
