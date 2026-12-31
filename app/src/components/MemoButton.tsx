import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../api/client';
import { useAuth } from '../auth';
import type { CharacterId } from '../character';
import { useTheme } from '../theme';
import LookIcon from './LookIcon';
import { Button } from './ui';

/** 하트 아래의 메시지. 누르면 이 코디에 한마디를 남기거나 고치고, 남긴 말은 버튼 아래에 보인다. */
export default function MemoButton({ clothesIds, character }: { clothesIds: number[]; character: CharacterId }) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const id = `${character}:${[...clothesIds].sort((a, b) => a - b).join(',')}`;
  const [memo, setMemo] = useState<{ id: string; text: string }>();
  const [draft, setDraft] = useState<string>(); // 값이 있으면 입력 창이 열린 상태
  const [saving, setSaving] = useState(false);
  const text = memo?.id === id ? memo.text : '';

  useFocusEffect(
    useCallback(() => {
    let stopped = false;
    setDraft(undefined);
    api
      .memo(serverUrl, token!, clothesIds, character)
      .then(({ message }) => !stopped && setMemo({ id, text: message }))
      .catch(() => {});
    return () => {
      stopped = true;
    };
    }, [id, serverUrl, token]),
  );

  const save = async () => {
    const next = draft!.trim();
    setSaving(true);
    try {
      await api.setMemo(serverUrl, token!, clothesIds, character, next);
      setMemo({ id, text: next });
      setDraft(undefined);
    } catch (e) {
      Alert.alert('메시지를 저장하지 못했어요', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <View style={styles.column}>
        <Pressable onPress={() => setDraft(text)} hitSlop={8} accessibilityLabel="메시지" style={styles.button}>
          <LookIcon name="message" />
        </Pressable>
        {!!text && (
          <Pressable onPress={() => setDraft(text)} style={styles.bubble}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#2b1c20' }}>{text}</Text>
          </Pressable>
        )}
      </View>
      <Modal visible={draft !== undefined} transparent animationType="fade" onRequestClose={() => setDraft(undefined)}>
        {/* 다른 창 안에서 열려도 누름이 뒤로 전달되지 않게 여기서 받는다 */}
        <KeyboardAvoidingView behavior="padding" style={styles.back} onStartShouldSetResponder={() => true}>
          <View style={[styles.box, { backgroundColor: colors.surface }]}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>이 코디에 남길 메시지</Text>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              maxLength={100}
              multiline
              autoFocus
              placeholder="예: 소개팅 때 입기"
              placeholderTextColor={colors.subText}
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
            />
            <Button title="저장" onPress={save} disabled={saving} />
            <Button title="취소" secondary onPress={() => setDraft(undefined)} disabled={saving} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'flex-end', gap: 6 },
  button: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30,20,24,0.6)', borderWidth: 1, borderColor: '#FFFFFF' },
  bubble: { padding: 9, borderRadius: 12, backgroundColor: '#FFFFFF', elevation: 3 },
  back: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.6)' },
  box: { borderRadius: 20, padding: 16, gap: 10 },
  input: { borderWidth: 1.5, borderRadius: 12, padding: 10, minHeight: 80, textAlignVertical: 'top' },
});
