// White-Card Triple-Wheel Date Picker (YYYY-MM-DD, Overlay Portal: Zero iOS Modal deadlock, strict valid calendar days)
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { formatDateKey, getDaysInMonth, isValidDateKey } from '../core/engine';

const ITEM_HEIGHT = 44;
const WHEEL_HEIGHT = ITEM_HEIGHT * 5;
const PAD_V = ITEM_HEIGHT * 2;
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 11 }, (_, i) => CURRENT_YEAR - 2 + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export interface WheelDateModalProps {
  visible: boolean;
  title: string;
  initialDate: string; // YYYY-MM-DD
  cancelLabel: string;
  saveLabel: string;
  onCancel: () => void;
  onConfirm: (dateKey: string) => void;
}

function parseInitialDate(raw: string): { y: number; m: number; d: number } {
  const safe = isValidDateKey(raw) ? raw.trim() : formatDateKey();
  const [y, m, d] = safe.split('-').map(Number);
  const clampedY = Math.max(YEARS[0], Math.min(YEARS[YEARS.length - 1], y));
  const clampedM = Math.max(1, Math.min(12, m));
  const maxD = getDaysInMonth(clampedY, clampedM);
  return { y: clampedY, m: clampedM, d: Math.max(1, Math.min(maxD, d)) };
}

export const WheelDateModal: React.FC<WheelDateModalProps> = ({
  visible,
  title,
  initialDate,
  cancelLabel,
  saveLabel,
  onCancel,
  onConfirm,
}) => {
  const init = parseInitialDate(initialDate);
  const [year, setYear] = useState(init.y);
  const [month, setMonth] = useState(init.m);
  const [day, setDay] = useState(init.d);

  const yearRef = useRef<ScrollView>(null);
  const monthRef = useRef<ScrollView>(null);
  const dayRef = useRef<ScrollView>(null);

  const days = useMemo(() => {
    const count = getDaysInMonth(year, month);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [year, month]);

  useEffect(() => {
    if (day > days.length) {
      setDay(days.length);
      dayRef.current?.scrollTo({ y: (days.length - 1) * ITEM_HEIGHT, animated: false });
    }
  }, [days.length, day]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCancel();
      return true;
    });
    return () => sub.remove();
  }, [visible, onCancel]);

  useEffect(() => {
    if (visible) {
      const parsed = parseInitialDate(initialDate);
      setYear(parsed.y);
      setMonth(parsed.m);
      setDay(parsed.d);
      const yIdx = Math.max(0, YEARS.indexOf(parsed.y));
      const t = setTimeout(() => {
        yearRef.current?.scrollTo({ y: yIdx * ITEM_HEIGHT, animated: false });
        monthRef.current?.scrollTo({ y: (parsed.m - 1) * ITEM_HEIGHT, animated: false });
        dayRef.current?.scrollTo({ y: (parsed.d - 1) * ITEM_HEIGHT, animated: false });
      }, 30);
      return () => clearTimeout(t);
    }
  }, [visible, initialDate]);

  const onYearScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.max(0, Math.min(YEARS.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT)));
    const nextY = YEARS[idx];
    if (nextY !== year) setYear(nextY);
  };

  const onMonthScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.max(0, Math.min(11, Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT)));
    const nextM = MONTHS[idx];
    if (nextM !== month) setMonth(nextM);
  };

  const onDayScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.max(0, Math.min(days.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT)));
    const nextD = days[idx];
    if (nextD !== day) setDay(nextD);
  };

  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel}>
        <View style={styles.backdrop} />
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>

        <View style={styles.wheelWrap}>
          <View style={styles.highlightBand} pointerEvents="none" />
          <View style={styles.columns}>
            <ScrollView
              ref={yearRef}
              style={styles.wheelScrollYear}
              contentContainerStyle={{ paddingVertical: PAD_V }}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              bounces={false}
              onScroll={onYearScroll}
              onMomentumScrollEnd={onYearScroll}
              onScrollEndDrag={onYearScroll}
              scrollEventThrottle={16}
            >
              {YEARS.map((y, idx) => (
                <TouchableOpacity
                  key={y}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    setYear(y);
                    yearRef.current?.scrollTo({ y: idx * ITEM_HEIGHT, animated: true });
                  }}
                >
                  <Text style={[styles.itemText, y === year && styles.itemTextActive]}>{y}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.sepText}>-</Text>

            <ScrollView
              ref={monthRef}
              style={styles.wheelScroll}
              contentContainerStyle={{ paddingVertical: PAD_V }}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              bounces={false}
              onScroll={onMonthScroll}
              onMomentumScrollEnd={onMonthScroll}
              onScrollEndDrag={onMonthScroll}
              scrollEventThrottle={16}
            >
              {MONTHS.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    setMonth(m);
                    monthRef.current?.scrollTo({ y: (m - 1) * ITEM_HEIGHT, animated: true });
                  }}
                >
                  <Text style={[styles.itemText, m === month && styles.itemTextActive]}>
                    {String(m).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.sepText}>-</Text>

            <ScrollView
              ref={dayRef}
              style={styles.wheelScroll}
              contentContainerStyle={{ paddingVertical: PAD_V }}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              bounces={false}
              onScroll={onDayScroll}
              onMomentumScrollEnd={onDayScroll}
              onScrollEndDrag={onDayScroll}
              scrollEventThrottle={16}
            >
              {days.map((d) => (
                <TouchableOpacity
                  key={d}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    setDay(d);
                    dayRef.current?.scrollTo({ y: (d - 1) * ITEM_HEIGHT, animated: true });
                  }}
                >
                  <Text style={[styles.itemText, d === day && styles.itemTextActive]}>
                    {String(d).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
            <Text style={styles.cancelText}>{cancelLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={() => {
              const clampedDay = Math.min(day, getDaysInMonth(year, month));
              onConfirm(
                `${year}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`,
              );
            }}
          >
            <Text style={styles.saveText}>{saveLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 126,
    elevation: 25,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 332,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    textAlign: 'center',
    marginBottom: 12,
  },
  wheelWrap: {
    height: WHEEL_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  highlightBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: PAD_V,
    height: ITEM_HEIGHT,
    borderRadius: 12,
    backgroundColor: '#F3F4F2',
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'center',
    height: WHEEL_HEIGHT,
  },
  wheelScrollYear: {
    flex: 1.35,
    height: WHEEL_HEIGHT,
  },
  wheelScroll: {
    flex: 1,
    height: WHEEL_HEIGHT,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    fontSize: 16,
    color: '#9CA3AF',
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  itemTextActive: {
    fontSize: 20,
    color: '#1A1A1A',
    fontWeight: '700',
  },
  sepText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#818B82',
    paddingHorizontal: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#F2F3F0',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5F5E5A',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
