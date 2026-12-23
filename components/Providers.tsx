import { ReactNode, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import Constants from 'expo-constants';
import { initContentDb } from '../lib/data';
import { cleanupContentDbs, CONTENT_MANIFEST, openContentDb, recordSuccessfulLaunch } from '../lib/contentDb';
import { getDbProgressResolver, resetDbProgressResolver } from '../lib/progressResolver';
import { syncDailyReminder, useNotificationTapNavigation } from '../lib/notifications';
import { syncStorage } from '../lib/storage';
import { useAppStore } from '../store/useAppStore';
import {
  buildRecoveryBundle,
  runProgressMigration,
  type MigrationJournal,
} from '../store/progressMigration';

type GateState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'blocked'; journal: MigrationJournal; errors: string[] }
  | { status: 'error'; message: string };

const APP_VERSION = Constants.expoConfig?.version ?? '1.2.0';

const colors = {
  bg: '#0f1115',
  card: '#1a1d24',
  text: '#f2f3f5',
  sub: '#a8adb7',
  danger: '#f87171',
  primary: '#4f8cff',
};

function MessageScreen({
  title,
  message,
  details,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  message: string;
  details?: string[];
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 72 }}>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: colors.sub, fontSize: 14, lineHeight: 21, marginTop: 10 }}>{message}</Text>
        {details && details.length > 0 ? (
          <View style={{ backgroundColor: colors.card, borderRadius: 12, padding: 14, marginTop: 16 }}>
            {details.slice(0, 12).map((line, i) => (
              <Text key={i} style={{ color: colors.danger, fontSize: 12, lineHeight: 18, marginBottom: 4 }}>
                • {line}
              </Text>
            ))}
          </View>
        ) : null}
        <TouchableOpacity
          onPress={onPrimary}
          activeOpacity={0.85}
          style={{
            backgroundColor: colors.primary,
            borderRadius: 12,
            paddingVertical: 14,
            alignItems: 'center',
            marginTop: 22,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{primaryLabel}</Text>
        </TouchableOpacity>
        {secondaryLabel && onSecondary ? (
          <TouchableOpacity
            onPress={onSecondary}
            activeOpacity={0.85}
            style={{
              borderColor: colors.primary,
              borderWidth: 1,
              borderRadius: 12,
              paddingVertical: 13,
              alignItems: 'center',
              marginTop: 10,
            }}
          >
            <Text style={{ color: colors.primary, fontSize: 15, fontWeight: '700' }}>{secondaryLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </View>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<GateState>({ status: 'loading' });

  const bootstrap = useCallback(async (retry = false): Promise<GateState> => {
    try {
      const { db } = await openContentDb();
      initContentDb(db);
      resetDbProgressResolver();
      const result = runProgressMigration({
        storage: syncStorage,
        loadResolver: getDbProgressResolver,
        now: () => Date.now(),
        contentRelease: CONTENT_MANIFEST.contentRelease,
        retry,
      });
      if (result.status === 'blocked') {
        return { status: 'blocked', journal: result.journal, errors: result.errors };
      }
      await useAppStore.persist.rehydrate();
      useAppStore.getState().resetStreakIfNeeded();
      recordSuccessfulLaunch();
      void syncDailyReminder(useAppStore.getState().gkSettings);
      await cleanupContentDbs().catch(() => {});
      return { status: 'ready' };
    } catch (e) {
      return { status: 'error', message: e instanceof Error ? e.message : String(e) };
    } finally {
      await SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void bootstrap().then(next => {
      if (!cancelled) setGate(next);
    });
    return () => {
      cancelled = true;
    };
  }, [bootstrap]);

  const retry = useCallback(
    (withRetryFlag: boolean) => {
      setGate({ status: 'loading' });
      void bootstrap(withRetryFlag).then(setGate);
    },
    [bootstrap]
  );

  if (gate.status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <StatusBar style="light" />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (gate.status === 'blocked') {
    const exportBundle = () => {
      const bundle = buildRecoveryBundle(gate.journal, APP_VERSION);
      void Share.share({ message: bundle }).catch(() => {});
    };
    return (
      <MessageScreen
        title="Progress migration needs attention"
        message="Your saved progress could not be matched to the updated content. Nothing has been changed: the original data is kept in a recovery snapshot. Retry, or export the recovery bundle before reinstalling."
        details={gate.errors}
        primaryLabel="Retry migration"
        onPrimary={() => retry(true)}
        secondaryLabel="Export recovery bundle"
        onSecondary={exportBundle}
      />
    );
  }

  if (gate.status === 'error') {
    return (
      <MessageScreen
        title="Content could not be loaded"
        message="The question database could not be installed or opened. Free up some storage if needed, then retry. Your progress has not been changed."
        details={[gate.message]}
        primaryLabel="Retry"
        onPrimary={() => retry(false)}
      />
    );
  }

  return (
    <AppReady>
      <StatusBar style="light" />
      {children}
    </AppReady>
  );
}

/** Rendered only after the DB/migration gate, so routes exist for notification taps. */
function AppReady({ children }: { children: ReactNode }) {
  useNotificationTapNavigation();
  return <>{children}</>;
}
