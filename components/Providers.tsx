import { ReactNode, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useAppStore } from '../store/useAppStore';

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    useAppStore.getState().resetStreakIfNeeded();
  }, []);

  return (
    <>
      <StatusBar style="light" />
      {children}
    </>
  );
}
