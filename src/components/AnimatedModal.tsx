import { ReactNode, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { withAlpha } from '../theme/colors';
import { CollarHeader, DoraActions, DoraFace, DoraMood } from './doraemon';

interface AnimatedModalProps {
  visible: boolean;
  onClose: () => void;
  variant?: 'center' | 'sheet';
  dismissible?: boolean;
  /** Mascot shown on top of centre dialogs. Sheets always get the collar + bell. */
  mascot?: DoraMood | 'none';
  children: ReactNode;
}

/**
 * Shared Doraemon-themed modal / bottom-sheet container.
 *  - centre dialogs: Doraemon's face pops out over the top edge
 *  - sheets: a collar strap with a swinging bell crowns the top edge
 * The card springs out of the screen like a gadget from the 4D pocket.
 */
export function AnimatedModal({
  visible,
  onClose,
  variant = 'sheet',
  dismissible = true,
  mascot = 'happy',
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
        progress.value = withSpring(1, { damping: 13, stiffness: 210, mass: 0.85 });
      } else {
        progress.value = withSpring(1, { damping: 19, stiffness: 230, mass: 0.9 });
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
      duration: 170,
      easing: Easing.in(Easing.cubic),
    });
    const t = setTimeout(() => setRendered(false), 180);
    return () => clearTimeout(t);
  }, [visible, rendered, reduceMotion, variant, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, progress.value)),
  }));

  const cardStyle = useAnimatedStyle(() => {
    const p = progress.value;
    if (variant === 'center') {
      return {
        opacity: Math.min(1, Math.max(0, p * 1.5)),
        transform: [
          { translateY: (1 - p) * 26 },
          { scale: 0.8 + 0.2 * p },
          { rotate: `${(1 - Math.min(1, p)) * -2.5}deg` },
        ],
      };
    }
    return {
      opacity: Math.min(1, Math.max(0, p * 1.6)),
      transform: [{ translateY: (1 - p) * 120 }],
    };
  });

  if (!rendered) return null;

  const scrimColor = theme.isDark ? 'rgba(2, 6, 23, 0.74)' : 'rgba(15, 23, 42, 0.5)';
  const isCenter = variant === 'center';
  const showMascot = isCenter && mascot !== 'none';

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
          style={[StyleSheet.absoluteFill, backdropStyle, { backgroundColor: scrimColor }]}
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
          style={isCenter ? styles.centerWrap : styles.sheetWrap}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              isCenter ? styles.centerCard : styles.sheetCard,
              cardStyle,
              {
                backgroundColor: theme.dialogBg,
                borderColor: withAlpha(theme.primary, 0.42),
                paddingTop: isCenter ? (showMascot ? 52 : 24) : 40,
                paddingBottom: !isCenter ? Math.max(22, insets.bottom + 16) : 22,
              },
            ]}
          >
            {/* stitched inner border, like the seam on Doraemon's pocket */}
            <View
              pointerEvents="none"
              style={[
                styles.stitch,
                isCenter ? styles.stitchCenter : styles.stitchSheet,
                { borderColor: withAlpha(theme.primary, 0.2) },
              ]}
            />
            {showMascot && (
              <View pointerEvents="none" style={styles.mascotSlot}>
                <DoraFace size={78} mood={mascot} delay={120} />
              </View>
            )}
            {!isCenter && <CollarHeader />}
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

  return (
    <AnimatedModal
      visible={visible}
      onClose={onCancel}
      variant="center"
      mascot={destructive ? 'worried' : 'happy'}
    >
      <Text style={[styles.confirmTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.confirmBody, { color: theme.textMuted }]}>{message}</Text>
      <DoraActions
        cancelLabel={cancelLabel}
        confirmLabel={confirmLabel}
        destructive={destructive}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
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
    borderRadius: 28,
    borderWidth: 2,
    paddingHorizontal: 22,
    gap: 14,
    elevation: 18,
  },
  sheetCard: {
    width: '100%',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 2,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    gap: 14,
    elevation: 20,
  },
  stitch: {
    position: 'absolute',
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  stitchCenter: { top: 7, left: 7, right: 7, bottom: 7, borderRadius: 22 },
  stitchSheet: {
    top: 7,
    left: 7,
    right: 7,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomWidth: 0,
  },
  mascotSlot: {
    position: 'absolute',
    top: -46,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  confirmTitle: {
    fontFamily: 'Fredoka_600SemiBold',
    fontSize: 23,
    textAlign: 'center',
  },
  confirmBody: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});
