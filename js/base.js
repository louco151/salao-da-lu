        function isCurrentUserAdmin() {
            return currentSession.role === 'admin' || ADMIN_EMAILS.includes((currentSession.email || '').toLowerCase());
        }

        function getEasterDate(year) {
            const a = year % 19;
            const b = Math.floor(year / 100);
            const c = year % 100;
            const d = Math.floor(b / 4);
            const e = b % 4;
            const f = Math.floor((b + 8) / 25);
            const g = Math.floor((b - f + 1) / 3);
            const h = (19 * a + b - d - g + 15) % 30;
            const i = Math.floor(c / 4);
            const k = c % 4;
            const l = (32 + 2 * e + 2 * i - h - k) % 7;
            const m = Math.floor((a + 11 * h + 22 * l) / 451);
            const month = Math.floor((h + l - 7 * m + 114) / 31);
            const day = ((h + l - 7 * m + 114) % 31) + 1;
            return new Date(year, month - 1, day);
        }

        function getHolidaysForYear(year) {
            const map = { ...BR_HOLIDAYS };
            const addOffset = (base, days, label) => {
                const dt = new Date(base);
                dt.setDate(dt.getDate() + days);
                const mm = String(dt.getMonth() + 1).padStart(2, '0');
                const dd = String(dt.getDate()).padStart(2, '0');
                map[`${mm}-${dd}`] = label;
            };
            const easter = getEasterDate(year);
            addOffset(easter, -48, 'Segunda de Carnaval');
            addOffset(easter, -47, 'Carnaval');
            addOffset(easter, -2, 'Sexta-feira Santa (Nacional)');
            addOffset(easter, 60, 'Corpus Christi');
            return map;
        }

        function uid() {
            return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        }

        function getTodayISO() {
            const d = new Date();
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }

        function getNowTimeHHMM() {
            const d = new Date();
            return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        function fmtTimeFromTS(ts) {
            if (!ts) return '';
            const d = new Date(Number(ts));
            if (isNaN(d.getTime())) return '';
            return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        function openWhatsApp(phone, message) {
            const clean = String(phone || '').replace(/\D/g, '');
            if (!clean) { showToast('Telefone não informado.', 'error'); return; }
            const brPhone = clean.length <= 11 ? `55${clean}` : clean;
            window.open(`https://wa.me/${brPhone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
        }

        function fmtBRL(v) {
            return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }

        function fmtDateTimeShort(dt) {
            if (!dt || !dt.includes('T')) return dt || '-';
            const [dPart, tPart] = dt.split('T');
            const [, mm, dd] = dPart.split('-');
            return `${tPart.slice(0, 5)} - ${dd}/${mm}`;
        }

        function fmtDuration(min) {
            const m = Number(min || 0);
            if (!m) return '';
            const h = Math.floor(m / 60);
            const r = m % 60;
            if (h && r) return `${h}h${String(r).padStart(2, '0')}`;
            if (h) return `${h}h`;
            return `${r}min`;
        }

        function fmtTimeRange(datetime, durationMin, endDatetime = '') {
            if (!datetime || !datetime.includes('T')) return '';
            const startStr = datetime.slice(11, 16);
            if (endDatetime && endDatetime.includes('T')) {
                return `${startStr}–${endDatetime.slice(11, 16)}`;
            }
            const dur = Math.max(5, Number(durationMin) || 60);
            const sh = Number(startStr.slice(0, 2)) || 0;
            const sm = Number(startStr.slice(3, 5)) || 0;
            const totalEnd = sh * 60 + sm + dur;
            const eh = String(Math.floor(totalEnd / 60) % 24).padStart(2, '0');
            const em = String(totalEnd % 60).padStart(2, '0');
            return `${startStr}–${eh}:${em}`;
        }

        function normalizePhone11(raw) {
            const digits = String(raw || '').replace(/\D/g, '');
            return digits.length === 11 ? digits : null;
        }

        function formatPhoneDisplay(raw) {
            const d = String(raw || '').replace(/\D/g, '');
            if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
            return raw || '';
        }

        function createSeedState() {
            const today = getTodayISO();
            return {
                clients: [],
                professionals: [
                    { id: 'p1', name: 'Eloisa', email: 'salaodaluguaiba@gmail.com', commission: 100, role: 'admin', blocked: false }
                ],
                services: [
                    { id: 's1', name: 'Corte Feminino', price: 70 },
                    { id: 's2', name: 'Escova', price: 50 },
                    { id: 's3', name: 'Manicure & Pedicure', price: 65 }
                ],
                paymentMethods: [
                    { id: 'pm1', type: 'Pix', name: 'Pix', brand: '', machine: '', fee: 0 },
                    { id: 'pm2', type: 'Dinheiro', name: 'Dinheiro', brand: '', machine: '', fee: 0 },
                    { id: 'pm3', type: 'Cartão Débito', name: 'Cartão Débito', brand: '', machine: '', fee: 1.99 },
                    { id: 'pm4', type: 'Cartão Crédito', name: 'Cartão Crédito', brand: '', machine: '', fee: 4.99 }
                ],
                appointments: [],
                stock: [],
                transactions: []
            };
        }

        function loadState() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    state = limpar({ ...createSeedState(), ...parsed });
                }
            } catch (e) {}
        }

        function saveState(changedKeys = null) {
            state = limpar(state);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            renderAll();
            if (typeof window.syncStateToCloud === 'function') {
                window.syncStateToCloud(state, changedKeys);
            }
        }

        function toggleCustomDuration() {
            const sel = document.getElementById('appt-duration')?.value;
            const wrap = document.getElementById('appt-duration-custom-wrap');
            const input = document.getElementById('appt-duration-custom');
            const show = sel === 'custom';
            wrap?.classList.toggle('hidden', !show);
            if (input) input.required = show;
        }

        function setAtendeseMode(mode) {
            atendeseMode = mode;
            document.querySelectorAll('.atendese-mode-btn').forEach((b) => {
                const active = b.dataset.mode === mode;
                b.classList.toggle('bg-salmon-600', active);
                b.classList.toggle('text-white', active);
                b.classList.toggle('text-warm-muted', !active);
            });
            document.getElementById('atendese-filter-prof-wrap')?.classList.toggle('hidden', mode !== 'prof');
            document.getElementById('atendese-filter-client-wrap')?.classList.toggle('hidden', mode !== 'client');
            renderAtendese();
        }

        function toggleAtendeseCustomPeriod() {
            const isCustom = document.getElementById('atendese-period-filter')?.value === 'custom';
            document.getElementById('atendese-custom-period-wrap')?.classList.toggle('hidden', !isCustom);
        }

        function dateMatchesPeriod(isoDate, period, startDate = '', endDate = '', specificDay = '') {
            if (!isoDate) return false;
            const d = isoDate.slice(0, 10);
            const todayISO = getTodayISO();
            if (period === 'all') return true;
            if (period === 'today') return d === todayISO;
            if (period === 'day') return d === (specificDay || todayISO);
            if (period === 'month') return d.slice(0, 7) === todayISO.slice(0, 7);
            if (period === 'yesterday') {
                const dt = new Date(`${todayISO}T12:00:00`);
                dt.setDate(dt.getDate() - 1);
                const yISO = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                return d === yISO;
            }
            if (period === 'prev_month') {
                const dt = new Date(`${todayISO}T12:00:00`);
                dt.setDate(1);
                dt.setMonth(dt.getMonth() - 1);
                const pmPrefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
                return d.slice(0, 7) === pmPrefix;
            }
            if (period === '7d' || period === '15d' || period === '30d') {
                const days = period === '7d' ? 7 : period === '15d' ? 15 : 30;
                const dt = new Date(`${todayISO}T12:00:00`);
                dt.setDate(dt.getDate() - (days - 1));
                const minISO = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                return d >= minISO && d <= todayISO;
            }
            if (period === 'custom') {
                if (startDate && d < startDate) return false;
                if (endDate && d > endDate) return false;
                return true;
            }
            return true;
        }

        function comApelido(nome) {
            const ap = (state.clients || []).find((c) => (c.name || '').toLowerCase() === (nome || '').toLowerCase())?.apelido;
            return ap ? `${nome} (${ap})` : (nome || '');
        }

        function janela(titulo, corpo) {
            document.getElementById('modal-extra')?.remove();
            const box = document.createElement('div');
            box.id = 'modal-extra';
            box.className = 'fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4';
            box.innerHTML = `<div class="bg-white rounded-2xl p-4 w-full max-w-md max-h-[80vh] overflow-y-auto text-sm">
                <div class="flex justify-between items-center mb-2"><p class="font-bold">${titulo}</p><button type="button" onclick="document.getElementById('modal-extra').remove()">Fechar</button></div>${corpo}</div>`;
            document.body.appendChild(box);
        }

        function baixarBackup() {
            if (!isCurrentUserAdmin()) return;
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([JSON.stringify({ geradoEm: new Date().toISOString(), ...state }, null, 2)], { type: 'application/json' }));
            link.download = `backup-salao-da-lu-${getTodayISO()}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
        function ocultarComissoes() {
            const esconder = !isCurrentUserAdmin();
            ['kpi-pending-comm', 'kpi-balance', 'dash-chart-1', 'caixa-staff-grid', 'caixa-chart'].forEach((id) => {
                const el = document.getElementById(id);
                const cartao = id === 'caixa-staff-grid' ? el?.parentElement : id.includes('chart') ? el?.parentElement?.parentElement : el?.parentElement;
                cartao?.classList.toggle('hidden', esconder);
            });
            document.querySelector('[onclick^="abrirSemRetorno"]')?.classList.toggle('hidden', esconder);
        }

        function showToast(msg, type = 'success') {
            const c = document.getElementById('toast-container');
            if (!c) return;
            const el = document.createElement('div');
            el.className = `pointer-events-auto text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg border fade-in ${
                type === 'error' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-white text-warm-text border-salmon-200'
            }`;
            el.textContent = msg;
            c.appendChild(el);
            setTimeout(() => el.remove(), 3500);
        }

        function showLoginError(msg) {
            const el = document.getElementById('login-error');
            if (el) {
                el.textContent = msg || 'Erro ao fazer login.';
                el.classList.remove('hidden');
            }
            const statusEl = document.getElementById('app-status-text');
            if (statusEl) statusEl.textContent = 'Acesso não concluído.';
        }

        function switchTab(tab) {
            if (tab === 'equipe' && !isCurrentUserAdmin()) {
                showToast('Acesso restrito ao administrador.', 'error');
                tab = 'dashboard';
            }
            sessionStorage.setItem('salao_aba', tab);
            document.getElementById('mobile-more-menu')?.classList.add('hidden');
            document.querySelectorAll('.tab-section').forEach((s) => s.classList.add('hidden'));
            document.getElementById(`tab-${tab}`)?.classList.remove('hidden');
            document.querySelectorAll('.nav-btn').forEach((b) => {
                const active = b.dataset.tab === tab;
                b.classList.toggle('tab-active', active);
                b.classList.toggle('text-warm-muted', !active);
            });
            const moreBtn = document.getElementById('mobile-more-btn');
            if (moreBtn) {
                const isMoreActive = ['equipe', 'servicos', 'estoque', 'financeiro'].includes(tab);
                moreBtn.classList.toggle('tab-active', isMoreActive);
                moreBtn.classList.toggle('text-warm-muted', !isMoreActive);
            }
            // Ao abrir a Agenda, funcionárias sempre começam vendo sua própria agenda (podendo alternar livremente depois)
            if (tab === 'agenda' && !isCurrentUserAdmin()) {
                const myProf = getCurrentUserProf();
                if (myProf) agendaProfFilter = myProf.id;
            }
            if (window.lucide) lucide.createIcons();
            renderActiveTab(tab);
        }

        function getActiveTab() {
            const visible = document.querySelector('.tab-section:not(.hidden)');
            if (!visible || !visible.id) return 'dashboard';
            return visible.id.replace('tab-', '') || 'dashboard';
        }

        function renderActiveTab(tab) {
            const target = tab || getActiveTab();
            renderAll(target);
        }

        function toggleMobileMoreMenu(e) {
            if (e) e.stopPropagation();
            document.getElementById('mobile-more-menu')?.classList.toggle('hidden');
            if (window.lucide) lucide.createIcons();
        }

        function openModal(id) {
            if (id === 'modal-payment-method' && !isCurrentUserAdmin()) {
                showToast('Apenas administradores podem gerenciar métodos de pagamento.', 'error');
                return;
            }
            if (id === 'modal-appointment') {
                populateBirthdayDaySelect();
                if (document.getElementById('appt-edit-id')) document.getElementById('appt-edit-id').value = '';
                if (document.getElementById('appt-client-birth-day')) document.getElementById('appt-client-birth-day').value = '';
                if (document.getElementById('appt-client-birth-month')) document.getElementById('appt-client-birth-month').value = '';
                if (document.getElementById('appt-client-address')) document.getElementById('appt-client-address').value = '';
                if (document.getElementById('appt-client-apelido')) document.getElementById('appt-client-apelido').value = '';
                if (document.getElementById('modal-appointment-title')) document.getElementById('modal-appointment-title').textContent = 'Novo Agendamento';
                if (document.getElementById('appt-submit-btn')) document.getElementById('appt-submit-btn').textContent = 'Agendar & WhatsApp';
            if (document.getElementById('appt-submit-sem')) document.getElementById('appt-submit-sem').textContent = 'Agendar';
                const container = document.getElementById('appt-items-container');
                const preferredProfId = (agendaProfFilter && agendaProfFilter !== 'all')
                    ? agendaProfFilter
                    : (getCurrentUserProf()?.id || '');
                if (container) {
                    container.innerHTML = '';
                    addApptItemRow('', preferredProfId);
                }
                const dtEl = document.getElementById('appt-datetime');
                const selectedAgendaDate = document.getElementById('agenda-date-filter')?.value || getTodayISO();
                const chosenProfId = document.querySelector('#appt-items-container .appt-item-prof')?.value || preferredProfId;
                if (dtEl) {
                    // Se o campo veio de um clique direto num horário específico (ex.: openModalAtTime), respeita.
                    if (!dtEl.dataset.fromSlot) {
                        dtEl.value = `${selectedAgendaDate}T${getNextAvailableSlotForProf(chosenProfId, selectedAgendaDate, 60)}`;
                    }
                    delete dtEl.dataset.fromSlot;
                }
                toggleCustomDuration();
                checkClientRegistration();
                updateAppointmentPreview();
            } else if (id === 'modal-block') {
                const bpEl = document.getElementById('block-prof');
                const visibleProfs = (state.professionals || []).filter((p) => (p.email || '').toLowerCase() !== HIDDEN_MAINTENANCE_EMAIL);
                if (bpEl) bpEl.innerHTML = visibleProfs.length
                    ? visibleProfs.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')
                    : '<option value="">Sem profissional cadastrada</option>';
                // prioriza a funcionária filtrada na agenda
                const preferida = agendaProfFilter !== 'all' ? agendaProfFilter : getCurrentUserProf()?.id;
                if (bpEl && visibleProfs.some((p) => p.id === preferida)) bpEl.value = preferida;
                const bdtEl = document.getElementById('block-datetime');
                const bendEl = document.getElementById('block-end-datetime');
                const badEl = document.getElementById('block-all-day-date');
                if (bdtEl && !bdtEl.value) bdtEl.value = `${getTodayISO()}T12:00`;
                if (bendEl && !bendEl.value) bendEl.value = `${getTodayISO()}T13:00`;
                if (badEl && !badEl.value) badEl.value = getTodayISO();
                toggleBlockAllDay();
            } else if (id === 'modal-prof' && !document.getElementById('prof-id')?.value) {
                const t = document.getElementById('modal-prof-title');
                if (t) t.textContent = 'Nova Profissional';
            } else if (id === 'modal-client' && !document.getElementById('client-id')?.value) {
                populateBirthdayDaySelect();
                const t = document.getElementById('modal-client-title');
                if (t) t.textContent = 'Nova Cliente';
                if (document.getElementById('client-birth-day')) document.getElementById('client-birth-day').value = '';
                if (document.getElementById('client-birth-month')) document.getElementById('client-birth-month').value = '';
            } else if (id === 'modal-service' && !document.getElementById('service-id')?.value) {
                const t = document.getElementById('modal-service-title');
                if (t) t.textContent = 'Novo Serviço';
            } else if (id === 'modal-payment-method' && !document.getElementById('pm-id')?.value) {
                const t = document.getElementById('modal-pm-title');
                if (t) t.textContent = 'Novo Método de Cobrança';
                togglePaymentMethodCardFields();
            } else if (id === 'modal-expense') {
                const epSel = document.getElementById('expense-prof');
                if (epSel) {
                    const visibleProfs = (state.professionals || []).filter((p) => (p.email || '').toLowerCase() !== HIDDEN_MAINTENANCE_EMAIL);
                    const isAdmin = isCurrentUserAdmin();
                    const myProf = getCurrentUserProf();
                    epSel.innerHTML = (isAdmin ? '<option value="">Despesa geral do salão</option>' : '') +
                        (isAdmin ? visibleProfs : (myProf ? [myProf] : []))
                            .map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
                }
            }
            const el = document.getElementById(id);
            el?.classList.remove('hidden');
            el?.classList.add('flex');
            if (window.lucide) lucide.createIcons();
        }

        function openModalAtTime(isoDate, hourStr, profId) {
            const dtEl = document.getElementById('appt-datetime');
            if (dtEl) {
                dtEl.value = `${isoDate}T${hourStr}`;
                dtEl.dataset.fromSlot = '1';
            }
            openModal('modal-appointment');
            const sel = document.querySelector('#appt-items-container .appt-item-prof');
            if (profId && sel) { sel.value = profId; updateAppointmentPreview(); }
        }

        function closeModal(id) {
            const el = document.getElementById(id);
            el?.classList.add('hidden');
            el?.classList.remove('flex');
            const form = el?.querySelector('form');
            if (id === 'modal-appointment') delete document.getElementById('appt-client').dataset.clientId;
            if (id === 'modal-prof') {
                if (document.getElementById('prof-id')) document.getElementById('prof-id').value = '';
                form?.reset();
            }
            if (id === 'modal-client') {
                if (document.getElementById('client-id')) document.getElementById('client-id').value = '';
                form?.reset();
            }
            if (id === 'modal-service') {
                if (document.getElementById('service-id')) document.getElementById('service-id').value = '';
                form?.reset();
            }
            if (id === 'modal-payment-method') {
                if (document.getElementById('pm-id')) document.getElementById('pm-id').value = '';
                form?.reset();
            }
            if (id === 'modal-appointment') {
                if (document.getElementById('appt-edit-id')) document.getElementById('appt-edit-id').value = '';
                form?.reset();
                document.getElementById('appt-new-client-phone-wrap')?.classList.add('hidden');
                document.getElementById('appt-debt-warning-wrap')?.classList.add('hidden');
                document.getElementById('appt-birthday-warning-wrap')?.classList.add('hidden');
            }
            if (id === 'modal-charge') {
                if (document.getElementById('charge-appt-id')) document.getElementById('charge-appt-id').value = '';
                document.getElementById('charge-remaining-hint')?.classList.add('hidden');
                document.getElementById('charge-assistant-wrap')?.classList.add('hidden');
            }
        }

        function fmtTxDateTime(t) {
            if (!t) return '-';
            const datePart = t.date ? `${t.date.slice(8, 10)}/${t.date.slice(5, 7)}` : '-';
            const timePart = t.time || fmtTimeFromTS(t.createdAt);
            return timePart ? `${timePart} - ${datePart}` : datePart;
        }

        function getTxConcatDetails(t) {
            if (!t) return '—';
            if (Array.isArray(t.payoutDetails) && t.payoutDetails.length) {
                return t.payoutDetails
                    .map((d) => `${fmtDateTimeShort(d.datetime)} | ${d.clientName} - ${d.serviceName} (${fmtBRL(d.paid)})`)
                    .join(' • ');
            }
            if (t.apptId) {
                const appt = (state.appointments || []).find((a) => a.id === t.apptId);
                if (appt) {
                    const parts = [
                        `${appt.clientName} - ${appt.serviceName}`,
                        `Prof: ${appt.profName}`,
                        appt.paymentMethod ? `Pgto: ${appt.paymentMethod}` : '',
                        appt.assistantProfName ? `Aux: ${appt.assistantProfName} (${fmtBRL(appt.assistantAmount || 0)})` : ''
                    ].filter(Boolean);
                    return parts.join(' | ');
                }
            }
            return t.description || '—';
        }

        function pickAtendeseDate(iso) {
            atendeseSelectedDate = iso;
            const periodSel = document.getElementById('atendese-period-filter');
            if (periodSel) periodSel.value = 'day';
            toggleAtendeseCustomPeriod();
            renderAtendese();
        }

        function renderAtendese() {
            const tbody = document.getElementById('atendese-tbody');
            const summaryEl = document.getElementById('atendese-summary');
            const profSel = document.getElementById('atendese-prof-filter');
            const clientSel = document.getElementById('atendese-client-filter');
            const presentClientSel = document.getElementById('atendese-present-client-filter');
            if (!tbody || !summaryEl || !profSel || !clientSel) return;
            const visibleProfs = (state.professionals || []).filter((p) => (p.email || '').toLowerCase() !== HIDDEN_MAINTENANCE_EMAIL);
            const prevProf = profSel.value || 'all';
            profSel.innerHTML = `<option value="all">Todos</option>` + visibleProfs.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
            if ([...profSel.options].some((o) => o.value === prevProf)) profSel.value = prevProf;

            const prevClient = clientSel.value || 'all';
            const clientNames = [...new Set([...(state.clients || []).map((c) => c.name), ...(state.appointments || []).filter((a) => !a.isBlocked).map((a) => a.clientName)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
            clientSel.innerHTML = `<option value="all">Todas</option>` + clientNames.map((n) => `<option value="${n}">${n}</option>`).join('');
            if ([...clientSel.options].some((o) => o.value === prevClient)) clientSel.value = prevClient;

            const period = document.getElementById('atendese-period-filter')?.value || 'month';
            const statusFilter = document.getElementById('atendese-status-filter')?.value || 'all';
            const startDate = document.getElementById('atendese-start-date')?.value || '';
            const endDate = document.getElementById('atendese-end-date')?.value || '';
            const baseRecords = (state.appointments || []).filter((a) => {
                if (a.isBlocked || a.status === 'Bloqueado' || a.status === 'Cancelado') return false;
                if (atendeseMode === 'prof' && profSel.value !== 'all' && a.profId !== profSel.value) return false;
                if (atendeseMode === 'client' && clientSel.value !== 'all' && a.clientName !== clientSel.value) return false;
                if (statusFilter !== 'all') {
                    if (statusFilter === 'Ficha' && a.status !== 'Ficha' && a.status !== 'Fixa') return false;
                    else if (statusFilter !== 'Ficha' && a.status !== statusFilter) return false;
                }
                const d = (a.datetime || '').slice(0, 10);
                if (!d) return false;
                return dateMatchesPeriod(d, period, startDate, endDate, atendeseSelectedDate);
            }).sort((a, b) => (b.datetime || '').localeCompare(a.datetime || ''));

            // Popula o filtro "No período:" apenas com as clientes presentes nos registros do período
            if (presentClientSel) {
                const prevPresent = presentClientSel.value || 'all';
                const presentNames = [...new Set(baseRecords.map((a) => a.clientName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
                presentClientSel.innerHTML = `<option value="all">Todas (${presentNames.length})</option>` + presentNames.map((n) => `<option value="${n}">${n}</option>`).join('');
                presentClientSel.value = [...presentClientSel.options].some((o) => o.value === prevPresent) ? prevPresent : 'all';
            }

            const selectedPresentClient = presentClientSel?.value || 'all';
            const records = selectedPresentClient === 'all'
                ? baseRecords
                : baseRecords.filter((a) => a.clientName === selectedPresentClient);

            lastAtendeseRecords = records;
            const isAdmin = isCurrentUserAdmin();
            const myProf = getCurrentUserProf();
            const totalPaid = records.reduce((s, a) => s + Number(a.paidAmount || (a.status === 'Concluído' ? a.price : 0) || 0), 0);
            const totalPending = records.filter((a) => a.status === 'Ficha' || a.status === 'Fixa').reduce((s, a) => s + Math.max(0, Number(a.price || 0) - Number(a.paidAmount || 0)), 0);
            const myPending = myProf
                ? records
                    .filter((a) => (a.status === 'Ficha' || a.status === 'Fixa') && a.profId === myProf.id)
                    .reduce((s, a) => s + Math.max(0, Number(a.price || 0) - Number(a.paidAmount || 0)), 0)
                : 0;
            if (isAdmin) {
                summaryEl.innerHTML = `
                    <div class="bg-cream rounded-xl p-2"><p class="text-[10px] text-warm-muted">Registros</p><p class="font-bold text-sm">${records.length}</p></div>
                    <div class="bg-emerald-50 rounded-xl p-2"><p class="text-[10px] text-emerald-700">Pago</p><p class="font-bold text-sm text-emerald-800">${fmtBRL(totalPaid)}</p></div>
                    <div class="bg-amber-50 rounded-xl p-2"><p class="text-[10px] text-amber-700">Em aberto (Ficha)</p><p class="font-bold text-sm text-amber-900">${fmtBRL(totalPending)}</p></div>
                    <div class="bg-salmon-50 rounded-xl p-2"><p class="text-[10px] text-salmon-700">Total</p><p class="font-bold text-sm text-salmon-800">${fmtBRL(totalPaid + totalPending)}</p></div>
                `;
            } else {
                summaryEl.innerHTML = `
                    <div class="bg-cream rounded-xl p-2"><p class="text-[10px] text-warm-muted">Registros</p><p class="font-bold text-sm">${records.length}</p></div>
                    <div class="bg-amber-50 rounded-xl p-2 col-span-1 sm:col-span-3"><p class="text-[10px] text-amber-700">Meu em aberto (Ficha)</p><p class="font-bold text-sm text-amber-900">${fmtBRL(myPending)}</p></div>
                `;
            }
            tbody.innerHTML = records.map((a) => {
                const isFicha = a.status === 'Ficha' || a.status === 'Fixa';
                const isNoShow = a.status === 'Não compareceu';
                const remaining = Math.max(0, Number(a.price || 0) - Number(a.paidAmount || 0));
                const lastChargeTx = a.lastChargeTxId
                    ? (state.transactions || []).find((t) => t.id === a.lastChargeTxId && t.type === 'entrada')
                    : (state.transactions || []).find((t) => t.apptId === a.id && t.type === 'entrada');
                const canUndoCharge = Boolean(lastChargeTx && canUndoTransaction(lastChargeTx));
                return `<tr class="${isFicha ? 'bg-amber-50/50' : isNoShow ? 'bg-slate-50/80 text-slate-600' : ''}">
                    <td class="px-2.5 py-2 whitespace-nowrap font-medium text-center">${fmtDateTimeShort(a.datetime)}</td>
                    <td class="px-2.5 py-2 text-left"><div class="font-semibold truncate">${comApelido(a.clientName)}</div><div class="text-[11px] text-warm-muted truncate">${a.serviceName}</div></td>
                    <td class="px-2.5 py-2 hidden sm:table-cell truncate text-left">${a.profName}</td>
                    <td class="px-2.5 py-2 text-[10px] text-warm-muted truncate text-left">${a.paymentMethod || '—'}</td>
                    <td class="px-2.5 py-2 font-semibold text-center">${fmtBRL(a.price)}</td>
                    <td class="px-2.5 py-2 text-center whitespace-nowrap"><span class="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${a.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800' : isNoShow ? 'bg-slate-200 text-slate-700' : isFicha ? 'bg-amber-200 text-amber-900' : 'bg-slate-100 text-slate-700'}">${a.status === 'Concluído' ? 'Quitado' : a.status}</span></td>
                    <td class="px-2.5 py-2 text-center whitespace-nowrap">
                        <div class="inline-flex items-center justify-center gap-1">
                            ${(isFicha && a.clientPhone) ? `<button type="button" onclick="openWhatsApp('${a.clientPhone}', 'Olá, ${a.clientName.replace(/'/g, "\\'")}! Passando para lembrar do saldo em aberto no Salão da Lu: ${fmtBRL(remaining)}.')" class="text-[10px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded-md inline-flex items-center justify-center shrink-0" title="Cobrar no WhatsApp"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i></button>` : ''}
                            ${botaoDesfazerFicha(a)}${(isFicha || a.status === 'Agendado') ? `<button type="button" onclick="openChargeModal('${a.id}')" class="text-[10px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-md shrink-0">Cobrar</button>${a.status === 'Agendado' ? `<button type="button" onclick="markNoShow('${a.id}')" class="text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-md shrink-0">Faltou</button>` : ''}` : isNoShow ? `<span class="text-[10px] text-slate-600">Sem cobrança</span>${canUndoNoShow(a) ? `<button type="button" onclick="undoNoShow('${a.id}')" class="text-[10px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded-md shrink-0">Desfazer</button>` : ''}` : '<span class="text-[10px] text-warm-muted">Quitado</span>'}
                            ${canUndoCharge ? `<button type="button" onclick="undoTransaction('${lastChargeTx.id}')" class="text-[10px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-md shrink-0">Desfazer</button>` : ''}
                        </div>
                    </td>
                </tr>`;
            }).join('') || '<tr><td colspan="7" class="p-4 text-center text-warm-muted">Nenhum atendimento encontrado.</td></tr>';
        }
