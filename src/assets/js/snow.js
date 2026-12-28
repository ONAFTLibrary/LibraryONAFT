/*
 * Сніг на сайті НТБ ОНТУ.
 *
 * Вмикається сам у зимові місяці (грудень, січень, лютий) за годинником
 * відвідувача. Поза сезоном файл завантажується, нічого не малює і виходить.
 *
 * Керування вручну, стан запам'ятовується у браузері:
 *   ?snow=on    - увімкнути будь-якої пори року
 *   ?snow=off   - вимкнути назовсім
 *   ?snow=auto  - повернути автоматичний режим (за сезоном)
 * З консолі: NtbSnow.on(), NtbSnow.off(), NtbSnow.auto()
 *
 * Чому саме так зроблено, щоб не навантажувати комп'ютер відвідувача:
 *   - одне полотно canvas на всю сторінку замість сотень елементів;
 *   - сніжинка малюється готовою картинкою, а не колом щоразу;
 *   - щільність рахується від площі екрана, на телефонах і слабких
 *     процесорах сніжинок менше, а частота кадрів обмежена;
 *   - анімація зупиняється, коли вкладку згортають або ховають;
 *   - рух рахується від часу між кадрами, тому не прискорюється
 *     на швидких екранах і не сповільнюється на повільних;
 *   - якщо в системі увімкнено «зменшити рух», снігу не буде зовсім.
 */
(function () {
    'use strict';

    var WINTER = [11, 0, 1];          // місяці: грудень, січень, лютий
    var DENSITY = 28;                 // сніжинок на мільйон пікселів площі
    var MIN_FLAKES = 14;
    var MAX_FLAKES = 85;
    var MAX_DPR = 1.5;                // межа щільності пікселів, вище сенсу немає
    var KEY = 'ntb-snow';

    var root = document.documentElement;
    var canvas = null, ctx = null, sprite = null;
    var flakes = [], W = 0, H = 0, dpr = 1;
    var rafId = 0, last = 0, started = 0, running = false;
    var frameMs = 0;                  // 0 - без обмеження частоти кадрів

    // --- режим ---------------------------------------------------------------

    function stored() {
        try { return localStorage.getItem(KEY); } catch (e) { return null; }
    }

    function remember(value) {
        try {
            if (value === 'auto') { localStorage.removeItem(KEY); }
            else { localStorage.setItem(KEY, value); }
        } catch (e) { /* приватний режим - просто не запам'ятовуємо */ }
    }

    function isWinter() {
        return WINTER.indexOf(new Date().getMonth()) !== -1;
    }

    function wantsLessMotion() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function shouldRun() {
        var mode = stored() || 'auto';
        if (mode === 'off') { return false; }
        if (wantsLessMotion()) { return false; }
        if (mode === 'on') { return true; }
        return isWinter();
    }

    // --- полотно -------------------------------------------------------------

    function makeSprite(radius) {
        var size = Math.ceil(radius * 2 * dpr) + 2;
        var c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        var g = c.getContext('2d');
        var mid = size / 2;
        var grad = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.4, 'rgba(255,255,255,0.9)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        return c;
    }

    function weakDevice() {
        var cores = navigator.hardwareConcurrency || 4;
        var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        return cores <= 4 || coarse;
    }

    function targetCount() {
        var n = Math.round((W * H) / 1000000 * DENSITY);
        if (weakDevice()) { n = Math.round(n * 0.6); }
        return Math.max(MIN_FLAKES, Math.min(MAX_FLAKES, n));
    }

    function spawn(f, anywhere) {
        f.r = 1.2 + Math.random() * 2.4;
        f.x = Math.random() * W;
        f.y = anywhere ? Math.random() * H : -f.r * 2 - Math.random() * 60;
        f.vy = (16 + Math.random() * 26) * (0.65 + f.r / 3.2);   // більші падають швидше
        f.amp = 5 + Math.random() * 16;                          // розмах гойдання, пікселів за секунду
        f.sw = 0.35 + Math.random() * 0.85;                      // швидкість гойдання
        f.ph = Math.random() * Math.PI * 2;
        f.a = 0.35 + Math.random() * 0.5;                        // прозорість
        return f;
    }

    function resize() {
        W = window.innerWidth || root.clientWidth;
        H = window.innerHeight || root.clientHeight;
        dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sprite = makeSprite(4);

        var want = targetCount();
        while (flakes.length > want) { flakes.pop(); }
        while (flakes.length < want) { flakes.push(spawn({}, true)); }
    }

    function build() {
        canvas = document.createElement('canvas');
        canvas.id = 'ntb-snow';
        canvas.setAttribute('aria-hidden', 'true');
        var s = canvas.style;
        s.position = 'fixed';
        s.left = '0';
        s.top = '0';
        s.pointerEvents = 'none';   // кліки проходять крізь сніг
        s.zIndex = '9998';
        s.opacity = '0';
        s.transition = 'opacity 1.5s ease';
        ctx = canvas.getContext('2d');
        document.body.appendChild(canvas);
        frameMs = weakDevice() ? (1000 / 30) : 0;
        resize();
    }

    // --- рух -----------------------------------------------------------------

    function frame(now) {
        rafId = window.requestAnimationFrame(frame);
        if (!last) { last = now; return; }

        var ms = now - last;
        if (frameMs && ms < frameMs) { return; }   // пропускаємо кадр на слабкому пристрої
        last = now;

        var dt = ms / 1000;
        if (dt > 0.1) { dt = 0.1; }                // після повернення у вкладку не стрибаємо

        // Вітер повільно змінюється, через нього сніг іде навскіс, а не рівно вниз.
        var t = now - started;
        var wind = Math.sin(t * 0.00012) * 17 + Math.sin(t * 0.00043) * 6;

        ctx.clearRect(0, 0, W, H);

        for (var i = 0; i < flakes.length; i++) {
            var f = flakes[i];
            f.ph += f.sw * dt;
            f.y += f.vy * dt;
            f.x += (wind * (0.55 + f.r / 5) + Math.sin(f.ph) * f.amp) * dt;

            if (f.y - f.r > H) { spawn(f, false); }
            else if (f.x < -12) { f.x += W + 24; }
            else if (f.x > W + 12) { f.x -= W + 24; }

            ctx.globalAlpha = f.a;
            ctx.drawImage(sprite, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
        }
        ctx.globalAlpha = 1;
    }

    function start() {
        if (running || !canvas) { return; }
        running = true;
        last = 0;
        if (!started) { started = (window.performance && performance.now()) || 0; }
        rafId = window.requestAnimationFrame(frame);
        canvas.style.opacity = '1';
    }

    function stop() {
        running = false;
        if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    }

    function destroy() {
        stop();
        if (canvas && canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
        canvas = null;
        ctx = null;
        flakes = [];
    }

    // --- запуск --------------------------------------------------------------

    var resizeTimer = 0;

    function init() {
        if (canvas || !shouldRun()) { return; }
        if (!window.requestAnimationFrame || !document.body) { return; }
        build();
        start();

        window.addEventListener('resize', function () {
            if (!canvas) { return; }
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(resize, 250);
        }, { passive: true });

        document.addEventListener('visibilitychange', function () {
            if (!canvas) { return; }
            if (document.hidden) { stop(); } else { start(); }
        });
    }

    // Запит в адресі змінює режим і запам'ятовується.
    var q = (location.search.match(/[?&]snow=(on|off|auto)\b/i) || [])[1];
    if (q) { remember(q.toLowerCase()); }

    window.NtbSnow = {
        on: function () { remember('on'); init(); start(); },
        off: function () { remember('off'); destroy(); },
        auto: function () { remember('auto'); if (shouldRun()) { init(); start(); } else { destroy(); } },
        running: function () { return running; },
        count: function () { return flakes.length; }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
}());
