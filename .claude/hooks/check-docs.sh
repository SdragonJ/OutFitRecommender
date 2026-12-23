#!/usr/bin/env bash
# Stop 훅: 코드(back/, app/)는 바뀌었는데 DEV_LOG.md 가 안 바뀌었으면 Claude 가 끝내기 전에 문서를 갱신하게 한다.
# - 규칙은 CLAUDE.md "문서 지도" 가 정한다. 이 훅은 "깜빡임" 을 막는 얕은 점검일 뿐이다.
# - 같은 응답에서 다시 호출되면(stop_hook_active) 무한 루프를 막기 위해 그냥 통과시킨다.
# - jq 없이 동작하도록 순수 bash 로 작성.

input="$(cat)"

# 이미 한 번 막았다가 이어진 턴이면 통과
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

# 변경된 파일 목록 (이름이 바뀐 파일은 새 이름만)
changed="$(git status --porcelain 2>/dev/null | sed -E 's/^.{3}//; s/^.* -> //; s/^"//; s/"$//')"
[ -z "$changed" ] && exit 0

# 문서가 필요한 코드 변경: back/ 또는 app/ 아래, .md·빌드 산출물·의존성 제외
code="$(printf '%s\n' "$changed" | grep -E '^(back|app)/' | grep -Ev '\.md$|/build/|/node_modules/|/\.gradle/|/uploads/|package-lock\.json$')"
[ -z "$code" ] && exit 0

# DEV_LOG.md 가 이미 변경됐으면 통과
if printf '%s\n' "$changed" | grep -Fxq 'DEV_LOG.md'; then
  exit 0
fi

# 알림에 보여줄 파일 목록 (최대 8개)
sample="$(printf '%s\n' "$code" | head -8 | paste -sd',' - | sed 's/,/, /g')"
count="$(printf '%s\n' "$code" | wc -l | tr -d ' ')"

reason="코드가 ${count}개 파일 바뀌었는데 DEV_LOG.md 가 갱신되지 않았습니다 (${sample}). CLAUDE.md 의 문서 지도에 따라 이번 변경에 해당하는 .md 문서(DEV_LOG.md 필수, 그 외 API.md, DB_SCHEMA.md, FEATURE_SPEC.md, BUSINESS_FLOW.md, STRUCTURE.md, PROJECT_GOALS.md, README.md, 실행.txt 중 해당하는 것)를 갱신한 뒤 마무리하세요. 문서가 필요 없는 변경(오타, 포맷)이면 그 이유를 한 줄로 말하고 끝내도 됩니다."

printf '{"decision":"block","reason":"%s"}\n' "$reason"
exit 0
