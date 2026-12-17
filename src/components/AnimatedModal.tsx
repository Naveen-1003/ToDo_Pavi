import { ReactNode, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';

interface AnimatedModalProps {
  visible: boolean;
  onClose: () => void;
  variant?: 'center' | 'sheet';
  dismissible?: boolean;
  children: ReactNode;
}

/**
 * Shared theme-aware modal and bottom-sheet container with Reanimated backdrop
 * fade, exponential ease-out / spring entrance, keyboard avoidance, and safe-area padding.
 */
export function AnimatedModal({
  visible,
  onClose,
  variant = 'sheet',
  dismissible = true,
  children,
}: AnimatedModalProps) {
  const insets = useSafeAreaInsets();
  const settings = useAppStore((s) => s.settings);
  const reduceMotion = settings.reduce_motion === '1';
  const theme = getTheme(settings.active_theme);

  const [rendered, setRendered] = useState(visible);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      if (reduceMotion) {
        progress.value = 1;
      } else if (variant === 'center') {
        progress.value = withSpring(1, { damping: 20, stiffness: 260, mass: 0.9 });
      } else {
        progress.value = withTiming(1, {
          duration: 250,
          easing: Easing.out(Easing.cubic),
        });
      }
      return;
    }

    if (!rendered) return;
    if (reduceMotion) {
      progress.value = 0;
      setRendered(false);
      return;
    }

    progress.value = withTiming(0, {
      duration: 160,
      easing: Easing.in(Easing.cubic),
    });
    const t = setTimeout(() => setRendered(false), 170);
    return () => clearTimeout(t);
  }, [visible, rendered, reduceMotion, variant, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const cardStyle = useAnimatedStyle(() => {
    if (variant === 'center') {
      return {
        opacity: progress.value,
        transform: [
          { translateY: (1 - progress.value) * 14 },
          { scale: 0.92 + 0.08 * progress.value },
        ],
      };
    }
    return {
      opacity: Math.min(1, progress.value * 1.4),
      transform: [{ translateY: (1 - progress.value) * 90 }],
    };
  });

  if (!rendered) return null;

  const scrimColor = theme.isDark ? 'rgba(2, 6, 23, 0.72)' : 'rgba(15, 23, 42, 0.48)';

  return (
    <Modal
      visible={rendered}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={dismissible ? onClose : undefined}
    >
      <View style={styles.root}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            backdropStyle,
            { backgroundColor: scrimColor },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={dismissible ? onClose : undefined}
            accessibilityRole="button"
            accessibilityLabel="Close dialog"
          />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={variant === 'center' ? styles.centerWrap : styles.sheetWrap}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              variant === 'center' ? styles.centerCard : styles.sheetCard,
              cardStyle,
              {
                backgroundColor: theme.dialogBg,
                borderColor: theme.surfaceBorder,
                paddingBottom:
                  variant === 'sheet' ? Math.max(20, insets.bottom + 14) : 22,
              },
            ]}
          >
            {variant === 'sheet' && (
              <View style={styles.handleWrap}>
                <View style={[styles.handle, { backgroundColor: theme.surfaceBorder }]} />
              </View>
            )}
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Theme-styled confirmation dialog for destructive or explicit choices. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const settings = useAppStore((s) => s.settings);
  const theme = getTheme(settings.active_theme);

  const confirmBg = destructive ? theme.danger : theme.primary;
  const confirmText = destructive ? '#FFFFFF' : theme.primaryText;

  return (
    <AnimatedModal visible={visible} onClose={onCancel} variant="center">
      <Text style={[styles.confirmTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.confirmBody, { color: theme.textMuted }]}>{message}</Text>
      <View style={styles.confirmActions}>
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          style={({ pressed }) => [
            styles.confirmBtn,
            { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder, borderWidth: 1 },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.confirmBtnText, { color: theme.text }]}>{cancelLabel}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onConfirm}
          style={({ pressed }) => [
            styles.confirmBtn,
            { backgroundColor: confirmBg },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.confirmBtnText, { color: confirmText }]}>{confirmLabel}</Text>
        </Pressable>
      </View>
    </AnimatedModal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  centerCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    paddingTop: 22,
    paddingHorizontal: 22,
    gap: 14,
    elevation: 16,
  },
  sheetCard: {
    width: '100%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 10,
    paddingHorizontal: 20,
    gap: 14,
    elevation: 18,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 2,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  confirmTitle: {
    fontFamily: 'Fredoka_600SemiBold',
    fontSize: 22,
  },
  confirmBody: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  confirmBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  confirmBtnText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 14,
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
});
