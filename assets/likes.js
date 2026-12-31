(() => {
    const button = document.getElementById('site-like');
    const label = button.querySelector('.like-label');
    const count = button.querySelector('.like-count');

    // 全站共用一个计数器，本地预览的点赞单独存放。
    const site = 'rayburstray.github.io';
    const key = location.hostname === site ? 'homepage-likes' : 'homepage-likes-preview';
    const storageKey = 'liked:' + key;

    // 只记录本浏览器成功点赞时服务返回的数字，供其他标签页同步。
    function previousLike() {
        try {
            const value = Number(localStorage.getItem(storageKey));
            if (Number.isSafeInteger(value) && value > 0) return value;
        } catch { /* 禁用本地存储时，仅在当前页面防止重复点赞。 */ }
        return null;
    }

    let total = null;
    let liked = false;
    let sending = false;
    let error = '';
    let loading = false;

    function syncLike() {
        const saved = previousLike();
        if (saved === null) return;
        liked = true;
        total = Math.max(total ?? 0, saved);
        error = '';
    }

    function render() {
        let text = liked ? '已赞' : '点赞';
        let action = liked ? '已为主页点赞' : '给主页点赞';
        if (sending) {
            text = '提交中';
            action = '正在点赞';
        } else if (error === 'get') {
            text = '重试';
            action = '未能获取点赞数，点击重试';
        } else if (error === 'hit') {
            text = '重试点赞';
            action = '未能确认点赞，点击重试';
        }
        label.textContent = text;
        count.textContent = total === null ? '—' : total.toLocaleString('zh-CN');
        button.classList.toggle('is-liked', liked);
        button.setAttribute('aria-busy', String(sending));
        button.setAttribute('aria-disabled', String(sending || (liked && error !== 'get')));
        const status = total === null ? '' : '，累计 ' + count.textContent + ' 个赞';
        button.title = action + status;
        button.setAttribute('aria-label', button.title);
    }

    async function request(action) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
            const response = await fetch(`https://abacus.jasoncameron.dev/${action}/${site}/${key}`, {
                cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
                signal: controller.signal
            });
            const data = await response.json();
            // 第一次点赞时服务才会创建计数器。
            if (action === 'get' && response.status === 404 && data.error === 'Key not found') return 0;
            if (!response.ok || !Number.isSafeInteger(data.value) || data.value < (action === 'hit' ? 1 : 0)) {
                throw new Error('Invalid like count');
            }
            return data.value;
        } finally {
            clearTimeout(timer);
        }
    }

    async function refresh() {
        if (sending || loading) return;
        loading = true;
        syncLike();
        if (error === 'get') error = '';
        render();
        try {
            // 读请求可能比后发的点赞请求更晚返回。
            const value = await request('get');
            total = Math.max(total ?? 0, value);
        } catch {
            if (total === null && !sending && !error) error = 'get';
        }
        loading = false;
        render();
    }

    async function like() {
        // 等其他标签页完成提交后再检查一次。
        syncLike();
        if (liked) return;
        total = await request('hit');
        liked = true;
        try { localStorage.setItem(storageKey, String(total)); }
        catch { /* 仍然显示本次成功的点赞。 */ }
        button.classList.add('celebrate');
    }

    button.addEventListener('click', async () => {
        if (sending) return;
        if (error === 'get') return refresh();
        if (liked) return;
        sending = true;
        error = '';
        render();
        try {
            if (navigator.locks) await navigator.locks.request(storageKey, like);
            else await like();
        } catch {
            if (!liked) error = 'hit';
        } finally {
            sending = false;
            render();
        }
    });

    window.addEventListener('storage', event => {
        if (event.key === storageKey) {
            syncLike();
            render();
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) refresh();
    });
    button.hidden = false;
    refresh();
})();
