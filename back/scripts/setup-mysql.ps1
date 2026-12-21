# OutFitRecommender - 로컬 MySQL DB/스키마 적용 (Windows PowerShell)
#
#   cd C:\Project\OutFitRecommender\back
#   .\scripts\setup-mysql.ps1                 # root 로 접속, 비번 프롬프트
#   .\scripts\setup-mysql.ps1 -User outfit -Password secret
#
# 필요: MySQL 8 클라이언트(mysql.exe)가 PATH 에 있어야 함.

param(
    [string]$MySqlHost = "localhost",
    [int]$Port = 3306,
    [string]$User = "root",
    [string]$Password = ""
)

$ErrorActionPreference = "Stop"
$schemaDir = Join-Path $PSScriptRoot "..\db\schema"

$files = @(
    "00_database.sql",
    "01_users.sql",
    "02_clothes.sql",
    "03_recommendation.sql",
    "04_usage.sql"
)

$pwArg = @()
if ($Password -ne "") {
    $pwArg = @("-p$Password")
} else {
    $pwArg = @("-p")   # 대화형 비밀번호 입력
}

foreach ($f in $files) {
    $path = Join-Path $schemaDir $f
    if (-not (Test-Path $path)) {
        throw "스키마 파일 없음: $path"
    }
    Write-Host "적용: $f" -ForegroundColor Cyan
    & mysql "-h$MySqlHost" "-P$Port" "-u$User" @pwArg -e "source $path"
}

Write-Host "완료. database 'outfit' 스키마 적용됨." -ForegroundColor Green
