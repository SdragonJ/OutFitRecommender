# OutFitRecommender 개발 기록

작업 내용을 날짜별로 남깁니다. **최신 기록이 위로** 오도록 작성합니다.

---

## 2026.12.30 (오늘의 추천 화면·자동 만들기)

- `TodayScreen`: `오늘의 코디 추천` 은 만든 코디 4개(2열 2줄, 고른 것을 위에 크게. 기본 첫 번째)를 하트 우선·랜덤으로 표시. 만든 것이 없으면 안내 문구와 `코디 만들기` 버튼. 첫 화면 버튼은 `오늘의 코디 추천`·`코디 만들기`·`내 옷장`·`코디 보관함` 4개만(선호 추천·조합 기록·상황 선택 추천은 진입 버튼 제거, 코드는 남김).
- `코디 만들기` 에 `자동 만들기` + 저장·취소 (취소·화면 이탈 시 삭제, 생성 비용은 발생).
- `자동 만들기` 전에 느낌 선택(청순·어른스럽게·귀엽게·단정). `ScoringRules.STYLES` 로 옷을 고름(추천 요청 `style`). 지시문은 그대로.
- 코디 보관함에 만든 날짜(`createdAt`). 예전 착용 이미지 자동 정리(`purgeStale`) 제거.
- 코디·추천·좋아요·메시지 기록 초기화, 옷은 유지(백업 `../OutFitRecommender_backup_2026-12-30b`).

## 2026.12.30 (옷 상품 이미지·룩북 배치)

- `ProductImageService`: 사진에서 옷 하나만 상품 이미지(투명 PNG, 흰 테두리)로 생성. `POST`·`DELETE /api/clothes/{id}/product`, `clothes.cutout_url` 재사용.
- 등록·수정 화면에서 확인, 다시 만들기, 원본 사진 쓰기. 착용 이미지는 이 상품 이미지를 참고. 바뀐 옷이 든 착용 이미지는 삭제.
- `LookOverlay`: 착용 이미지 왼쪽에 옷 배치(추천 결과·입혀보기). 추천 결과 위아래 배경 여백 제거.
- 캐릭터 버튼 `실사`·`2D`, 착용 이미지 좌우 여백 제거, `코디 조합 기록`으로 이름 변경(오늘 만든 조합).
- 하트를 첫 화면·보관함에도 표시. 좋아요한 조합의 착용 이미지는 지우지 않고, 선호 코디는 저장분을 바로 불러옴. `/files` 캐시 헤더.
- 하트 아래 코디 메시지(`MemoButton`, `outfit_memo` 12 SQL, `/api/memos`).
- 착용 이미지 좌우 여백 복원, 첫 화면은 3:4 틀(머리·발 안 잘림)·작은 버튼, 왼쪽 옷 크기 축소.
- 옷·착용 이미지·추천·좋아요 기록 초기화(백업 `../OutFitRecommender_backup_2026-12-30`).
- 모든 착용 화면(첫 화면·보관함·조합 기록 포함) 왼쪽에 옷 목록, 누르면 상세. 하트·메시지 축소, 한 묶음으로 배치.
- 캐릭터 선택을 화면 간 공유, 코디 조합 기록은 고른 캐릭터만 표시(남녀 섞임 수정).
- `입혀보기` → `코디 만들기`. 코디 보관함 선택 삭제, 옷 상세에서 `옷 수정`.
- 실제 Gemini 생성과 휴대폰 화면은 확인 전.

## 2026.12.31 (머리 겹치기·문서 정리)

- 여자 캐릭터(A·C)는 머리를 묶은 바탕(`characters/bun/`)에 착용 이미지를 만들고, 고른 머리(`characters/layer/` PNG)를 앱이 겹침. 머리를 바꿔도 새로 만들지 않음.
- `GET /api/characters/{id}/hair` 추가, 착용 이미지 요청의 `hair` 값 제거. 파일 이름 `bun-캐릭터-계절-…jpg` 로 구분.
- `LookImage.tsx`: 겹치는 그림까지 받은 뒤 한 번에 바꿔 표시.
- 겹친 머리에 기본 화면의 얼굴도 함께 담아, 착용 이미지의 얼굴이 달라 보이던 문제 수정.
- 저장 코디 6개를 머리 묶은 바탕으로 변환.
- 누락된 12.30 기록과 문서 정리.
- 확인: 타입 검사·백엔드 컴파일 통과, 테스트 1건 실패(실사진 파일 없음). 휴대폰 확인 전.

## 2026.12.30 (자동 만들기·보관함·머리 설정)

- 코디 만들기: 느낌 4종 자동 만들기, 저장·취소, 옷을 바꿔 다시 만들기.
- 오늘의 코디 추천(`TodayScreen`), 보관함 선택 삭제·옷 수정·하트 표시.
- 코디 메시지(`outfit_memo`, `/api/memos`).
- 여자 캐릭터 머리 8종(색·모양·길이)과 계절 그림, 남자 가을 배경.
- 예전 2D 캐릭터 코드 삭제, `back/logs/` 를 `.gitignore` 에 추가.
- 상세: `docs/2026-12-30_작업정리.md`

## 2026.12.29 (착용 이미지·등록 규칙·좋아요)

- 2D풍 복구(`main` 전환, 빠진 파일 커밋).
- 착용 이미지 자동 생성, `입혀보기` 버튼, 옷 고르기 화면 통일, 2D 캐릭터 입히기 제거.
- 옷 분석·그림: 가려진 옷·원피스 처리, 중복 사진 차단, 남은 시간 표시, 남녀 옷 분류.
- 좋아요(`outfit_like`, `/api/likes`)·선호 코디 추천, 첫 화면 버튼 배치. 하루 한도 200.
- 확인: 타입 검사·백엔드 테스트 통과. 휴대폰 확인 전.

## 2026.12.28 (문서 정리)

- `docs/작업방식.md` 신규, 나머지 문서를 현재 동작에 맞춤

## 2026.12.28 (코디 보관함·저장 코디 우선)

- `GET /api/recommendations/saved`, 코디 보관함 화면
- 추천 요청에 `character` 추가. 착용 이미지를 만들어 둔 조합에 가산점 2.0, 최근 옷 감점 제외

## 2026.12.28 (착용 이미지 비용 절감)

- 자동 생성 → `실사로 보기` 버튼. 저장해 둔 조합은 버튼 없이 바로 표시(`cachedOnly`)
- 저장 키에 계절 추가: 계절이 바뀌어도 다른 계절 이미지는 보관

## 2026.12.28 (웹 지원)

- Expo 웹 라이브러리 추가, `webSupport.ts`(알림창), 업로드·서버 주소 감지의 웹 처리, 웹은 480px 폭

## 2026.12.28 (계절 배경)

- 캐릭터 배경을 월 기준 계절 그림으로 표시(`characters/season/`). `B_fall`·`D_fall` 은 지출 한도로 미생성

## 2026.12.28 (옷 착용 대상: 남녀 구분)

- `clothes.wear_target`(`10_clothes_target.sql`), 사진 분석이 착용 대상 제안, 등록·수정 화면에서 확인
- 추천·입혀보기·결과 옷 목록·착용 이미지에 적용

## 2026.12.28 (입혀보기 기본 그림)

- `TryOnScreen`: 입은 옷이 없으면 캐릭터 기본 그림(A~D) 표시

## 2026.12.28 (추천 결과 버튼, 기본 코디)

- 버튼: `추천으로 되돌리기`·`다른 조합 보기` 한 줄, `다시 고르기` 삭제
- 기본 코디를 흰 티 + 흰 반바지로 통일(`C.jpg`·`D.jpg`, 2D 기본 하의). 옷을 모두 벗으면 기본 그림 표시

## 2026.12.28 (화면 정리, 야외 배경)

- 버튼 줄 숨김 취소(`expo-navigation-bar` 제거)
- `CharacterPicker` 왼쪽 정렬·묶음 2개, 첫 화면 버튼 2줄
- 기본 캐릭터 배경을 야외로 변경

## 2026.12.28 (안드로이드 아래 버튼 줄 숨김)

- `expo-navigation-bar` 추가, `App.tsx` 에서 버튼 줄 숨김(아래에서 쓸어 올리면 잠깐 표시)

## 2026.12.28 (기본 그림·지시문 최신 반영)

- `CharacterAssets`: 소스 폴더의 그림·지시문을 읽어 재시작 없이 반영
- 바뀌기 전 착용 이미지(행·파일)는 삭제. 앱 첫 화면은 올 때마다 기본 그림을 다시 받음

## 2026.12.28 (벗기·바꾼 코디 착용 이미지)

- `POST /api/recommendations/image?clothesIds=&character=` 추가, `RecommendResultScreen` 이 벗기거나 바꾼 조합의 이미지를 다시 생성

## 2026.12.28 (남자 착용 지시문 정리)

- `prompts/character-B.txt` 에서 가슴 관련 문장 제거

## 2026.12.28 (실사풍/2D풍 선택, 추천 2개)

- `CharacterPicker`: 스타일(실사풍 A·B / 2D풍 C·D)과 남녀 선택. 캐릭터 `D` 추가, `character-D.txt`
- `RecommendationService.MAX_SETS` 3 → 2

## 2026.12.28 (착용 지시문 파일 분리)

- A·B 지시문을 문장 변경 없이 `resources/prompts/character-A.txt`, `-B.txt` 로 옮겨 C 와 방식 통일
- 캐시 키를 지시문·기본 그림 내용 기준으로 변경(`MODEL_VERSION` 제거). 예전 착용 이미지는 한 번 새로 만들어짐

## 2026.12.28 (인형풍 캐릭터 C 자리 추가)

- 캐릭터 `C`(`♀ 인형풍`) 추가: 기본 그림 `resources/characters/C.jpg`(사용자가 저장), 지시문 `resources/prompts/character-C.txt`
- `OutfitImageService`: C 는 지시문 파일 사용, 그림·지시문이 바뀌면 캐시 키가 달라짐

## 2026.12.28 (남녀 버튼 표시, 귀여운 풍 시안)

- `character.ts`: `♂ 남자`, `♀ 여자` 순서·표시, `RecommendResultScreen`: 남녀 버튼을 코디 탭 아랫줄로
- D21 귀여운 2D 시안 작성(앱 미적용)

## 2026.12.28 (추천 결과에서 옷 벗기·바꿔 입기)

- `RecommendResultScreen`: 옷 카드를 아우터 → 상의 → 하의 순으로, 카드 ✕ 로 벗기, 카드 눌러 다른 옷으로 바꾸기. 바꾼 상태는 2D 캐릭터로 표시

## 2026.12.28 (착용 방식 문서 분리)

- 옷 착용 방식을 `docs/착용방식.md` 로 분리, `CLAUDE.md` 문서 지도와 `FEATURE_SPEC.md` §7 에 연결

## 2026.12.28 (입혀보기 2D)

- `TryOnScreen` 추가(D20): 내 옷을 눌러 캐릭터에 바로 입혀 보고 다시 누르면 벗는다. 그림이 없는 옷은 처음 눌렀을 때 한 번만 생성.
- 첫 화면에 `입혀보기` 버튼 추가. AI 착용 이미지 생성 연결은 보류.

---

## 2026.12.23 (다음 작업 기록·문서 정리)

- 입혀보기(D20)와 귀여운 애니풍 캐릭터(D21)는 나중에 진행하기로 하고 `FEATURE_SPEC`·`PROJECT_GOALS` 에 제안 상태로 기록.
- `STRUCTURE`·`BUSINESS_FLOW`·`README` 를 현재 구현에 맞게 갱신.

---

## 2026.12.23 (휴대폰 확인)

- 휴대폰 확인 완료. 옷장 카드는 지금 그림을 유지.

---

## 2026.12.23 (모델 인형풍)

- 여자·남자 모델을 같은 인형풍 실사 그림체의 성인 캐릭터로 교체(남자는 보통 체형·편한 자세). 착용 이미지 캐시 버전 `8`(여자 고양이상, 남자는 남자답고 담백한 인상).

---

## 2026.12.23 (모델 교체·첫 화면·설정)

- 여자·남자 모델을 모델 포즈로 새로 생성(남자 크고 근육질, 여자 아담한 성인 체형). 착용 이미지 캐시 버전 `2`.
- 첫 화면(`HomeScreen`) 추가, 설정 화면(`SettingsScreen`)으로 색 설정 이동.
- **다음에 이어서**: 휴대폰 전체 확인, 새 모델로 착용 이미지 품질 확인(남자 포함), 옷장 카드도 실사풍으로 할지, 커밋(사용자).

## 2026.12.23 (터미널 한글 깨짐)

- `gradlew.bat` 과 `back/run.bat`: 콘솔을 UTF-8(chcp 65001)로 바꿔 한글 로그가 깨지지 않게 함. `run.bat` 은 local 프로파일까지 지정. `gradle.properties` 로 Gradle 진행 시간 표시 끔.

## 2026.12.23 (기동 완료 로그)

- 프론트: `npm start`(`scripts/start.js`)가 개발 서버 응답을 확인하면 PC 터미널에 "프론트 기동 완료" 출력. 백엔드 메시지는 눈에 띄게 변경.

## 2026.12.23 (실사풍 착용 이미지)

- D19: Gemini 이미지 모델로 고정 캐릭터(여자·남자)에 코디를 입힌 이미지를 생성·저장(`09_outfit_image.sql`). 결과 화면에서 SVG 대신 표시. 모델은 `ImageGenerator` 인터페이스 뒤에 있어 교체 가능.

## 2026.12.23 (옷장 그림 통일)

- 옷장은 옷 그림만 크게 보여 주고 그림이 없으면 자동 생성. 오른쪽 아래에 원본 사진과 빨간 위치 표시. 앱만 변경.

## 2026.12.23 (신발 한 켤레)

- 신발 좌우가 따로 등록되지 않게 프롬프트에 명시하고, 같은 색·종류 신발은 서버에서 합침.

## 2026.12.23 (옷 여러 벌 삭제)

- 옷장 `선택 삭제`: 여러 벌을 골라(전체 선택 가능) 한 번에 삭제. 앱만 변경.

## 2026.12.23 (하단 여백·앱 나가기·중복 등록)

- 화면 아래를 시스템 버튼 영역만큼 비움. 헤더 오른쪽에 `앱 나가기`(안드로이드).
- 저장 전에 등록 화면을 나가면 "미확정" 옷이 남던 문제 수정: 확인 후 지우고 나감, 분석 중에는 나가기 막음.

## 2026.12.23 (등록 확인 방식 변경·한도 상향)

- 사진을 자르지 않고 원본 저장, 옷 위치(`photo_box`, `08_clothes_photo_box.sql`)를 빨간 네모로 표시하고 분석 결과를 확인·수정(D18). 배경 제거는 끔.
- 하루 AI 한도 사용자 20 → 50 → 100 (전체 200 유지).

## 2026.12.23 (여러 장 등록)

- 갤러리에서 최대 10장을 골라 한 장씩 올림(진행 표시, 실패한 사진만 안내). 앱만 변경.

## 2026.12.23 (문서·시연 정리)

- `README` 현재 상태 갱신, `docs/시연.md`(시연 순서·테스트 계정·문제 해결) 추가, `실행.txt` 의 오래된 설명 정리, `PROJECT_GOALS` 진행 상태 갱신.

## 2026.12.23 (옷 수정 화면)

- 옷장에서 옷을 누르면 수정 화면(`ClothesEditScreen`): 정보 수정·삭제. 종류를 바꾸면 옷 그림을 다시 생성. 입력 항목은 `ClothesFields` 로 등록 화면과 공유. 백엔드 변경 없음.

## 2026.12.23 (추천 선호 설정)

- D16 1차: `내 취향` 화면(무늬·청바지·좋아하는 색). 휴대폰에 저장해 추천 요청에 함께 보내고 `OutfitScorer` 가 반영. DB 변경 없음.

## 2026.12.23 (캐릭터 상의 표현 조건)

- 상의 주름선은 얇은 티(두께 2 이하)·니트(3 이하)에서만 표시. 셔츠·맨투맨·후드·아우터에서는 숨김(`showsFigure`). 추천 응답에 `subType`·`warmth` 추가.

## 2026.12.23 (캐릭터 수정)

- 옷에 가려지는 팔다리는 잘라서 안 그림(소매·바지 끝을 계산). 흰 속옷은 몸통 가운데만.
- 여자 캐릭터: 머리(긴 웨이브)·눈·입·상의 음영을 다시 그리고 별 장식과 입술 색 제거.

## 2026.12.23 (디자인 적용·캐릭터 체형)

- D12 시안 적용: 파스텔 핑크 테마, 옷장 2열 그림 카드(`GarmentThumb`), 추천 화면 캐릭터·아이콘, 결과 화면 코디 탭, 색 점.
- 옷 저장 후 뒤에서 옷 그림 생성. 옷장 API 에 `garmentSvg` 추가.
- 캐릭터를 여자/남자 체형으로 변경. `warp.ts` 가 높이별 폭 비율로 몸·옷을 변형해 기존 옷 그림을 그대로 사용.
- 무료 캐릭터 API(전신·옷 교체·SVG)는 조건에 맞는 것을 찾지 못해 직접 그림.

## 2026.12.23 (소셜 로그인 제외 결정)

- 개인용이라 소셜 로그인은 구현하지 않고 임시 로그인 유지(`PROJECT_GOALS`).

## 2026.12.23 (다른 조합 보기)

- 추천 결과 화면에 `다른 조합 보기` 추가. 이미 본 상의+하의 조합을 빼고 다음 순위를 보여 주며, 남은 게 없으면 안내.

## 2026.12.23 (이후 요청 기록: 선호 설정·캐릭터 추가)

- 사용자 요청을 `FEATURE_SPEC` D16(추천 선호 설정)·D17(캐릭터 여러 종)과 `PROJECT_GOALS` 에 기록. 구현은 하지 않음.

## 2026.12.23 (추천 점수 엔진)

- 순서대로 조합하던 방식을 점수 방식으로 교체(`OutfitScorer` + `ScoringRules`): 색 조합표, 체감온도별 두께·아우터, 장소·분위기별 격식, 무늬·최근 추천·비 감점.
- D11 확정: 표에 없는 조합은 2점. 청바지는 청청만 비추천, `포멀`에서는 제외.
- 상황별 목표 격식 값(회사 4, 학교 3, 데이트 4, 약속 3, 운동 1 / 포멀 5, 캐주얼 3, 미니멀 3)은 임시 값.

## 2026.12.23 (날씨 연동: 기상청 API허브)

- `KmaWeatherService`·`KmaGrid`: API허브 `getVilageFcst` 02시 발표분으로 지금 기온·최저/최고·강수·체감온도, 격자별 30분 캐시. 키는 `application-local.yml`(`outfit.weather`).
- 앱: `expo-location` 으로 위치 전달(거부하면 서울 기준). 조회 실패 시 날씨 없이 추천(11~3월은 아우터 포함).
- 아우터 판단을 기온 → 체감온도로 변경. §6 두께 규칙 적용은 추천 엔진 단계에서.

## 2026.12.23 (옷 정보 확장: 세부 종류·무늬·두께·격식)

- 추천 점수(FEATURE_SPEC §4·§6)에 필요한 `sub_type`, `pattern`, `warmth`, `formality` 추가(`07_clothes_attributes.sql`, 로컬 DB 적용). AI 분석이 값을 제안하고 확인 화면에서 수정.
- 기존에 등록한 옷 5벌은 같은 기준으로 한 번 채움(비어 있는 값만).
- 남은 것: 저장한 옷을 나중에 수정하는 화면은 아직 없음.

## 2026.12.23 (AI 가 그린 옷을 2D 캐릭터에 입히기)

- 배경: 마네킹에 누끼 사진을 겹치는 방식(D14)은 손·물건이 같이 따라오고 입은 모습으로 보이지 않아 사용자가 거절. **D15** 로 교체: 사진은 분석에만 쓰고 Claude 가 옷을 SVG 로 새로 그려 고정 캐릭터(A/B)에 입힘.
- 시험: 같은 상·하의 사진으로 `claude-haiku-5-5` 는 형태가 깨지고, `claude-sonnet-5-6` 은 카라·단추·주머니까지 살아서 Sonnet 채택(벌당 약 $0.01).
- `back`: `GarmentService`, `SvgSanitizer`(허용 도형만 남기고 `<use>` 를 펼침), `POST /api/clothes/{id}/garment`, `clothes.garment_svg` 컬럼(`06_clothes_garment.sql`, 로컬 DB 적용함). 종류를 바꾸면 그림을 지우고 다시 그림. 하루 한도는 사진 분석과 공유.
- `app`: `react-native-svg` 15.16.0 추가, `avatarParts.ts`·`avatarSvg.ts`·`components/Avatar.tsx` 신설, `Mannequin.tsx` 삭제. 추천 결과 화면에서 그림이 없는 옷을 한 벌씩 그림.
- 검증: `tsc --noEmit`, `gradlew test` 통과. 시험 서버로 등록된 옷 5벌을 실제 생성(벌당 5~11초)하고 앱 합성 코드로 렌더해 확인. **실기기 화면은 미검증.**
- 남은 것: 아우터·치마·반바지·무늬 옷 미시험.

## 2026.12.23 (기동 완료 로그)

- `OutfitApplication`: `ApplicationReadyEvent` 시점에 `백엔드 기동 완료` 와 접속 주소를 로그로 표시.
- `App.tsx`: 앱 화면이 처음 뜨면 Expo 터미널에 `프론트 기동 완료` 표시.

## 2026.12.22 (마네킹 캐릭터에 코디 입히기)

- 배경: 사용자가 "옷만 보여주는 것"에서 한 걸음 나아가 **캐릭터가 추천 코디를 입은 모습**을 원함. 결정 **D14**: 종이 인형 방식(캐릭터 위에 배경 제거한 옷 PNG 를 겹침)을 먼저 하고, AI 생성(가상 피팅)은 그 뒤 별도 검증. 캐릭터는 마네킹 스타일, 몇 종 중 사용자가 선택.
- `app/src/components/Mannequin.tsx` 신설: 가로 200 기준 좌표의 도형(`View`)만으로 마네킹을 그리고 슬롯별(하의→상의→아우터→신발 순) 옷 이미지를 몸 위치에 `stretch` 로 겹침. 새 라이브러리 없음.
- `app/src/character.ts` 신설: 체형 4종(슬림/기본/건장/아담, 몸통·팔·다리 굵기·다리 길이·색이 다름), 선택은 `AsyncStorage`(`outfit.character`)에 저장.
- `RecommendResultScreen`: 상단에 캐릭터 선택 줄, 코디 카드마다 마네킹이 입은 모습 + 기존 썸네일. 배경이 지워지지 않은 옷(`cutoutUrl` 없음)은 입히지 않고 안내 문구만 표시(원본 사진은 네모 배경이 붙어 어색함).
- 검증: `tsc --noEmit` 통과. 같은 좌표 계산으로 만든 미리보기 이미지로 배치 확인. **실기기 화면은 미검증.**
- 알려진 한계: 옷은 `stretch` 로 몸에 맞추므로 사진 비율에 따라 약간 늘어난다. **펼치거나 걸어서 찍은 옷이 가장 자연스럽고**, 입은 사진은 사진에 보이는 부분만 쓰여 하의가 중간에 잘려 보일 수 있다. 이 안내를 옷 등록 화면에 넣는 것은 아직 안 함.
- 다음: 실기기 확인 후 위치·비율 조정, 옷 등록 화면에 "펼쳐서 찍으면 가장 잘 나와요" 안내, 이후 AI 생성 방식(D6) 검증.

## 2026.12.22 (옷 배경 제거 — 로컬 ONNX 모델)

- 배경: 옷장에 "사진 그대로"가 보여서 허전하다는 피드백 → 옷만 오려 낸 이미지로 보여주기(1단계). 이후 코디 보드(2단계), 캐릭터 가상 착용(3단계)으로 이어갈 기반. (결정 **D13**, 사용자 확정)
- `back`: `BackgroundRemover` 신설 — ONNX Runtime(`com.microsoft.onnxruntime:onnxruntime:1.20.0`)으로 서버 안에서 추론. 사진 외부 전송·호출 비용 없음.
  - 옷만 찍은 사진 → `u2netp.onnx`(약 5MB, 눈에 띄는 물체 분리). 입은 사진 → `u2net_cloth_seg.onnx`(약 168MB, 상의/하의/일체형 분할)로 AI 가 제안한 종류의 영역만 남기고 피부·배경 제거.
  - 처음엔 `u2netp` 하나로 시도했으나 입은 사진에서 **옷이 아니라 팔·손을 오려 내서** 옷 분할 모델을 추가. 신발은 분할 모델이 다루지 않아 입은 사진에서는 배경 제거를 건너뜀.
  - 보정: 가장 큰 덩어리만 남기기(흩어진 얼룩 제거), 옷 분할은 가장자리 구간을 좁게(0.40~0.60), 옷 점유율 5% 미만/97% 초과면 결과를 신뢰하지 않고 원본 사용.
  - 모델 파일이 없거나 실패하면 예외 없이 `null` → 기존처럼 사각형 JPEG 만 저장 (등록은 절대 막지 않음).
- `ClothesService.register`: 원본 JPEG 와 함께 투명 PNG 를 저장하고 `clothes.cutout_url` 에 기록. 삭제 시 PNG 도 삭제, 저장 실패 시 롤백 정리에도 포함.
- DB: `clothes.cutout_url VARCHAR(500) NULL` 추가 — `02_clothes.sql` 반영 + 기존 DB 용 `05_clothes_cutout.sql`(수동 1회 실행, `setup-mysql.ps1` 목록에는 넣지 않음).
- API: 옷 응답(`ClothesResponse`)과 추천 결과(`ClothesRef`)에 `cutoutUrl` 추가. 설정 `outfit.cutout.*` 추가(`enabled`, `model-path`, `cloth-model-path`).
- `app`: 옷장·등록 확인 카드·추천 결과에서 `cutoutUrl ?? imageUrl` 표시(`resizeMode="contain"`). `tsc --noEmit` 통과.
- 검증: `gradlew test` 통과(`BackgroundRemoverTest` 신설: 모델 없음 폴백 + `uploads/` 실사진 7장). 옷 전체가 잘 보이는 사진은 깔끔, **얼굴 쪽 확대·손이 옷을 가린·넥타이 확대 사진은 거침**. 서버 기동 후 앱 end-to-end(MySQL + Expo Go)는 미검증.
- 모델 파일은 `back/models/*.onnx`(`.gitignore`) — 받는 방법은 `실행.txt`.
- 버그 수정: 추천에 한 번이라도 쓰인 옷은 삭제가 실패하던 문제(`recommendation_item.clothes_id` FK, CASCADE 없음) → `ClothesService.delete` 가 해당 추천 항목을 먼저 지움(`RecommendationItemRepository.deleteByClothesId`). 과거 추천 결과에서는 그 옷만 빠진다.
- 다음: 캐릭터에 옷 입히기(위 항목, D14).

## 2026.12.21 (문서 갱신 점검 훅)

- `.claude/settings.json` 에 Stop 훅 추가, 스크립트는 `.claude/hooks/check-docs.sh`(순수 bash, jq 불필요).
- 동작: 응답 종료 직전에 `git status` 로 `back/`·`app/` 코드 변경(.md·빌드 산출물·`node_modules`·`uploads`·`package-lock.json` 제외)이 있는데 `DEV_LOG.md` 변경이 없으면 종료를 막고 문서 갱신을 요청. 같은 응답에서 재호출되면(`stop_hook_active`) 통과시켜 무한 루프를 막음.
- 시험: 임시 git 저장소로 6개 시나리오(변경 없음 / 코드만 변경 / 재호출 / 코드+로그 / .md 만 / 한글·공백 파일명) 모두 의도대로 확인. 실제 Claude Code 세션에서의 발화는 새 세션에서 확인 필요.
- `CLAUDE.md` 문서 지도 아래에 훅 설명 추가, `STRUCTURE.md` 폴더 구조에 `.claude/` 반영.

---

## 2026.12.21 (추천에서 신발 선택으로 + 문서 정리)

- `RecommendationService`: 추천 필수 옷을 상의·하의로 완화(D8). 신발이 없으면 세트에서 빼고, 아우터는 기존대로 기온이 낮을 때만 포함. 부족하면 422 메시지는 "상의·하의 각 1벌 이상 확정 필요".
- 문서 갱신(CLAUDE.md 문서 지도 기준): `DB_SCHEMA.md`(`ai_usage`), `BUSINESS_FLOW.md`(옷 등록 흐름·시퀀스), `STRUCTURE.md`(새 클래스·`04_usage.sql`), `FEATURE_SPEC.md`(§2 동작, §4 신발 선택, 결정 D8~D12), `API.md`(추천 조건), `PROJECT_GOALS.md`(§2·§5·§7), `README.md`(현황), `실행.txt`(API 키·local 프로파일·자동 서버 주소).
- 결정 대기(`FEATURE_SPEC` §8): D11 색 조합표 "표에 없음" 점수 통일 + 데님 하의 칸 추가, D12 앱 디자인 개선 방향.
- 다음 작업 순서: A) 실사진 검증 + 분석 결과 필드 확장(두께·격식 등) → B) 날씨(기상청) → C) 추천 점수 엔진 → D) 디자인 → E) 소셜 로그인·설치형 앱 등.

---

## 2026.12.21 (옷 사진 AI 분석 + 사용량 한도)

- **Claude API 연동** (D3): `ClaudeVisionService`(`outfit.vision.provider=claude`, 모델 `claude-haiku-5-5`). 사진 1장당 호출 1회, JSON 스키마 구조화 출력으로 "사람 수 + 옷별 종류·색·위치" 를 받는다. 키가 없거나 provider 가 stub 이면 기존처럼 가짜 분석(`StubVisionService`).
- **사진 전처리** (`ImageProcessor`): 긴 변 1024px 로 줄여서 전송(비용 절감) → AI 가 준 위치로 옷마다 잘라 저장.
- **등록 규칙**: 사람 2명 이상 → 422 거절("한 명만 나온 사진으로 다시"), 옷 없음 → 422, 상의+하의 같이 찍힌 사진 → 옷마다 한 건씩 분리 저장. 저장은 전부 미확정.
- **사용량 한도**: `ai_usage` 테이블(`04_usage.sql`). 사용자별 하루 20회 / 서버 전체 하루 200회(설정값), 넘으면 429. 호출 실패 시 사용량 되돌림. 비용 최종 안전장치는 Anthropic 콘솔의 월 지출 한도.
- `POST /api/clothes` 응답이 **배열**로 바뀜(API.md 반영). `ResponseStatusException` 의 사유를 `message` 로 내려주는 핸들러 추가(그동안 422/404 사유가 앱에 안 보였음).
- 앱: 옷 등록 화면을 "확인 카드" 방식으로 변경(옷별 종류·색·계절 수정, "이 옷 빼기", 한꺼번에 저장). 업로드는 `XMLHttpRequest`(Expo fetch 가 `{uri}` 파일 첨부 미지원). 서버 주소는 Metro 접속 주소에서 자동 감지(`expo-constants`).
- 엔티티 `Clothes.confirmed` 에 `@JdbcTypeCode(SqlTypes.CHAR)` (DB 는 CHAR(1), validate 오류 수정).
- 검증: `gradlew compileJava`, `gradlew test` 통과 / 앱 `tsc --noEmit` 통과. **실제 Claude 호출·실기기 end-to-end 는 미검증** (API 키 필요).
- 알려진 한계: 가려진 안쪽 옷·애매한 경계는 AI 가 틀릴 수 있음(그래서 확인 화면). 세부 종류(subType)·무늬·두께는 아직 저장하지 않음(스키마 확장 필요). HEIC 사진은 미지원. 얼굴로 "본인 확인" 은 하지 않음(사람 수만 판별).

---

## 2026.12.21 (결정 확정 + 백엔드 빌드 + Expo 앱 골격)

- 결정 확정: D3 Claude API 이미지 인식(Haiku 계열), D4 기상청 단기예보, D5 로컬 저장 유지, D7 앱 색 화이트/블랙(사용자 선택, 기본은 기기 설정).
- §5 색 조합 표를 원본 이미지와 대조 검수(8행 일치). 원본은 `docs/reference/`(gitignore, 저작권)에 보관. 맨 아래 가려진 행은 여전히 미기재.
- 백엔드 빌드 확인: JDK 21(Temurin 21.0.13) 설치 후 `gradlew build` → BUILD SUCCESSFUL (Windows `gradlew.bat`, 테스트 통과).
- `app/` 신설 (Expo SDK 58 + TypeScript): 화면 5개 — 로그인 / 옷장 / 옷 등록 / 추천 요청 / 추천 결과. 백엔드 stub 그대로 연동.
  - 화이트/블랙 테마 전환(`src/theme.tsx`), 서버 주소는 로그인 화면에서 입력(실기기는 PC IP).
  - 사용 라이브러리: react-navigation(native-stack), expo-image-picker, @react-native-async-storage/async-storage(사용자 승인 후 추가).
  - 로그인 토큰·서버 주소·테마 선택은 AsyncStorage에 저장 → 앱을 껐다 켜도 유지.
  - `tsc --noEmit`, `expo-doctor` 통과. **실기기 end-to-end(MySQL + Expo Go)는 미검증.**

## 2026.12.15 (기능 정의서 초안 — 방향성)

- `FEATURE_SPEC.md` 신설: 옷 분석(AI 1회 → 사용자 확정) / 날씨 / 규칙 점수 추천 / 가상 피팅(3단계 스파이크) 동작·기술 후보 정의.
- 사용자 제공 셔츠 × 팬츠 컬러 조합 가이드를 §5 색 조합 표(◎/○/△ 점수)로 정리. 가려진 마지막 행은 미기재, 표 검수 필요.
- 결정 표(§8) D1~D7 — 전부 `제안`/`미정`, 확정 전 구현 금지.
- `CLAUDE.md`에 "작업 전 `FEATURE_SPEC.md` 필수" 규칙 추가 (하네스).
- 코드 변경 없음.

## 2026.09.01 (백엔드 골격 + MySQL 스키마 착수)

- `back/` Spring Boot 3.3.5 (Java 21, Gradle) 프로젝트 골격 생성. Gradle Wrapper 8.10.2, Lombok 사용.
- 스타터: `web`, `data-jpa`, `validation`, `actuator` + `mysql-connector-j`(runtime), `h2`(test).
- **MySQL 스키마 SQL** 작성 (`back/db/schema/`):
  - `00_database.sql`(DB 생성), `01_users.sql`, `02_clothes.sql`, `03_recommendation.sql`(recommendation + recommendation_item).
  - `DB_SCHEMA.md` 초안 그대로 반영 — `users` / `clothes` / `recommendation` / `recommendation_item` 4테이블, FK·UNIQUE·인덱스 포함.
  - 적용 스크립트 `back/scripts/setup-mysql.ps1` 작성.
  - JPA 는 `ddl-auto: validate` — 스키마는 SQL 로만 관리.
- 엔티티/리포지토리: `User` / `Clothes` / `Recommendation` / `RecommendationItem` + 각 `JpaRepository`. 카테고리·슬롯은 enum(`Category`, `Season`) 상수.
- 내부 API 골격 (`API.md` 대응):
  - `GET /api/health` — 상태 + DB 커넥션 체크
  - `POST /api/auth/login` — `StubAuthService`(accessToken 을 신원으로, `stub.<id>` 토큰)
  - `GET/POST/PATCH/DELETE /api/clothes` — 업로드→저장→Vision 제안, "AI 제안 + 사용자 확정"(confirmed Y/N)
  - `POST /api/recommendations`, `GET /api/recommendations/{id}` — 규칙 기반 조합(TOP+BOTTOM+SHOES, 15℃ 이하면 OUTER, 최대 3세트)
- **미정 항목은 인터페이스 + stub 으로만** (임의 확정 안 함, CLAUDE.md 원칙):
  - `StorageService` → `LocalStorageService`(로컬 디스크, `/files/**` 정적 서빙). S3 는 미구현.
  - `VisionService` → `StubVisionService`(파일명 힌트 기반, confidence 0.5 고정).
  - `WeatherService` → `StubWeatherService`(월 기준 근사 기온).
  - `AuthService` → `StubAuthService`. 소셜 로그인 종류·JWT 미정.
- 설정: `application.yml` 에 `outfit.storage/vision/weather/auth` provider 값 전부 `stub` 기본. 키·비번은 `application-local.yml`(커밋 금지, `.example` 제공) 또는 환경변수.
- 검증: 이 환경엔 JDK 가 없어 `gradlew build` 미실행 — Windows(+로컬 MySQL)에서 빌드/기동 확인 필요.
- 다음 작업: 소셜 로그인 1종 실제 연동 → S3 연동 → Vision/날씨 벤더 선정 → Expo 앱 화면.

## 2026.08.31 (문서 초안 작성)

- 기획서 `Project List & Plan/outfit_recommender.md`(2026-08-30)를 바탕으로 저장소 문서 세트 초안 작성.
- 작성 문서: `README.md`, `PROJECT_GOALS.md`, `STRUCTURE.md`, `BUSINESS_FLOW.md`, `DB_SCHEMA.md`, `API.md`, `실행.txt`, `CLAUDE.md`, `.gitignore`.
- 포맷·문서 구성은 기존 `C:\Project\Terps` 저장소 규칙 참고.
- 확정 사항 정리: 앱 React Native + Expo(Expo Go QR 데모, 스토어 미배포), 백엔드 Spring Boot + 로컬 MySQL, 옷 사진은 S3(원본)·DB(URL·태그), 로그인 필수.
- DB 스키마 초안: `users` / `clothes` / `recommendation` / `recommendation_item` 4테이블. 카테고리·슬롯은 코드 테이블 없이 앱 상수.
- 포트(예정): Back `:8082`. 앱은 `npx expo start`(Metro `:8081`).
- 미해결(별도 논의): Vision API 선정, 날씨 API 선정, 소셜 로그인 방식, 코디 추천 생성 방식(규칙 vs LLM), S3 버킷 구조.
- 코드 미착수. 다음 작업: 백엔드 골격 + MySQL 스키마(`01_users`~`03_recommendation.sql`) → 소셜 로그인 1종 → 옷 등록.

## 2026.12.30 (캐릭터 설정·정리)

- 여자 캐릭터(A·C) 머리 선택 추가: 색 × 모양 × 길이 8종, 4계절 그림. 남자(B·D) 가을 배경 추가.
- 머리만 다른 착용 이미지는 저장분을 그대로 사용.
- 예전 2D 캐릭터 코드(`Avatar.tsx`, `avatarSvg.ts`, `avatarParts.ts`, `warp.ts`) 삭제.
- 타입 검사 통과(백엔드 테스트는 머리 선택 추가 후 통과). 휴대폰 확인 전. 정리: `docs/2026-12-30_작업정리.md`
