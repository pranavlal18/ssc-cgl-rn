import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const ACTIVE_COLOR = '#2563eb';
const INACTIVE_COLOR = '#9ca3af';

const TabIcon = (name: string) => (props: any) =>
  <Ionicons name={name as any} size={props.size} color={props.color ?? ACTIVE_COLOR} />;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: ACTIVE_COLOR,
        tabBarInactiveTintColor: INACTIVE_COLOR,
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#e5e7eb',
          height: 64,
        },
        headerShown: false,
      }}>
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: TabIcon('home') }} />
      <Tabs.Screen name="topics" options={{ title: 'Topics', tabBarIcon: TabIcon('grid') }} />
      <Tabs.Screen name="marathon" options={{ title: 'Marathon', tabBarIcon: TabIcon('timer') }} />
      <Tabs.Screen name="mock" options={{ title: 'Mock', tabBarIcon: TabIcon('trophy') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: TabIcon('apps') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: TabIcon('person') }} />
    </Tabs>
  );
}