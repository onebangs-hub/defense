철벽 방어선 - 웹 타워 디펜스 (PHP 7.2 이상, DB 불필요)

[설치]
1. defense 폴더를 웹 루트(예: AutoSet htdocs)에 올립니다.
2. data 폴더에 웹서버 쓰기 권한을 줍니다. (순위가 data/scores.json 에 저장됨)
3. 브라우저에서 /defense/index.php 접속

[파일]
index.php        게임 화면
config.php       무기 / 적 / 난이도 / 특수무기 수치 (밸런스는 여기서 조정)
api.php          순위 조회 · 등록
assets/game.js   게임 본체 (캔버스)
assets/style.css 화면 스타일
data/            순위 저장 폴더 (.htaccess 로 직접 접근 차단)

[조작]
무기 버튼 또는 숫자키 1~8 -> 길 밖의 땅 클릭으로 설치
포탑 클릭 -> 업그레이드(U) / 판매
Space 일시정지, F 배속(x1~x3), N 다음 공격 호출, Esc/우클릭 취소
