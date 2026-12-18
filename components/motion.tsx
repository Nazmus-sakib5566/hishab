import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  Keyframe,
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/* ------------------------------------------------------------------ */
/* Haptics                                                             */
/* ------------------------------------------------------------------ */

type HapticKind = 'light' | 'medium' | 'selection' | 'success' | 'warning' | 'error';

/** Fire-and-forget haptic feedback. No-op on web. */
export function haptic(kind: HapticKind = 'light') {
  if (Platform.OS === 'web') return;
  const run = async () => {
    switch (kind) {
      case 'selection':
        return Haptics.selectionAsync();
      case 'medium':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      case 'success':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'warning':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case 'error':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      default:
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };
  run().catch(() => {});
}

/* ------------------------------------------------------------------ */
/* PressableScale: drop-in Pressable with spring press feedback        */
/* ------------------------------------------------------------------ */

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESS_SPRING = { damping: 18, stiffness: 320, mass: 0.6 } as const;

type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  /** Scale while pressed. Default 0.97. */
  scaleTo?: number;
  /** Haptic on press. Default 'light'; pass false to disable. */
  hapticKind?: HapticKind | false;
};

export function PressableScale({
  style,
  scaleTo = 0.97,
  hapticKind = 'light',
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const resolvedStyle = typeof style === 'function' ? style({ pressed }) : style;

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        setPressed(true);
        scale.value = withSpring(scaleTo, PRESS_SPRING);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        scale.value = withSpring(1, PRESS_SPRING);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (hapticKind) haptic(hapticKind);
        onPress?.(e);
      }}
      style={[resolvedStyle, disabled && styles.disabled, animatedStyle]}
    />
  );
}

/* ------------------------------------------------------------------ */
/* List entrance animation                                             */
/* ------------------------------------------------------------------ */

/** Staggered fade-up for list rows. Only the first rows stagger, so long lists stay snappy. */
export function listItemEntering(index: number) {
  return FadeInDown.duration(320)
    .delay(Math.min(index, 8) * 45)
    .easing(Easing.out(Easing.cubic));
}

/** Fade-up for a section on first mount. */
export function FadeInSection({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <Animated.View
      entering={FadeInDown.duration(380).delay(delay).easing(Easing.out(Easing.cubic))}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* AnimatedNumber: counts smoothly to a new value                       */
/* ------------------------------------------------------------------ */

export function AnimatedNumber({
  value,
  format,
  duration = 650,
  ...textProps
}: TextProps & { value: number; format: (n: number) => string; duration?: number }) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    if (from === to) return;
    const start = Date.now();

    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      setDisplay(t === 1 ? to : Math.round(next));
      fromRef.current = t === 1 ? to : next;
      if (t < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
    };
  }, [value, duration]);

  return <Text {...textProps}>{format(display)}</Text>;
}

/* ------------------------------------------------------------------ */
/* SegmentedTabs: tabs with a sliding indicator                         */
/* ------------------------------------------------------------------ */

interface SegmentOption<K extends string> {
  key: K;
  label: string;
}

const TAB_TIMING = { duration: 260, easing: Easing.out(Easing.cubic) } as const;

/**
 * variant "underline": sliding bottom bar (home screen style).
 * variant "pill": sliding filled pill inside a track (chip style).
 */
export function SegmentedTabs<K extends string>({
  options,
  value,
  onChange,
  variant = 'underline',
  activeColor,
  inactiveColor,
  style,
}: {
  options: readonly SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
  variant?: 'underline' | 'pill';
  activeColor: string;
  inactiveColor: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [width, setWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.key === value)
  );
  const position = useSharedValue(activeIndex);

  useEffect(() => {
    position.value = withTiming(activeIndex, TAB_TIMING);
  }, [activeIndex, position]);

  const inset = variant === 'pill' ? 4 : 0;
  const segmentWidth = width > 0 ? (width - inset * 2) / options.length : 0;

  const indicatorStyle = useAnimatedStyle(() => ({
    width: segmentWidth,
    transform: [{ translateX: inset + position.value * segmentWidth }],
  }));

  return (
    <View
      style={[variant === 'pill' ? styles.pillTrack : styles.underlineTrack, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            variant === 'pill' ? styles.pillIndicator : styles.underlineIndicator,
            variant === 'pill' ? null : { backgroundColor: activeColor },
            indicatorStyle,
          ]}
        />
      )}
      {options.map((opt, idx) => (
        <SegmentLabel
          key={opt.key}
          label={opt.label}
          index={idx}
          position={position}
          activeColor={activeColor}
          inactiveColor={inactiveColor}
          variant={variant}
          onPress={() => {
            if (opt.key !== value) {
              haptic('selection');
              onChange(opt.key);
            }
          }}
        />
      ))}
    </View>
  );
}

function SegmentLabel({
  label,
  index,
  position,
  activeColor,
  inactiveColor,
  variant,
  onPress,
}: {
  label: string;
  index: number;
  position: SharedValue<number>;
  activeColor: string;
  inactiveColor: string;
  variant: 'underline' | 'pill';
  onPress: () => void;
}) {
  const textStyle = useAnimatedStyle(() => {
    const distance = Math.min(1, Math.abs(position.value - index));
    return {
      color: interpolateColor(distance, [0, 1], [activeColor, inactiveColor]),
    };
  });

  return (
    <Pressable
      style={variant === 'pill' ? styles.pillSegment : styles.underlineSegment}
      onPress={onPress}
    >
      <Animated.Text
        style={[variant === 'pill' ? styles.pillText : styles.underlineText, textStyle]}
        numberOfLines={1}
      >
        {label}
      </Animated.Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Skeleton                                                             */
/* ------------------------------------------------------------------ */

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={[styles.skeleton, style, animatedStyle]} />;
}

const styles = StyleSheet.create({
  disabled: {
    opacity: 0.6,
  },
  underlineTrack: {
    flexDirection: 'row',
    position: 'relative',
  },
  underlineIndicator: {
    position: 'absolute',
    left: 0,
    bottom: -1,
    height: 2.5,
    borderRadius: 2,
  },
  underlineSegment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  underlineText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  pillTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: '#EEF2F6',
    borderRadius: 9999,
    padding: 4,
  },
  pillIndicator: {
    position: 'absolute',
    left: 0,
    top: 4,
    bottom: 4,
    borderRadius: 9999,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  pillSegment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  skeleton: {
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
  },
});

/** Pop-in for dialog cards: slight scale + lift with a soft overshoot. */
export const modalCardEntering = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.92 }, { translateY: 14 }] },
  100: {
    opacity: 1,
    transform: [{ scale: 1 }, { translateY: 0 }],
    easing: Easing.out(Easing.back(1.3)),
  },
}).duration(260);
