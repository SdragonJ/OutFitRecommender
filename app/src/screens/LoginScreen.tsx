import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Button, ThemeSwitch } from '../components/ui';
import { useTheme } from '../theme';

// 소셜 로그인은 미정(D 미결정) → 백엔드 StubAuthService 에 맞춰 "닉네임"을 accessToken 으로 보낸다.
export default function LoginScreen() {
  const { colors } = useTheme();
  const { serverUrl, setServerUrl, signIn } = useAuth();
  const [nick, setNick] = useState('tester');
  const [loading, setLoading] = useState(false);

  const onLogin = async () => {
    setLoading(true);
    try {
      const r = await api.login(serverUrl, nick.trim() || 'tester');
      signIn(r.token, r.user.nickname);
    } catch (e) {
      Alert.alert('로그인 실패', (e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const input = [styles.input, { borderColor: colors.border, color: colors.text }];

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <Text style={[styles.title, { color: colors.text }]}>OutFit</Text>
      <Text style={{ color: colors.subText, marginBottom: 24 }}>내 옷장으로 오늘의 코디를 추천받아요</Text>

      <Text style={[styles.label, { color: colors.subText }]}>서버 주소 (PC의 IP:8082)</Text>
      <TextInput
        style={input}
        value={serverUrl}
        onChangeText={setServerUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />

      <Text style={[styles.label, { color: colors.subText }]}>닉네임 (임시 로그인)</Text>
      <TextInput style={input} value={nick} onChangeText={setNick} autoCapitalize="none" />

      <View style={{ marginTop: 16 }}>
        {loading ? <ActivityIndicator color={colors.text} /> : <Button title="로그인" onPress={onLogin} />}
      </View>

      <Text style={[styles.label, { color: colors.subText, marginTop: 32 }]}>화면 색</Text>
      <ThemeSwitch />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 36, fontWeight: '800', marginBottom: 4 },
  label: { fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
});
