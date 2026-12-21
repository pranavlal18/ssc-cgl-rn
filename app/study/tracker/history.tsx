import React, { useMemo } from 'react';
import { FlatList, Text, View } from 'react-native';
import { DATA } from '../../../lib/data';
import { getStudyCatalog, type StudyCatalog } from '../../../lib/study';
import { formatDateISO, getTodayISO, getYesterdayISO } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';
import { AppTheme, useTheme, useThemedStyles } from '../../../lib/theme';

/** Local HH:MM from epoch ms. */
function formatTime(ms: number): string {
  const d = new Date(ms);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

interface HistoryRow {
  key: string;
  isRevise: boolean;
  name: string;
  subjectLabel: string;
  subjectColor: string;
  time: string;
}

interface HistoryDay {
  day: string;
  heading: string;
  rows: HistoryRow[];
}

function buildDays(
  catalog: StudyCatalog,
  log: Record<string, { key: string; kind: string; at: number }[]>,
  todayISO: string,
  yesterdayISO: string,
  mutedColor: string
): HistoryDay[] {
  const days = Object.keys(log)
    .filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day) && Array.isArray(log[day]) && log[day].length > 0)
    .sort()
    .reverse();
  return days.map(day => {
    const rows: HistoryRow[] = [...log[day]].reverse().map(entry => {
      const ch = catalog.byKey[entry.key];
      return {
        key: entry.key,
        isRevise: entry.kind === 'revise',
        name: ch
          ? `${ch.groupName} › ${ch.chapterName}`
          : entry.key.startsWith('english|')
            ? 'English chapter'
            : entry.key,
        subjectLabel: ch ? ch.subjectLabel : 'Chapter',
        subjectColor: ch ? ch.subjectColor : mutedColor,
        time: formatTime(entry.at),
      };
    });
    const prefix = day === todayISO ? 'Today · ' : day === yesterdayISO ? 'Yesterday · ' : '';
    return { day, heading: `${prefix}${formatDateISO(day)}`, rows };
  });
}

export default function StudyHistoryScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const activeExam = useAppStore(s => s.examProfile.activeExam);
  const studyLog = useAppStore(s => s.studyLog);

  const catalog = useMemo(
    () =>
      getStudyCatalog(
        { bankTopics: DATA.bank.topics, aptSubjects: DATA.aptitude.subjects },
        activeExam
      ),
    [activeExam]
  );

  const days = useMemo(
    () =>
      buildDays(
        catalog,
        studyLog as Record<string, { key: string; kind: string; at: number }[]>,
        getTodayISO(),
        getYesterdayISO(),
        theme.textMuted
      ),
    [catalog, studyLog, theme.textMuted]
  );

  if (days.length === 0) {
    return (
      <View style={styles.shell}>
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nothing logged yet</Text>
          <Text style={styles.emptyText}>
            Study a chapter in the tracker to see it here.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={days}
      keyExtractor={item => item.day}
      renderItem={({ item }) => (
        <View style={styles.dayCard}>
          <Text style={styles.dayHeading}>{item.heading}</Text>
          {item.rows.map((row, i) => (
            <View key={`${row.key}-${i}`} style={styles.row}>
              <View style={[styles.kindChip, row.isRevise ? styles.kindRevise : styles.kindStudy]}>
                <Text style={styles.kindChipText}>
                  {row.isRevise ? 'Revised' : 'Studied'}
                </Text>
              </View>
              <View style={[styles.subjectChip, { backgroundColor: row.subjectColor + '22' }]}>
                <Text style={[styles.subjectChipText, { color: row.subjectColor }]}>
                  {row.subjectLabel}
                </Text>
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {row.name}
                </Text>
                <Text style={styles.rowTime}>{row.time}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    />
  );
}

const createStyles = (t: AppTheme) => ({
  container: { flex: 1, backgroundColor: t.bg },
  content: { padding: 16, paddingBottom: 40 },
  shell: { flex: 1, backgroundColor: t.bg, padding: 16, justifyContent: 'center' as const },
  emptyCard: {
    backgroundColor: t.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    padding: 24,
    alignItems: 'center' as const,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700' as const, color: t.text },
  emptyText: { fontSize: 13, color: t.textSub, textAlign: 'center' as const, marginTop: 6, lineHeight: 19 },
  dayCard: {
    backgroundColor: t.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: t.border,
    padding: 14,
    marginBottom: 12,
  },
  dayHeading: { fontSize: 14, fontWeight: '700' as const, color: t.text, marginBottom: 8 },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 6,
  },
  rowTextWrap: { flex: 1, marginLeft: 2 },
  rowName: { fontSize: 13, color: t.text },
  rowTime: { fontSize: 11, color: t.textMuted, marginTop: 1 },
  kindChip: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  kindStudy: { backgroundColor: t.successSoft },
  kindRevise: { backgroundColor: t.purpleSoft },
  kindChipText: { fontSize: 11, fontWeight: '700' as const, color: t.textSub },
  subjectChip: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  subjectChipText: { fontSize: 11, fontWeight: '700' as const },
});
