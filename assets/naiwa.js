(() => {
    const eyes = [...document.querySelectorAll('.naiwa-eye')].map(eye => ({
        eye, pupil: eye.querySelector('.naiwa-gaze')
    }));
    let pointer = null;
    let frame = 0;

    function look() {
        frame = 0;
        for (const { eye, pupil } of eyes) {
            // 将鼠标换算到各自眼球的坐标，兼顾头部倾斜和远近眼大小差异。
            const matrix = eye.getScreenCTM();
            if (!matrix) continue;
            const { x, y } = pointer
                ? pointer.matrixTransform(matrix.inverse())
                : { x: 65, y: -50 };
            // 眼白半径 94、虹膜外半径 57.5，最大位移 35，近距离时平滑回中。
            const factor = 35 / Math.hypot(x, y, 135);
            pupil.style.transform = `translate(${x * factor}px, ${y * factor}px)`;
        }
    }

    function scheduleLook() {
        if (!frame) frame = requestAnimationFrame(look);
    }

    function follow(event) {
        if (!event.isPrimary) return;
        pointer = new DOMPoint(event.clientX, event.clientY);
        scheduleLook();
    }

    function relax() {
        pointer = null;
        scheduleLook();
    }

    window.addEventListener('pointermove', follow, { passive: true });
    window.addEventListener('pointerdown', follow, { passive: true });
    document.documentElement.addEventListener('pointerleave', relax);
    window.addEventListener('blur', relax);
    window.addEventListener('resize', scheduleLook);
    window.addEventListener('scroll', scheduleLook, { passive: true });
    scheduleLook();
})();
