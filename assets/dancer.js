(() => {
    const button = document.querySelector('.dancer');
    const canvas = button.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const portrait = new Image();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const PI = Math.PI;
    const scale = canvas.width / 128;
    ctx.scale(scale, scale);

    // 用截图里常见的符号排出衣料。每种配色只排版一次。
    function typePattern(paper, inks) {
        const tile = document.createElement('canvas');
        tile.width = 30 * scale;
        tile.height = 24 * scale;
        const pen = tile.getContext('2d');
        pen.scale(scale, scale);
        pen.font = 'bold 4.5px monospace';
        const symbols = '8@X8S%8:8t';
        for (let row = 0; row < 6; row++) {
            for (let col = 0; col < 12; col++) {
                const x = col * 2.5, y = row * 4;
                const i = col * 7 + row * 13 + col * row;
                pen.fillStyle = paper[i % paper.length];
                pen.fillRect(x, y, 2.6, 4.1);
                pen.fillStyle = inks[(i + row) % inks.length];
                pen.fillText(symbols[i % symbols.length], x, y + 3.7, 2.6);
            }
        }
        const pattern = ctx.createPattern(tile, 'repeat');
        pattern.setTransform(new DOMMatrix().scale(1 / scale));
        return pattern;
    }

    const shirt = typePattern(['#f9ccf8', '#e8a4ee', '#edd4fb', '#cb89e6'], ['#782094', '#cc04ae', '#7431ac', '#ff41cf', '#a514a3']);
    const sleeve = typePattern(['#e18cdc', '#c786eb', '#f7a6e8'], ['#7d119b', '#d009bc', '#423596']);
    const jeans = typePattern(['#505995', '#39356f', '#483b80'], ['#1b194f', '#b3b5ff', '#a39bec', '#8b97e6']);
    const hand = typePattern(['#fffbe0', '#ffefbb'], ['#a14b18', '#dc8c1d', '#af6932']);
    const shoe = typePattern(['#27264b'], ['#a091c4', '#13132d', '#6a74a0']);

    function line(points, width, ink) {
        ctx.beginPath();
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.lineWidth = width;
        ctx.strokeStyle = ink;
        ctx.stroke();
    }

    // 头部以衣领为轴，按原截图的字符行裁定轮廓，保留原字形和色块。
    function head(x, y, tilt) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.scale(.125, .125);
        ctx.translate(-405, -666);
        ctx.beginPath();
        const edges = [[309,501],[232,579],[232,597],[213,597],[194,616],
            [194,616],[194,616],[194,635],[194,635],[174,635],[194,635],
            [194,616],[213,616],[213,616],[213,597],[232,579],[251,560],[309,540]];
        edges.forEach(([left, right], i) => ctx.rect(left, 90 + 32 * i, right - left, 32));
        ctx.clip();
        ctx.drawImage(portrait, 0, 0);
        ctx.restore();
    }

    // 已知肩和手（或髋和脚）的位置，用两段等长骨骼求出关节，支撑脚不滑动。
    function joint([x, y], [u, v], length, bend) {
        const dx = u - x, dy = v - y;
        const d = Math.hypot(dx, dy) || 1;
        const offset = bend * Math.sqrt(Math.max(0, length * length - d * d)) / d;
        return [(x + u) / 2 - dy * offset, (y + v) / 2 + dx * offset];
    }

    function leg(side, hip, footX, lift) {
        const start = [hip[0] + side * 8, hip[1] - 1];
        const foot = [64 + footX, 159 - lift];
        const knee = joint(start, foot, 23, -side);
        line([start, knee, foot], 12, jeans);
        ctx.save();
        ctx.translate(...foot);
        ctx.rotate(-side * lift * .026);
        line([[-side * 3, 5], [side * 9, 5]], 7, '#b8a6db');
        line([[-side * 2, 2], [side * 8, 2]], 9, shoe);
        ctx.restore();
    }

    function arm(side, neck, offsetX, offsetY) {
        const shoulder = [neck[0] + side * 13, neck[1] + 7];
        const wrist = [neck[0] + offsetX, neck[1] + offsetY];
        const elbow = joint(shoulder, wrist, 21, -side);
        line([shoulder, elbow, wrist], 10.5, sleeve);
        const a = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]);
        ctx.save();
        ctx.translate(...wrist);
        ctx.rotate(a);
        line([[-2, -3.5], [-2, 3.5]], 3, '#fff4fd');
        line([[2, 0], [4, 0]], 9, hand);
        if (offsetY < 0) line([[5, -1], [11, -1]], 3.6, hand);
        ctx.restore();
    }

    // 每拍记录重心、两脚横坐标及抬起高度、两只手相对领口的坐标。
    // 第一段交替并步，第二段斜指踢腿，第三段挥手，最后收步回到起始姿势。
    const poses = [
        [-7, -19, 19, 0, 0, -43, -15, 22, 26],
        [-8, -19,  1, 0, 0, -36,  16, 32, 14],
        [ 7, -19, 19, 0, 0, -22,  26, 43,-15],
        [ 8,  -1, 19, 0, 0, -32,  14, 36, 16],
        [-5, -19, 19, 0, 0, -42, -18, 20, 27],
        [ 6, -32, 19,18, 0, -20,  28, 39,-23],
        [ 5, -19, 19, 0, 0, -20,  27, 42,-18],
        [-6, -19, 32, 0,18, -39, -23, 20, 28],
        [-6, -19, 19, 0, 0, -41,  -8, 42, -8],
        [ 0, -19, 19, 0, 0, -38, -24, 38,-24],
        [ 6, -19, 19, 0, 0, -42,  -8, 41, -8],
        [ 0, -19, 19, 0, 0, -39, -23, 39,-23],
        [-7, -19, 19, 0, 0, -38,  13, 42,  2],
        [-8, -19,  4, 0,16, -40, -20, 21, 25],
        [ 7, -19, 19, 0, 0, -42,   2, 38, 13],
        [ 8,  -4, 19,16, 0, -21,  25, 40,-20]
    ];

    function dance(time) {
        const beat = time / 480 % poses.length;
        const i = Math.floor(beat), phase = beat - i;
        const a = poses[i], b = poses[(i + 1) % poses.length];
        const mix = .5 - .5 * Math.cos(PI * phase);
        const [shift, lx, rx, ly, ry, ax, ay, bx, by] = a.map((v, j) => v + (b[j] - v) * mix);
        const bounce = Math.cos(2 * PI * phase);
        const swing = Math.sin(PI * beat / 2);
        const hip = [64 + shift, 119 + 2.6 * bounce];
        const neck = [64 + shift * .65 + 3.6 * swing, hip[1] - 36 + .8 * bounce];
        const step = 7 * Math.sin(PI * phase);
        ctx.clearRect(0, 0, 128, 176);
        const ground = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        ground.addColorStop(0, '#32386a38');
        ground.addColorStop(1, '#32386a00');
        ctx.save();
        ctx.translate(64 + shift / 3, 166);
        ctx.scale(45, 6);
        ctx.fillStyle = ground;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();

        leg(-1, hip, lx, ly + (a[1] === b[1] ? 0 : step));
        leg(1, hip, rx, ry + (a[2] === b[2] ? 0 : step));
        arm(-1, neck, ax, ay);
        arm(1, neck, bx, by);
        const [x, y] = neck;
        const [u, v] = hip;
        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 3);
        ctx.lineTo(x + 10, y - 3);
        ctx.lineTo(x + 18, y + 7);
        ctx.lineTo(u + 15, v + 2);
        ctx.lineTo(u - 15, v + 2);
        ctx.lineTo(x - 18, y + 7);
        ctx.closePath();
        ctx.fill();
        line([[x - 7, y], [x, y + 7], [x + 7, y]], 3, '#ffeaff');
        line([[x, y + 7], [u + swing * 6, v - 6]], 4.5, jeans);
        head(x, y + 1, .13 * swing - .015 * shift + .04 * Math.sin(PI * 2 * beat));
    }

    let playing = !reduced.matches;
    let visible = false;
    let elapsed = 0, previous = 0, frame = 0;

    function render(now) {
        if (now - previous >= 1000 / 30) {
            elapsed += Math.min(now - previous, 80);
            previous = now;
            dance(elapsed);
        }
        frame = requestAnimationFrame(render);
    }

    function sync() {
        cancelAnimationFrame(frame);
        button.title = playing ? '暂停字符舞蹈' : '播放字符舞蹈';
        button.setAttribute('aria-label', button.title);
        if (!portrait.naturalWidth) return;
        dance(elapsed);
        if (playing && visible && !document.hidden) {
            previous = performance.now();
            frame = requestAnimationFrame(render);
        }
    }

    button.addEventListener('click', () => { playing = !playing; sync(); });
    reduced.addEventListener('change', () => { playing = !reduced.matches; sync(); });
    document.addEventListener('visibilitychange', sync);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
    portrait.onload = sync;
    portrait.src = 'assets/ascii-portrait.png';
})();
