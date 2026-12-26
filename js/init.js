        window.BELLA_ADMIN_EMAILS = ADMIN_EMAILS;
        window.currentSession = currentSession;
        window.showLoginError = showLoginError;

        document.addEventListener('click', (e) => {
            const menu = document.getElementById('mobile-more-menu');
            const btn = document.getElementById('mobile-more-btn');
            if (!menu || menu.classList.contains('hidden')) return;
            if (!menu.contains(e.target) && (!btn || !btn.contains(e.target))) {
                menu.classList.add('hidden');
            }
        });

        window.renderAll = renderAll;
        window.addEventListener('DOMContentLoaded', () => {
            loadState();
            renderAll();
        });
