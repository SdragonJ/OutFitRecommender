import './src/webSupport';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Alert, BackHandler, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/auth';
import type { RootStackParamList } from './src/navigation/types';
import HomeScreen from './src/screens/HomeScreen';
import FavoriteScreen from './src/screens/FavoriteScreen';
import TryOnScreen from './src/screens/TryOnScreen';
import TodayScreen from './src/screens/TodayScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ClosetScreen from './src/screens/ClosetScreen';
import ClothesEditScreen from './src/screens/ClothesEditScreen';
import ClothesAddScreen from './src/screens/ClothesAddScreen';
import LoginScreen from './src/screens/LoginScreen';
import PreferenceScreen from './src/screens/PreferenceScreen';
import RecommendChatScreen from './src/screens/RecommendChatScreen';
import RecommendResultScreen from './src/screens/RecommendResultScreen';
import SavedOutfitsScreen from './src/screens/SavedOutfitsScreen';
import { ThemeProvider, useTheme } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

const confirmExit = () =>
  Alert.alert('앱을 나갈까요?', undefined, [
    { text: '취소', style: 'cancel' },
    { text: '나가기', onPress: () => BackHandler.exitApp() },
  ]);

function Root() {
  const { colors, isDark } = useTheme();
  const { token, ready } = useAuth();
  const insets = useSafeAreaInsets();

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      background: colors.bg,
      card: colors.bg,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  if (!ready) return null; // 저장된 로그인 정보를 읽는 동안 잠깐 비워 둠

  return (
    // 웹에서는 넓은 화면에 늘어지지 않게 휴대폰 폭으로 가운데에 둔다
    <View style={[{ flex: 1 }, Platform.OS === 'web' && { width: '100%', maxWidth: 480, alignSelf: 'center' }]}>
      <NavigationContainer theme={navTheme}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack.Navigator
          screenOptions={({ navigation, route }) => ({
            // 휴대폰 아래쪽 뒤로가기·홈 버튼과 겹치지 않게 비워 둔다
            contentStyle: { paddingBottom: insets.bottom + 8, backgroundColor: colors.bg },
            headerRight: () => (
              <View style={{ flexDirection: 'row', gap: 16 }}>
                {route.name !== 'Settings' && (
                  <Pressable onPress={() => navigation.navigate('Settings')} hitSlop={8}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>설정</Text>
                  </Pressable>
                )}
                {/* iOS 는 앱이 스스로 종료할 수 없어 안드로이드에서만 보여 준다 */}
                {Platform.OS === 'android' && (
                  <Pressable onPress={confirmExit} hitSlop={8}>
                    <Text style={{ color: colors.subText }}>앱 나가기</Text>
                  </Pressable>
                )}
              </View>
            ),
          })}
        >
          {token ? (
            <>
              <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'OutFit' }} />
              <Stack.Screen name="Today" component={TodayScreen} options={{ title: '오늘의 코디 추천' }} />
              <Stack.Screen name="TryOn" component={TryOnScreen} options={{ title: '코디 만들기' }} />
              <Stack.Screen name="Favorite" component={FavoriteScreen} options={{ title: '선호 코디 추천' }} />
              <Stack.Screen name="SavedOutfits" component={SavedOutfitsScreen} options={({ route }) => ({ title: route.params?.today ? '코디 조합 기록' : '코디 보관함' })} />
              <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: '설정' }} />
              <Stack.Screen name="Closet" component={ClosetScreen} options={{ title: '옷장' }} />
              <Stack.Screen name="ClothesAdd" component={ClothesAddScreen} options={{ title: '옷 등록' }} />
              <Stack.Screen name="RecommendChat" component={RecommendChatScreen} options={{ title: '코디 추천' }} />
              <Stack.Screen name="ClothesEdit" component={ClothesEditScreen} options={{ title: '옷 수정' }} />
              <Stack.Screen name="Preference" component={PreferenceScreen} options={{ title: '내 취향' }} />
              <Stack.Screen name="RecommendResult" component={RecommendResultScreen} options={{ title: '추천 결과' }} />
            </>
          ) : (
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

export default function App() {
  // 앱 화면이 처음 뜨면 Expo 터미널(Metro)에 표시된다
  useEffect(() => {
    console.log('========== 프론트 기동 완료 ==========');
  }, []);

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
