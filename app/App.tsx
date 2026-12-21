import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/auth';
import type { RootStackParamList } from './src/navigation/types';
import ClosetScreen from './src/screens/ClosetScreen';
import ClothesAddScreen from './src/screens/ClothesAddScreen';
import LoginScreen from './src/screens/LoginScreen';
import RecommendChatScreen from './src/screens/RecommendChatScreen';
import RecommendResultScreen from './src/screens/RecommendResultScreen';
import { ThemeProvider, useTheme } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function Root() {
  const { colors, isDark } = useTheme();
  const { token, ready } = useAuth();

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      background: colors.bg,
      card: colors.bg,
      text: colors.text,
      border: colors.border,
      primary: colors.text,
    },
  };

  if (!ready) return null; // 저장된 로그인 정보를 읽는 동안 잠깐 비워 둠

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack.Navigator>
        {token ? (
          <>
            <Stack.Screen name="Closet" component={ClosetScreen} options={{ title: '옷장' }} />
            <Stack.Screen name="ClothesAdd" component={ClothesAddScreen} options={{ title: '옷 등록' }} />
            <Stack.Screen name="RecommendChat" component={RecommendChatScreen} options={{ title: '코디 추천' }} />
            <Stack.Screen name="RecommendResult" component={RecommendResultScreen} options={{ title: '추천 결과' }} />
          </>
        ) : (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <Root />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
