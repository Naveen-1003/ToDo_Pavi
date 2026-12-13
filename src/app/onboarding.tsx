import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Directory } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useAppStore } from '../store/useAppStore';

export default function OnboardingScreen() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [pickedFolderName, setPickedFolderName] = useState<string | null>(null);
  const setSetting = useAppStore((s) => s.setSetting);
  const router = useRouter();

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

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.stepIndicator}>Step {step} of 3</Text>

        {step === 1 && (
          <View style={styles.card}>
            <Text style={styles.title}>Welcome to PocketMood</Text>
            <Text style={styles.subtitle}>
              Everything stays offline on your phone. First, what should we call you?
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Your name"
              placeholderTextColor="#9CA3AF"
              value={name}
              onChangeText={setName}
              autoFocus
            />
            <Pressable style={styles.primaryBtn} onPress={handleSaveName}>
              <Text style={styles.primaryBtnText}>Continue</Text>
            </Pressable>
          </View>
        )}

        {step === 2 && (
          <View style={styles.card}>
            <Text style={styles.title}>Weekly Backup Folder</Text>
            <Text style={styles.subtitle}>
              Choose or create a subfolder (for example inside Documents) where PocketMood will
              save weekly backups. Android blocks selecting root storage or Downloads directly.
            </Text>
            {pickedFolderName && (
              <Text style={styles.badge}>Selected: {pickedFolderName}</Text>
            )}
            <Pressable style={styles.primaryBtn} onPress={handlePickFolder}>
              <Text style={styles.primaryBtnText}>
                {pickedFolderName ? 'Change Folder' : 'Pick Backup Folder'}
              </Text>
            </Pressable>
            <Pressable
              style={pickedFolderName ? styles.primaryBtn : styles.secondaryBtn}
              onPress={() => setStep(3)}
            >
              <Text style={pickedFolderName ? styles.primaryBtnText : styles.secondaryBtnText}>
                {pickedFolderName ? 'Next' : 'Skip for now'}
              </Text>
            </Pressable>
          </View>
        )}

        {step === 3 && (
          <View style={styles.card}>
            <Text style={styles.title}>Reminders & Deadlines</Text>
            <Text style={styles.subtitle}>
              Allow notifications so PocketMood can remind you before task deadlines and check in
              on your weekly resolutions.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={() => handleFinish(true)}>
              <Text style={styles.primaryBtnText}>Allow Notifications & Start</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => handleFinish(false)}>
              <Text style={styles.secondaryBtnText}>Not now</Text>
            </Pressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  stepIndicator: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    gap: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 24, color: '#0F172A' },
  subtitle: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: '#475569',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 15,
    color: '#0F172A',
  },
  badge: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    color: '#047857',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  primaryBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  secondaryBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 14,
    color: '#64748B',
  },
});
