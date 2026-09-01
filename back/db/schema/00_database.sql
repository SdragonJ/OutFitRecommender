-- OutFitRecommender 로컬 DB 생성
-- 실행: mysql -u root -p < 00_database.sql   (또는 scripts/setup-mysql.ps1)

CREATE DATABASE IF NOT EXISTS outfit
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_0900_ai_ci;

-- 앱 전용 계정을 쓰려면 아래 주석을 풀고 비밀번호를 바꾼다 (application-local.yml 과 일치시킬 것).
-- CREATE USER IF NOT EXISTS 'outfit'@'localhost' IDENTIFIED BY 'CHANGE_ME';
-- GRANT ALL PRIVILEGES ON outfit.* TO 'outfit'@'localhost';
-- FLUSH PRIVILEGES;

USE outfit;
