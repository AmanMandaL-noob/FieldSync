import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextProps,
  View,
} from 'react-native';
import {
  CheckCheck,
  Clock3,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  Store,
  ArrowUpRight,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import type { Visit } from './visits';

export const c = {
  forest: '#123D35',
  mint: '#A9E7BD',
  bg: '#F8FAFC',
  white: '#FFFFFF',
  ink: '#142C26',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#16805D',
  amber: '#B7791F',
  red: '#C24141',
};
export const design = {
  space: 8,
  radius: 20,
  icon: 20,
  duration: 260,
  shadow: {
    shadowColor: c.forest,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
};
export const Fonts = React.createContext(false);
export const Reduced = React.createContext(true);
export function useReduced() {
  const [on, set] = useState(true);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(set);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => sub.remove();
  }, []);
  return on;
}
export function T({
  size = 14,
  bold,
  style,
  ...props
}: TextProps & { size?: number; bold?: boolean }) {
  const loaded = React.useContext(Fonts);
  return (
    <Text
      {...props}
      style={[
        {
          fontSize: size,
          color: c.ink,
          fontFamily: loaded ? (bold ? 'ManropeBold' : 'Manrope') : undefined,
          fontWeight: !loaded && bold ? '700' : undefined,
          letterSpacing: size >= 22 ? -0.9 : 0,
        },
        style,
      ]}
    />
  );
}
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.bg },
  pad: { padding: design.space * 3, gap: 20, width: '100%', maxWidth: 680, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card: {
    backgroundColor: c.white,
    borderRadius: design.radius,
    borderWidth: 1,
    borderColor: c.border,
    padding: 16,
    gap: 10,
  },
  sub: { color: c.muted },
  button: {
    borderRadius: 16,
    minHeight: 56,
    backgroundColor: c.forest,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  footer: {
    backgroundColor: c.white,
    borderTopWidth: 1,
    borderColor: c.border,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  square: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E7F6EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: c.white,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    color: c.ink,
    minHeight: 56,
  },
});
export function Button({
  label,
  onPress,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        {
          opacity: disabled ? 0.55 : pressed ? 0.83 : 1,
          width: '100%',
          maxWidth: 632,
          alignSelf: 'center',
        },
      ]}
    >
      {icon}
      <T size={16} bold style={{ color: c.white }}>
        {label}
      </T>
    </Pressable>
  );
}
export function Fade({ children }: { children: React.ReactNode }) {
  const reduced = React.useContext(Reduced);
  const opacity = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    const a = Animated.timing(opacity, {
      toValue: 1,
      duration: reduced ? 0 : design.duration,
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [reduced, opacity]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}
export function time(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
export function Summary({
  total,
  synced,
  last,
}: {
  total: number;
  synced: number;
  last: string | null;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const reduced = React.useContext(Reduced);
  const fraction = total ? synced / total : 0;
  useEffect(() => {
    const a = Animated.timing(progress, {
      toValue: fraction,
      duration: reduced ? 0 : design.duration,
      useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [progress, fraction, reduced]);
  return (
    <View
      style={{
        backgroundColor: c.forest,
        borderRadius: 24,
        padding: 22,
        gap: 14,
        overflow: 'hidden',
        ...design.shadow,
      }}
    >
      <Svg width="190" height="160" style={{ position: 'absolute', right: -38, top: -32 }}>
        {Array.from({ length: 15 }, (_, i) => (
          <Path
            key={i}
            d={`M ${i * 8} 0 Q 10 ${90 + i * 6} 90 ${84 + i * 5} T 210 ${140 + i * 5}`}
            stroke={c.mint}
            strokeOpacity={0.13}
            fill="none"
          />
        ))}
      </Svg>
      <View style={[s.between, { flexWrap: 'wrap' }]}>
        {[
          [total, 'Visits today'],
          [synced, 'Synced'],
          [total - synced, 'Unsynced'],
        ].map(([n, label], i) => (
          <View key={label} style={{ gap: 2, flexShrink: 1 }}>
            <T bold size={32} style={{ color: i === 1 ? c.mint : c.white }}>
              {n}
            </T>
            <T size={12} style={{ color: '#DFEFE9' }}>
              {label}
            </T>
          </View>
        ))}
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
        style={{ height: 6, borderRadius: 6, backgroundColor: '#386258' }}
      >
        <Animated.View
          style={{
            height: 6,
            borderRadius: 6,
            backgroundColor: c.mint,
            width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
      <View style={s.between}>
        <T size={12} style={{ color: '#DFEFE9', flex: 1 }}>
          {last
            ? 'Last sync · ' +
              (new Date(last).toDateString() === new Date().toDateString()
                ? ''
                : new Date(last).toLocaleDateString() + ' ') +
              time(last)
            : 'No sync yet'}
        </T>
        <T bold size={12} style={{ color: c.mint }}>
          {Math.round(fraction * 100)}% synced
        </T>
      </View>
    </View>
  );
}
const status = {
  synced: [CheckCheck, 'Synced', c.green],
  failed: [AlertCircle, 'Failed', c.red],
  syncing: [LoaderCircle, 'Syncing', c.forest],
  pending: [Clock3, 'Pending', '#905D14'],
} as const;
export function VisitCard({ v, retry }: { v: Visit; retry: () => void }) {
  const [Icon, label, color] = status[v.sync_status];
  return (
    <View style={s.card}>
      <View style={s.row}>
        <View style={s.square}>
          <Store color={c.forest} size={design.icon} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T bold size={16}>
            {v.shop_name}
          </T>
          <T size={13} style={s.sub}>
            {v.outcome}
          </T>
        </View>
        <T size={12} style={s.sub}>
          {time(v.created_at)}
        </T>
      </View>
      {!!v.note && (
        <T numberOfLines={2} style={s.sub}>
          {v.note}
        </T>
      )}
      <View style={s.between}>
        <Fade key={label}>
          <View style={s.row}>
            <Icon size={16} color={color} />
            <T size={13} bold style={{ color }}>
              {label}
            </T>
          </View>
        </Fade>
        {v.sync_status === 'failed' && (
          <Pressable accessibilityRole="button" style={[s.row, { minHeight: 44 }]} onPress={retry}>
            <RefreshCw size={15} color={c.forest} />
            <T bold>Retry</T>
          </Pressable>
        )}
      </View>
      {!!v.last_error && (
        <T size={12} style={{ color: c.red }}>
          {v.last_error}
        </T>
      )}
    </View>
  );
}
export function Empty({ open }: { open: () => void }) {
  return (
    <Fade>
      <View style={[s.card, { alignItems: 'center', padding: 24 }]}>
        <View style={[s.square, { height: 64, width: 64, borderRadius: 24 }]}>
          <Store size={32} color={c.green} />
        </View>
        <T bold size={19}>
          No visits yet.
        </T>
        <T style={[s.sub, { textAlign: 'center' }]}>
          Start your day by recording your first shop visit.
        </T>
        <Pressable accessibilityRole="button" onPress={open} style={[s.row, { minHeight: 44 }]}>
          <T bold style={{ color: c.green }}>
            Log Visit
          </T>
          <ArrowUpRight size={18} color={c.green} />
        </Pressable>
      </View>
    </Fade>
  );
}
