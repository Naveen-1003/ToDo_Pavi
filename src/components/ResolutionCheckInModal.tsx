import { useEffect, useMemo, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppStore } from '../store/useAppStore';
import { isResolutionDue } from '../utils/reminderMath';
import {
  answerResolution,
  dismissResolution,
  listResolutions,
} from '../services/resolutionService';
import { rebuildResolutionBundles } from '../notifications/notificationService';

export function ResolutionCheckInModal() {
  const resolutions = useAppStore((s) => s.resolutions);
  const settings = useAppStore((s) => s.settings);
  const refreshData = useAppStore((s) => s.refreshData);
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const onboardingDone = settings.onboarding_done === '1';

  const [feedback, setFeedback] = useState<{ type: 'yes' | 'no'; message: string } | null>(null);
  // Bumped on app resume so a resolution that became due while backgrounded is re-evaluated
  const [resumeTick, setResumeTick] = useState(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setResumeTick((t) => t + 1);
    });
    return () => sub.remove();
  }, []);

  const dueResolution = useMemo(() => {
    if (!onboardingDone) return null;
    const now = Date.now();
    return resolutions.find((r) => isResolutionDue(r, now)) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolutions, onboardingDone, resumeTick]);

  if (!dueResolution && !feedback) return null;

  const intervalDays = Number.parseInt(settings.resolution_interval_days || '7', 10) || 7;
  const reminderTime = settings.resolution_reminder_time || '09:00';

  const handleAnswer = async (answer: 'yes' | 'no') => {
    if (!dueResolution) return;
    await answerResolution(dueResolution.id, answer, intervalDays, reminderTime);
    const updated = await listResolutions();
    await rebuildResolutionBundles(updated, settings);
    await refreshData();
    triggerCelebration(answer === 'yes' ? 'res_yes' : 'res_no', answer === 'yes');
    // "Yes" is celebrated by the root overlay (which says "Keep it up!"); a Modal here would
    // render on top of it and hide the confetti + companion, so only "No" gets a dialog.
    if (answer === 'no') {
      setFeedback({
        type: 'no',
        message: "That's okay! Tomorrow is a fresh start—you've got this.",
      });
    }
  };

  const handleDismiss = async () => {
    if (!dueResolution) return;
    await dismissResolution(dueResolution.id, reminderTime);
    await refreshData();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={feedback ? () => setFeedback(null) : handleDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          {feedback ? (
            <>
              <Text style={styles.title}>You can do it!</Text>
              <Text style={styles.body}>{feedback.message}</Text>
              <Pressable style={styles.primaryBtn} onPress={() => setFeedback(null)}>
                <Text style={styles.primaryBtnText}>
                  {dueResolution ? 'Next Resolution' : 'Done'}
                </Text>
              </Pressable>
            </>
          ) : dueResolution ? (
            <>
              <Text style={styles.title}>Resolution Check-In</Text>
              <Text style={styles.question}>Are you following: &ldquo;{dueResolution.title}&rdquo;?</Text>
              <View style={styles.row}>
                <Pressable style={styles.yesBtn} onPress={() => handleAnswer('yes')}>
                  <Text style={styles.btnText}>Yes</Text>
                </Pressable>
                <Pressable style={styles.noBtn} onPress={() => handleAnswer('no')}>
                  <Text style={styles.btnText}>No</Text>
                </Pressable>
              </View>
              <Pressable style={styles.dismissBtn} onPress={handleDismiss}>
                <Text style={styles.dismissText}>Remind me tomorrow</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    gap: 14,
  },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 22, color: '#0F172A' },
  question: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 16,
    lineHeight: 23,
    color: '#1E293B',
  },
  body: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: '#334155',
  },
  row: { flexDirection: 'row', gap: 10 },
  yesBtn: {
    flex: 1,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  noBtn: {
    flex: 1,
    backgroundColor: '#D97706',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, color: '#FFFFFF' },
  primaryBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 15, color: '#FFFFFF' },
  dismissBtn: { paddingVertical: 8, alignItems: 'center' },
  dismissText: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13, color: '#64748B' },
});
