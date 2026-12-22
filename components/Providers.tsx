import { ReactNode, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider, deleteDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { initContentDb } from '../lib/data';
import { useAppStore } from '../store/useAppStore';

const CONTENT_DB_ASSET = require('../assets/data/sscmock.db');

// expo-sqlite only copies assetSource into the app's database directory when
// the named file does not exist yet. Bump CONTENT_DB_VERSION whenever
// assets/data/sscmock.db changes so existing installs receive the new copy.
// Keep every previous file name in LEGACY_CONTENT_DB_NAMES so it is removed
// after the new version has initialized successfully.
const CONTENT_DB_VERSION = 2;
const CONTENT_DB_NAME = `sscmock_v${CONTENT_DB_VERSION}.db`;
const LEGACY_CONTENT_DB_NAMES = ['sscmock_v1.db'];

const handleDbInit = async (db: SQLiteDatabase) => {
  try {
    initContentDb(db);
    await Promise.allSettled(
      LEGACY_CONTENT_DB_NAMES.map((name) => deleteDatabaseAsync(name))
    );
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
      databaseName={CONTENT_DB_NAME}
      assetSource={{ assetId: CONTENT_DB_ASSET }}
      onInit={handleDbInit}
    >
      <StatusBar style="light" />
      {children}
    </SQLiteProvider>
  );
}
