// White-Card Dual-Wheel Time Picker (HH:mm, Overlay Portal: Zero iOS Modal deadlock, exact center alignment)
import React, { useEffect, useRef, useState } from 'react';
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

const ITEM_HEIGHT = 44;
const WHEEL_HEIGHT = ITEM_HEIGHT * 5; // 220px
const PAD_V = ITEM_HEIGHT * 2; // 88px
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

export interface WheelTimeModalProps {
  visible: boolean;
  title: string;
  initialTime: string; // HH:mm
  cancelLabel: string;
  saveLabel: string;
  onCancel: () => void;
  onConfirm: (hhmm: string) => void;
}

function parseInitialTime(raw: string): { h: number; m: number } {
  const m = (raw || '').trim().match(/^(\d{1,2}):(\d{1,2})$/);
  if (m) {
    return {
      h: Math.max(0, Math.min(23, parseInt(m[1], 10))),
      m: Math.max(0, Math.min(59, parseInt(m[2], 10))),
    };
  }
  const now = new Date();
  return { h: now.getHours(), m: now.getMinutes() };
}

export const WheelTimeModal: React.FC<WheelTimeModalProps> = ({
  visible,
  title,
  initialTime,
  cancelLabel,
  saveLabel,
  onCancel,
  onConfirm,
}) => {
  const init = parseInitialTime(initialTime);
  const [hour, setHour] = useState(init.h);
  const [minute, setMinute] = useState(init.m);
  const hourRef = useRef<ScrollView>(null);
  const minRef = useRef<ScrollView>(null);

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
      const parsed = parseInitialTime(initialTime);
      setHour(parsed.h);
      setMinute(parsed.m);
      const t = setTimeout(() => {
        hourRef.current?.scrollTo({ y: parsed.h * ITEM_HEIGHT, animated: false });
        minRef.current?.scrollTo({ y: parsed.m * ITEM_HEIGHT, animated: false });
      }, 30);
      return () => clearTimeout(t);
    }
  }, [visible, initialTime]);

  const onHourScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.max(0, Math.min(23, Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT)));
    if (idx !== hour) setHour(idx);
  };

  const onMinuteScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.max(0, Math.min(59, Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT)));
    if (idx !== minute) setMinute(idx);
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
              ref={hourRef}
              style={styles.wheelScroll}
              contentContainerStyle={{ paddingVertical: PAD_V }}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              bounces={false}
              onScroll={onHourScroll}
              onMomentumScrollEnd={onHourScroll}
              onScrollEndDrag={onHourScroll}
              scrollEventThrottle={16}
            >
              {HOURS.map((h) => (
                <TouchableOpacity
                  key={h}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    setHour(h);
                    hourRef.current?.scrollTo({ y: h * ITEM_HEIGHT, animated: true });
                  }}
                >
                  <Text style={[styles.itemText, h === hour && styles.itemTextActive]}>
                    {String(h).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.colonWrap} pointerEvents="none">
              <Text style={styles.colonText}>:</Text>
            </View>

            <ScrollView
              ref={minRef}
              style={styles.wheelScroll}
              contentContainerStyle={{ paddingVertical: PAD_V }}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              bounces={false}
              onScroll={onMinuteScroll}
              onMomentumScrollEnd={onMinuteScroll}
              onScrollEndDrag={onMinuteScroll}
              scrollEventThrottle={16}
            >
              {MINUTES.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    setMinute(m);
                    minRef.current?.scrollTo({ y: m * ITEM_HEIGHT, animated: true });
                  }}
                >
                  <Text style={[styles.itemText, m === minute && styles.itemTextActive]}>
                    {String(m).padStart(2, '0')}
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
            onPress={() =>
              onConfirm(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`)
            }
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
    zIndex: 125,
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
    maxWidth: 320,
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
    fontSize: 17,
    color: '#9CA3AF',
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  itemTextActive: {
    fontSize: 22,
    color: '#1A1A1A',
    fontWeight: '700',
  },
  colonWrap: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colonText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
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
