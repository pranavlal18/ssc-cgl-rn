import { ReactNode } from 'react';
import { useAppStore } from '../store/useAppStore';

export function Providers({ children }: { children: ReactNode }) {
  useAppStore.getState().resetStreakIfNeeded();
  return <>{children}</>;
}