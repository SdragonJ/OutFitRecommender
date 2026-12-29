// 웹 브라우저에서만 필요한 보완. (react-native-web 의 Alert.alert 는 아무것도 하지 않는다)
import { Alert, Platform } from 'react-native';

if (Platform.OS === 'web') {
  Alert.alert = (title, message, buttons) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    const actions = buttons?.filter((b) => b.style !== 'cancel') ?? [];
    const cancel = buttons?.find((b) => b.style === 'cancel');
    if (!cancel && actions.length <= 1) {
      window.alert(text);
      actions[0]?.onPress?.();
      return;
    }
    // 선택지가 여럿이면 하나씩 확인한다. 모두 취소하면 취소 버튼 동작을 실행한다.
    for (const b of actions) {
      if (window.confirm(actions.length > 1 ? `${text}\n\n[${b.text}] 할까요?` : text)) {
        b.onPress?.();
        return;
      }
    }
    cancel?.onPress?.();
  };
}
