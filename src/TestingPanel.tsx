import React, { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { ChevronDown, ChevronUp, FlaskConical } from 'lucide-react-native';
import { useField } from './field';
import { MockBackend, scenarios } from './sync';
import { T, s, c, Fade } from './ui';
export function TestingPanel() {
  const { data, backend, connected, offline, setOffline, mode } = useField();
  const [open, toggle] = useState(false);
  const [, update] = useState(0);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[s.row, { minHeight: 48, justifyContent: 'center' }]}
        onPress={() => toggle(!open)}
      >
        <FlaskConical size={16} color={c.muted} />
        <T style={s.sub}>Developer testing</T>
        <Chevron size={16} color={c.muted} />
      </Pressable>
      {open && (
        <Fade>
          <View style={s.card}>
            <T bold>
              {mode.toUpperCase()} · Network {connected ? 'online' : 'offline'}
            </T>
            <T>Waiting across all dates · {data?.waiting ?? 0}</T>
            <View style={s.between}>
              <T>Simulate offline</T>
              <Switch
                accessibilityLabel="Simulate offline"
                value={offline}
                onValueChange={setOffline}
              />
            </View>
            {backend instanceof MockBackend && (
              <>
                <T bold>Simulated server response</T>
                <View style={[s.row, { flexWrap: 'wrap' }]}>
                  {scenarios.map((value) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ checked: value === backend.scenario }}
                      key={value}
                      onPress={() => {
                        backend.scenario = value;
                        update((x) => x + 1);
                      }}
                      style={{
                        backgroundColor: value === backend.scenario ? c.mint : c.bg,
                        padding: 12,
                        minHeight: 44,
                        borderRadius: 12,
                      }}
                    >
                      <T>{value}</T>
                    </Pressable>
                  ))}
                </View>
                <View style={s.between}>
                  <T>Slow response (3s)</T>
                  <Switch
                    accessibilityLabel="Slow response"
                    value={backend.latency === 3000}
                    onValueChange={(on) => {
                      backend.latency = on ? 3000 : 450;
                      update((x) => x + 1);
                    }}
                  />
                </View>
                <T style={s.sub} size={12}>
                  Changes apply to the next request. Timeout takes 15 seconds. Mock sync never saves
                  to the cloud.
                </T>
              </>
            )}
          </View>
        </Fade>
      )}
    </View>
  );
}
