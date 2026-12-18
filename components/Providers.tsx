import { ReactNode, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { initContentDb } from '../lib/data';
import { useAppStore } from '../store/useAppStore';

const CONTENT_DB_ASSET = require('../assets/data/sscmock.db');

const handleDbInit = async (db: SQLiteDatabase) => {
  try {
    initContentDb(db);
  } catch (e) {
    console.error('[DB] Content DB initialization failed:', e);
  } finally {
    await SplashScreen.hideAsync().catch(() => {});
  }
};

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    useAppStore.getState().resetStreakIfNeeded();
  }, []);

  return (
    <SQLiteProvider
      databaseName="sscmock_v1.db"
      assetSource={{ assetId: CONTENT_DB_ASSET }}
      onInit={handleDbInit}
    >
      <StatusBar style="light" />
      {children}
    </SQLiteProvider>
  );
}
