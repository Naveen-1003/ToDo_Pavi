import { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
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
    >
      {feedback ? (
        <View style={styles.content}>
          <View style={[styles.iconBadge, { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder }]}>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Circle cx={12} cy={12} r={9} stroke={theme.accent} strokeWidth={2} />
              <Path d="M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2" stroke={theme.accent} strokeWidth={2} strokeLinecap="round" />
              <Circle cx={9} cy={10} r={1} fill={theme.accent} />
              <Circle cx={15} cy={10} r={1} fill={theme.accent} />
            </Svg>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>You can do it!</Text>
          <Text style={[styles.body, { color: theme.textMuted }]}>{feedback.message}</Text>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
            ]}
            onPress={() => setFeedback(null)}
          >
            <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
              {dueResolution ? 'Next Resolution' : 'Done'}
            </Text>
          </Pressable>
        </View>
      ) : dueResolution ? (
        <View style={styles.content}>
          <View style={[styles.iconBadge, { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder }]}>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Circle cx={12} cy={12} r={9} stroke={theme.primary} strokeWidth={2} />
              <Path d="M12 7.5v5l3.2 2" stroke={theme.primary} strokeWidth={2} strokeLinecap="round" />
            </Svg>
          </View>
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
            <Text style={[styles.question, { color: theme.text }]}>
              {dueResolution.title}
            </Text>
          </View>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder, borderWidth: 1 },
                pressed && styles.pressed,
              ]}
              onPress={() => handleAnswer('no')}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Not yet</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}
              onPress={() => handleAnswer('yes')}
            >
              <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>Yes, I am!</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.dismissBtn, pressed && styles.pressed]}
            onPress={handleDismiss}
          >
            <Text style={[styles.dismissText, { color: theme.textMuted }]}>Remind me tomorrow</Text>
          </Pressable>
        </View>
      ) : null}
    </AnimatedModal>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Fredoka_600SemiBold',
    fontSize: 23,
  },
  promptLead: {
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
  quoteBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  question: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
  },
  body: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
  },
  secondaryBtnText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 15,
  },
  dismissBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissText: {
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
});
