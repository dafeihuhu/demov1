// White-Card 1-200 min Wheel Duration Picker (Overlay Portal architecture: Zero iOS Modal deadlock, exact center alignment)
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
const PAD_V = ITEM_HEIGHT * 2; // 88px -> item 0 centers exactly at top: 88..132
const ITEMS = Array.from({ length: 200 }, (_, i) => i + 1);

export interface WheelDurationModalProps {
  visible: boolean;
  title: string;
  initialMinutes: number;
  unitLabel: string;
  cancelLabel: string;
  saveLabel: string;
  onCancel: () => void;
  onConfirm: (minutes: number) => void;
}

export const WheelDurationModal: React.FC<WheelDurationModalProps> = ({
  visible,
  title,
  initialMinutes,
  unitLabel,
  cancelLabel,
  saveLabel,
  onCancel,
  onConfirm,
}) => {
  const safeInit = Math.max(1, Math.min(200, Math.round(initialMinutes || 25)));
  const [selected, setSelected] = useState(safeInit);
  const scrollRef = useRef<ScrollView>(null);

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
      const clamped = Math.max(1, Math.min(200, Math.round(initialMinutes || 25)));
      setSelected(clamped);
      const t = setTimeout(() => {
        scrollRef.current?.scrollTo({ y: (clamped - 1) * ITEM_HEIGHT, animated: false });
      }, 30);
      return () => clearTimeout(t);
    }
  }, [visible, initialMinutes]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(0, Math.min(ITEMS.length - 1, Math.round(y / ITEM_HEIGHT)));
    const nextVal = ITEMS[idx];
    if (nextVal !== selected) setSelected(nextVal);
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
          <ScrollView
            ref={scrollRef}
            style={styles.wheelScroll}
            contentContainerStyle={{ paddingVertical: PAD_V }}
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_HEIGHT}
            decelerationRate="fast"
            bounces={false}
            onScroll={handleScroll}
            onMomentumScrollEnd={handleScroll}
            onScrollEndDrag={handleScroll}
            scrollEventThrottle={16}
          >
            {ITEMS.map((v) => {
              const active = v === selected;
              return (
                <TouchableOpacity
                  key={v}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    setSelected(v);
                    scrollRef.current?.scrollTo({ y: (v - 1) * ITEM_HEIGHT, animated: true });
                  }}
                >
                  <Text style={[styles.itemText, active && styles.itemTextActive]}>{v}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <View style={styles.unitOverlay} pointerEvents="none">
            <Text style={styles.unitLabel}>{unitLabel}</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
            <Text style={styles.cancelText}>{cancelLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveBtn} onPress={() => onConfirm(selected)}>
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
    zIndex: 120,
    elevation: 24,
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
  wheelScroll: {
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
  unitOverlay: {
    position: 'absolute',
    top: PAD_V,
    height: ITEM_HEIGHT,
    right: 68,
    justifyContent: 'center',
  },
  unitLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5F5E5A',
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
