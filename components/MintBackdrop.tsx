import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Soft mint pastel backdrop with subtle large circular accents matching the auth mockups.
 */
export function MintBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.root}>
      <View pointerEvents="none" style={styles.topRightCircle} />
      <View pointerEvents="none" style={styles.bottomLeftCircle} />
      <View pointerEvents="none" style={styles.centerGlow} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#EFFAF3',
    overflow: 'hidden',
  },
  topRightCircle: {
    position: 'absolute',
    top: -140,
    right: -120,
    width: 480,
    height: 480,
    borderRadius: 240,
    backgroundColor: 'rgba(187, 247, 208, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  bottomLeftCircle: {
    position: 'absolute',
    bottom: -160,
    left: -140,
    width: 460,
    height: 460,
    borderRadius: 230,
    backgroundColor: 'rgba(209, 250, 229, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  centerGlow: {
    position: 'absolute',
    top: '20%',
    alignSelf: 'center',
    width: 520,
    height: 520,
    borderRadius: 260,
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
  },
});
