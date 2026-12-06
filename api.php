<?php
/**
 * 철벽 방어선 - 순위 API
 *   GET  api.php          : 상위 10위 목록
 *   POST api.php (JSON)   : 점수 등록 {name, score, wave, diff, token}
 * 점수는 data/scores.json 파일에 저장됩니다. (DB 불필요)
 */
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$config = require __DIR__ . '/config.php';
$dir    = __DIR__ . '/data';
$file   = $dir . '/scores.json';

function td_out($data, $code = 200)
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function td_top($list, $n = 10)
{
    usort($list, function ($a, $b) {
        if ($a['score'] === $b['score']) {
            return 0;
        }
        return $a['score'] > $b['score'] ? -1 : 1;
    });
    return array_slice($list, 0, $n);
}

function td_cut($s, $len)
{
    if (function_exists('mb_substr')) {
        return mb_substr($s, 0, $len, 'UTF-8');
    }
    return preg_replace('/^(.{0,' . (int) $len . '}).*$/us', '$1', $s);
}

if (!is_dir($dir)) {
    @mkdir($dir, 0755, true);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = json_decode(file_get_contents('php://input'), true);
    if (!is_array($in)) {
        td_out(array('ok' => false, 'error' => '잘못된 요청입니다.'), 400);
    }
    $token = isset($in['token']) ? (string) $in['token'] : '';
    if (empty($_SESSION['td_token']) || !hash_equals($_SESSION['td_token'], $token)) {
        td_out(array('ok' => false, 'error' => '세션이 만료되었습니다. 새로고침 후 다시 시도하세요.'), 403);
    }
    $now = time();
    if (!empty($_SESSION['td_last']) && $now - $_SESSION['td_last'] < 5) {
        td_out(array('ok' => false, 'error' => '잠시 후 다시 시도하세요.'), 429);
    }

    $name = isset($in['name']) ? trim(strip_tags((string) $in['name'])) : '';
    $name = preg_replace('/[\x00-\x1F\x7F]/u', '', $name);
    $name = td_cut($name, 12);
    if ($name === '' || $name === null) {
        $name = '무명';
    }
    $score = isset($in['score']) ? (int) $in['score'] : 0;
    $wave  = isset($in['wave']) ? (int) $in['wave'] : 0;
    $diff  = isset($in['diff']) ? (string) $in['diff'] : 'normal';
    if (!isset($config['difficulty'][$diff])) {
        $diff = 'normal';
    }
    $score = max(0, min(9999999, $score));
    $wave  = max(0, min((int) $config['maxWave'], $wave));

    $fp = @fopen($file, 'c+');
    if (!$fp) {
        td_out(array('ok' => false, 'error' => 'data 폴더에 쓰기 권한이 없습니다.'), 500);
    }
    flock($fp, LOCK_EX);
    $raw  = stream_get_contents($fp);
    $list = json_decode($raw, true);
    if (!is_array($list)) {
        $list = array();
    }
    $list[] = array(
        'name'  => $name,
        'score' => $score,
        'wave'  => $wave,
        'diff'  => $diff,
        'date'  => date('Y-m-d'),
    );
    $list = td_top($list, 100);
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($list, JSON_UNESCAPED_UNICODE));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    $_SESSION['td_last'] = $now;
    td_out(array('ok' => true, 'top' => td_top($list)));
}

$list = array();
if (is_file($file)) {
    $list = json_decode((string) @file_get_contents($file), true);
    if (!is_array($list)) {
        $list = array();
    }
}
td_out(array('ok' => true, 'top' => td_top($list)));
