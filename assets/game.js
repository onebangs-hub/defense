/* 철벽 방어선 - 게임 본체 (캔버스 2D, 외부 라이브러리 없음) */
(function () {
'use strict';

var CFG = window.TD_CONFIG;
var W = 1920, H = 1080;
var cv = document.getElementById('game');
var ctx = cv.getContext('2d');
var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
var TW = CFG.towers, EN = CFG.enemies, AB = CFG.abilities;
var TAU = Math.PI * 2;

/* ---------- 포탑 그림: Blender 로 32방향 렌더한 회전 스프라이트 ---------- */
var SH = CFG.sheet, PPU = SH.draw / SH.ortho;
var KY = Math.cos(SH.tilt * Math.PI / 180), KZ = Math.sin(SH.tilt * Math.PI / 180);
var SPR = TW.map(function (D) {
    if (!D.img) return null;
    var o = { img: new Image(), ok: false };
    o.img.onload = function () { o.ok = true; };
    o.img.src = 'assets/img/' + D.img;
    return o;
});
// 적 유닛 스프라이트
var ESPR = {};
Object.keys(EN).forEach(function (id) {
    var q = EN[id].spr; if (!q) return;
    var o = { img: new Image(), ok: false };
    o.img.onload = function () { o.ok = true; };
    o.img.src = 'assets/img/' + q.img; ESPR[id] = o;
});
// 적의 몸통 높이(화면에서 지면보다 위로 올라가 보이는 만큼). 총알·빔이 발밑이 아니라 몸통에 맞도록 함
function hy(e) { var q = e.d.spr; return e.y - (q && ESPR[e.id] && ESPR[e.id].ok ? KZ * q.zt * (q.draw / q.ortho) * 0.75 : 0); }
function dirFrame(ang, n) {
    var th = Math.atan2(Math.sin(ang) / KY, Math.cos(ang));
    return ((Math.round(th / TAU * n) % n) + n) % n;
}
function spr(type) { var o = SPR[type]; return o && o.ok ? o : null; }
// 화면상의 조준 각도 -> 프레임 번호 (카메라가 기울어져 있어 세로 방향이 눌려 보이는 것을 보정)
function frameOf(ang) {
    var th = Math.atan2(Math.sin(ang) / KY, Math.cos(ang));
    return ((Math.round(th / TAU * SH.n) % SH.n) + SH.n) % SH.n;
}
// (0,0) = 포탑이 서 있는 지면 위치
function drawSprite(g, type, k) {
    var fs = SH.size;
    g.drawImage(SPR[type].img, (k % SH.cols) * fs, Math.floor(k / SH.cols) * fs, fs, fs, -SH.draw / 2, -SH.draw / 2 - KZ * SH.zt * PPU, SH.draw, SH.draw);
}
// 업그레이드 색: 현재 프레임의 회색 장갑 부분만 레벨 색으로 칠한 그림을 포탑마다 만들어 둠 (방향이 바뀔 때만 다시 계산)
var LVC = CFG.levelColors || {};
function tinted(t, k) {
    var col = LVC[t.lvl]; if (!col) return null;
    if (t.tc && t.tk === k && t.tl === t.lvl) return t.tc;
    var fs = SH.size, c = t.tc || (t.tc = document.createElement('canvas'));
    if (c.width !== fs) { c.width = fs; c.height = fs; }
    var g = c.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, fs, fs);
    g.drawImage(SPR[t.type].img, (k % SH.cols) * fs, Math.floor(k / SH.cols) * fs, fs, fs, 0, 0, fs, fs);
    var im = g.getImageData(0, 0, fs, fs), d = im.data, i, r, gg, b, mx, mn, lum, w, f;
    for (i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        r = d[i]; gg = d[i + 1]; b = d[i + 2];
        mx = Math.max(r, gg, b); mn = Math.min(r, gg, b);
        lum = r * 0.3 + gg * 0.59 + b * 0.11;
        // 채도가 낮고(회색) 어느 정도 밝은 부분만 칠함 -> 발광부, 경고 줄무늬, 검은 포신은 그대로
        w = (1 - (mx ? (mx - mn) / mx : 0) * 2.6) * ((lum - 40) / 55);
        if (w <= 0) continue;
        if (w > 1) w = 1;
        w *= 0.9; f = lum / 135;
        d[i] = r + (Math.min(255, col[0] * f) - r) * w;
        d[i + 1] = gg + (Math.min(255, col[1] * f) - gg) * w;
        d[i + 2] = b + (Math.min(255, col[2] * f) - b) * w;
    }
    g.putImageData(im, 0, 0);
    t.tk = k; t.tl = t.lvl;
    return c;
}
function muzzle(t, out) {
    var D = TW[t.type];
    if (spr(t.type)) {
        var th = frameOf(t.ang) * TAU / SH.n;
        out.x = t.x + Math.cos(th) * D.mz[0] * PPU;
        out.y = t.y + (KY * Math.sin(th) * D.mz[0] - KZ * D.mz[1]) * PPU;
    } else { out.x = t.x + Math.cos(t.ang) * 34; out.y = t.y + Math.sin(t.ang) * 34; }
    return out;
}
var mzp = { x: 0, y: 0 };

/* ---------- 유틸 ---------- */
function rng(seed) {
    return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
function angDiff(a, b) {
    var d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
}
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }

/* ---------- 길(경로) ---------- */
// 화면: 기본 1920x1080 을 가운데 두고, 창 비율에 맞춰 보이는 범위(VW x VH)를 맵 여백까지 넓힘
var EXT = CFG.map.ext || [0, 0, W, H], VW = W, VH = H, OX = 0, OY = 0;
var MAP = CFG.map, CP = MAP.path, ROADW = MAP.roadHalf || 44;
var STEP = 6, PATH = [], LEN = 0;
(function buildPath() {
    var dense = [], i, t;
    for (i = 0; i < CP.length - 1; i++) {
        var p0 = CP[i - 1] || CP[i], p1 = CP[i], p2 = CP[i + 1], p3 = CP[i + 2] || p2;
        for (t = 0; t < 1; t += 1 / 40) {
            var t2 = t * t, t3 = t2 * t;
            dense.push([
                0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            ]);
        }
    }
    dense.push(CP[CP.length - 1]);
    // 등간격 재표본화
    PATH.push({ x: dense[0][0], y: dense[0][1] });
    var need = STEP;
    for (i = 1; i < dense.length; i++) {
        var ax = dense[i - 1][0], ay = dense[i - 1][1], bx = dense[i][0], by = dense[i][1];
        var seg = dist(ax, ay, bx, by), pos = 0;
        while (seg - pos >= need) {
            pos += need;
            PATH.push({ x: ax + (bx - ax) * pos / seg, y: ay + (by - ay) * pos / seg });
            need = STEP;
        }
        need -= (seg - pos);
    }
    LEN = (PATH.length - 1) * STEP;
    for (i = 0; i < PATH.length; i++) {
        var a = PATH[Math.max(0, i - 1)], b = PATH[Math.min(PATH.length - 1, i + 1)];
        PATH[i].a = Math.atan2(b.y - a.y, b.x - a.x);
    }
})();
function posAt(s, out) {
    s = clamp(s, 0, LEN - 0.001);
    var i = Math.floor(s / STEP), f = s / STEP - i, a = PATH[i], b = PATH[i + 1];
    out.x = a.x + (b.x - a.x) * f; out.y = a.y + (b.y - a.y) * f; out.a = a.a;
    return out;
}
function roadDist(x, y) {
    var m = 1e9;
    for (var i = 0; i < PATH.length; i++) {
        var dx = PATH[i].x - x, dy = PATH[i].y - y, d = dx * dx + dy * dy;
        if (d < m) m = d;
    }
    return Math.sqrt(m);
}

/* ---------- 배경 지형 (1회 렌더) ---------- */
var bg = document.createElement('canvas');
bg.width = W; bg.height = H;
(function drawTerrain() {
    var g = bg.getContext('2d'), r = rng(20261206), i, j, x, y;
    g.fillStyle = '#6a6945'; g.fillRect(0, 0, W, H);
    var pal = ['#55632f', '#77803f', '#8a845c', '#4b5630', '#99946f', '#6f7c38', '#7d7350'];
    for (i = 0; i < 1500; i++) {
        g.globalAlpha = 0.10 + r() * 0.2;
        g.fillStyle = pal[Math.floor(r() * pal.length)];
        g.beginPath(); g.ellipse(r() * W, r() * H, 20 + r() * 90, 14 + r() * 60, r() * 3, 0, TAU); g.fill();
    }
    for (i = 0; i < 9000; i++) {
        g.globalAlpha = 0.15 + r() * 0.3;
        g.fillStyle = r() < 0.5 ? '#3d4426' : '#b3ad88';
        g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3);
    }
    g.globalAlpha = 1;

    // 길
    function strokePath(off, width, color) {
        g.beginPath();
        for (var k = 0; k < PATH.length; k++) {
            var p = PATH[k], px = p.x + Math.cos(p.a + Math.PI / 2) * off, py = p.y + Math.sin(p.a + Math.PI / 2) * off;
            if (k) g.lineTo(px, py); else g.moveTo(px, py);
        }
        g.lineWidth = width; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    }
    strokePath(0, 100, 'rgba(25,22,12,.45)');
    strokePath(0, 88, '#4f4a3a');
    strokePath(0, 76, '#8b8570');
    strokePath(0, 60, '#989279');
    for (i = 0; i < PATH.length; i += 3) {
        var p = PATH[i], nx = Math.cos(p.a + Math.PI / 2), ny = Math.sin(p.a + Math.PI / 2);
        g.beginPath(); g.moveTo(p.x - nx * 31, p.y - ny * 31); g.lineTo(p.x + nx * 31, p.y + ny * 31);
        g.lineWidth = 6; g.strokeStyle = 'rgba(70,62,46,.55)'; g.lineCap = 'butt'; g.stroke();
    }
    strokePath(-20, 3, 'rgba(45,45,45,.8)');
    strokePath(20, 3, 'rgba(45,45,45,.8)');
    for (i = 0; i < 2500; i++) {
        var q = PATH[Math.floor(r() * PATH.length)];
        g.globalAlpha = 0.25; g.fillStyle = r() < 0.5 ? '#5d5846' : '#b5af96';
        g.fillRect(q.x + (r() - 0.5) * 76, q.y + (r() - 0.5) * 76, 2 + r() * 3, 2 + r() * 3);
    }
    g.globalAlpha = 1;

    function spot(minD) {
        for (var n = 0; n < 40; n++) {
            var sx = r() * W, sy = r() * H;
            if (roadDist(sx, sy) > minD) return [sx, sy];
        }
        return null;
    }
    // 덤불
    for (i = 0; i < 48; i++) {
        var s = spot(70); if (!s) continue;
        for (j = 0; j < 7; j++) {
            x = s[0] + (r() - 0.5) * 70; y = s[1] + (r() - 0.5) * 60;
            var rad = 10 + r() * 20;
            g.fillStyle = 'rgba(20,25,10,.35)'; g.beginPath(); g.arc(x + 5, y + 6, rad, 0, TAU); g.fill();
            g.fillStyle = ['#8a9a2e', '#a3a83a', '#6f8a2c', '#b5b04a'][Math.floor(r() * 4)];
            g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
            g.fillStyle = 'rgba(230,235,140,.25)'; g.beginPath(); g.arc(x - rad * 0.3, y - rad * 0.3, rad * 0.5, 0, TAU); g.fill();
        }
    }
    // 바위
    for (i = 0; i < 16; i++) {
        s = spot(110); if (!s) continue;
        var R = 28 + r() * 60, pts = [], n = 9;
        for (j = 0; j < n; j++) { var an = j / n * TAU, rr = R * (0.7 + r() * 0.4); pts.push([s[0] + Math.cos(an) * rr, s[1] + Math.sin(an) * rr * 0.85]); }
        g.fillStyle = 'rgba(15,15,10,.4)'; g.beginPath();
        for (j = 0; j < n; j++) g.lineTo(pts[j][0] + 10, pts[j][1] + 12);
        g.fill();
        var gr = g.createLinearGradient(s[0] - R, s[1] - R, s[0] + R, s[1] + R);
        gr.addColorStop(0, '#e2e3dc'); gr.addColorStop(0.5, '#a9aba3'); gr.addColorStop(1, '#6d6f69');
        g.fillStyle = gr; g.beginPath();
        for (j = 0; j < n; j++) g.lineTo(pts[j][0], pts[j][1]);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(60,60,55,.5)'; g.lineWidth = 2;
        for (j = 0; j < 3; j++) { g.beginPath(); g.moveTo(s[0] + (r() - 0.5) * R, s[1] + (r() - 0.5) * R); g.lineTo(s[0] + (r() - 0.5) * R * 1.4, s[1] + (r() - 0.5) * R * 1.4); g.stroke(); }
    }
    // 수정
    for (i = 0; i < 55; i++) {
        s = spot(64); if (!s) continue;
        var cnt = 2 + Math.floor(r() * 4);
        for (j = 0; j < cnt; j++) {
            x = s[0] + (r() - 0.5) * 60; y = s[1] + (r() - 0.5) * 50;
            var sz = 8 + r() * 16, rot = r() * TAU;
            g.save(); g.translate(x, y); g.rotate(rot);
            g.fillStyle = 'rgba(10,20,25,.35)'; g.fillRect(-sz * 0.6 + 4, -sz * 0.5 + 5, sz * 1.2, sz);
            g.fillStyle = '#2f9fc4'; g.beginPath(); g.moveTo(-sz * 0.7, 0); g.lineTo(-sz * 0.2, -sz * 0.6); g.lineTo(sz * 0.7, -sz * 0.3); g.lineTo(sz * 0.5, sz * 0.5); g.lineTo(-sz * 0.3, sz * 0.6); g.closePath(); g.fill();
            g.fillStyle = '#7fdcf2'; g.beginPath(); g.moveTo(-sz * 0.2, -sz * 0.6); g.lineTo(sz * 0.7, -sz * 0.3); g.lineTo(0, 0); g.closePath(); g.fill();
            g.restore();
        }
    }
    var vg = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.05);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
})();

var mapImg = new Image();
mapImg.onload = function () { mapImg.ok = true; };
if (MAP.image) mapImg.src = MAP.image;

/* ---------- 소리 ---------- */
var AC = null, lastSnd = {};
function snd(id, freq, dur, type, vol, slide) {
    if (!S.sound) return;
    var now = performance.now();
    if (lastSnd[id] && now - lastSnd[id] < 70) return;
    lastSnd[id] = now;
    try {
        if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
        var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * (slide || 0.5)), t + dur);
        g.gain.setValueAtTime(vol || 0.04, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(AC.destination);
        o.start(t); o.stop(t + dur);
    } catch (e) { /* 소리 미지원 환경 무시 */ }
}

// 기관총: 녹음된 효과음(assets/snd/mg.mp3)을 쏘는 동안 이어서 재생
var MG = { url: 'assets/snd/mg.mp3', buf: null, src: null, gain: null, last: -1e9, loading: false, loopA: 0.04, loopB: 1.2, vol: 0.4 };
function loadSfx() {
    if (MG.buf || MG.loading) return;
    try {
        if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
        MG.loading = true;
        fetch(MG.url).then(function (r) { return r.arrayBuffer(); })
            .then(function (ab) { AC.decodeAudioData(ab, function (b) { MG.buf = b; }, function () { MG.loading = false; }); })
            .catch(function () { MG.loading = false; });
        Object.keys(SHOT).forEach(function (k) {
            fetch(SHOT[k].url).then(function (r) { return r.arrayBuffer(); })
                .then(function (ab) { AC.decodeAudioData(ab, function (b) { SHOT[k].buf = b; }, function () {}); }).catch(function () {});
        });
    } catch (e) { /* 소리 미지원 환경 무시 */ }
}
// 한 발씩 재생하는 효과음 (gap = 다시 재생하기까지 최소 간격 ms)
var SHOT = { laser: { url: 'assets/snd/laser.mp3', buf: null, last: -1e9, gap: 800, vol: 0.3 } };
function shot(name) {
    var o = SHOT[name], now = performance.now();
    if (!o || !o.buf) return false;
    if (!S.sound || now - o.last < o.gap) return true;
    o.last = now;
    var g = AC.createGain(), src = AC.createBufferSource();
    g.gain.value = o.vol; g.connect(AC.destination); src.buffer = o.buf; src.connect(g); src.start();
    return true;
}
function mgSound() {
    if (MG.buf) MG.last = performance.now();
    else snd('mg', 520, 0.05, 'square', 0.02, 0.6);     // 파일을 못 읽었을 때의 대체음
}
function mgLoop() {
    if (!MG.buf) return;
    var on = S.state === 'play' && !S.paused && S.sound && performance.now() - MG.last < 260;
    if (on && !MG.src) {
        MG.gain = AC.createGain(); MG.gain.gain.value = MG.vol; MG.gain.connect(AC.destination);
        MG.src = AC.createBufferSource(); MG.src.buffer = MG.buf; MG.src.loop = true;
        MG.src.loopStart = MG.loopA; MG.src.loopEnd = Math.min(MG.loopB, MG.buf.duration);
        MG.src.connect(MG.gain); MG.src.start(0, MG.loopA);
    } else if (!on && MG.src) {
        var t = AC.currentTime;
        MG.gain.gain.setValueAtTime(MG.vol, t); MG.gain.gain.linearRampToValueAtTime(0.0001, t + 0.12);
        MG.src.stop(t + 0.14); MG.src = null;
    }
}

/* ---------- 상태 ---------- */
var S = { state: 'menu', sound: true, diff: 'normal' };
var tmp = { x: 0, y: 0, a: 0 };
function reset() {
    var d = CFG.difficulty[S.diff];
    S.money = d.money; S.lives = CFG.lives; S.wave = 0; S.score = 0; S.kills = 0;
    S.enemies = []; S.towers = []; S.shots = []; S.fx = []; S.parts = [];
    S.spawnQ = []; S.spawnT = 0; S.between = true; S.countdown = CFG.firstDelay;
    S.sel = null; S.build = -1; S.aim = -1; S.paused = false; S.speed = 1;
    S.freezeT = 0; S.flashT = 0; S.time = 0; S.mx = W / 2; S.my = H / 2; S.hover = '';
    S.abil = AB.map(function () { return 0.35; }); // 충전 비율 0~1
    S.state = 'play';
}

/* ---------- 공격(웨이브) ---------- */
function hpMul(w) { return (1 + CFG.hpLinear * (w - 1)) * Math.pow(CFG.hpExp, w - 1) * CFG.difficulty[S.diff].hp; }
function genWave(w) {
    var r = rng(1000 + w), q = [], i, j, t;
    function add(id, n) { for (var k = 0; k < n; k++) q.push(id); }
    add('inf', 7 + Math.floor(w * 1.1));
    if (w >= 3) add('jeep', 2 + Math.floor(w / 2));
    if (w >= 5) add('tank', 1 + Math.floor((w - 4) / 2));
    if (w >= 10) add('heavy', 1 + Math.floor((w - 9) / 3));
    for (i = q.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = q[i]; q[i] = q[j]; q[j] = t; }
    if (w % 10 === 0) add('boss', w / 10);
    else if (w % 5 === 0) add('heavy', 2);
    return q;
}
function startWave() {
    S.wave++; S.between = false;
    S.spawnQ = genWave(S.wave); S.spawnT = 0.4;
    snd('wave', 220, 0.5, 'sawtooth', 0.06, 2);
}
function spawn(id) {
    var d = EN[id], hp = d.hp * hpMul(S.wave);
    var e = { id: id, d: d, hp: hp, max: hp, s: 0, x: 0, y: 0, a: 0, slowT: 0, slowF: 1, burnT: 0, burn: 0, dead: false, curF: 1, off: (Math.random() - 0.5) * (id === 'inf' ? 40 : 14) };
    place(e); S.enemies.push(e);
}
function place(e) {
    posAt(e.s, tmp);
    e.a = tmp.a;
    e.x = tmp.x + Math.cos(tmp.a + Math.PI / 2) * e.off;
    e.y = tmp.y + Math.sin(tmp.a + Math.PI / 2) * e.off;
}

/* ---------- 피해 ---------- */
function hurt(e, dmg, bullet) {
    if (e.dead) return;
    if (bullet) dmg = Math.max(dmg * 0.3, dmg - e.d.armor);
    e.hp -= dmg;
    if (e.hp <= 0) {
        e.dead = true; S.money += e.d.reward; S.score += e.d.reward; S.kills++;
        boom(e.x, e.y, e.d.r * 1.6, false);
        snd('die', 140, 0.18, 'sawtooth', 0.04, 0.4);
    }
}
function boom(x, y, r, big) {
    S.fx.push({ k: 'ring', x: x, y: y, r: r, life: 0.35, max: 0.35, col: '255,190,90' });
    var n = big ? 14 : 6;
    for (var i = 0; i < n; i++) {
        var a = Math.random() * TAU, v = 20 + Math.random() * r * 1.4;
        part(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.35 + Math.random() * 0.4, 5 + Math.random() * r * 0.25, 'fire');
    }
    if (big) for (i = 0; i < 6; i++) part(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, 0, -12, 1.2, 14 + Math.random() * 14, 'smoke');
}
function part(x, y, vx, vy, life, r, k) {
    if (S.parts.length > 700) return;
    S.parts.push({ x: x, y: y, vx: vx, vy: vy, life: life, max: life, r: r, k: k });
}
function splash(x, y, dmg, rad, o) {
    for (var i = 0; i < S.enemies.length; i++) {
        var e = S.enemies[i]; if (e.dead) continue;
        var d = dist(x, y, e.x, e.y) - e.d.r;
        if (d <= rad) {
            if (o && o.slow) { e.slowT = Math.max(e.slowT, o.slowTime); e.slowF = Math.min(e.slowT > 0 ? e.slowF : 1, o.slow); }
            hurt(e, dmg * (1 - 0.5 * Math.max(0, d) / rad), false);
        }
    }
}

/* ---------- 포탑 ---------- */
function tRange(t) { return TW[t.type].range * (1 + CFG.upRange * (t.lvl - 1)); }
function tDmg(t) { return TW[t.type].dmg * Math.pow(CFG.upDmg, t.lvl - 1); }
function upCost(t) { return Math.round(TW[t.type].cost * CFG.upCost * t.lvl); }
function sellValue(t) { return Math.floor(t.spent * CFG.sellRate); }
function canPlace(x, y) {
    if (x < 130 - OX || x > W - 40 + OX || y < 100 - OY || y > H - 40 + OY) return false;
    if (y > 935 + OY && (x < 1000 - OX || x > 1440 + OX)) return false;
    if (roadDist(x, y) < ROADW + 36) return false;
    var i, b, c, sn, dx, dy;
    for (i = 0; i < (MAP.blockCircles || []).length; i++) { b = MAP.blockCircles[i]; if (dist(x, y, b[0], b[1]) < b[2] + 30) return false; }
    for (i = 0; i < (MAP.blockRects || []).length; i++) {
        b = MAP.blockRects[i]; c = Math.cos(-b[4] * Math.PI / 180); sn = Math.sin(-b[4] * Math.PI / 180);
        dx = (x - b[0]) * c - (y - b[1]) * sn; dy = (x - b[0]) * sn + (y - b[1]) * c;
        if (Math.abs(dx) < b[2] / 2 + 26 && Math.abs(dy) < b[3] / 2 + 26) return false;
    }
    for (i = 0; i < S.towers.length; i++) if (dist(x, y, S.towers[i].x, S.towers[i].y) < 82) return false;
    return true;
}
function findTarget(t, range, minR) {
    var best = null, bs = -1;
    for (var i = 0; i < S.enemies.length; i++) {
        var e = S.enemies[i]; if (e.dead) continue;
        var d = dist(t.x, t.y, e.x, e.y);
        if (d <= range + e.d.r && d >= minR && e.s > bs) { bs = e.s; best = e; }
    }
    return best;
}
function updTower(t, dt) {
    var D = TW[t.type], range = tRange(t), dmg = tDmg(t), i, e;
    t.cd -= dt; if (t.flash > 0) t.flash -= dt;
    var tg = findTarget(t, range, D.minRange || 0);
    t.beam = null; t.firing = false;
    if (!tg) { t.heat = 0; t.tg = null; return; }
    if (t.tg !== tg) { t.heat = 0; t.tg = tg; }
    // 포신은 지면이 아니라 포탑 머리 높이에 있으므로, 그 높이에서 적의 몸통을 향하도록 조준 (포신 방향과 탄 궤적이 일직선이 됨)
    var pvy = t.y - (spr(t.type) ? KZ * D.mz[1] * PPU : 0), tgy = hy(tg);
    var want = Math.atan2(tgy - pvy, tg.x - t.x), df = angDiff(want, t.ang);
    var turn = (D.kind === 'shell' || D.big ? 3 : 8) * dt;
    t.ang += clamp(df, -turn, turn);
    var aimed = Math.abs(angDiff(want, t.ang)) < 0.06;
    muzzle(t, mzp);
    var mx = mzp.x, my = mzp.y;

    switch (D.kind) {
    case 'bullet':
        if (aimed && t.cd <= 0) {
            t.cd = D.rate; t.flash = 0.05; hurt(tg, dmg, true);
            S.fx.push({ k: 'tracer', x: mx, y: my, x2: tg.x + (Math.random() - 0.5) * 6, y2: tgy + (Math.random() - 0.5) * 6, life: 0.06, max: 0.06 });
            mgSound();
        }
        break;
    case 'laser':
        if (aimed) {
            t.heat = Math.min(1, (t.heat || 0) + dt * 0.5);
            hurt(tg, dmg * (1 + t.heat) * dt, false);
            t.beam = tg;
            if (!shot('laser')) snd('laser', 900, 0.08, 'sine', 0.012, 1.05);
        }
        break;
    case 'tesla':
        if (t.cd <= 0) {
            t.cd = D.rate; t.flash = 0.12;
            var hit = [tg], cur = tg, d2 = dmg, px = mx, py = my;
            bolt(px, py, cur.x, hy(cur)); hurt(cur, d2, false);
            for (var c = 1; c < D.chain + t.lvl - 1; c++) {
                var nb = null, nd = 125;
                for (i = 0; i < S.enemies.length; i++) {
                    e = S.enemies[i]; if (e.dead || hit.indexOf(e) >= 0) continue;
                    var dd = dist(cur.x, cur.y, e.x, e.y);
                    if (dd < nd) { nd = dd; nb = e; }
                }
                if (!nb) break;
                d2 *= 0.7; bolt(cur.x, hy(cur), nb.x, hy(nb)); hurt(nb, d2, false);
                hit.push(nb); cur = nb;
            }
            snd('tesla', 1400, 0.12, 'sawtooth', 0.03, 0.2);
        }
        break;
    case 'flame':
        t.firing = true;
        for (i = 0; i < S.enemies.length; i++) {
            e = S.enemies[i]; if (e.dead) continue;
            var de = dist(t.x, t.y, e.x, e.y);
            if (de <= range + e.d.r && Math.abs(angDiff(Math.atan2(hy(e) - pvy, e.x - t.x), want)) < 0.42) {
                hurt(e, dmg * dt, false);
                e.burnT = 2; e.burn = D.burn * Math.pow(CFG.upDmg, t.lvl - 1);
            }
        }
        for (i = 0; i < 2; i++) {
            var fa = want + (Math.random() - 0.5) * 0.5, fv = range * 1.9;
            part(mx, my, Math.cos(fa) * fv, Math.sin(fa) * fv, 0.5, 7, 'flame');
        }
        snd('flame', 90, 0.12, 'sawtooth', 0.02, 0.8);
        break;
    case 'frost':
    case 'rocket':
        if (aimed && t.cd <= 0) {
            t.cd = D.rate; t.flash = 0.08;
            S.shots.push({ k: D.kind, x: mx, y: my, tx: tg.x, ty: tgy, gy: tg.y - tgy, tg: tg, sp: D.pspeed, dmg: dmg, D: D, a: t.ang, big: !!D.big, smoke: 0 });
            if (D.kind === 'rocket') snd(D.big ? 'msl' : 'rkt', D.big ? 160 : 300, 0.3, 'sawtooth', 0.04, 0.3);
            else snd('frost', 1100, 0.1, 'sine', 0.03, 0.5);
        }
        break;
    case 'shell':
        if (aimed && t.cd <= 0) {
            t.cd = D.rate; t.flash = 0.12;
            var tt = dist(t.x, t.y, tg.x, tg.y) / D.pspeed;
            posAt(Math.min(LEN, tg.s + tg.d.speed * tg.curF * tt), tmp);
            S.shots.push({ k: 'shell', x: mx, y: my, tx: tmp.x, ty: tmp.y, tg: null, sp: D.pspeed, dmg: dmg, D: D, a: t.ang, big: true, smoke: 0 });
            for (i = 0; i < 4; i++) part(mx, my, Math.cos(want) * 60 + (Math.random() - 0.5) * 60, Math.sin(want) * 60 + (Math.random() - 0.5) * 60, 0.6, 10, 'smoke');
            snd('cannon', 110, 0.35, 'square', 0.06, 0.3);
        }
        break;
    }
}
function bolt(x1, y1, x2, y2) {
    var pts = [[x1, y1]], n = Math.max(2, Math.floor(dist(x1, y1, x2, y2) / 22));
    for (var i = 1; i < n; i++) pts.push([x1 + (x2 - x1) * i / n + (Math.random() - 0.5) * 22, y1 + (y2 - y1) * i / n + (Math.random() - 0.5) * 22]);
    pts.push([x2, y2]);
    S.fx.push({ k: 'bolt', pts: pts, life: 0.14, max: 0.14 });
}

/* ---------- 특수 무기 ---------- */
function useAbility(i, x, y) {
    var a = AB[i], scale = 1 + 0.18 * Math.max(0, S.wave - 1), k;
    if (S.abil[i] < 1) return;
    if (a.id === 'air') {
        for (k = 0; k < 7; k++) {
            S.shots.push({ k: 'bomb', x: x + (Math.random() - 0.5) * a.radius * 1.3, y: y + (Math.random() - 0.5) * a.radius * 1.3, delay: 0.25 + k * 0.12, dmg: a.dmg * scale / 3, rad: a.radius * 0.7 });
        }
    } else if (a.id === 'freeze') {
        S.freezeT = a.time; S.flashT = 0.3; S.flashCol = '150,220,255';
        snd('frz', 1500, 0.6, 'sine', 0.05, 0.3);
    } else if (a.id === 'repair') {
        S.lives = Math.min(CFG.lives, S.lives + a.heal);
        snd('rep', 500, 0.4, 'triangle', 0.06, 2);
    } else if (a.id === 'nuke') {
        S.flashT = 0.9; S.flashCol = '255,250,220';
        for (k = 0; k < S.enemies.length; k++) { hurt(S.enemies[k], a.dmg * scale, false); }
        snd('nuke', 80, 1.2, 'sawtooth', 0.09, 0.4);
    }
    S.abil[i] = 0; S.aim = -1;
}

/* ---------- 갱신 ---------- */
function update(dt) {
    var i, e, s;
    S.time += dt;
    for (i = 0; i < AB.length; i++) if (S.abil[i] < 1) S.abil[i] = Math.min(1, S.abil[i] + dt / AB[i].cd);
    if (S.freezeT > 0) S.freezeT -= dt;

    if (S.between) {
        S.countdown -= dt;
        if (S.countdown <= 0) startWave();
    } else if (S.spawnQ.length) {
        S.spawnT -= dt;
        while (S.spawnQ.length && S.spawnT <= 0) {
            var id = S.spawnQ.shift();
            spawn(id);
            S.spawnT += EN[id].gap * Math.max(0.5, 1 - S.wave * 0.012);
        }
    }

    for (i = 0; i < S.enemies.length; i++) {
        e = S.enemies[i]; if (e.dead) continue;
        var f = 1;
        if (e.slowT > 0) { e.slowT -= dt; f = e.slowF; if (e.slowT <= 0) e.slowF = 1; }
        if (S.freezeT > 0) f = Math.min(f, 0.15);
        if (e.id === 'boss') f = Math.max(f, 0.6);
        e.curF = f;
        if (e.burnT > 0) { e.burnT -= dt; hurt(e, e.burn * dt, false); if (e.dead) continue; }
        e.s += e.d.speed * f * dt;
        if (e.s >= LEN) {
            e.dead = true; S.lives -= e.d.leak;
            S.flashT = 0.25; S.flashCol = '255,60,40';
            snd('leak', 200, 0.4, 'square', 0.07, 0.3);
            if (S.lives <= 0) { S.lives = 0; return endGame(false); }
            continue;
        }
        place(e);
    }
    for (i = 0; i < S.towers.length; i++) updTower(S.towers[i], dt);

    for (i = 0; i < S.shots.length; i++) {
        s = S.shots[i];
        if (s.k === 'bomb') {
            s.delay -= dt;
            if (s.delay <= 0) { s.done = true; splash(s.x, s.y, s.dmg, s.rad); boom(s.x, s.y, s.rad, true); snd('bomb', 90, 0.4, 'sawtooth', 0.07, 0.3); }
            continue;
        }
        if (s.tg) { if (s.tg.dead) s.tg = null; else { s.tx = s.tg.x; s.ty = hy(s.tg); s.gy = s.tg.y - s.ty; } }
        var dx = s.tx - s.x, dy = s.ty - s.y, d = Math.sqrt(dx * dx + dy * dy), mv = s.sp * dt;
        if (d <= mv + 2) {
            s.done = true;
            if (s.k === 'frost') {
                splash(s.tx, s.ty + (s.gy || 0), s.dmg, s.D.splash, { slow: s.D.slow, slowTime: s.D.slowTime });
                S.fx.push({ k: 'ring', x: s.tx, y: s.ty, r: s.D.splash, life: 0.3, max: 0.3, col: '140,220,255' });
            } else {
                splash(s.tx, s.ty + (s.gy || 0), s.dmg, s.D.splash);
                boom(s.tx, s.ty, s.D.splash, s.big);
                snd('boom', s.big ? 70 : 120, s.big ? 0.4 : 0.2, 'sawtooth', s.big ? 0.06 : 0.035, 0.4);
            }
            continue;
        }
        s.a = Math.atan2(dy, dx);
        s.x += dx / d * mv; s.y += dy / d * mv;
        if (s.k === 'rocket') {
            s.smoke -= dt;
            if (s.smoke <= 0) { s.smoke = s.big ? 0.02 : 0.04; part(s.x, s.y, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, s.big ? 1.1 : 0.6, s.big ? 9 : 5, 'smoke'); }
        }
    }
    S.shots = S.shots.filter(function (o) { return !o.done; });
    S.enemies = S.enemies.filter(function (o) { return !o.dead; });

    for (i = 0; i < S.parts.length; i++) {
        var p = S.parts[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.k !== 'smoke') { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; }
    }
    S.parts = S.parts.filter(function (o) { return o.life > 0; });
    for (i = 0; i < S.fx.length; i++) S.fx[i].life -= dt;
    S.fx = S.fx.filter(function (o) { return o.life > 0; });
    if (S.flashT > 0) S.flashT -= dt;
    if (S.sel && S.towers.indexOf(S.sel) < 0) S.sel = null;

    if (!S.between && !S.spawnQ.length && !S.enemies.length) {
        S.money += 20 + S.wave * 5;
        if (S.wave >= CFG.maxWave) return endGame(true);
        S.between = true; S.countdown = CFG.waveGap;
    }
}

/* ---------- 그리기: 포탑 ---------- */
function drawTurret(g, type, ang, lvl, flash, heat) {
    var k = TW[type].id;
    g.save(); g.rotate(ang);
    g.lineJoin = 'round';
    function box(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); }
    if (k === 'mg') {
        box(4, -8, 30, 5, '#2b2b2b'); box(4, 3, 30, 5, '#2b2b2b');
        box(-14, -12, 24, 24, '#5d6048'); box(-8, -7, 12, 14, '#3c3e30');
        if (flash > 0) { g.fillStyle = '#ffe89a'; g.beginPath(); g.arc(38, -5, 6, 0, TAU); g.arc(38, 6, 6, 0, TAU); g.fill(); }
    } else if (k === 'frost') {
        box(6, -7, 24, 14, '#bfe6f5'); box(26, -9, 6, 18, '#e9f8ff');
        g.fillStyle = '#6fb6d6'; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#e9f8ff'; g.beginPath(); g.arc(-3, -3, 6, 0, TAU); g.fill();
    } else if (k === 'laser') {
        box(0, -4, 36, 8, '#8c8f93'); box(30, -6, 8, 12, '#c9343a');
        box(-14, -11, 20, 22, '#494c52');
        g.fillStyle = heat > 0 ? '#ff6a5a' : '#7a1d22'; g.beginPath(); g.arc(-4, 0, 5, 0, TAU); g.fill();
    } else if (k === 'rocket') {
        box(-16, -17, 34, 34, '#4b4e42');
        for (var i = 0; i < 4; i++) { box(-6, -15 + i * 8, 26, 6, '#d7d7d2'); box(14, -15 + i * 8, 7, 6, '#c8312f'); }
    } else if (k === 'tesla') {
        g.rotate(-ang);
        for (var r = 18; r > 4; r -= 6) { g.strokeStyle = flash > 0 ? '#e6f4ff' : '#5fa8e6'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
        g.fillStyle = flash > 0 ? '#ffffff' : '#bfe0ff'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
    } else if (k === 'flame') {
        box(4, -5, 28, 10, '#3a3a3a'); box(28, -7, 8, 14, '#e07a1f');
        g.fillStyle = '#b5482a'; g.beginPath(); g.arc(-6, -8, 9, 0, TAU); g.arc(-6, 8, 9, 0, TAU); g.fill(); g.stroke();
        box(-8, -6, 14, 12, '#5a5a50');
    } else if (k === 'cannon') {
        box(6, -7, 40, 14, '#33352c'); box(40, -9, 9, 18, '#1f201b');
        box(-20, -18, 34, 36, '#5c5f47'); box(-14, -12, 18, 24, '#42442f');
    } else if (k === 'missile') {
        box(-22, -22, 44, 44, '#3f4138');
        for (var j = 0; j < 4; j++) { box(-16, -19 + j * 10, 34, 8, '#e6e6e0'); box(-2, -19 + j * 10, 6, 8, '#e08a1f'); box(14, -19 + j * 10, 6, 8, '#555'); }
    }
    g.restore();
}
function drawTower(t) {
    var D = TW[t.type], big = D.kind === 'shell' || D.big, o = spr(t.type), i;
    ctx.save(); ctx.translate(t.x, t.y);
    if (o) {
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(8, 8, 52, 40, 0, 0, TAU); ctx.fill();
        if (S.sel === t) { ctx.strokeStyle = '#7fe36a'; ctx.lineWidth = 3; ctx.setLineDash([9, 6]); ctx.lineDashOffset = -S.time * 12; ctx.beginPath(); ctx.ellipse(0, 0, 56, 46, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
        var kick = t.flash > 0 && D.kind !== 'laser' ? (big ? 5 : 2.5) : 0;   // 발사 반동
        ctx.translate(-Math.cos(t.ang) * kick, -Math.sin(t.ang) * kick * KY);
        var fk = frameOf(t.ang), tc = tinted(t, fk);
        if (tc) ctx.drawImage(tc, -SH.draw / 2, -SH.draw / 2 - KZ * SH.zt * PPU, SH.draw, SH.draw);
        else drawSprite(ctx, t.type, fk);
        ctx.translate(Math.cos(t.ang) * kick, Math.sin(t.ang) * kick * KY);
    } else {
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(4, 6, 37, 0, TAU); ctx.fill();
        var gr = ctx.createRadialGradient(-8, -8, 4, 0, 0, 36);
        gr.addColorStop(0, '#4d4d47'); gr.addColorStop(1, '#1c1c19');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 35, 0, TAU); ctx.fill();
        ctx.strokeStyle = big ? '#c9c7b4' : '#57c44a'; ctx.lineWidth = 2.5;
        ctx.setLineDash([9, 6]); ctx.lineDashOffset = -S.time * 12;
        ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        drawTurret(ctx, t.type, t.ang, t.lvl, t.flash, t.heat);
    }
    for (i = 0; i < t.lvl; i++) {
        ctx.fillStyle = LVC[t.lvl] ? 'rgb(' + LVC[t.lvl].join(',') + ')' : '#d8d8d0'; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(-12 + i * 12, o ? 50 : 30, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    muzzle(t, mzp);
    if (o && t.flash > 0 && D.kind !== 'laser') {
        var fc = D.kind === 'tesla' ? '200,160,255' : (D.kind === 'frost' ? '160,230,255' : '255,220,130');
        var fg = ctx.createRadialGradient(mzp.x, mzp.y, 0, mzp.x, mzp.y, 22);
        fg.addColorStop(0, 'rgba(' + fc + ',.95)'); fg.addColorStop(1, 'rgba(' + fc + ',0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(mzp.x, mzp.y, 22, 0, TAU); ctx.fill();
    }
    if (t.beam && !t.beam.dead) {
        var bc = o ? '90,255,60' : '255,60,60';
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(' + bc + ',.35)'; ctx.lineWidth = 7 + t.heat * 5; ctx.beginPath(); ctx.moveTo(mzp.x, mzp.y); ctx.lineTo(t.beam.x, hy(t.beam)); ctx.stroke();
        ctx.strokeStyle = o ? '#e6ffd8' : '#ffd0c8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mzp.x, mzp.y); ctx.lineTo(t.beam.x, hy(t.beam)); ctx.stroke();
    }
}

/* ---------- 그리기: 적 ---------- */
function drawEnemyVec(e) {
    var r = e.d.r;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.a);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(3, 4, r * 1.1, r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 1.5;
    function box(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); }
    if (e.id === 'inf') {
        ctx.fillStyle = '#39452a'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 8, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#7d6a4a'; ctx.beginPath(); ctx.arc(1, 0, 4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#222'; ctx.fillRect(2, 4, 9, 2);
    } else if (e.id === 'jeep') {
        box(-14, -9, 28, 18, '#8a7d4c'); box(0, -7, 6, 14, '#2f3a40'); box(-12, -7, 9, 14, '#6d6239');
    } else if (e.id === 'tank') {
        box(-20, -15, 40, 7, '#2c2d24'); box(-20, 8, 40, 7, '#2c2d24');
        box(-17, -10, 34, 20, '#56603a'); box(4, -2.5, 24, 5, '#33382a');
        ctx.fillStyle = '#434c2d'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (e.id === 'heavy') {
        box(-27, -20, 54, 9, '#26272a'); box(-27, 11, 54, 9, '#26272a');
        box(-23, -14, 46, 28, '#6a6d70'); box(6, -3.5, 32, 7, '#33363a');
        ctx.fillStyle = '#4c4f54'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill(); ctx.stroke();
    } else {
        box(-38, -28, 76, 12, '#1d1a1a'); box(-38, 16, 76, 12, '#1d1a1a');
        box(-33, -20, 66, 40, '#6b2c28'); box(8, -10, 42, 6, '#2a2020'); box(8, 4, 42, 6, '#2a2020');
        ctx.fillStyle = '#8f3a33'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
    }
    ctx.restore();
}
function drawEnemy(e) {
    var r = e.d.r, q = e.d.spr, o = ESPR[e.id], top = r + 13;
    if (q && o && o.ok) {
        var k = dirFrame(e.a, q.n), sx, sy, ppu = q.draw / q.ortho;
        if (q.walk) { sx = k; sy = Math.floor(e.s / 9) % q.walk; } else { sx = k % q.cols; sy = Math.floor(k / q.cols); }
        ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.beginPath(); ctx.ellipse(e.x + 4, e.y + 4, q.draw * (q.walk ? 0.18 : 0.27), q.draw * (q.walk ? 0.12 : 0.2), 0, 0, TAU); ctx.fill();
        ctx.drawImage(o.img, sx * q.size, sy * q.size, q.size, q.size, e.x - q.draw / 2, e.y - q.draw / 2 - KZ * q.zt * ppu, q.draw, q.draw);
        top = q.draw * (q.walk ? 0.62 : 0.42);
    } else drawEnemyVec(e);
    if (e.slowT > 0 || S.freezeT > 0) { ctx.fillStyle = 'rgba(140,215,255,.4)'; ctx.beginPath(); ctx.arc(e.x, e.y, r + 3, 0, TAU); ctx.fill(); }
    if (e.burnT > 0 && Math.random() < 0.3) part(e.x + (Math.random() - 0.5) * r, e.y + (Math.random() - 0.5) * r, 0, -20, 0.35, 5, 'fire');
    if (e.hp < e.max) {
        var w = Math.max(22, r * 2);
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(e.x - w / 2 - 1, e.y - top, w + 2, 6);
        var pc = e.hp / e.max;
        ctx.fillStyle = pc > 0.5 ? '#6fd24a' : (pc > 0.25 ? '#e8c53a' : '#e2483a');
        ctx.fillRect(e.x - w / 2, e.y - top + 1, w * pc, 4);
    }
}

/* ---------- UI 배치 ---------- */
function wBtn(i) { return { x: 73 + i * 119 - OX, y: 1020 + OY, r: 48 }; }      // 왼쪽 아래 고정
function aBtn(i) { return { x: 8 - OX, y: 100 + i * 112 - OY, w: 94, h: 94 }; }  // 왼쪽 위 고정
function cBtn(i) { return { x: 1484 + i * 108 + OX, y: 972 + OY, w: 96, h: 96 }; } // 오른쪽 아래 고정
function popup(t) {
    var y = t.y > 860 + OY ? t.y - 170 : t.y + 62, x = clamp(t.x - 165, 120 - OX, W - 345 + OX);
    return { up: { x: x, y: y, w: 190, h: 46 }, sell: { x: x + 198, y: y, w: 132, h: 46 } };
}
function inRect(b, x, y) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
function text(s, x, y, size, col, align, bold) {
    ctx.font = (bold === false ? '' : 'bold ') + size + 'px ' + FONT;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineJoin = 'round';
    ctx.strokeText(s, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y);
}
function plate(x, y, w, h, on) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, on ? '#6b6a3a' : '#55554c'); g.addColorStop(1, on ? '#3d3c1c' : '#2a2a25');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = on ? '#e8d86a' : '#8d8b7a'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
}
function abilityIcon(id, cx, cy) {
    ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = 4; ctx.lineCap = 'round';
    if (id === 'air') {
        ctx.fillStyle = '#c9c9c0'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(7, 0); ctx.lineTo(28, 10); ctx.lineTo(7, 10); ctx.lineTo(4, 24); ctx.lineTo(-4, 24); ctx.lineTo(-7, 10); ctx.lineTo(-28, 10); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
    } else if (id === 'freeze') {
        ctx.strokeStyle = '#a8e4ff';
        for (var i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.stroke(); }
    } else if (id === 'repair') {
        ctx.fillStyle = '#6fd24a'; ctx.fillRect(-8, -24, 16, 48); ctx.fillRect(-24, -8, 48, 16);
    } else {
        ctx.fillStyle = '#f2c81e'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
        ctx.fillStyle = '#222';
        for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 22, j * TAU / 3 - 0.5, j * TAU / 3 + 0.5); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = '#f2c81e'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
    }
    ctx.restore();
}

function drawUI() {
    var i, b;
    // 상단 정보 (위쪽 가운데 고정)
    ctx.save(); ctx.translate(0, -OY);
    ctx.fillStyle = 'rgba(30,30,26,.82)'; ctx.fillRect(548, 0, 824, 72);
    ctx.strokeStyle = '#8d8b7a'; ctx.lineWidth = 3; ctx.strokeRect(548, -4, 824, 76);
    text('$' + Math.floor(S.money), 700, 38, 40, '#f4f1d0');
    text('공격 ' + S.wave + ' / ' + CFG.maxWave, 950, 38, 40, '#f4f1d0');
    text('체력 ' + S.lives, 1220, 38, 40, S.lives <= 8 ? '#ff7a66' : '#f4f1d0');
    if (S.between) {
        var bonus = Math.floor(S.countdown) * 2;
        text('다음 공격까지 ' + Math.ceil(S.countdown) + '초  ·  호출 버튼으로 바로 시작 (+$' + bonus + ')', 960, 104, 26, '#ffe89a');
    }

    ctx.restore();
    // 특수 무기
    ctx.fillStyle = 'rgba(30,30,26,.82)'; ctx.fillRect(-OX, -OY, 204, 72);
    text('특수 무기', 102 - OX, 38 - OY, 28, '#d8d5bd');
    for (i = 0; i < AB.length; i++) {
        b = aBtn(i); var pc = S.abil[i];
        plate(b.x, b.y, b.w, b.h, S.aim === i);
        abilityIcon(AB[i].id, b.x + b.w / 2, b.y + b.h / 2 - 6);
        if (pc < 1) {
            ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, (b.h - 6) * (1 - pc));
            text(Math.floor(pc * 100) + '%', b.x + b.w / 2, b.y + b.h / 2, 30, '#fff');
        } else {
            text('준비', b.x + b.w / 2, b.y + b.h - 16, 20, '#b6f08a');
        }
    }

    // 무기 버튼
    ctx.fillStyle = 'rgba(30,30,26,.88)'; ctx.fillRect(-OX, 962 + OY, 975, 118);
    ctx.strokeStyle = '#8d8b7a'; ctx.lineWidth = 3; ctx.strokeRect(-4 - OX, 962 + OY, 979, 122);
    for (i = 0; i < TW.length; i++) {
        b = wBtn(i); var ok = S.money >= TW[i].cost;
        ctx.fillStyle = S.build === i ? '#e8d86a' : '#b9b7a4'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
        var g = ctx.createRadialGradient(b.x - 10, b.y - 10, 5, b.x, b.y, b.r);
        g.addColorStop(0, '#5a5a52'); g.addColorStop(1, '#1e1e1b');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 6, 0, TAU); ctx.fill();
        if (spr(i)) { ctx.save(); ctx.translate(b.x, b.y + 6); ctx.scale(0.66, 0.66); drawSprite(ctx, i, 4); ctx.restore(); }
        else { ctx.save(); ctx.translate(b.x, b.y - 4); ctx.scale(0.8, 0.8); drawTurret(ctx, i, -Math.PI / 2, 1, 0, 0); ctx.restore(); }
        if (!ok) { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 6, 0, TAU); ctx.fill(); }
        text(String(TW[i].cost), b.x, b.y + 22, 30, ok ? '#fff' : '#9a968a');
        text(String(i + 1), b.x - 38, b.y - 40, 16, '#b9b7a4');
    }

    // 조작 버튼
    var labels = ['호출', S.paused ? '계속' : '정지', 'x' + S.speed, S.sound ? '소리' : '무음'];
    for (i = 0; i < 4; i++) {
        b = cBtn(i);
        plate(b.x, b.y, b.w, b.h, (i === 1 && S.paused) || (i === 2 && S.speed > 1));
        var cx = b.x + b.w / 2, cy = b.y + b.h / 2 - 10;
        ctx.fillStyle = '#d8d5bd'; ctx.strokeStyle = '#d8d5bd'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        if (i === 0) { for (var k = 1; k <= 3; k++) { ctx.globalAlpha = S.between ? 1 : 0.3; ctx.beginPath(); ctx.arc(cx, cy + 16, k * 10, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); } ctx.globalAlpha = 1; }
        else if (i === 1) { if (S.paused) { ctx.beginPath(); ctx.moveTo(cx - 12, cy - 18); ctx.lineTo(cx + 16, cy); ctx.lineTo(cx - 12, cy + 18); ctx.fill(); } else { ctx.fillRect(cx - 16, cy - 18, 11, 36); ctx.fillRect(cx + 5, cy - 18, 11, 36); } }
        else if (i === 2) { ctx.beginPath(); ctx.moveTo(cx - 22, cy - 18); ctx.lineTo(cx, cy); ctx.lineTo(cx - 22, cy + 18); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.lineTo(cx + 22, cy); ctx.lineTo(cx, cy + 18); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(cx - 20, cy - 7); ctx.lineTo(cx - 8, cy - 7); ctx.lineTo(cx + 6, cy - 18); ctx.lineTo(cx + 6, cy + 18); ctx.lineTo(cx - 8, cy + 7); ctx.lineTo(cx - 20, cy + 7); ctx.fill(); if (S.sound) { ctx.beginPath(); ctx.arc(cx + 6, cy, 14, -0.8, 0.8); ctx.stroke(); } }
        text(labels[i], cx, b.y + b.h - 16, 20, '#f4f1d0');
    }

    // 선택한 포탑
    if (S.sel) {
        var t = S.sel, p = popup(t), max = t.lvl >= CFG.maxLevel, can = !max && S.money >= upCost(t);
        text(TW[t.type].name + ' Lv.' + t.lvl, t.x, t.y - (spr(t.type) ? 96 : 56), 24, '#fff');
        plate(p.up.x, p.up.y, p.up.w, p.up.h, can);
        text(max ? '최고 레벨' : '업그레이드 $' + upCost(t), p.up.x + p.up.w / 2, p.up.y + 24, 22, can ? '#fff' : '#9a968a');
        plate(p.sell.x, p.sell.y, p.sell.w, p.sell.h, false);
        text('판매 $' + sellValue(t), p.sell.x + p.sell.w / 2, p.sell.y + 24, 22, '#ffd0a0');
    }
    if (S.hover) text(S.hover, clamp(S.mx, 260, W - 260), S.my < 500 ? S.my + 60 : 930 + OY, 24, '#ffe89a');
    if (S.paused) { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-OX, -OY, VW, VH); text('일시정지', W / 2, H / 2, 80, '#fff'); }
}

/* ---------- 그리기: 전체 ---------- */
function draw() {
    var i, p, f;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#14160f'; ctx.fillRect(0, 0, VW, VH);
    ctx.translate(OX, OY);
    if (mapImg.ok) ctx.drawImage(mapImg, EXT[0], EXT[1], EXT[2] - EXT[0], EXT[3] - EXT[1]);
    else ctx.drawImage(bg, 0, 0, W, H);
    if (S.state === 'menu') return;

    if (S.sel) ring(S.sel.x, S.sel.y, tRange(S.sel), '120,220,120');
    var el = S.enemies.slice().sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < el.length; i++) drawEnemy(el[i]);
    var tl = S.towers.slice().sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < tl.length; i++) drawTower(tl[i]);

    for (i = 0; i < S.shots.length; i++) {
        var s = S.shots[i];
        if (s.k === 'bomb') { ctx.strokeStyle = 'rgba(255,80,60,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, TAU); ctx.stroke(); continue; }
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
        if (s.k === 'frost') { ctx.fillStyle = '#d9f5ff'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(140,220,255,.5)'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill(); }
        else if (s.k === 'shell') { ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, TAU); ctx.fill(); }
        else { var L = s.big ? 22 : 13, T = s.big ? 7 : 4; ctx.fillStyle = '#e8e8e2'; ctx.fillRect(-L / 2, -T / 2, L, T); ctx.fillStyle = '#c8312f'; ctx.fillRect(L / 2 - 4, -T / 2, 5, T); ctx.fillStyle = '#ffb030'; ctx.beginPath(); ctx.arc(-L / 2 - 3, 0, T * 0.8, 0, TAU); ctx.fill(); }
        ctx.restore();
    }
    for (i = 0; i < S.parts.length; i++) {
        p = S.parts[i]; f = p.life / p.max;
        if (p.k === 'smoke') { ctx.fillStyle = 'rgba(205,205,200,' + (0.45 * f) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.8 - f), 0, TAU); ctx.fill(); }
        else if (p.k === 'flame') { ctx.fillStyle = 'rgba(255,' + Math.floor(90 + 150 * f) + ',40,' + (0.55 * f) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (2.6 - 1.6 * f), 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = 'rgba(255,' + Math.floor(120 + 120 * f) + ',50,' + f + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * f, 0, TAU); ctx.fill(); }
    }
    for (i = 0; i < S.fx.length; i++) {
        var x = S.fx[i]; f = x.life / x.max;
        if (x.k === 'tracer') { ctx.strokeStyle = 'rgba(255,235,150,' + f + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x.x, x.y); ctx.lineTo(x.x2, x.y2); ctx.stroke(); }
        else if (x.k === 'ring') { ctx.strokeStyle = 'rgba(' + x.col + ',' + f + ')'; ctx.lineWidth = 5 * f + 1; ctx.beginPath(); ctx.arc(x.x, x.y, x.r * (1 - f * 0.7), 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(' + x.col + ',' + (0.25 * f) + ')'; ctx.fill(); }
        else if (x.k === 'bolt') {
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(120,190,255,' + (0.5 * f) + ')'; ctx.lineWidth = 8; ctx.beginPath();
            for (var k = 0; k < x.pts.length; k++) ctx.lineTo(x.pts[k][0], x.pts[k][1]);
            ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,' + f + ')'; ctx.lineWidth = 2.5; ctx.stroke();
        }
    }

    // 설치 미리보기 / 공습 조준
    if (S.build >= 0 && S.my < 962 + OY) {
        var ok = canPlace(S.mx, S.my) && S.money >= TW[S.build].cost;
        ring(S.mx, S.my, TW[S.build].range, ok ? '120,220,120' : '240,80,70');
        ctx.globalAlpha = 0.7; ctx.save(); ctx.translate(S.mx, S.my);
        if (spr(S.build)) {
            ctx.fillStyle = ok ? 'rgba(0,0,0,.4)' : 'rgba(200,40,30,.6)'; ctx.beginPath(); ctx.ellipse(0, 0, 52, 42, 0, 0, TAU); ctx.fill();
            drawSprite(ctx, S.build, 4);
        } else {
            ctx.fillStyle = ok ? '#1c1c19' : '#5a1a16'; ctx.beginPath(); ctx.arc(0, 0, 35, 0, TAU); ctx.fill();
            drawTurret(ctx, S.build, -Math.PI / 2, 1, 0, 0);
        }
        ctx.restore(); ctx.globalAlpha = 1;
    }
    if (S.aim >= 0) ring(S.mx, S.my, AB[S.aim].radius, '255,120,80');

    drawUI();
    if (S.flashT > 0) { ctx.fillStyle = 'rgba(' + (S.flashCol || '255,255,255') + ',' + Math.min(0.7, S.flashT) + ')'; ctx.fillRect(-OX, -OY, VW, VH); }
}
function ring(x, y, r, col) {
    ctx.fillStyle = 'rgba(' + col + ',.12)'; ctx.strokeStyle = 'rgba(' + col + ',.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
}

/* ---------- 입력 ---------- */
function toGame(ev) {
    var r = cv.getBoundingClientRect();
    S.mx = (ev.clientX - r.left) * VW / r.width - OX; S.my = (ev.clientY - r.top) * VH / r.height - OY;
}
function hoverInfo() {
    var i, b; S.hover = '';
    for (i = 0; i < TW.length; i++) { b = wBtn(i); if (dist(S.mx, S.my, b.x, b.y) < b.r) { S.hover = TW[i].name + ' $' + TW[i].cost + ' — ' + TW[i].desc; return; } }
    for (i = 0; i < AB.length; i++) { if (inRect(aBtn(i), S.mx, S.my)) { S.hover = AB[i].name + (S.abil[i] >= 1 ? ' (사용 가능)' : ' (충전 중)'); return; } }
}
function callWave() {
    if (!S.between) return;
    S.money += Math.floor(S.countdown) * 2; S.countdown = 0;
}
function tryUpgrade(t) {
    if (t.lvl >= CFG.maxLevel) return;
    var c = upCost(t);
    if (S.money < c) return;
    S.money -= c; t.spent += c; t.lvl++;
    snd('up', 600, 0.25, 'triangle', 0.06, 2);
}
function click(x, y) {
    var i, b, t;
    for (i = 0; i < 4; i++) {
        if (inRect(cBtn(i), x, y)) {
            if (i === 0) callWave();
            else if (i === 1) S.paused = !S.paused;
            else if (i === 2) S.speed = S.speed % 3 + 1;
            else S.sound = !S.sound;
            return;
        }
    }
    if (S.paused) return;
    for (i = 0; i < TW.length; i++) {
        b = wBtn(i);
        if (dist(x, y, b.x, b.y) < b.r) { S.build = S.build === i ? -1 : i; S.sel = null; S.aim = -1; return; }
    }
    for (i = 0; i < AB.length; i++) {
        if (inRect(aBtn(i), x, y)) {
            if (S.abil[i] < 1) return;
            S.build = -1; S.sel = null;
            if (AB[i].id === 'air') S.aim = S.aim === i ? -1 : i;
            else useAbility(i, 0, 0);
            return;
        }
    }
    if (S.sel) {
        var p = popup(S.sel);
        if (inRect(p.up, x, y)) { tryUpgrade(S.sel); return; }
        if (inRect(p.sell, x, y)) {
            S.money += sellValue(S.sel); S.towers.splice(S.towers.indexOf(S.sel), 1); S.sel = null;
            snd('sell', 400, 0.2, 'triangle', 0.05, 0.5); return;
        }
    }
    if (S.aim >= 0) { useAbility(S.aim, x, y); return; }
    if (S.build >= 0) {
        var D = TW[S.build];
        if (S.money >= D.cost && canPlace(x, y)) {
            S.money -= D.cost;
            S.towers.push({ type: S.build, x: x, y: y, lvl: 1, ang: -Math.PI / 2, cd: 0, flash: 0, heat: 0, spent: D.cost, tg: null, beam: null });
            snd('build', 300, 0.15, 'triangle', 0.06, 1.6);
            if (S.money < D.cost) S.build = -1;
        }
        return;
    }
    S.sel = null;
    for (i = 0; i < S.towers.length; i++) { t = S.towers[i]; if (dist(x, y, t.x, t.y - 10) < 50) { S.sel = t; break; } }
}
cv.addEventListener('pointermove', function (ev) { if (S.state !== 'play') return; toGame(ev); hoverInfo(); });
cv.addEventListener('pointerdown', function (ev) {
    if (S.state !== 'play') return;
    ev.preventDefault(); toGame(ev);
    if (ev.button === 2) { S.build = -1; S.aim = -1; S.sel = null; return; }
    click(S.mx, S.my);
});
cv.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
window.addEventListener('keydown', function (ev) {
    if (S.state !== 'play' || ev.target.tagName === 'INPUT') return;
    var k = ev.key;
    if (k >= '1' && k <= '8') { var n = +k - 1; if (n < TW.length) { S.build = S.build === n ? -1 : n; S.sel = null; S.aim = -1; } }
    else if (k === 'Escape') { S.build = -1; S.aim = -1; S.sel = null; }
    else if (k === ' ') { ev.preventDefault(); S.paused = !S.paused; }
    else if (k === 'f' || k === 'F') S.speed = S.speed % 3 + 1;
    else if ((k === 'u' || k === 'U') && S.sel) tryUpgrade(S.sel);
    else if (k === 'n' || k === 'N') callWave();
});

/* ---------- 메뉴 / 순위 ---------- */
var $ = function (id) { return document.getElementById(id); };
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function showRank(el, top) {
    if (!top || !top.length) { el.innerHTML = '<li class="empty">아직 등록된 점수가 없습니다.</li>'; return; }
    el.innerHTML = top.map(function (r) {
        var d = CFG.difficulty[r.diff] ? CFG.difficulty[r.diff].label : '';
        return '<li>' + esc(r.name) + '<span class="mt">' + esc(d) + ' · 공격 ' + (+r.wave) + '</span><span class="sc">' + (+r.score).toLocaleString() + '</span></li>';
    }).join('');
}
function loadRank(el) {
    fetch('api.php', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
        .then(function (j) { showRank(el, j.top); })
        .catch(function () { el.innerHTML = '<li class="empty">순위를 불러오지 못했습니다.</li>'; });
}
function endGame(win) {
    var d = CFG.difficulty[S.diff];
    S.final = Math.round((S.score + S.wave * 50 + S.lives * 100 + (win ? 3000 : 0)) * d.score);
    S.finalWave = win ? CFG.maxWave : Math.max(0, S.wave - 1);
    S.state = 'over';
    $('overTitle').textContent = win ? '방어 성공!' : '기지 함락';
    $('overInfo').textContent = d.label + ' · 공격 ' + S.finalWave + ' / ' + CFG.maxWave + ' 방어 · 격파 ' + S.kills + ' · 점수 ' + S.final.toLocaleString();
    $('saveBox').style.display = 'flex'; $('saveMsg').textContent = '';
    $('over').classList.remove('hidden');
    loadRank($('rankOver'));
}
$('diffBtns').addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    S.diff = b.getAttribute('data-diff');
    Array.prototype.forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); });
});
$('startBtn').addEventListener('click', function () { $('menu').classList.add('hidden'); loadSfx(); reset(); });
$('retryBtn').addEventListener('click', function () { $('over').classList.add('hidden'); $('menu').classList.remove('hidden'); S.state = 'menu'; loadRank($('rankMenu')); });
$('saveBtn').addEventListener('click', function () {
    var btn = this; btn.disabled = true;
    fetch('api.php', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: $('nameInput').value, score: S.final, wave: S.finalWave, diff: S.diff, token: CFG.token })
    }).then(function (r) { return r.json(); }).then(function (j) {
        btn.disabled = false;
        if (j.ok) { $('saveBox').style.display = 'none'; $('saveMsg').textContent = '등록되었습니다.'; showRank($('rankOver'), j.top); }
        else $('saveMsg').textContent = j.error || '등록에 실패했습니다.';
    }).catch(function () { btn.disabled = false; $('saveMsg').textContent = '서버에 연결하지 못했습니다.'; });
});

/* ---------- 루프 ---------- */
function fit() {
    var ww = window.innerWidth, wh = window.innerHeight, s = Math.min(ww / W, wh / H);
    VW = Math.min(Math.round(ww / s), EXT[2] - EXT[0]); VH = Math.min(Math.round(wh / s), EXT[3] - EXT[1]);
    OX = (VW - W) / 2; OY = (VH - H) / 2;
    if (cv.width !== VW || cv.height !== VH) { cv.width = VW; cv.height = VH; }
    cv.style.width = Math.ceil(VW * s) + 'px'; cv.style.height = Math.ceil(VH * s) + 'px';
}
window.addEventListener('resize', fit); fit();
var last = 0;
function frame(ts) {
    var dt = Math.min(0.033, (ts - last) / 1000 || 0); last = ts;
    if (S.state === 'play' && !S.paused) {
        for (var i = 0; i < S.speed && S.state === 'play'; i++) update(dt);
    }
    mgLoop();
    draw();
    requestAnimationFrame(frame);
}
loadRank($('rankMenu'));
requestAnimationFrame(frame);

// 디버그/테스트용
window.TD = { S: S, update: update, click: click, canPlace: canPlace };
})();
