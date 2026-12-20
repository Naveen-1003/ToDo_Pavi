import { useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useAppStore } from '../store/useAppStore';
import { isResolutionDue } from '../utils/reminderMath';
import {
  answerResolution,
  dismissResolution,
  listResolutions,
} from '../services/resolutionService';
import { rebuildResolutionBundles } from '../notifications/notificationService';
import { getTheme } from '../theme/themes';
import { AnimatedModal } from './AnimatedModal';
import { DoraButton } from './doraemon';
import { PressableScale } from './motion';
import { triggerMoodHaptic } from '../utils/soundPlayer';

export function ResolutionCheckInModal() {
  const resolutions = useAppStore((s) => s.resolutions);
  const settings = useAppStore((s) => s.settings);
  const refreshData = useAppStore((s) => s.refreshData);
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const onboardingDone = settings.onboarding_done === '1';
  const theme = getTheme(settings.active_theme);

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

  const isVisible = Boolean(dueResolution || feedback);
  const intervalDays = Number.parseInt(settings.resolution_interval_days || '7', 10) || 7;
  const reminderTime = settings.resolution_reminder_time || '09:00';

  const handleAnswer = async (answer: 'yes' | 'no') => {
    if (!dueResolution) return;
    triggerMoodHaptic(theme.id);
    await answerResolution(dueResolution.id, answer, intervalDays, reminderTime);
    const updated = await listResolutions();
    await rebuildResolutionBundles(updated, settings);
    await refreshData();
    triggerCelebration(answer === 'yes' ? 'res_yes' : 'res_no', answer === 'yes');
    // "Yes" is celebrated by the root overlay; a Modal here would render on top of it
    // and hide the confetti + companion, so only "No" gets a follow-up dialog.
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
    <AnimatedModal
      visible={isVisible}
      onClose={feedback ? () => setFeedback(null) : handleDismiss}
      variant="center"
      mascot={feedback ? 'cheer' : 'happy'}
    >
      {feedback ? (
        <View style={styles.content}>
          <Text style={[styles.title, { color: theme.text }]}>You can do it!</Text>
          <Text style={[styles.body, { color: theme.textMuted }]}>{feedback.message}</Text>
          <DoraButton
            label={dueResolution ? 'Next Resolution' : 'Done'}
            onPress={() => setFeedback(null)}
            style={styles.fullBtn}
          />
        </View>
      ) : dueResolution ? (
        <View style={styles.content}>
          <Text style={[styles.title, { color: theme.text }]}>Resolution Check-In</Text>
          <Text style={[styles.promptLead, { color: theme.textMuted }]}>
            Are you still following this commitment?
          </Text>
          <View
            style={[
              styles.quoteBox,
              { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder },
            ]}
          >
            <Text style={[styles.question, { color: theme.text }]}>{dueResolution.title}</Text>
          </View>
          <View style={styles.row}>
            <DoraButton label="Not yet" variant="ghost" flex onPress={() => handleAnswer('no')} />
            <DoraButton label="Yes, I am!" flex onPress={() => handleAnswer('yes')} />
          </View>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Remind me tomorrow"
            style={styles.dismissBtn}
            scaleTo={0.96}
            onPress={handleDismiss}
          >
            <Text style={[styles.dismissText, { color: theme.textMuted }]}>Remind me tomorrow</Text>
          </PressableScale>
        </View>
      ) : null}
    </AnimatedModal>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    alignItems: 'stretch',
  },
  title: {
    fontFamily: 'Fredoka_600SemiBold',
    fontSize: 24,
    textAlign: 'center',
  },
  promptLead: {
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
    textAlign: 'center',
  },
  quoteBox: {
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  question: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
  },
  body: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  fullBtn: { marginTop: 4 },
  dismissBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissText: {
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
});
