import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Keyboard, ScrollView, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInRight,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Directory } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';
import { withAlpha } from '../theme/colors';
import { ScreenShell } from '../components/ScreenShell';
import { CollarHeader, DoraButton, DoraFace, DoraInput } from '../components/doraemon';
import { Reveal, useReduceMotion } from '../components/motion';

/** Three pills; the active one stretches out with a spring. */
function StepDots({ step }: { step: 1 | 2 | 3 }) {
  const themeId = useAppStore((s) => s.settings.active_theme);
  const theme = getTheme(themeId);
  return (
    <View style={styles.dots} accessibilityLabel={`Step ${step} of 3`}>
      {[1, 2, 3].map((n) => (
        <Dot key={n} active={n === step} done={n < step} color={theme.primary} accent={theme.accent} />
      ))}
    </View>
  );
}

function Dot({
  active,
  done,
  color,
  accent,
}: {
  active: boolean;
  done: boolean;
  color: string;
  accent: string;
}) {
  const reduce = useReduceMotion();
  const w = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    w.value = reduce ? (active ? 1 : 0) : withSpring(active ? 1 : 0, { damping: 14, stiffness: 190 });
  }, [active, reduce, w]);
  const style = useAnimatedStyle(() => ({ width: 10 + w.value * 24 }));
  return (
    <Animated.View
      style={[styles.dot, style, { backgroundColor: active ? accent : done ? color : withAlpha(color, 0.25) }]}
    />
  );
}

export default function OnboardingScreen() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [pickedFolderName, setPickedFolderName] = useState<string | null>(null);
  const setSetting = useAppStore((s) => s.setSetting);
  const themeId = useAppStore((s) => s.settings.active_theme);
  const theme = getTheme(themeId);
  const reduce = useReduceMotion();
  const router = useRouter();
  const scrollRef = useRef<ScrollViewInstance>(null);

  // The keyboard overlays the screen here, so pad the content by its height and scroll the
  // focused field (and the button under it) into view.
  const [kbHeight, setKbHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setKbHeight(e.endCoordinates.height);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const handleSaveName = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Name needed', 'Please enter your name so the app can greet you.');
      return;
    }
    await setSetting('user_name', trimmed);
    setStep(2);
  };

  const handlePickFolder = async () => {
    try {
      const dir = await Directory.pickDirectoryAsync();
      await setSetting('backup_dir_uri', dir.uri);
      setPickedFolderName(dir.name || 'Selected folder');
    } catch (err) {
      Alert.alert(
        'Folder not selected',
        err instanceof Error
          ? err.message
          : 'Pick or create a subfolder (Android blocks root and Downloads).'
      );
    }
  };

  const handleFinish = async (requestPerms: boolean) => {
    if (requestPerms) {
      try {
        await Notifications.requestPermissionsAsync();
      } catch {
        // Continue gracefully even if OS prompt fails or is denied
      }
    }
    await setSetting('onboarding_done', '1');
    router.replace('/(tabs)');
  };

  const entering = reduce ? undefined : FadeInRight.springify().damping(16).stiffness(170);

  return (
    <ScreenShell page="home">
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.container, { paddingBottom: 24 + kbHeight }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Reveal index={0} style={styles.hero}>
          <DoraFace size={128} mood={step === 3 ? 'cheer' : 'happy'} interactive />
          <StepDots step={step} />
        </Reveal>

        <Animated.View
          key={step}
          entering={entering}
          style={[
            styles.card,
            {
              backgroundColor: theme.dialogBg,
              borderColor: withAlpha(theme.primary, 0.42),
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[styles.stitch, { borderColor: withAlpha(theme.primary, 0.2) }]}
          />
          <CollarHeader delay={160} />

          {step === 1 && (
            <>
              <Image source={require('../../assets/dearme-logo.png')} style={[styles.logo, { borderColor: withAlpha(theme.primary, 0.35) }]} accessibilityLabel="DearMe logo" />
              <Text style={[styles.title, { color: theme.text }]}>Welcome to DearMe</Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Everything stays offline on your phone. First, what should we call you?
              </Text>
              <DoraInput
                placeholder="Your name"
                value={name}
                onChangeText={setName}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSaveName}
              />
              <DoraButton label="Continue" onPress={handleSaveName} />
            </>
          )}

          {step === 2 && (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Weekly Backup Folder</Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Choose or create a subfolder (for example inside Documents) where DearMe will
                save weekly backups. Android blocks selecting root storage or Downloads directly.
              </Text>
              {pickedFolderName && (
                <Animated.View
                  entering={reduce ? undefined : FadeInRight.duration(220)}
                  style={[styles.badge, { backgroundColor: theme.chipBg, borderColor: theme.success }]}
                >
                  <Text style={[styles.badgeText, { color: theme.success }]}>
                    ✓ Selected: {pickedFolderName}
                  </Text>
                </Animated.View>
              )}
              <DoraButton
                label={pickedFolderName ? 'Change Folder' : 'Pick Backup Folder'}
                variant={pickedFolderName ? 'ghost' : 'primary'}
                onPress={handlePickFolder}
              />
              <DoraButton
                label={pickedFolderName ? 'Next' : 'Skip for now'}
                variant={pickedFolderName ? 'primary' : 'ghost'}
                onPress={() => setStep(3)}
              />
            </>
          )}

          {step === 3 && (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Reminders & Deadlines</Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Allow notifications so DearMe can remind you before task deadlines and check in
                on your weekly resolutions.
              </Text>
              <DoraButton label="Allow Notifications & Start" onPress={() => handleFinish(true)} />
              <DoraButton label="Not now" variant="ghost" onPress={() => handleFinish(false)} />
            </>
          )}
        </Animated.View>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 28,
  },
  hero: { alignItems: 'center', gap: 14 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { height: 10, borderRadius: 5 },
  card: {
    borderRadius: 28,
    borderWidth: 2,
    paddingHorizontal: 22,
    paddingTop: 40,
    paddingBottom: 22,
    gap: 14,
    elevation: 6,
  },
  stitch: {
    position: 'absolute',
    top: 7,
    left: 7,
    right: 7,
    bottom: 7,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  logo: { width: 96, height: 96, borderRadius: 24, borderWidth: 2, alignSelf: 'center', marginBottom: 10 },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 25, textAlign: 'center' },
  subtitle: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  badge: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  badgeText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
});
