import React, { useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, StyleSheet, Text, View } from 'react-native';

interface SingleSliderProps {
  label: string;
  valueText?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (val: number) => void;
  onChangeEnd?: (val: number) => void;
  trackFillColor?: string;
}

export const SingleSlider: React.FC<SingleSliderProps> = ({
  label,
  valueText,
  min,
  max,
  step = 1,
  value,
  onChange,
  onChangeEnd,
  trackFillColor = '#1A1A1A',
}) => {
  const [trackWidth, setTrackWidth] = useState(240);
  const trackRef = useRef<View>(null);
  const trackXRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const onChangeEndRef = useRef(onChangeEnd);
  onChangeRef.current = onChange;
  onChangeEndRef.current = onChangeEnd;

  const clampAndSnap = (ratio: number) => {
    const r = Math.max(0, Math.min(1, ratio));
    const raw = min + r * (max - min);
    const snapped = Math.round(raw / step) * step;
    const fixed = Number(snapped.toFixed(step < 1 ? 2 : 0));
    return Math.max(min, Math.min(max, fixed));
  };

  const updateFromPageX = (pageX: number, finalize: boolean) => {
    if (trackWidth <= 0) return;
    const rel = (pageX - trackXRef.current) / trackWidth;
    const v = clampAndSnap(rel);
    onChangeRef.current(v);
    if (finalize && onChangeEndRef.current) {
      onChangeEndRef.current(v);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const px = evt.nativeEvent.pageX;
        trackRef.current?.measureInWindow((x) => {
          trackXRef.current = x;
          updateFromPageX(px, false);
        });
      },
      onPanResponderMove: (evt) => {
        updateFromPageX(evt.nativeEvent.pageX, false);
      },
      onPanResponderRelease: (evt) => {
        updateFromPageX(evt.nativeEvent.pageX, true);
      },
    }),
  ).current;

  const pct = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.val}>{valueText ?? String(value)}</Text>
      </View>
      <View
        ref={trackRef}
        style={styles.touchArea}
        onLayout={(e: LayoutChangeEvent) => setTrackWidth(e.nativeEvent.layout.width)}
        {...panResponder.panHandlers}
      >
        <View style={styles.trackBg}>
          <View style={[styles.trackFill, { width: `${pct * 100}%`, backgroundColor: trackFillColor }]} />
        </View>
        <View style={[styles.thumb, { left: Math.max(0, pct * trackWidth - 11) }]} />
      </View>
    </View>
  );
};

interface DualRangeSliderProps {
  min: number;
  max: number;
  start: number;
  end: number;
  maxSpan?: number;
  minSpan?: number;
  onChange: (start: number, end: number) => void;
  onChangeEnd?: (start: number, end: number) => void;
}

export const DualRangeSlider: React.FC<DualRangeSliderProps> = ({
  min,
  max,
  start,
  end,
  maxSpan = 30,
  minSpan = 1,
  onChange,
  onChangeEnd,
}) => {
  const [trackWidth, setTrackWidth] = useState(260);
  const trackRef = useRef<View>(null);
  const trackXRef = useRef(0);
  const activeThumbRef = useRef<'start' | 'end'>('start');
  const latestRef = useRef({ start, end });
  latestRef.current = { start, end };

  const safeMax = Math.max(min + 1, max);

  const pageXToSec = (pageX: number) => {
    const ratio = Math.max(0, Math.min(1, (pageX - trackXRef.current) / Math.max(1, trackWidth)));
    return Math.round((min + ratio * (safeMax - min)) * 10) / 10;
  };

  const applyThumb = (pageX: number, finalize: boolean) => {
    const sec = pageXToSec(pageX);
    let nextS = latestRef.current.start;
    let nextE = latestRef.current.end;

    if (activeThumbRef.current === 'start') {
      nextS = Math.max(min, Math.min(sec, nextE - minSpan));
      if (nextE - nextS > maxSpan) {
        nextE = Math.min(safeMax, nextS + maxSpan);
      }
    } else {
      nextE = Math.min(safeMax, Math.max(sec, nextS + minSpan));
      if (nextE - nextS > maxSpan) {
        nextS = Math.max(min, nextE - maxSpan);
      }
    }

    nextS = Number(nextS.toFixed(1));
    nextE = Number(nextE.toFixed(1));
    onChange(nextS, nextE);
    if (finalize && onChangeEnd) {
      onChangeEnd(nextS, nextE);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const px = evt.nativeEvent.pageX;
        trackRef.current?.measureInWindow((x) => {
          trackXRef.current = x;
          const sec = pageXToSec(px);
          const distStart = Math.abs(sec - latestRef.current.start);
          const distEnd = Math.abs(sec - latestRef.current.end);
          activeThumbRef.current = distStart <= distEnd ? 'start' : 'end';
          applyThumb(px, false);
        });
      },
      onPanResponderMove: (evt) => {
        applyThumb(evt.nativeEvent.pageX, false);
      },
      onPanResponderRelease: (evt) => {
        applyThumb(evt.nativeEvent.pageX, true);
      },
    }),
  ).current;

  const startPct = Math.max(0, Math.min(1, (start - min) / (safeMax - min)));
  const endPct = Math.max(startPct, Math.min(1, (end - min) / (safeMax - min)));

  return (
    <View
      ref={trackRef}
      style={styles.touchArea}
      onLayout={(e: LayoutChangeEvent) => setTrackWidth(e.nativeEvent.layout.width)}
      {...panResponder.panHandlers}
    >
      <View style={styles.trackBg}>
        <View
          style={[
            styles.trackFill,
            {
              position: 'absolute',
              left: `${startPct * 100}%`,
              width: `${Math.max(2, (endPct - startPct) * 100)}%`,
              backgroundColor: '#1A1A1A',
            },
          ]}
        />
      </View>
      <View style={[styles.thumb, { left: Math.max(0, startPct * trackWidth - 11) }]} />
      <View style={[styles.thumb, { left: Math.max(0, endPct * trackWidth - 11) }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 4,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  val: {
    fontSize: 12,
    color: '#818B82',
    fontVariant: ['tabular-nums'],
  },
  touchArea: {
    height: 32,
    justifyContent: 'center',
  },
  trackBg: {
    height: 5,
    borderRadius: 999,
    backgroundColor: '#D2D4CE',
    overflow: 'hidden',
  },
  trackFill: {
    height: 5,
    borderRadius: 999,
  },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#1A1A1A',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
