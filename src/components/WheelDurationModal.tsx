// V8/FINAL: White-card 1-200 min Scrollable Drum Wheel Picker Modal
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const ITEM_HEIGHT = 40;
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
  const [selected, setSelected] = useState(Math.max(1, Math.min(200, initialMinutes || 25)));
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (visible) {
      const clamped = Math.max(1, Math.min(200, initialMinutes || 25));
      setSelected(clamped);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ y: (clamped - 1) * ITEM_HEIGHT, animated: false });
      }, 30);
    }
  }, [visible, initialMinutes]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(0, Math.min(199, Math.round(y / ITEM_HEIGHT)));
    setSelected(idx + 1);
  };

  if (!visible) return null;

  return (
    <Modal transparent statusBarTranslucent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>

          <View style={styles.wheelWrap}>
            <View style={styles.highlightBand} pointerEvents="none" />
            <ScrollView
              ref={scrollRef}
              style={styles.wheelScroll}
              contentContainerStyle={{ paddingVertical: 68 }}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              onScroll={handleScroll}
              scrollEventThrottle={16}
            >
              {ITEMS.map((v) => {
                const active = v === selected;
                return (
                  <TouchableOpacity
                    key={v}
                    style={styles.wheelItem}
                    onPress={() => {
                      setSelected(v);
                      scrollRef.current?.scrollTo({ y: (v - 1) * ITEM_HEIGHT, animated: true });
                    }}
                  >
                    <Text style={[styles.wheelText, active && styles.wheelTextActive]}>{v}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={styles.unitLabelWrap} pointerEvents="none">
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
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 310,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  wheelWrap: {
    width: '100%',
    height: 176,
    position: 'relative',
    justifyContent: 'center',
  },
  highlightBand: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 68,
    height: ITEM_HEIGHT,
    backgroundColor: 'rgba(120,120,128,0.12)',
    borderRadius: 10,
  },
  wheelScroll: {
    width: '100%',
    height: 176,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelText: {
    fontSize: 18,
    color: '#8E8E93',
  },
  wheelTextActive: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  unitLabelWrap: {
    position: 'absolute',
    right: '33%',
    top: 78,
  },
  unitLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F1F2EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  saveBtn: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
