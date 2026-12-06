<?php
/**
 * 철벽 방어선 - 게임 밸런스 설정
 * 이 파일의 숫자만 바꾸면 무기/적/난이도 밸런스를 조정할 수 있습니다.
 * (PHP 7.2 이상)
 */
return array(
    'title'      => '철벽 방어선',
    'maxWave'    => 30,     // 총 공격(웨이브) 수
    'lives'      => 30,     // 시작 체력
    'firstDelay' => 12,     // 첫 공격까지 대기(초)
    'waveGap'    => 9,      // 공격 사이 대기(초)
    'hpLinear'   => 0.30,   // 공격마다 적 체력 증가(선형)
    'hpExp'      => 1.08,   // 공격마다 적 체력 증가(배수)
    'sellRate'   => 0.6,    // 판매 시 환급 비율
    'maxLevel'   => 4,      // 포탑 최고 레벨 (기본 + 업그레이드 3번)
    // 레벨별 포탑 색 (R, G, B). Lv.1 은 기본 회색, 업그레이드할 때마다 노랑 -> 파랑 -> 빨강
    'levelColors' => array(2 => array(240, 190, 40), 3 => array(60, 135, 240), 4 => array(225, 55, 45)),
    'upDmg'      => 1.40,   // 레벨당 공격력 배수
    'upRange'    => 0.10,   // 레벨당 사거리 증가율
    'upCost'     => 0.8,    // 업그레이드 비용 = 기본가 * upCost * 현재레벨

    // 맵
    'map' => require __DIR__ . '/maps/map1.php',

    // 포탑 스프라이트 시트 규격 (b3d/turret.py 렌더 설정과 같아야 함)
    'sheet' => array('n' => 64, 'cols' => 8, 'size' => 192, 'ortho' => 4.2, 'zt' => 0.7, 'tilt' => 35, 'draw' => 189),

    // 난이도: hp=적 체력 배수, money=시작 자금, score=점수 배수
    'difficulty' => array(
        'easy'   => array('label' => '쉬움',   'hp' => 0.75, 'money' => 400, 'score' => 0.7),
        'normal' => array('label' => '보통',   'hp' => 1.0,  'money' => 300, 'score' => 1.0),
        'hard'   => array('label' => '어려움', 'hp' => 1.35, 'money' => 250, 'score' => 1.5),
    ),

    // 무기(포탑). kind: bullet/frost/laser/rocket/tesla/flame/shell
    // img: assets/img 안의 64방향 회전 스프라이트 시트(Blender 렌더), mz: 포구 위치(거리, 높이 - 모델 단위)
    // img 를 지우면 기본 도형으로 그립니다.
    // dmg: 1발 피해 (laser, flame 은 초당 피해), rate: 발사 간격(초)
    'towers' => array(
        array('id' => 'mg', 'img' => 'tw_mg.webp', 'mz' => array(1.45, 1.0),      'name' => '기관총',     'desc' => '빠른 연사, 장갑에 약함',   'cost' => 20,  'kind' => 'bullet', 'range' => 170, 'dmg' => 7,   'rate' => 0.12),
        array('id' => 'frost', 'img' => 'tw_frost.webp', 'mz' => array(0.98, 1.02),   'name' => '냉동포',     'desc' => '적을 느리게 만듦',         'cost' => 30,  'kind' => 'frost',  'range' => 165, 'dmg' => 5,   'rate' => 0.6,  'splash' => 48, 'slow' => 0.5, 'slowTime' => 1.8, 'pspeed' => 430),
        array('id' => 'laser', 'img' => 'tw_laser.webp', 'mz' => array(1.36, 1.0),   'name' => '레이저',     'desc' => '오래 쏠수록 강해짐',       'cost' => 40,  'kind' => 'laser',  'range' => 205, 'dmg' => 34),
        array('id' => 'rocket', 'img' => 'tw_rocket.webp', 'mz' => array(0.55, 1.35),  'name' => '로켓',       'desc' => '유도 로켓, 범위 피해',     'cost' => 50,  'kind' => 'rocket', 'range' => 250, 'dmg' => 48,  'rate' => 1.4,  'splash' => 62, 'pspeed' => 390),
        array('id' => 'tesla', 'img' => 'tw_tesla.webp', 'mz' => array(1.48, 1.0),   'name' => '테슬라',     'desc' => '여러 적에게 연쇄 번개',    'cost' => 60,  'kind' => 'tesla',  'range' => 185, 'dmg' => 34,  'rate' => 0.9,  'chain' => 3),
        array('id' => 'flame', 'img' => 'tw_flame.webp', 'mz' => array(1.22, 1.0),   'name' => '화염방사기', 'desc' => '근거리 다수 적 소각',      'cost' => 120, 'kind' => 'flame',  'range' => 155, 'dmg' => 115, 'burn' => 22),
        array('id' => 'cannon', 'img' => 'tw_cannon.webp', 'mz' => array(1.92, 1.03),  'name' => '대포',       'desc' => '장거리 대형 포탄',         'cost' => 200, 'kind' => 'shell',  'range' => 340, 'dmg' => 290, 'rate' => 2.6,  'splash' => 95, 'pspeed' => 540, 'minRange' => 90),
        array('id' => 'missile', 'img' => 'tw_missile.webp', 'mz' => array(0.75, 1.55), 'name' => '미사일',     'desc' => '초장거리 대형 유도탄',     'cost' => 380, 'kind' => 'rocket', 'range' => 520, 'dmg' => 760, 'rate' => 3.6,  'splash' => 118, 'pspeed' => 470, 'big' => 1),
    ),

    // spr: Blender 로 렌더한 방향별 스프라이트(n=방향 수, draw=화면 표시 크기, walk=걷기 동작 수). 지우면 기본 도형으로 그립니다.
    // 적. leak = 통과 시 깎이는 체력, gap = 다음 적 출현까지 간격(초)
    'enemies' => array(
        'inf'   => array('name' => '보병', 'spr' => array('img' => 'en_inf.png', 'n' => 16, 'cols' => 16, 'size' => 96, 'ortho' => 2.0, 'zt' => 0.5, 'draw' => 58, 'walk' => 4),   'hp' => 30,   'speed' => 62, 'reward' => 3,   'r' => 9,  'armor' => 0, 'leak' => 1, 'gap' => 0.55),
        'jeep'  => array('name' => '트럭', 'spr' => array('img' => 'en_truck.png', 'n' => 32, 'cols' => 8, 'size' => 160, 'ortho' => 4.8, 'zt' => 0.6, 'draw' => 104, 'walk' => 0),   'hp' => 75,   'speed' => 96, 'reward' => 5,   'r' => 14, 'armor' => 0, 'leak' => 1, 'gap' => 0.8),
        'tank'  => array('name' => '전차', 'spr' => array('img' => 'en_tank.png', 'n' => 32, 'cols' => 8, 'size' => 160, 'ortho' => 4.8, 'zt' => 0.6, 'draw' => 120, 'walk' => 0),   'hp' => 270,  'speed' => 45, 'reward' => 12,  'r' => 20, 'armor' => 2, 'leak' => 1, 'gap' => 1.3),
        'heavy' => array('name' => '중전차', 'spr' => array('img' => 'en_heavy.png', 'n' => 32, 'cols' => 8, 'size' => 160, 'ortho' => 4.8, 'zt' => 0.6, 'draw' => 142, 'walk' => 0), 'hp' => 820,  'speed' => 33, 'reward' => 30,  'r' => 26, 'armor' => 5, 'leak' => 2, 'gap' => 2.0),
        'boss'  => array('name' => '보스', 'spr' => array('img' => 'en_boss.png', 'n' => 32, 'cols' => 8, 'size' => 160, 'ortho' => 4.8, 'zt' => 0.6, 'draw' => 182, 'walk' => 0),   'hp' => 4200, 'speed' => 25, 'reward' => 200, 'r' => 36, 'armor' => 8, 'leak' => 5, 'gap' => 3.5),
    ),

    // 특수 무기. cd = 재충전 시간(초)
    'abilities' => array(
        array('id' => 'air',    'name' => '공습',      'cd' => 45,  'dmg' => 420,  'radius' => 150),
        array('id' => 'freeze', 'name' => '전체 냉동', 'cd' => 70,  'time' => 5),
        array('id' => 'repair', 'name' => '기지 수리', 'cd' => 120, 'heal' => 3),
        array('id' => 'nuke',   'name' => '핵 타격',   'cd' => 200, 'dmg' => 1600),
    ),
);
