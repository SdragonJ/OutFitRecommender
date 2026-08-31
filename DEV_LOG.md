# OutFitRecommender 개발 기록

작업 내용을 날짜별로 남깁니다. **최신 기록이 위로** 오도록 작성합니다.

---

## 2026.08.31 (문서 초안 작성)

- 기획서 `Project List & Plan/outfit_recommender.md`(2026-08-30)를 바탕으로 저장소 문서 세트 초안 작성.
- 작성 문서: `README.md`, `PROJECT_GOALS.md`, `STRUCTURE.md`, `BUSINESS_FLOW.md`, `DB_SCHEMA.md`, `API.md`, `실행.txt`, `CLAUDE.md`, `.gitignore`.
- 포맷·문서 구성은 기존 `C:\Project\Terps` 저장소 규칙 참고.
- 확정 사항 정리: 앱 React Native + Expo(Expo Go QR 데모, 스토어 미배포), 백엔드 Spring Boot + 로컬 MySQL, 옷 사진은 S3(원본)·DB(URL·태그), 로그인 필수.
- DB 스키마 초안: `users` / `clothes` / `recommendation` / `recommendation_item` 4테이블. 카테고리·슬롯은 코드 테이블 없이 앱 상수.
- 포트(예정): Back `:8082`. 앱은 `npx expo start`(Metro `:8081`).
- 미해결(별도 논의): Vision API 선정, 날씨 API 선정, 소셜 로그인 방식, 코디 추천 생성 방식(규칙 vs LLM), S3 버킷 구조.
- 코드 미착수. 다음 작업: 백엔드 골격 + MySQL 스키마(`01_users`~`03_recommendation.sql`) → 소셜 로그인 1종 → 옷 등록.
