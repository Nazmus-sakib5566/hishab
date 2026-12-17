import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/constants/theme';
import { formatTaka, toBanglaDigits } from '@/utils/formatters';

interface DonutChartProps {
  receivable: number;
  payable: number;
  size?: number;
  strokeWidth?: number;
}

/**
 * Web-native SVG donut chart avoiding react-native-svg WebShape/React 19 incompatibilities.
 */
export function DonutChart({
  receivable,
  payable,
  size = 156,
  strokeWidth = 24,
}: DonutChartProps) {
  const total = receivable + payable;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const receivableRatio = total > 0 ? receivable / total : 0;
  const payableRatio = total > 0 ? payable / total : 0;

  const receivablePercent = total > 0 ? Math.round(receivableRatio * 100) : 0;
  const payablePercent = total > 0 ? 100 - receivablePercent : 0;

  const receivableStroke = circumference * receivableRatio;
  const payableStroke = circumference * payableRatio;

  const circles: React.ReactNode[] = [
    React.createElement('circle', {
      key: 'track',
      cx: center,
      cy: center,
      r: radius,
      stroke: '#E2E8F0',
      strokeWidth,
      fill: 'transparent',
    }),
  ];

  if (receivable > 0) {
    circles.push(
      React.createElement('circle', {
        key: 'receivable',
        cx: center,
        cy: center,
        r: radius,
        stroke: Colors.primaryGreen,
        strokeWidth,
        strokeDasharray: `${receivableStroke} ${circumference}`,
        strokeDashoffset: 0,
        fill: 'transparent',
      })
    );
  }

  if (payable > 0) {
    circles.push(
      React.createElement('circle', {
        key: 'payable',
        cx: center,
        cy: center,
        r: radius,
        stroke: Colors.primaryRed,
        strokeWidth,
        strokeDasharray: `${payableStroke} ${circumference}`,
        strokeDashoffset: -receivableStroke,
        fill: 'transparent',
      })
    );
  }

  const svgNode = React.createElement(
    'svg',
    { width: size, height: size, viewBox: `0 0 ${size} ${size}` },
    React.createElement(
      'g',
      { transform: `rotate(-90 ${center} ${center})` },
      circles
    )
  );

  return (
    <View style={styles.wrapper}>
      <View style={styles.legendLeft}>
        <Text style={[styles.legendLabel, { color: Colors.primaryGreen }]}>পাবেন</Text>
        <Text style={styles.legendPercent}>{toBanglaDigits(receivablePercent)}%</Text>
      </View>

      <View style={[styles.chartContainer, { width: size, height: size }]}>
        {svgNode}
        <View style={styles.centerContent}>
          <Text style={styles.centerCaption}>মোট হিসাব:</Text>
          <Text style={styles.centerAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatTaka(total)}
          </Text>
        </View>
      </View>

      <View style={styles.legendRight}>
        <Text style={[styles.legendLabel, { color: Colors.primaryRed }]}>দিবেন</Text>
        <Text style={styles.legendPercent}>{toBanglaDigits(payablePercent)}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  chartContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  centerCaption: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  centerAmount: {
    fontSize: 16,
    color: Colors.textPrimary,
    fontWeight: '800',
    marginTop: 2,
  },
  legendLeft: {
    alignItems: 'flex-start',
    minWidth: 54,
  },
  legendRight: {
    alignItems: 'flex-end',
    minWidth: 54,
  },
  legendLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  legendPercent: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 2,
  },
});
