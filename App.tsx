import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SQLiteProvider } from 'expo-sqlite';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { Today, Log, Routes } from './src/screens';
import { Fonts, Reduced, useReduced, c, s, T, Button } from './src/ui';
import { initialize } from './src/visits';
import { Provider } from './src/field';
import { mode } from './src/config';

const Stack = createNativeStackNavigator<Routes>();
export default function App() {
  const [loaded] = useFonts({ Manrope: Manrope_500Medium, ManropeBold: Manrope_800ExtraBold });
  const reduced = useReduced();
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState(true);
  const open = React.useCallback(async (db: Parameters<typeof initialize>[0]) => {
    await initialize(db);
    setOpening(false);
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Fonts.Provider value={loaded}>
        <Reduced.Provider value={reduced}>
          <View style={s.page}>
            {opening && !failed && (
              <ActivityIndicator
                style={{ position: 'absolute', alignSelf: 'center', top: '48%' }}
                accessibilityLabel="Opening visits"
                color={c.green}
              />
            )}
            {failed ? (
              <View style={[s.pad, { flex: 1, justifyContent: 'center' }]}>
                <T bold size={22}>
                  Can’t open local storage.
                </T>
                <T>Check available device space. Your database has not been reset.</T>
                <Button label="Try again" onPress={() => setFailed(false)} />
              </View>
            ) : (
              <SQLiteProvider
                databaseName={'fieldsync-' + mode + '.db'}
                onInit={open}
                onError={() => queueMicrotask(() => setFailed(true))}
              >
                <View style={s.page}>
                  <Provider>
                    <NavigationContainer fallback={<ActivityIndicator color={c.green} />}>
                      <Stack.Navigator
                        screenOptions={{
                          headerShown: false,
                          animation: reduced ? 'none' : 'slide_from_right',
                          contentStyle: { backgroundColor: c.bg },
                        }}
                      >
                        <Stack.Screen name="Today" component={Today} />
                        <Stack.Screen name="Log" component={Log} />
                      </Stack.Navigator>
                    </NavigationContainer>
                  </Provider>
                </View>
              </SQLiteProvider>
            )}
          </View>
        </Reduced.Provider>
      </Fonts.Provider>
    </SafeAreaProvider>
  );
}
