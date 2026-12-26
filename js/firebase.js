
        import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
        import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
        import { getFirestore, doc, collection, query, where, getDoc, setDoc, deleteDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

        const firebaseConfig = {
            apiKey: 'AIzaSyAjlyRbkkA5XnZLbQLKxyJU1M-QU8Y5-W8',
            authDomain: 'salao-da-lu-6a70e.firebaseapp.com',
            projectId: 'salao-da-lu-6a70e',
            storageBucket: 'salao-da-lu-6a70e.firebasestorage.app',
            messagingSenderId: '1048894022384',
            appId: '1:1048894022384:web:491adeef78cb9c3e7b1835',
            measurementId: 'G-BWQL9Q05DT'
        };
        const ADMIN_EMAILS = Array.isArray(window.BELLA_ADMIN_EMAILS) && window.BELLA_ADMIN_EMAILS.length
            ? window.BELLA_ADMIN_EMAILS
            : ['salaodaluguaiba@gmail.com', 'loukco.2@gmail.com'];
        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getFirestore(app);
        const provider = new GoogleAuthProvider();
        const CLOUD_COLLECTION = 'salao_da_lu_v1';
        const STATE_KEYS = ['stock', 'clients', 'professionals', 'services', 'paymentMethods', 'appointments', 'transactions'];
        let unsubscribeListeners = [];

        function clearCloudListeners() {
            unsubscribeListeners.forEach((unsub) => {
                if (typeof unsub === 'function') unsub();
            });
            unsubscribeListeners = [];
        }

        function setCloudSyncStatus(status, label) {
            const configs = {
                synced: { wrap: 'bg-emerald-50 border-emerald-200 text-emerald-700', dot: 'bg-emerald-500', text: label || 'Sincronizado' },
                saving: { wrap: 'bg-amber-50 border-amber-200 text-amber-800', dot: 'bg-amber-500 animate-pulse', text: label || 'Salvando...' },
                error: { wrap: 'bg-rose-50 border-rose-200 text-rose-700', dot: 'bg-rose-500', text: label || 'Erro ao salvar' },
                offline: { wrap: 'bg-slate-50 border-slate-200 text-slate-600', dot: 'bg-slate-400', text: label || 'Offline' }
            };
            const cfg = configs[status] || configs.offline;
            ['cloud-sync-badge', 'cloud-sync-badge-mobile'].forEach((id) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.className = `flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-semibold ${cfg.wrap}`;
                el.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${cfg.dot}"></span><span>${cfg.text}</span>`;
            });
        }

        async function isEmailAuthorized(email) {
            const normalized = (email || '').trim().toLowerCase();
            if (!normalized) return { ok: false, role: null };
            if (ADMIN_EMAILS.includes(normalized)) return { ok: true, role: 'admin' };
            try {
                const snap = await getDoc(doc(db, 'usuarios_autorizados', normalized));
                if (snap.exists()) return { ok: true, role: (snap.data()?.role || 'staff').toLowerCase() };
            } catch (err) {
                console.error('Erro ao verificar autorização:', err);
            }
            return { ok: false, role: null };
        }

        window.signInWithGoogle = async function () {
            try {
                await signInWithPopup(auth, provider);
            } catch (err) {
                console.error(err);
                if (err?.code === 'auth/unauthorized-domain') {
                    showLoginError(`Domínio não autorizado (${window.location.hostname}). Adicione em Firebase Authentication → Domínios autorizados.`);
                } else if (err?.code !== 'auth/popup-closed-by-user') {
                    showLoginError(`Falha no login (${err?.code || 'erro'}).`);
                }
            }
        };

        let base = {};
        let carregadas = new Set();
        const itemRef = (key, id) => doc(db, CLOUD_COLLECTION, key, 'itens', String(id));

        window.syncStateToCloud = async function (nextState, changedKeys = null) {
            if (!auth.currentUser?.email || !nextState || carregadas.size < STATE_KEYS.length) return;
            const isAdmin = window.currentSession?.role === 'admin';
            const writes = [];
            (changedKeys || STATE_KEYS).forEach((key) => {
                if (!isAdmin && (key === 'paymentMethods' || key === 'professionals')) return;
                const antes = base[key] || new Map();
                const agora = new Set();
                (nextState[key] || []).forEach((item) => {
                    const id = String(item.id);
                    agora.add(id);
                    const json = JSON.stringify(item);
                    if (antes.get(id) !== json) { antes.set(id, json); writes.push(setDoc(itemRef(key, id), JSON.parse(json))); }
                });
                [...antes.keys()].filter((id) => !agora.has(id)).forEach((id) => { antes.delete(id); writes.push(deleteDoc(itemRef(key, id))); });
                base[key] = antes;
            });
            if (!writes.length) return;
            setCloudSyncStatus('saving', 'Salvando...');
            try {
                await Promise.all(writes);
                setCloudSyncStatus('synced', 'Sincronizado');
            } catch (err) {
                console.error('Erro ao gravar no Firestore:', err);
                setCloudSyncStatus('error', 'Erro ao salvar');
                showToast('Não foi possível salvar na nuvem. Recarregue a página.', 'error');
            }
        };

        window.syncAuthorizedUser = async function (email, role = 'staff') {
            const normalized = (email || '').trim().toLowerCase();
            const safeRole = ['admin', 'staff'].includes((role || '').toLowerCase()) ? role.toLowerCase() : 'staff';
            if (!normalized || !auth.currentUser?.uid) return;
            try {
                await setDoc(doc(db, 'usuarios_autorizados', normalized), {
                    email: normalized,
                    role: safeRole,
                    updatedAt: Date.now(),
                    updatedBy: (auth.currentUser.email || '').toLowerCase()
                });
            } catch (err) {
                console.error('Erro ao sincronizar usuário autorizado:', err);
            }
        };

        window.logout = async function () {
            try {
                clearCloudListeners();
                await signOut(auth);
                localStorage.removeItem(STORAGE_KEY);
                state = createSeedState();
                currentSession = { email: '', role: 'staff' };
                window.currentSession = currentSession;
                document.getElementById('login-error')?.classList.add('hidden');
                document.getElementById('login-screen')?.classList.remove('hidden');
            } catch (err) {
                console.error('Erro ao sair:', err);
                showToast('Não foi possível encerrar a sessão.', 'error');
            }
        };

        window.removeAuthorizedUser = async function (email) {
            const normalized = (email || '').trim().toLowerCase();
            if (!normalized || !auth.currentUser?.uid) return;
            try {
                await deleteDoc(doc(db, 'usuarios_autorizados', normalized));
            } catch (err) {
                console.error('Erro ao remover usuário autorizado:', err);
            }
        };

        onAuthStateChanged(auth, async (user) => {
            clearCloudListeners();
            const statusEl = document.getElementById('app-status-text');
            if (!user?.email) {
                if (statusEl) statusEl.textContent = 'Pronto para entrar.';
                document.getElementById('login-screen')?.classList.remove('hidden');
                return;
            }
            const email = user.email.toLowerCase();
            const authCheck = await isEmailAuthorized(email);
            if (!authCheck.ok) {
                await signOut(auth);
                showLoginError(`A conta ${email} não está autorizada.`);
                return;
            }
            currentSession = { email, role: authCheck.role };
            window.currentSession = currentSession;
            document.getElementById('user-display-name').textContent = email;
            document.getElementById('user-display-role').textContent = authCheck.role;
            base = {};
            carregadas = new Set();
            if (statusEl) statusEl.textContent = 'Carregando dados...';
            const falha = (err) => {
                console.error('Erro no Firestore:', err);
                setCloudSyncStatus('error', 'Erro ao sincronizar');
                showLoginError('Não foi possível carregar os dados. Verifique a internet e as regras do Firestore.');
            };
            // Derruba a sessão assim que o acesso é removido
            if (!ADMIN_EMAILS.includes(email)) {
                unsubscribeListeners.push(onSnapshot(doc(db, 'usuarios_autorizados', email), (snap) => {
                    if (!snap.exists() && !snap.metadata.fromCache) window.logout();
                }, falha));
            }
            const restrita = window.currentSession?.role !== 'admin' && !ADMIN_EMAILS.includes(email);
            const hoje = new Date();
            const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
            const corte = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, '0')}-01`;
            // funcionárias: mês atual e anterior, mais tudo o que está em aberto
            const consultas = (key) => {
                const ref = collection(db, CLOUD_COLLECTION, key, 'itens');
                if (restrita && key === 'appointments') return [query(ref, where('datetime', '>=', corte)), query(ref, where('status', 'in', ['Agendado', 'Ficha', 'Fixa'])), query(ref, where('paidDate', '>=', corte))];
                if (restrita && key === 'transactions') return [query(ref, where('createdAt', '>=', inicio.getTime()))];
                return [ref];
            };
            STATE_KEYS.forEach((key) => {
                const partes = consultas(key).map(() => null);
                consultas(key).forEach((consulta, n) => unsubscribeListeners.push(onSnapshot(consulta, { includeMetadataChanges: true }, (snap) => {
                    // só libera o app depois que os dados chegam do servidor
                    if (!partes[n] && snap.metadata.fromCache) return;
                    partes[n] = snap.docs;
                    if (partes.some((x) => !x)) return;
                    const primeira = !carregadas.has(key);
                    const unicos = new Map(partes.flat().map((d) => [d.id, d]));
                    let items = [...unicos.values()].map((d) => limpar(d.data()));
                    base[key] = new Map(items.map((i) => [String(i.id), JSON.stringify(i)]));
                    items.sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0) || String(x.name || x.datetime || '').localeCompare(String(y.name || y.datetime || '')));
                    if (primeira && !items.length && ['professionals', 'services', 'paymentMethods'].includes(key)) items = createSeedState()[key];
                    state = { ...state, [key]: items };
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
                    carregadas.add(key);
                    if (carregadas.size < STATE_KEYS.length) return;
                    document.getElementById('login-screen')?.classList.add('hidden');
                    setCloudSyncStatus(snap.metadata.fromCache ? 'offline' : 'synced');
                    if (primeira) { window.syncStateToCloud(state, ['professionals', 'services', 'paymentMethods']); switchTab(sessionStorage.getItem('salao_aba') || 'dashboard'); }
                    renderAll();
                }, falha)));
            });
        });
    