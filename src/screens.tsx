import React, { useState, useRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Check,
  Cloud,
  CloudOff,
  Layers2,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { T, s, c, Summary, Button, Empty, VisitCard, Fade } from './ui';
import { outcomes, Draft } from './visits';
import { useField } from './field';
import { TestingPanel } from './TestingPanel';
export type Routes = { Today: undefined; Log: undefined };

export function Today({ navigation }: NativeStackScreenProps<Routes, 'Today'>) {
  const { data, online, busy, problem, error, mode, trigger, refresh, toast } = useField();
  const open = () => navigation.navigate('Log');
  const Status = !online ? WifiOff : problem ? CloudOff : Wifi;
  return (
    <SafeAreaView style={s.page}>
      <FlatList
        contentContainerStyle={s.pad}
        data={data?.today ?? []}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={{ gap: 20 }}>
            <View style={s.between}>
              <View style={s.row}>
                <View
                  style={[
                    s.square,
                    { backgroundColor: c.forest, width: 36, height: 36, borderRadius: 12 },
                  ]}
                >
                  <Layers2 size={23} color={c.mint} />
                </View>
                <T bold size={21}>
                  FieldSync
                </T>
              </View>
              <View style={[s.row, { padding: 9, backgroundColor: '#E7F6EE', borderRadius: 20 }]}>
                {busy ? (
                  <ActivityIndicator size="small" color={c.forest} />
                ) : problem || !online ? (
                  <CloudOff size={17} color={c.forest} />
                ) : (
                  <Cloud size={17} color={c.forest} />
                )}
                <T size={12} bold>
                  {mode === 'mongodb'
                    ? 'MongoDB'
                    : mode === 'mock'
                      ? 'Mock · simulated'
                      : 'Firebase'}
                </T>
              </View>
            </View>
            <View style={{ gap: 4 }}>
              <T bold size={12} style={{ color: c.green, letterSpacing: 1 }}>
                {new Date()
                  .toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
                  .toUpperCase()}
              </T>
              <T size={29} bold>
                Your field activity.
              </T>
              <T size={16} style={s.sub}>
                Every visit counts.
              </T>
            </View>
            {data && <Summary total={data.today.length} synced={data.synced} last={data.last} />}
            <View style={s.row}>
              <Status size={19} color={online && !problem ? c.green : c.amber} />
              <T style={{ flex: 1, color: c.forest }} size={13}>
                {!online
                  ? "You're offline. Your visits are safe on this device."
                  : problem
                    ? mode === 'mongodb'
                      ? 'Local MongoDB sync is unavailable. Your visits are safe.'
                      : 'Cloud synchronization is temporarily unavailable. Your visits are safe.'
                    : 'Connected. Your visits will sync automatically.'}
              </T>
            </View>
            {!!problem && <T style={s.sub}>{problem}</T>}
            {!!error && (
              <Pressable accessibilityRole="button" onPress={refresh}>
                <T style={{ color: c.red }}>{error} Tap to reload.</T>
              </Pressable>
            )}
            <View style={[s.between, { flexWrap: 'wrap' }]}>
              <T bold size={20}>
                Today’s visits
              </T>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !online}
                style={[s.row, { minHeight: 44, opacity: online ? 1 : 0.55 }]}
                onPress={() => trigger('*')}
              >
                <RefreshCw size={16} color={c.forest} />
                <T bold>{busy ? 'Syncing…' : 'Sync All'}</T>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          data ? <Empty open={open} /> : error ? undefined : <ActivityIndicator color={c.green} />
        }
        renderItem={({ item }) => <VisitCard v={item} retry={() => trigger(item.id)} />}
        ListFooterComponent={<TestingPanel />}
      />
      {toast && (
        <Fade>
          <View accessibilityLiveRegion="polite" style={{ padding: 12, backgroundColor: c.mint }}>
            <T bold style={{ textAlign: 'center' }}>
              {toast}
            </T>
          </View>
        </Fade>
      )}
      <View style={s.footer}>
        <Button label="New Visit" onPress={open} icon={<Plus color={c.mint} />} />
      </View>
    </SafeAreaView>
  );
}

export function Log({ navigation }: NativeStackScreenProps<Routes, 'Log'>) {
  const { save } = useField();
  const [name, setName] = useState(''),
    [outcome, setOutcome] = useState<Draft['outcome']>(),
    [note, setNote] = useState('');
  const [attempt, setAttempt] = useState(false),
    [saving, setSaving] = useState(false),
    [failed, setFailed] = useState(false);
  const lock = useRef(false);
  async function submit() {
    setAttempt(true);
    if (!name.trim() || !outcome || lock.current) return;
    lock.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await save({ shop_name: name, outcome, note });
    } catch {
      setFailed(true);
      lock.current = false;
      setSaving(false);
      return;
    }
    if (navigation.isFocused()) navigation.goBack();
  }
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.pad}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            disabled={saving}
            style={[s.square, { backgroundColor: c.white }]}
            onPress={() => navigation.goBack()}
          >
            <ArrowLeft color={c.forest} />
          </Pressable>
          <View style={{ gap: 6 }}>
            <T size={30} bold>
              Log a visit.
            </T>
            <T style={s.sub}>Record the details now, even when you’re offline.</T>
          </View>
          <View style={{ gap: 8 }}>
            <T bold>Shop name</T>
            <TextInput
              accessibilityLabel="Shop name"
              editable={!saving}
              placeholder="Enter shop name"
              placeholderTextColor={c.muted}
              maxLength={160}
              value={name}
              onChangeText={setName}
              style={s.input}
            />
            {attempt && !name.trim() && <T style={{ color: c.red }}>Enter a shop name.</T>}
          </View>
          <View style={{ gap: 10 }}>
            <T bold>Visit outcome</T>
            <View style={[s.row, { flexWrap: 'wrap' }]}>
              {outcomes.map((value) => {
                const selected = value === outcome;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    disabled={saving}
                    onPress={() => setOutcome(value)}
                    style={[
                      s.row,
                      {
                        minHeight: 48,
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: selected ? c.green : c.border,
                        backgroundColor: selected ? '#DEF6E8' : c.white,
                      },
                    ]}
                  >
                    <View
                      style={{
                        borderRadius: 10,
                        width: 18,
                        height: 18,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: selected ? c.green : c.white,
                        borderWidth: 1,
                        borderColor: selected ? c.green : c.muted,
                      }}
                    >
                      {selected && <Check color="white" size={14} />}
                    </View>
                    <T style={{ flexShrink: 1 }} bold={selected}>
                      {value}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            {attempt && !outcome && <T style={{ color: c.red }}>Choose a visit outcome.</T>}
          </View>
          <View style={{ gap: 8 }}>
            <T bold>
              Notes <T style={s.sub}>(optional)</T>
            </T>
            <TextInput
              accessibilityLabel="Notes"
              maxLength={4000}
              editable={!saving}
              multiline
              textAlignVertical="top"
              style={[s.input, { height: 128 }]}
              value={note}
              onChangeText={setNote}
              placeholder="What happened during your visit?"
              placeholderTextColor={c.muted}
            />
          </View>
          {failed && (
            <T accessibilityRole="alert" style={{ color: c.red }}>
              Couldn’t save on this device. Check available space and try again.
            </T>
          )}
          <Button
            label={saving ? 'Saving…' : 'Save Visit'}
            onPress={submit}
            disabled={saving}
            icon={<Check color={c.mint} />}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
