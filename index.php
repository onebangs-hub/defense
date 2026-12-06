<?php
/**
 * 철벽 방어선 - 웹 타워 디펜스 (PHP 7.2+)
 */
session_start();
if (empty($_SESSION['td_token'])) {
    $_SESSION['td_token'] = bin2hex(random_bytes(16));
}
$config = require __DIR__ . '/config.php';
$config['token'] = $_SESSION['td_token'];
$ver = (int) @filemtime(__DIR__ . '/assets/game.js');
$title = htmlspecialchars($config['title'], ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title><?php echo $title; ?></title>
<link rel="stylesheet" href="assets/style.css?v=<?php echo $ver; ?>">
</head>
<body>
<div id="stage">
    <canvas id="game" width="1920" height="1080"></canvas>

    <div id="menu" class="overlay">
        <div class="panel">
            <h1><?php echo $title; ?></h1>
            <p class="sub">길을 따라 몰려오는 적을 포탑으로 막아내세요. 총 <?php echo (int) $config['maxWave']; ?>번의 공격을 버티면 승리합니다.</p>
            <div class="diff" id="diffBtns">
                <?php foreach ($config['difficulty'] as $key => $d): ?>
                <button type="button" data-diff="<?php echo htmlspecialchars($key, ENT_QUOTES, 'UTF-8'); ?>"<?php echo $key === 'normal' ? ' class="on"' : ''; ?>><?php echo htmlspecialchars($d['label'], ENT_QUOTES, 'UTF-8'); ?></button>
                <?php endforeach; ?>
            </div>
            <button type="button" id="startBtn" class="big">게임 시작</button>
            <ul class="help">
                <li>아래 무기 버튼(또는 숫자키 1~8)을 고른 뒤 길 밖의 땅을 클릭해 설치</li>
                <li>설치된 포탑을 클릭하면 업그레이드 / 판매</li>
                <li>왼쪽은 특수 무기, 오른쪽 아래는 공격 호출 · 일시정지 · 배속 · 소리</li>
                <li>Space 일시정지, F 배속, Esc 취소</li>
            </ul>
            <h2>순위</h2>
            <ol id="rankMenu" class="rank"><li class="empty">불러오는 중…</li></ol>
        </div>
    </div>

    <div id="over" class="overlay hidden">
        <div class="panel">
            <h1 id="overTitle">게임 종료</h1>
            <p class="sub" id="overInfo"></p>
            <div class="save" id="saveBox">
                <input type="text" id="nameInput" maxlength="12" placeholder="이름 (최대 12자)">
                <button type="button" id="saveBtn">점수 등록</button>
            </div>
            <p class="msg" id="saveMsg"></p>
            <h2>순위</h2>
            <ol id="rankOver" class="rank"></ol>
            <button type="button" id="retryBtn" class="big">다시 하기</button>
        </div>
    </div>
</div>
<script>window.TD_CONFIG = <?php echo json_encode($config, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP); ?>;</script>
<script src="assets/game.js?v=<?php echo $ver; ?>"></script>
</body>
</html>
