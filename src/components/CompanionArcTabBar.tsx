import { useEffect, useState } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  SharedValue,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../store/useAppStore';
import { getTheme } from '../theme/themes';
import { triggerMoodHaptic } from '../utils/soundPlayer';
import { PressableScale } from './motion';
import { DoraBell } from './doraemon';

interface PetalMeta {
  routeName: string;
  label: string;
  angleDeg: number;
  radius: number;
}

const PETALS: PetalMeta[] = [
  { routeName: 'index', label: 'Home', angleDeg: 180, radius: 212 },
  { routeName: 'tasks', label: 'Tasks', angleDeg: 157.5, radius: 214 },
  { routeName: 'resolutions', label: 'Resolutions', angleDeg: 135, radius: 218 },
  { routeName: 'notes', label: 'Notes', angleDeg: 112.5, radius: 214 },
  { routeName: 'settings', label: 'Settings', angleDeg: 90, radius: 212 },
];

function TabIcon({ name, color }: { name: string; color: string }) {
  switch (name) {
    case 'index':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'tasks':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Rect x={4} y={4} width={16} height={16} rx={4} stroke={color} strokeWidth={2} />
          <Path d="M8.5 12.2l2.3 2.3 4.7-4.8" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'resolutions':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={2} />
          <Path d="M12 7.5v5l3.2 2" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'notes':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      );
    default:
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={3.5} stroke={color} strokeWidth={2} />
          <Path
            d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      );
  }
}

interface PetalButtonProps {
  meta: PetalMeta;
  index: number;
  progress: SharedValue<number>;
  isFocused: boolean;
  bgColor: string;
  textColor: string;
  borderColor: string;
  onPress: () => void;
}

function PetalButton({
  meta,
  index,
  progress,
  isFocused,
  bgColor,
  textColor,
  borderColor,
  onPress,
}: PetalButtonProps) {
  const rad = (meta.angleDeg * Math.PI) / 180;
  const tx = Math.cos(rad) * meta.radius;
  const ty = -Math.sin(rad) * meta.radius;

  // Each petal starts a little after the previous one, so the arc "unfurls" like a fan.
  const delay = index * 0.07;
  const animStyle = useAnimatedStyle(() => {
    const p = interpolate(progress.value, [delay, 1], [0, 1], {
      extrapolateLeft: Extrapolation.CLAMP,
      extrapolateRight: Extrapolation.EXTEND,
    });
    return {
      opacity: Math.min(1, Math.max(0, p * 1.2)),
      transform: [
        { translateX: tx * p },
        { translateY: ty * p },
        { scale: 0.4 + 0.6 * p },
        { rotate: `${(1 - Math.min(1, p)) * -35}deg` },
      ],
    };
  });

  return (
    <Animated.View style={[styles.petalWrap, animStyle]} pointerEvents="auto">
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Go to ${meta.label}`}
        accessibilityState={{ selected: isFocused }}
        onPress={onPress}
        scaleTo={0.9}
        style={styles.petalPress}
      >
        <View style={[styles.petalCircle, { backgroundColor: bgColor, borderColor }]}>
          <TabIcon name={meta.routeName} color={textColor} />
          {isFocused && (
            <View pointerEvents="none" style={styles.petalBell}>
              <DoraBell size={20} delay={150} />
            </View>
          )}
        </View>
        <View
          style={[
            styles.petalLabelPill,
            { backgroundColor: bgColor, borderColor },
          ]}
        >
          <Text style={[styles.petalLabel, { color: textColor }]}>
            {meta.label}
          </Text>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

interface TabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation?: { navigate: (name: string) => void };
  navigateToTab?: (routeKey: string) => void;
}

export function CompanionArcTabBar({ state, navigation, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const settings = useAppStore((s) => s.settings);
  const reduceMotion = settings.reduce_motion === '1';
  const theme = getTheme(settings.active_theme);

  const [open, setOpen] = useState(false);
  const [renderPetals, setRenderPetals] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const progress = useSharedValue(0);
  const orbPulse = useSharedValue(1);

  useEffect(() => {
    const s1 = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardOpen(true);
      setOpen(false);
    });
    const s2 = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  useEffect(() => {
    if (open) {
      setRenderPetals(true);
      if (reduceMotion) {
        progress.value = 1;
      } else {
        progress.value = withSpring(1, theme.spring);
      }
      return;
    }
    if (reduceMotion) {
      progress.value = 0;
      setRenderPetals(false);
      return;
    }
    progress.value = withTiming(0, { duration: 180 });
    const t = setTimeout(() => setRenderPetals(false), 185);
    return () => clearTimeout(t);
  }, [open, reduceMotion, progress, theme.spring]);

  useEffect(() => {
    if (reduceMotion || open || keyboardOpen) {
      cancelAnimation(orbPulse);
      orbPulse.value = withTiming(1, { duration: 150 });
      return;
    }
    orbPulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1300 }),
        withTiming(1.0, { duration: 1300 })
      ),
      -1,
      true
    );
    return () => cancelAnimation(orbPulse);
  }, [reduceMotion, open, keyboardOpen, orbPulse]);

  const orbAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbPulse.value }],
  }));

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  if (keyboardOpen) return null;

  const activeRoute = state.routes[state.index]?.name ?? 'index';
  const bottomOffset = Math.max(18, insets.bottom + 12);

  const toggleOpen = () => {
    triggerMoodHaptic(theme.id);
    setOpen((prev) => !prev);
  };

  const handleSelectRoute = (route: { key: string; name: string }) => {
    triggerMoodHaptic(theme.id);
    setOpen(false);
    if (navigation) {
      navigation.navigate(route.name);
    } else if (navigateToTab) {
      navigateToTab(route.key);
    }
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {open && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close navigation menu"
          style={styles.scrim}
          onPress={() => setOpen(false)}
        />
      )}

      <View
        style={[styles.anchor, { bottom: bottomOffset, right: 20 }]}
        pointerEvents="box-none"
      >
        {renderPetals &&
          PETALS.map((meta, index) => {
            const route = state.routes.find((r) => r.name === meta.routeName);
            const isFocused = activeRoute === meta.routeName;
            return (
              <PetalButton
                key={meta.routeName}
                meta={meta}
                index={index}
                progress={progress}
                isFocused={isFocused}
                bgColor={isFocused ? theme.primary : theme.isDark ? '#1E293B' : '#FFFFFF'}
                textColor={isFocused ? theme.primaryText : theme.text}
                borderColor={isFocused ? theme.accent : theme.surfaceBorder}
                onPress={() => {
                  if (route) handleSelectRoute(route);
                }}
              />
            );
          })}

        <Animated.View style={orbAnimStyle}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={open ? 'Close navigation menu' : 'Open navigation menu'}
            accessibilityState={{ expanded: open }}
            onPress={toggleOpen}
            scaleTo={0.88}
            style={[
              styles.orb,
              {
                backgroundColor: theme.primary,
                borderColor: theme.accent,
              },
            ]}
          >
            {open ? (
              <Text style={[styles.closeGlyph, { color: theme.primaryText }]}>✕</Text>
            ) : (
              <TabIcon name={activeRoute} color={theme.primaryText} />
            )}
          </PressableScale>
          {/* Doraemon's collar bell: re-swings every time the menu toggles */}
          <View pointerEvents="none" style={styles.orbBell}>
            <DoraBell key={open ? 'open' : 'closed'} size={22} delay={60} />
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
  },
  anchor: {
    position: 'absolute',
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orb: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  closeGlyph: {
    fontSize: 20,
    fontWeight: '700',
  },
  petalWrap: {
    position: 'absolute',
    width: 104,
    alignItems: 'center',
    justifyContent: 'center',
  },
  petalPress: { alignItems: 'center', gap: 4 },
  petalCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  petalBell: { position: 'absolute', top: -9, right: -5 },
  petalLabelPill: {
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1.5,
    elevation: 4,
  },
  orbBell: { position: 'absolute', bottom: -11, alignSelf: 'center', elevation: 10, zIndex: 10 },
  petalLabel: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 10.5,
  },
});
