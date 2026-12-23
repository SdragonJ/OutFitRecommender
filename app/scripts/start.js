// expo start 를 그대로 실행하고, 개발 서버가 응답하기 시작하면 터미널에 "기동 완료" 를 찍는다.
const { spawn } = require('child_process');

const args = process.argv.slice(2);
const at = args.indexOf('--port');
const port = at >= 0 ? args[at + 1] : '8081';

const child = spawn(`npx expo start ${args.join(' ')}`, { stdio: 'inherit', shell: true });

let ready = false;
const timer = setInterval(async () => {
  try {
    const res = await fetch(`http://localhost:${port}/status`);
    // 응답이 늦으면 확인이 겹치므로 한 번만 찍는다
    if ((await res.text()).includes('running') && !ready) {
      ready = true;
      clearInterval(timer);
      // QR 코드가 다 찍힌 뒤에 보이도록 잠깐 기다린다
      setTimeout(() => {
        console.log('\n==================================================');
        console.log(`  프론트 기동 완료 (http://localhost:${port})`);
        console.log('  휴대폰 Expo Go 로 위 QR 코드를 스캔하세요');
        console.log('==================================================\n');
      }, 3000);
    }
  } catch {
    // 아직 뜨는 중
  }
}, 1000);

child.on('exit', (code) => {
  clearInterval(timer);
  process.exit(code ?? 0);
});
