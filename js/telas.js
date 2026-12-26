        function renderAll(forceTab = null) {
            if ((forceTab || getActiveTab()) === 'estoque') renderEstoque();
            ocultarComissoes();
            const activeTab = forceTab || getActiveTab();
            const isAdmin = isCurrentUserAdmin();
            const myProf = getCurrentUserProf();
            const visibleProfs = (state.professionals || []).filter((p) => (p.email || '').toLowerCase() !== HIDDEN_MAINTENANCE_EMAIL);

            // Item 3: Ocultar aba Equipe para funcionárias (desktop e mobile)
            document.querySelectorAll('[data-tab="equipe"]').forEach((btn) => {
                btn.classList.toggle('hidden', !isAdmin);
            });
            if (!isAdmin && activeTab === 'equipe') {
                switchTab('dashboard');
                return;
            }

            // Item 4: Área de métodos de pagamento restrita ao Admin
            const pmWrap = document.getElementById('payment-methods-admin-wrap');
            if (pmWrap) pmWrap.classList.toggle('hidden', !isAdmin);
            document.querySelectorAll('.pm-admin-only').forEach((el) => el.classList.toggle('hidden', !isAdmin));

            const dateInput = document.getElementById('agenda-date-filter');
            if (dateInput && !dateInput.value) dateInput.value = getTodayISO();
            const selectedDate = dateInput?.value || getTodayISO();

            // Renderiza calendário lateral da Agenda e botões rápidos de profissionais
            if (activeTab === 'agenda') {
                renderCalendar(selectedDate);
                const profButtonsEl = document.getElementById('agenda-prof-buttons');
                if (profButtonsEl) {
                    const allActive = agendaProfFilter === 'all';
                    profButtonsEl.innerHTML = [
                        `<button type="button" onclick="setAgendaProfFilter('all')" class="text-[11px] font-semibold px-3 py-1 rounded-full border transition ${allActive ? 'bg-salmon-600 text-white border-salmon-600' : 'bg-white text-warm-text border-salmon-200 hover:bg-salmon-50'}">Todos</button>`,
                        ...visibleProfs.map((p) => {
                            const active = agendaProfFilter === p.id;
                            const col = getProfColor(p.id);
                            return `<button type="button" onclick="setAgendaProfFilter('${p.id}')" class="text-[11px] font-semibold px-3 py-1 rounded-full border transition ${active ? 'bg-salmon-600 text-white border-salmon-600' : `${col.badge} hover:opacity-90`}">${p.name}</button>`;
                        })
                    ].join('');
                }
            }

            // Variáveis de contexto para Dashboard, Clientes e Caixa
            const todayISO = getTodayISO();
            const curMonth = todayISO.slice(5, 7);
            const curDay = todayISO.slice(8, 10);
            const isIndividualView = !isAdmin || (document.getElementById('dashboard-prof-filter')?.value && document.getElementById('dashboard-prof-filter').value !== 'all');
            const activeDashProfId = isAdmin ? (document.getElementById('dashboard-prof-filter')?.value || 'all') : (myProf?.id || '__none__');
            const matchesDashProf = (item) => {
                if (activeDashProfId === 'all') return true;
                return item?.profId === activeDashProfId || item?.assistantProfId === activeDashProfId;
            };
            const dashAppts = (state.appointments || []).filter((a) => !a.isBlocked && matchesDashProf(a));
            const totalPendingComm = visibleProfs.reduce((sum, p) => sum + getProfUnpaidItems(p.id).reduce((s, x) => s + x.remaining, 0), 0);
            const profDiscounts = activeDashProfId === 'all' ? 0 : getProfDiscounts(activeDashProfId);
            const rev = (state.transactions || []).filter((t) => t.type === 'entrada' && matchesDashProf(t)).reduce((s, t) => s + Number(t.amount || 0), 0);
            const expAll = (state.transactions || []).filter((t) => t.type === 'saida' && matchesDashProf(t)).reduce((s, t) => s + Number(t.amount || 0), 0);
            const monthPrefix = todayISO.slice(0, 7);
            const revMonth = (state.transactions || []).filter((t) => t.type === 'entrada' && matchesDashProf(t) && (t.date || '').slice(0, 7) === monthPrefix).reduce((s, t) => s + Number(t.amount || 0), 0);
            const expMonth = (state.transactions || []).filter((t) => t.type === 'saida' && matchesDashProf(t) && (t.date || '').slice(0, 7) === monthPrefix).reduce((s, t) => s + Number(t.amount || 0), 0);
            const dashProfWrap = document.getElementById('dashboard-prof-filter-wrap');
            const dashProfSel = document.getElementById('dashboard-prof-filter');
            if (dashProfWrap) dashProfWrap.classList.toggle('hidden', !isAdmin);
            if (dashProfSel && isAdmin) {
                const prevDashProf = dashProfSel.value || 'all';
                dashProfSel.innerHTML = `<option value="all">Visão Geral (Salão)</option>` + visibleProfs.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
                dashProfSel.value = [...dashProfSel.options].some((o) => o.value === prevDashProf) ? prevDashProf : 'all';
            }

            if (activeTab === 'dashboard') {
                const dashFichas = dashAppts
                    .filter((a) => a.status === 'Ficha' || a.status === 'Fixa')
                    .reduce((s, a) => s + Math.max(0, Number(a.price || 0) - Number(a.paidAmount || 0)), 0);
                const dashScheduledCount = dashAppts.filter((a) => a.status === 'Agendado').length;
                const dashNoShowsMonth = dashAppts.filter((a) => a.status === 'Não compareceu' && (a.datetime || '').slice(0, 7) === todayISO.slice(0, 7)).length;
                const dashPendingComm = activeDashProfId === 'all'
                    ? totalPendingComm
                    : getProfUnpaidItems(activeDashProfId).reduce((s, x) => s + x.remaining, 0);
                const monthBirthdays = (state.clients || [])
                    .filter((c) => parseClientBirthday(c.birthday).month === curMonth)
                    .sort((a, b) => (parseClientBirthday(a.birthday).day || '99').localeCompare(parseClientBirthday(b.birthday).day || '99'));

                const kpiRev = document.getElementById('kpi-revenue');
                const kpiExp = document.getElementById('kpi-expenses');
                const kpiBal = document.getElementById('kpi-balance');
                const kpiFichas = document.getElementById('kpi-fichas');
                const kpiAppts = document.getElementById('kpi-appts');
                const kpiNoShows = document.getElementById('kpi-noshows-month');
                const kpiClients = document.getElementById('kpi-clients');
                const kpiPending = document.getElementById('kpi-pending-comm');
                const kpiBdays = document.getElementById('kpi-birthdays');

                if (kpiRev) kpiRev.textContent = fmtBRL(rev);
                if (kpiExp) kpiExp.textContent = fmtBRL(isIndividualView ? profDiscounts : expAll);
                if (kpiBal) kpiBal.textContent = fmtBRL(isIndividualView ? Math.max(0, dashPendingComm - profDiscounts) : (rev - expAll));
                const kpiRevSub = document.getElementById('kpi-revenue-sub');
                const kpiExpSub = document.getElementById('kpi-expenses-sub');
                const kpiBalSub = document.getElementById('kpi-balance-sub');
                if (kpiRevSub) kpiRevSub.textContent = `Mês corrente: ${fmtBRL(revMonth)}`;
                if (kpiExpSub) kpiExpSub.textContent = `Mês corrente: ${fmtBRL(expMonth)}`;
                if (kpiBalSub) kpiBalSub.textContent = `Mês corrente: ${fmtBRL(revMonth - expMonth)}`;
                if (kpiFichas) kpiFichas.textContent = fmtBRL(dashFichas);
                if (kpiAppts) kpiAppts.textContent = String(dashScheduledCount);
                if (kpiNoShows) kpiNoShows.textContent = `${dashNoShowsMonth} ${dashNoShowsMonth === 1 ? 'falta' : 'faltas'} no mês`;
                if (kpiClients) kpiClients.textContent = String(dashAppts.filter((a) => (a.datetime || '').startsWith(todayISO) && !['Cancelado', 'Não compareceu'].includes(a.status)).length);
                if (kpiPending) kpiPending.textContent = fmtBRL(dashPendingComm);
                if (kpiBdays) kpiBdays.textContent = String(monthBirthdays.length);

                const revLabel = document.getElementById('kpi-revenue-label');
                const expLabel = document.getElementById('kpi-expenses-label');
                const balLabel = document.getElementById('kpi-balance-label');
                if (revLabel) revLabel.textContent = isIndividualView ? 'Faturamento Vinculado (Acum.)' : 'Receita Total (Acum.)';
                if (expLabel) expLabel.textContent = isIndividualView ? 'Descontos / Vales (Acum.)' : 'Despesas / Saídas (Acum.)';
                if (balLabel) balLabel.textContent = isIndividualView ? 'Líquido a Receber (incl. Aux.)' : 'Saldo Líquido (Acum.)';
                if (kpiRevSub) kpiRevSub.textContent = isIndividualView ? `Mês corrente (bruto): ${fmtBRL(revMonth)}` : `Mês corrente: ${fmtBRL(revMonth)}`;
                const txt = (el, v) => { const n = document.getElementById(el); if (n) n.textContent = v; };
                const ant = new Date(`${monthPrefix}-15T12:00:00`); ant.setMonth(ant.getMonth() - 1);
                const mesAnt = ant.toISOString().slice(0, 7);
                const soma = (tipo, mes) => (state.transactions || []).filter((t) => t.type === tipo && matchesDashProf(t) && (t.date || '').startsWith(mes)).reduce((v, t) => v + Number(t.amount || 0), 0);
                if (!isIndividualView) {
                    txt('kpi-revenue-label', 'Receita do mês (líquida de taxas)');
                    txt('kpi-revenue', fmtBRL(revMonth));
                    txt('kpi-revenue-sub', `Mês anterior: ${fmtBRL(soma('entrada', mesAnt))} • Acumulado: ${fmtBRL(rev)}`);
                    txt('kpi-expenses-label', 'Saídas do mês');
                    txt('kpi-expenses', fmtBRL(expMonth));
                    txt('kpi-expenses-sub', `Mês anterior: ${fmtBRL(soma('saida', mesAnt))} • Acumulado: ${fmtBRL(expAll)}`);
                    txt('kpi-balance-label', 'Saldo do mês');
                    txt('kpi-balance', fmtBRL(revMonth - expMonth));
                    txt('kpi-balance-sub', `Acumulado: ${fmtBRL(rev - expAll)} • Após comissões: ${fmtBRL(rev - expAll - dashPendingComm)}`);
                } else {
                    const doMes = (state.transactions || []).filter((t) => t.type === 'entrada' && (t.date || '').startsWith(monthPrefix));
                    const proprios = doMes.filter((t) => t.profId === activeDashProfId).reduce((v, t) => v + Number(t.amount || 0), 0);
                    const auxiliar = doMes.filter((t) => t.assistantProfId === activeDashProfId).reduce((v, t) => v + Number(t.assistantAmount || 0), 0);
                    txt('kpi-revenue-label', 'Serviços próprios no mês');
                    txt('kpi-revenue', fmtBRL(proprios));
                    txt('kpi-revenue-sub', `Ganho como auxiliar no mês: ${fmtBRL(auxiliar)}`);
                    txt('kpi-expenses-label', 'Vales em aberto');
                    txt('kpi-expenses-sub', 'A descontar no próximo pagamento');
                    txt('kpi-balance-sub', 'Comissão em aberto menos vales');
                }
                const agendados = dashAppts.filter((a) => a.status === 'Agendado');
                const semBaixa = agendados.filter((a) => (a.datetime || '').slice(0, 10) < todayISO).length;
                txt('kpi-appts', String(agendados.length - semBaixa));
                const doMesAg = dashAppts.filter((a) => (a.datetime || '').startsWith(monthPrefix));
                const feitos = doMesAg.filter((a) => ['Concluído', 'Ficha', 'Fixa'].includes(a.status));
                const faltas = doMesAg.filter((a) => a.status === 'Não compareceu').length;
                const pagos = new Set((state.transactions || []).filter((t) => t.type === 'entrada' && matchesDashProf(t) && (t.date || '').startsWith(monthPrefix)).map((t) => t.apptId)).size;
                const top = Object.entries(feitos.reduce((o, a) => { o[a.serviceName] = (o[a.serviceName] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
                let extra = document.getElementById('dash-insights');
                if (!extra) {
                    extra = document.createElement('div');
                    extra.id = 'dash-insights';
                    extra.className = 'my-3 p-4 bg-white rounded-2xl border border-slate-200 text-sm text-slate-700 space-y-1';
                    document.getElementById('kpi-appts')?.closest('.grid')?.after(extra);
                }
                extra.textContent = '';
                [`Ticket médio no mês: ${fmtBRL(pagos ? revMonth / pagos : 0)}`,
                 `Taxa de faltas no mês: ${feitos.length + faltas ? Math.round((faltas * 100) / (feitos.length + faltas)) : 0}%`,
                 `Mais vendidos no mês: ${top.map(([n, q]) => `${n} (${q})`).join(', ') || 'sem dados'}`,
                 `Agendamentos passados sem baixa: ${semBaixa}`].forEach((t) => { const l = document.createElement('p'); l.textContent = t; extra.appendChild(l); });
                const nextListEl = document.getElementById('dashboard-next-list');
                if (nextListEl) {
                    const upcoming = dashAppts
                        .filter((a) => a.status === 'Agendado' && (a.datetime || '').slice(0, 10) >= todayISO)
                        .sort((a, b) => (a.datetime || '').localeCompare(b.datetime || ''))
                        .slice(0, 6);
                    nextListEl.innerHTML = upcoming.length
                        ? upcoming.map((a) => `
                            <div class="py-2 flex items-center justify-between gap-2">
                                <div class="min-w-0">
                                    <p class="font-semibold truncate">${comApelido(a.clientName)}</p>
                                    <p class="text-[11px] text-warm-muted truncate">${a.serviceName} • ${a.profName}</p>
                                </div>
                                <div class="text-right shrink-0">
                                    <p class="font-semibold text-salmon-700">${fmtDateTimeShort(a.datetime)}</p>
                                    <p class="text-[10px] text-warm-muted">${fmtBRL(a.price)}</p>
                                </div>
                            </div>
                        `).join('')
                        : '<p class="py-3 text-warm-muted text-center">Nenhum próximo atendimento agendado.</p>';
                }

                const bdayListEl = document.getElementById('dashboard-birthday-list');
                if (bdayListEl) {
                    bdayListEl.innerHTML = monthBirthdays.length
                        ? monthBirthdays.map((c) => {
                            const { day, month } = parseClientBirthday(c.birthday);
                            const isTodayBday = day === curDay && month === curMonth;
                            return `
                                <div class="py-2 flex items-center justify-between gap-2 ${isTodayBday ? 'bg-amber-100 border-2 border-amber-400 rounded-xl px-3 my-1' : ''}">
                                    <div class="min-w-0">
                                        <p class="font-semibold truncate">${comApelido(c.name)} ${isTodayBday ? '🎂' : ''}</p>
                                        <p class="text-[11px] text-warm-muted">${day}/${month}${isTodayBday ? ' • Hoje!' : ''}</p>
                                    </div>
                                    ${c.phone ? `<button type="button" onclick="sendBirthdayWhatsApp('${(c.name || '').replace(/'/g, "\\'")}', '${c.phone}')" class="text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg shrink-0">Parabéns</button>` : ''}
                                </div>
                            `;
                        }).join('')
                        : '<p class="py-3 text-warm-muted text-center">Nenhum aniversariante neste mês.</p>';
                }
            }

            // Filtragem de agendamentos para a Agenda
            const filteredAppts = (state.appointments || []).filter((a) => {
                if (!a) return false;
                const apptProfId = String(a.profId || '');
                if (agendaProfFilter !== 'all' && apptProfId !== String(agendaProfFilter)) return false;
                if (agendaViewMode === 'canceled') return a.status === 'Cancelado' || a.status === 'Não compareceu';
                if (agendaFilterMode === 'all') return a.status !== 'Cancelado';
                if (a.status === 'Cancelado') return false;
                const d = (a.datetime || '').slice(0, 10);
                if (!d) return false;
                if (agendaViewMode === 'day') return d === selectedDate;
                if (agendaViewMode === 'month') return d.slice(0, 7) === selectedDate.slice(0, 7);
                if (agendaViewMode === 'week') {
                    const ref = new Date(`${selectedDate}T12:00:00`);
                    const start = new Date(ref);
                    start.setDate(ref.getDate() - ref.getDay());
                    const end = new Date(start);
                    end.setDate(start.getDate() + 6);
                    const startISO = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
                    const endISO = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
                    return d >= startISO && d <= endISO;
                }
                return true;
            }).sort((a, b) => (a.datetime || '').localeCompare(b.datetime || ''));

            // Controle de exibição das visualizações da Agenda
            const columnsGrid = document.getElementById('agenda-columns-grid');
            const hourlyGrid = document.getElementById('agenda-hourly-grid');
            const apptsTable = document.getElementById('appointments-table');
            const allDayWrap = document.getElementById('agenda-allday-blocks');

            const showDayProfColumns = activeTab === 'agenda' && agendaFilterMode === 'date' && agendaViewMode === 'day' && agendaProfFilter === 'all';
            const showHourly = activeTab === 'agenda' && agendaFilterMode === 'date' && agendaViewMode === 'day' && agendaProfFilter !== 'all';
            const showColumns = activeTab === 'agenda' && agendaFilterMode !== 'all' && (agendaViewMode === 'week' || agendaViewMode === 'month');
            hourlyGrid?.classList.toggle('hidden', !showHourly);
            columnsGrid?.classList.toggle('hidden', !(showDayProfColumns || showColumns));
            apptsTable?.classList.toggle('hidden', showDayProfColumns || showHourly || showColumns);

            if (allDayWrap) {
                const allDayBlocks = agendaViewMode === 'day' ? filteredAppts.filter((a) => a.isBlocked && a.allDay) : [];
                allDayWrap.classList.toggle('hidden', !allDayBlocks.length);
                allDayWrap.innerHTML = allDayBlocks.map((a) => `
                    <div class="flex items-center justify-between text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                        <span><strong>${a.profName}:</strong> ${a.serviceName || 'Dia inteiro bloqueado'}</span>
                        <button type="button" onclick="removeBlockedSlot('${a.id}')" class="text-[10px] font-semibold bg-slate-200 hover:bg-slate-300 px-2 py-0.5 rounded">Desbloquear</button>
                    </div>
                `).join('');
            }

            if (showDayProfColumns && columnsGrid) {
                if (!visibleProfs.length) {
                    columnsGrid.innerHTML = '<p class="text-xs text-warm-muted text-center py-6">Nenhuma profissional cadastrada.</p>';
                } else {
                    columnsGrid.innerHTML = `<div class="flex gap-2.5 items-start">${visibleProfs.map((p) => {
                        const col = getProfColor(p.id);
                        const profAppts = filteredAppts.filter((a) => a.profId === p.id && !(a.isBlocked && a.allDay));
                        const profDayBlocked = filteredAppts.some((a) => a.profId === p.id && a.isBlocked && a.allDay);
                        const slotsHtml = [];
                        for (let h = 7; h <= 22; h++) {
                            const hh = String(h).padStart(2, '0');
                            const slotStartMin = h * 60;
                            const slotEndMin = (h + 1) * 60;
                            const slotItems = profAppts.filter((a) => {
                                const start = a.datetime || '';
                                if (!start.startsWith(selectedDate + 'T')) return false;
                                const sh = Number(start.slice(11, 13)) || 0;
                                const sm = Number(start.slice(14, 16)) || 0;
                                const apptStartMin = sh * 60 + sm;
                                if (a.isBlocked && a.endDatetime && a.endDatetime.startsWith(selectedDate + 'T')) {
                                    const eh = Number(a.endDatetime.slice(11, 13)) || 0;
                                    const em = Number(a.endDatetime.slice(14, 16)) || 0;
                                    const blockEndMin = Math.max(apptStartMin + 60, eh * 60 + em);
                                    return slotStartMin < blockEndMin && slotEndMin > apptStartMin;
                                }
                                const dur = Math.max(30, Number(a.duration || 60));
                                const apptEndMin = apptStartMin + dur;
                                return slotStartMin < apptEndMin && slotEndMin > apptStartMin;
                            });
                            if (!slotItems.length) {
                                slotsHtml.push(`<div class="flex items-center justify-between px-2 py-1 rounded-lg bg-white/70 border border-salmon-50 text-[10px]">
                                    <span class="font-semibold text-warm-muted">${hh}:00</span>
                                    <button type="button" onclick="openModalAtTime('${selectedDate}', '${hh}:00', '${p.id}')" class="text-salmon-700 hover:underline font-semibold">+ Livre</button>
                                </div>`);
                            } else {
                                slotItems.forEach((a) => {
                                    const isBlocked = a.status === 'Bloqueado' || a.isBlocked;
                                    const isFicha = a.status === 'Ficha' || a.status === 'Fixa';
                                    const startHour = Number((a.datetime || '').slice(11, 13));
                                    const isContinuation = startHour !== h;
                                    const rangeText = fmtTimeRange(a.datetime, a.duration, isBlocked ? a.endDatetime : '');
                                    slotsHtml.push(`<div class="p-1.5 rounded-lg border text-[11px] space-y-1 ${isBlocked ? 'bg-slate-100 border-slate-300 text-slate-600' : col.card} ${isContinuation ? 'opacity-80 border-dashed' : ''}">
                                        <div class="font-bold leading-tight">${isContinuation ? '↳ ' : ''}${rangeText} • ${comApelido(a.clientName)}</div>
                                        <div class="text-[10px] text-warm-muted truncate">${a.serviceName}${!isBlocked ? ` • ${fmtBRL(a.price)}` : ''}${a.duration && !isBlocked ? ` • ${fmtDuration(a.duration)}` : ''}</div>
                                        ${!isContinuation ? `<div class="flex flex-wrap gap-1 pt-0.5">
                                            ${isBlocked
                                                ? `<button type="button" onclick="removeBlockedSlot('${a.id}')" class="text-[9px] font-semibold bg-slate-200 hover:bg-slate-300 text-slate-700 px-1.5 py-0.5 rounded">Desbloquear</button>`
                                                : `${!isBlocked && a.status === 'Agendado' && a.clientPhone ? `<button type="button" onclick="enviarLembrete('${a.id}')" class="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded" title="Enviar lembrete">Lembrete</button>` : ''}${a.status === 'Agendado' || isFicha ? `<button type="button" onclick="editAppointment('${a.id}')" class="text-[9px] font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">Editar</button><button type="button" onclick="openChargeModal('${a.id}')" class="text-[9px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">Cobrar</button>` : ''}
                                                   ${botaoDesfazerFicha(a)}${a.status === 'Agendado' ? `<button type="button" onclick="markAsFicha('${a.id}')" class="text-[9px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">Ficha</button>` : ''}`}
                                        </div>` : ''}
                                    </div>`);
                                });
                            }
                        }
                        return `<div class="min-w-[230px] w-[230px] shrink-0 bg-cream border border-salmon-100 rounded-xl p-2 space-y-1.5">
                            <div class="flex items-center justify-between border-b border-salmon-100 pb-1.5">
                                <span class="text-xs font-bold px-2 py-0.5 rounded-md border ${col.badge}">${p.name}</span>
                                <span class="text-[10px] font-semibold text-warm-muted">${profDayBlocked ? 'Bloqueado' : `${profAppts.length} reg.`}</span>
                            </div>
                            <div class="space-y-1">${slotsHtml.join('')}</div>
                        </div>`;
                    }).join('')}</div>`;
                }
            }

            if (showHourly && hourlyGrid) {
                const rows = [];
                for (let h = 7; h <= 22; h++) {
                    const hh = String(h).padStart(2, '0');
                    const slotStartMin = h * 60;
                    const slotEndMin = (h + 1) * 60;
                    const slotItems = filteredAppts.filter((a) => {
                        if (a.isBlocked && a.allDay) return false;
                        const start = a.datetime || '';
                        if (!start.startsWith(selectedDate + 'T')) return false;
                        const sh = Number(start.slice(11, 13)) || 0;
                        const sm = Number(start.slice(14, 16)) || 0;
                        const apptStartMin = sh * 60 + sm;
                        if (a.isBlocked && a.endDatetime && a.endDatetime.startsWith(selectedDate + 'T')) {
                            const eh = Number(a.endDatetime.slice(11, 13)) || 0;
                            const em = Number(a.endDatetime.slice(14, 16)) || 0;
                            const blockEndMin = Math.max(apptStartMin + 60, eh * 60 + em);
                            return slotStartMin < blockEndMin && slotEndMin > apptStartMin;
                        }
                        const dur = Math.max(30, Number(a.duration || 60));
                        const apptEndMin = apptStartMin + dur;
                        return slotStartMin < apptEndMin && slotEndMin > apptStartMin;
                    });
                    if (!slotItems.length) {
                        rows.push(`<div class="flex items-center justify-between px-3 py-1.5 text-xs hover:bg-salmon-50/50 transition"><div class="flex items-center gap-3"><span class="font-semibold text-warm-muted w-11">${hh}:00</span><span class="text-[11px] text-warm-light">Horário livre</span></div><button type="button" onclick="openModalAtTime('${selectedDate}', '${hh}:00')" class="text-[10px] font-semibold text-salmon-700 bg-salmon-50 hover:bg-salmon-100 px-2 py-0.5 rounded-md">+ Agendar</button></div>`);
                    } else {
                        const cards = slotItems.map((a) => {
                            const isBlocked = a.status === 'Bloqueado' || a.isBlocked;
                            const isFicha = a.status === 'Ficha' || a.status === 'Fixa';
                            const isNoShow = a.status === 'Não compareceu';
                            const col = getProfColor(a.profId);
                            const isBday = !isBlocked && isClientBirthdayOn(a.clientName, selectedDate);
                            const startHour = Number((a.datetime || '').slice(11, 13));
                            const isContinuation = startHour !== h;
                            const rangeText = fmtTimeRange(a.datetime, a.duration, isBlocked ? a.endDatetime : '');
                            return `<div class="border rounded-xl p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs ${isBlocked ? 'bg-slate-100 border-slate-300 text-slate-600' : col.card} ${isContinuation ? 'opacity-85 border-dashed' : ''}">
                                <div class="min-w-0">
                                    <div class="flex items-center gap-1.5 flex-wrap"><span class="font-bold">${isContinuation ? '↳ ' : ''}${rangeText}</span><span class="font-semibold truncate">${comApelido(a.clientName)}</span><span class="text-[10px] font-semibold px-1.5 py-0.5 rounded border ${isBlocked ? 'bg-slate-200 border-slate-300' : col.badge}">${a.profName}</span>${isBday && a.clientPhone && !isContinuation ? `<button type="button" onclick="sendBirthdayWhatsApp('${a.clientName.replace(/'/g, "\\'")}', '${a.clientPhone}')" title="Enviar feliz aniversário" class="text-xs">🎂</button>` : ''}</div>
                                    <div class="text-[10px] text-warm-muted">${a.serviceName}${!isBlocked ? ` • ${fmtBRL(a.price)}` : ''}${a.duration && !isBlocked ? ` • ${fmtDuration(a.duration)}` : ''}${isContinuation ? ' • continuação' : ''}</div>
                                </div>
                                <div class="flex flex-wrap items-center gap-1 shrink-0">
                                    ${isBlocked
                                        ? `<button type="button" onclick="removeBlockedSlot('${a.id}')" class="text-[10px] font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 px-2 py-0.5 rounded-md">Desbloquear</button>`
                                        : isContinuation
                                            ? `<span class="text-[10px] font-medium text-warm-muted px-1.5">Em atendimento</span>`
                                            : `${a.clientPhone ? `<button type="button" onclick="enviarLembrete('${a.id}')" class="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded-md inline-flex items-center justify-center" title="WhatsApp"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i></button>` : ''}
                                       ${botaoDesfazerFicha(a)}${a.status === 'Agendado' ? `<button type="button" onclick="markAsFicha('${a.id}')" class="text-[10px] font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded-md">Ficha</button><button type="button" onclick="markNoShow('${a.id}')" class="text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-md">Faltou</button><button type="button" onclick="cancelAppointment('${a.id}')" class="text-[10px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 px-2 py-0.5 rounded-md">Cancelar</button>` : ''}
                                       ${isNoShow && canUndoNoShow(a) ? `<button type="button" onclick="undoNoShow('${a.id}')" class="text-[10px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded-md">Desfazer</button>` : ''}`}
                                </div>
                            </div>`;
                        }).join('');
                        rows.push(`<div class="px-3 py-1.5 space-y-1.5"><div class="flex items-center justify-between"><span class="text-[11px] font-bold text-warm-muted">${hh}:00</span><button type="button" onclick="openModalAtTime('${selectedDate}', '${hh}:00')" class="text-[10px] font-semibold text-salmon-700 hover:underline">+ Encaixar outra prof.</button></div><div class="grid grid-cols-1 xl:grid-cols-2 gap-1.5">${cards}</div></div>`);
                    }
                }
                hourlyGrid.innerHTML = rows.join('');
            }

            if (showColumns && columnsGrid) {
                const byDate = {};
                filteredAppts.forEach((a) => {
                    const d = (a.datetime || '').slice(0, 10);
                    if (!d) return;
                    if (!byDate[d]) byDate[d] = [];
                    byDate[d].push(a);
                });
                const weekNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                if (agendaViewMode === 'month') {
                    // Visão Mês estilo Outlook (grade de 7 colunas D–S)
                    const ref = new Date(`${selectedDate}T12:00:00`);
                    const year = ref.getFullYear();
                    const month = ref.getMonth();
                    const firstDayOfWeek = new Date(year, month, 1).getDay();
                    const daysInMonth = new Date(year, month + 1, 0).getDate();
                    const mm = String(month + 1).padStart(2, '0');
                    const todayISO = getTodayISO();
                    const yearHolidays = getHolidaysForYear(year);
                    const cells = [];
                    for (let i = 0; i < firstDayOfWeek; i++) {
                        cells.push(`<div class="min-h-[110px] rounded-xl bg-salmon-50/30 border border-salmon-50"></div>`);
                    }
                    for (let d = 1; d <= daysInMonth; d++) {
                        const dd = String(d).padStart(2, '0');
                        const iso = `${year}-${mm}-${dd}`;
                        const dayItems = (byDate[iso] || []).slice().sort((a, b) => (a.datetime || '').localeCompare(b.datetime || ''));
                        const isToday = iso === todayISO;
                        const isSelected = iso === selectedDate;
                        const holidayName = yearHolidays[`${mm}-${dd}`] || '';
                        const visibleItems = dayItems.slice(0, 3);
                        const extraCount = Math.max(0, dayItems.length - visibleItems.length);
                        cells.push(`
                            <div onclick="pickCalendarDate('${iso}')" class="min-h-[110px] rounded-xl border p-1.5 flex flex-col gap-1 cursor-pointer transition ${isSelected ? 'bg-salmon-50/70 border-salmon-400 ring-1 ring-salmon-300' : isToday ? 'bg-white border-salmon-300' : 'bg-white border-salmon-100 hover:border-salmon-200'}">
                                <div class="flex items-center justify-between gap-1">
                                    <span class="text-[11px] font-bold px-1.5 py-0.5 rounded-md ${isToday ? 'bg-salmon-600 text-white' : holidayName ? 'text-rose-700' : 'text-warm-text'}">${d}</span>
                                    <button type="button" onclick="event.stopPropagation(); openModalAtTime('${iso}', getNextAvailableSlot('${iso}'))" class="text-[10px] font-bold text-salmon-700 bg-salmon-50 hover:bg-salmon-100 px-1.5 rounded" title="Agendar neste dia">+</button>
                                </div>
                                ${holidayName ? `<div class="text-[9px] font-semibold text-rose-600 truncate" title="${holidayName}">${holidayName.replace(/\s*\([^)]*\)/, '')}</div>` : ''}
                                <div class="space-y-0.5 flex-1">
                                    ${visibleItems.map((a) => `
                                        <div onclick="event.stopPropagation(); ${a.isBlocked ? '' : `editAppointment('${a.id}')`}" class="px-1.5 py-0.5 rounded border text-[10px] truncate ${a.isBlocked ? 'bg-slate-100 border-slate-200 text-slate-600' : getProfColor(a.profId).card}" title="${(a.datetime || '').slice(11, 16)} ${a.clientName} - ${a.serviceName} (${a.profName})">
                                            <span class="font-bold">${(a.datetime || '').slice(11, 16)}</span> ${comApelido(a.clientName)}
                                        </div>
                                    `).join('')}
                                    ${extraCount > 0 ? `<div class="text-[9px] font-semibold text-warm-muted pl-1">+${extraCount} mais</div>` : ''}
                                </div>
                            </div>
                        `);
                    }
                    columnsGrid.innerHTML = `
                        <div class="min-w-[680px] space-y-1.5">
                            <div class="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase text-warm-muted">
                                ${weekNames.map((w) => `<div>${w}</div>`).join('')}
                            </div>
                            <div class="grid grid-cols-7 gap-1.5">
                                ${cells.join('')}
                            </div>
                        </div>
                    `;
                } else {
                    const ref = new Date(`${selectedDate}T12:00:00`);
                    const start = new Date(ref);
                    start.setDate(ref.getDate() - ref.getDay());
                    const dates = [];
                    for (let i = 0; i < 7; i++) {
                        const cur = new Date(start);
                        cur.setDate(start.getDate() + i);
                        dates.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`);
                    }
                    columnsGrid.innerHTML = `<div class="flex gap-2.5 items-start">${dates.map((d) => {
                        const dtObj = new Date(`${d}T12:00:00`);
                        const dayItems = byDate[d] || [];
                        return `
                        <div class="min-w-[190px] w-[190px] shrink-0 bg-cream border border-salmon-100 rounded-xl p-2 space-y-1.5">
                            <div class="flex items-center justify-between border-b border-salmon-100 pb-1">
                                <span class="text-xs font-bold">${d.slice(8, 10)}/${d.slice(5, 7)} <span class="text-[10px] font-medium text-warm-muted">${weekNames[dtObj.getDay()]}</span></span>
                                <button type="button" onclick="openModalAtTime('${d}', getNextAvailableSlot('${d}'))" class="text-[10px] font-bold text-salmon-700 bg-salmon-50 hover:bg-salmon-100 px-1.5 rounded">+</button>
                            </div>
                            ${dayItems.length
                                ? dayItems.map((a) => `<div onclick="${a.isBlocked ? '' : `editAppointment('${a.id}')`}" class="p-1.5 rounded-lg border text-[11px] cursor-pointer ${a.isBlocked ? 'bg-slate-100 border-slate-200' : getProfColor(a.profId).card}"><div class="font-bold">${(a.datetime || '').slice(11, 16)} • ${a.clientName}</div><div class="text-[10px] text-warm-muted truncate">${a.profName} • ${a.serviceName}</div></div>`).join('')
                                : '<p class="text-[10px] text-warm-light italic py-2 text-center">Sem agendamentos</p>'}
                        </div>`;
                    }).join('')}</div>`;
                }
            }

            // Resumo da Agenda e Tabela
            const sumVal = filteredAppts.filter((a) => !a.isBlocked && a.status !== 'Cancelado').reduce((s, a) => s + Number(a.price || 0), 0);
            const sumEl = document.getElementById('agenda-day-summary');
            if (sumEl) sumEl.textContent = `${filteredAppts.length} registro(s) • ${fmtBRL(sumVal)}`;

            const apptsTbody = document.getElementById('appointments-tbody');
            if (apptsTbody) {
                apptsTbody.innerHTML = filteredAppts.map((a) => {
                    const isBlocked = a.status === 'Bloqueado' || a.isBlocked;
                    const isFicha = a.status === 'Ficha' || a.status === 'Fixa';
                    const isCanceled = a.status === 'Cancelado';
                    const isNoShow = a.status === 'Não compareceu';
                    const canceledInfo = isCanceled && (a.canceledAt || a.canceledBy)
                        ? `<div class="text-[10px] text-rose-600 mt-0.5">Cancelado em ${a.canceledAt ? fmtDateTimeShort(a.canceledAt) : '—'}${a.canceledBy ? ` por ${a.canceledBy}` : ''}</div>`
                        : isNoShow && (a.noShowAt || a.noShowBy)
                            ? `<div class="text-[10px] text-slate-600 mt-0.5">Não compareceu em ${a.noShowAt ? fmtDateTimeShort(a.noShowAt) : '—'}${a.noShowBy ? ` (${a.noShowBy})` : ''}</div>`
                            : '';
                    return `<tr class="${isBlocked ? 'bg-slate-100/90 text-slate-600' : isFicha ? 'bg-amber-50/50' : isCanceled ? 'bg-rose-50/40' : isNoShow ? 'bg-slate-50/80 text-slate-600' : ''}">
                        <td class="px-2.5 py-2 whitespace-nowrap font-medium">${fmtDateTimeShort(a.datetime)}</td>
                        <td class="px-2.5 py-2"><div class="font-semibold truncate">${comApelido(a.clientName)}</div><div class="text-[10px] text-warm-muted truncate">${a.serviceName}</div>${canceledInfo}${infoLembrete([a])}</td>
                        <td class="px-2.5 py-2 hidden sm:table-cell truncate">${a.profName}</td>
                        <td class="px-2.5 py-2 font-semibold">${isBlocked ? '—' : fmtBRL(a.price)}</td>
                        <td class="px-2.5 py-2"><span class="text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${a.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800' : isCanceled ? 'bg-rose-100 text-rose-800' : isNoShow ? 'bg-slate-200 text-slate-700' : isFicha ? 'bg-amber-200 text-amber-900' : isBlocked ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-800'}">${a.status}</span></td>
                        <td class="px-2.5 py-2 text-right whitespace-nowrap space-x-1">
                            ${isBlocked
                                ? `<button type="button" onclick="removeBlockedSlot('${a.id}')" class="text-[10px] font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 px-2 py-1 rounded-md">Desbloquear</button>`
                                : (a.status === 'Agendado' || isFicha)
                                    ? `${a.clientPhone ? `<button type="button" onclick="enviarLembrete('${a.id}')" class="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded-md inline-flex items-center justify-center" title="WhatsApp"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i></button>` : ''}
                                       <button type="button" onclick="editAppointment('${a.id}')" class="text-[10px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded-md">Editar</button>
                                       <button type="button" onclick="openChargeModal('${a.id}')" class="text-[10px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-md">Cobrar</button>
                                       ${botaoDesfazerFicha(a)}${a.status === 'Agendado' ? `<button type="button" onclick="markAsFicha('${a.id}')" class="text-[10px] font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-2 py-1 rounded-md">Ficha</button><button type="button" onclick="markNoShow('${a.id}')" class="text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-md">Faltou</button><button type="button" onclick="cancelAppointment('${a.id}')" class="text-[10px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-md">Cancelar</button>` : ''}`
                                    : a.status === 'Concluído'
                                        ? '<span class="text-[10px] text-warm-muted">Pago</span>'
                                        : isNoShow
                                            ? `<span class="text-[10px] text-slate-600 mr-1">Sem cobrança</span>${canUndoNoShow(a) ? `<button type="button" onclick="undoNoShow('${a.id}')" class="text-[10px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded-md">Desfazer</button>` : ''}`
                                            : '<span class="text-[10px] text-rose-500">Cancelado</span>'}
                        </td>
                    </tr>`;
                }).join('') || '<tr><td colspan="6" class="p-4 text-center text-warm-muted">Sem agendamentos para o filtro selecionado.</td></tr>';
            }

            // Clientes (em ordem alfabética crescente, agrupados por letra inicial)
            const clientsGrid = document.getElementById('clients-grid');
            const clientsAlphaNav = document.getElementById('clients-alpha-nav');
            const clientsSearchInput = document.getElementById('clients-search-input');
            const clientsSearchClear = document.getElementById('clients-search-clear');
            if (activeTab === 'clientes' && clientsGrid) {
                const searchRaw = (clientsSearchInput?.value || '').trim();
                const searchLower = searchRaw.toLowerCase();
                const searchDigits = searchRaw.replace(/\D/g, '');
                if (clientsSearchClear) clientsSearchClear.classList.toggle('hidden', !searchRaw);

                const sortedClients = (state.clients || [])
                    .filter((c) => {
                        if (!searchRaw) return true;
                        const matchName = (c.name || '').toLowerCase().includes(searchLower);
                        const matchPhone = searchDigits && String(c.phone || '').replace(/\D/g, '').includes(searchDigits);
                        return matchName || matchPhone;
                    })
                    .slice()
                    .sort((a, b) =>
                        (a.name || '').localeCompare(b.name || '', 'pt-BR', { sensitivity: 'base' })
                    );

                const groupedClients = {};
                sortedClients.forEach((c) => {
                    const firstChar = (c.name || '#').trim().charAt(0).toUpperCase();
                    const normalized = firstChar.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                    const letter = /^[A-Z]$/.test(normalized) ? normalized : '#';
                    if (!groupedClients[letter]) groupedClients[letter] = [];
                    groupedClients[letter].push(c);
                });

                const availableLetters = Object.keys(groupedClients).sort((a, b) => {
                    if (a === '#') return 1;
                    if (b === '#') return -1;
                    return a.localeCompare(b);
                });

                if (clientsAlphaNav) {
                    if (availableLetters.length) {
                        clientsAlphaNav.classList.remove('hidden');
                        clientsAlphaNav.innerHTML = availableLetters.map((l) => `
                            <button type="button" onclick="jumpToClientLetter('${l}')" class="w-8 h-8 rounded-xl text-xs font-bold bg-salmon-50 hover:bg-salmon-600 text-salmon-700 hover:text-white border border-salmon-200 transition flex items-center justify-center">
                                ${l}
                            </button>
                        `).join('');
                    } else {
                        clientsAlphaNav.classList.add('hidden');
                        clientsAlphaNav.innerHTML = '';
                    }
                }

                clientsGrid.innerHTML = availableLetters.map((letter) => `
                    <div id="clients-section-${letter}" class="space-y-2 scroll-mt-28">
                        <div class="flex items-center gap-2">
                            <span class="w-7 h-7 rounded-lg bg-salmon-600 text-white text-xs font-bold flex items-center justify-center shadow-sm">${letter}</span>
                            <div class="h-px flex-1 bg-salmon-100"></div>
                            <span class="text-[11px] font-medium text-warm-muted">${groupedClients[letter].length}</span>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            ${groupedClients[letter].map((c) => {
                                const { day, month } = parseClientBirthday(c.birthday);
                                const bdayFmt = day && month ? `${day}/${month}` : '';
                                return `<div class="bg-white border border-salmon-100 rounded-2xl p-4 flex items-center justify-between gap-2">
                                    <div class="min-w-0">
                                        <p class="font-semibold text-sm truncate">${comApelido(c.name)}</p>
                                        <p class="text-xs text-warm-muted truncate">${c.phone ? formatPhoneDisplay(c.phone) : 'Sem telefone'}</p>
                                        ${bdayFmt ? `<p class="text-[11px] mt-0.5 text-salmon-700 font-medium">Aniversário: ${bdayFmt}${month === curMonth && day === curDay ? (c.phone ? ` <button type="button" onclick="sendBirthdayWhatsApp('${c.name.replace(/'/g, "\\'")}', '${c.phone}')" title="Enviar feliz aniversário" class="text-base align-middle hover:scale-125 transition">🎂</button>` : ' 🎂') : ''}</p>` : ''}
                                    </div>
                                    <div class="flex items-center gap-1 shrink-0">
                                        ${c.phone ? `<button type="button" onclick="openWhatsApp('${c.phone}', 'Olá, ${c.name.replace(/'/g, "\\'")}! Tudo bem? Aqui é do Salão da Lu.')" class="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1.5 rounded-lg" title="WhatsApp"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i></button>` : ''}
                                        <button type="button" onclick="abrirHistorico('${c.id}')" class="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded-lg">Histórico</button>
                                        <button type="button" onclick="editClient('${c.id}')" class="text-[11px] font-semibold text-salmon-700 bg-salmon-50 hover:bg-salmon-100 px-2 py-1 rounded-lg">Editar</button>
                                        ${isCurrentUserAdmin() ? `<button type="button" onclick="deleteClient('${c.id}')" class="text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-lg">Excluir</button>` : ''}
                                    </div>
                                </div>`;
                            }).join('')}
                        </div>
                    </div>
                `).join('') || (searchRaw
                    ? `<p class="text-sm text-warm-muted">Nenhuma cliente encontrada para "${searchRaw}".</p>`
                    : '<p class="text-sm text-warm-muted">Nenhuma cliente cadastrada.</p>');
            }

            // Equipe
            const teamGrid = document.getElementById('team-grid');
            if (teamGrid) {
                teamGrid.innerHTML = visibleProfs.map((p) => `
                    <div class="bg-white border border-salmon-100 rounded-2xl p-4 flex items-center justify-between gap-3 ${p.blocked ? 'opacity-65' : ''}">
                        <div class="min-w-0">
                            <p class="font-semibold text-warm-text truncate">${p.name} ${p.blocked ? '<span class="text-[10px] text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">Bloqueada</span>' : ''}</p>
                            <p class="text-xs text-warm-muted truncate">${p.email}</p>
                        </div>
                        <div class="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                            <span class="text-xs font-bold text-salmon-700 bg-salmon-50 px-2 py-1 rounded-lg">${p.commission}%</span>
                            ${isAdmin ? `
                                <button type="button" onclick="editProf('${p.id}')" class="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-1 rounded-lg">Editar</button>
                                <button type="button" onclick="toggleProfBlock('${p.id}')" class="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-1 rounded-lg">${p.blocked ? 'Restaurar' : 'Bloquear'}</button>
                                <button type="button" onclick="deleteProf('${p.id}')" class="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-1 rounded-lg">Excluir</button>
                            ` : ''}
                        </div>
                    </div>`).join('') || '<p class="text-sm text-warm-muted">Nenhuma profissional cadastrada.</p>';
            }

            // Serviços & Métodos de Pagamento
            const servicesGrid = document.getElementById('services-grid');
            if (servicesGrid) {
                servicesGrid.innerHTML = (state.services || []).map((s) => `
                    <div class="bg-white border border-salmon-100 rounded-2xl p-4 flex items-center justify-between gap-2">
                        <div class="min-w-0"><p class="font-semibold text-sm truncate">${s.name}</p><p class="text-xs font-bold text-salmon-700">${fmtBRL(s.price)}</p></div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="editService('${s.id}')" class="text-[11px] font-semibold text-salmon-700 bg-salmon-50 px-2 py-1 rounded-lg">Editar</button>
                            ${isCurrentUserAdmin() ? `<button type="button" onclick="deleteService('${s.id}')" class="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-1 rounded-lg">Excluir</button>` : ''}
                        </div>
                    </div>`).join('') || '<p class="text-sm text-warm-muted">Nenhum serviço cadastrado.</p>';
            }
            const pmGrid = document.getElementById('payment-methods-grid');
            if (pmGrid) {
                pmGrid.innerHTML = (state.paymentMethods || []).map((pm) => `
                    <div class="bg-white border border-indigo-100 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                        <div class="min-w-0"><p class="font-semibold text-sm truncate">${pm.name || pm.type}</p><p class="text-[11px] text-warm-muted truncate">${[pm.brand, pm.machine].filter(Boolean).join(' • ') || pm.type} • Taxa ${Number(pm.fee || 0).toFixed(2).replace('.', ',')}%</p></div>
                        ${isAdmin ? `<div class="flex items-center gap-1 shrink-0"><button type="button" onclick="editPaymentMethod('${pm.id}')" class="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-1 rounded-lg">Editar</button><button type="button" onclick="deletePaymentMethod('${pm.id}')" class="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-1 rounded-lg">Excluir</button></div>` : ''}
                    </div>`).join('') || '<p class="text-sm text-warm-muted">Nenhum método cadastrado.</p>';
            }

            // Caixa
            const activeCaixaProfId = isAdmin ? (caixaProfFilter || 'all') : (myProf?.id || '__none__');
            const caixaProfSel = document.getElementById('caixa-prof-filter');
            if (caixaProfSel && isAdmin) {
                caixaProfSel.innerHTML = `<option value="all">Todos (Geral)</option>` + visibleProfs.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
                caixaProfSel.value = activeCaixaProfId;
            }
            const caixaPeriodSel = document.getElementById('caixa-period-filter');
            if (caixaPeriodSel) caixaPeriodSel.value = caixaPeriodFilter;
            toggleCaixaCustomPeriod();
            const caixaStart = document.getElementById('caixa-start-date')?.value || '';
            const caixaEnd = document.getElementById('caixa-end-date')?.value || '';
            const caixaTx = (state.transactions || []).filter((t) => {
                if (activeCaixaProfId !== 'all' && t.profId !== activeCaixaProfId && t.assistantProfId !== activeCaixaProfId) return false;
                return dateMatchesPeriod(t.date || '', caixaPeriodFilter, caixaStart, caixaEnd);
            }).slice().sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
            const caixaSummaryEl = document.getElementById('caixa-filter-summary');
            if (caixaSummaryEl) {
                const periodLabels = {
                    today: 'Hoje',
                    yesterday: 'Ontem',
                    '7d': 'Últimos 7 dias',
                    '15d': 'Últimos 15 dias',
                    '30d': 'Últimos 30 dias',
                    month: 'Mês corrente',
                    prev_month: 'Mês anterior',
                    all: 'Todo o período',
                    custom: 'Personalizado'
                };
                caixaSummaryEl.textContent = `${caixaTx.length} lançamento(s) • ${periodLabels[caixaPeriodFilter] || 'Mês corrente'}`;
            }
            lastCaixaRecords = caixaTx;
            const caixaRev = caixaTx.filter((t) => t.type === 'entrada').reduce((s, t) => s + Number(t.amount || 0), 0);
            const caixaExp = caixaTx.filter((t) => t.type === 'saida').reduce((s, t) => s + Number(t.amount || 0), 0);
            const caixaPending = activeCaixaProfId === 'all' ? totalPendingComm : getProfUnpaidItems(activeCaixaProfId).reduce((s, x) => s + x.remaining, 0);
            const caixaDiscounts = activeCaixaProfId === 'all' ? 0 : getProfDiscounts(activeCaixaProfId);
            const caixaKpis = document.getElementById('caixa-kpis');
            if (caixaKpis) {
                caixaKpis.innerHTML = `
                    <div class="bg-white border border-salmon-100 rounded-2xl p-3.5"><p class="text-[11px] text-warm-muted font-semibold">Entradas</p><p class="text-lg font-bold text-emerald-700">${fmtBRL(caixaRev)}</p></div>
                    <div class="bg-white border border-salmon-100 rounded-2xl p-3.5"><p class="text-[11px] text-warm-muted font-semibold">Saídas</p><p class="text-lg font-bold text-rose-600">${fmtBRL(caixaExp)}</p></div>
                    <div class="bg-white border border-salmon-100 rounded-2xl p-3.5"><p class="text-[11px] text-warm-muted font-semibold">Saldo</p><p class="text-lg font-bold">${fmtBRL(caixaRev - caixaExp)}</p></div>
                    ${!isCurrentUserAdmin() ? '' : `<div class="bg-white border border-salmon-100 rounded-2xl p-3.5"><p class="text-[11px] text-warm-muted font-semibold">Comissões em aberto (total)</p><p class="text-lg font-bold text-indigo-700">${fmtBRL(caixaPending)}</p></div>`}
                `;
            }
            const staffGrid = document.getElementById('caixa-staff-grid');
            if (staffGrid) {
                const listProfs = isAdmin ? visibleProfs : (myProf ? [myProf] : []);
                staffGrid.innerHTML = listProfs.map((p) => {
                    const pending = getProfUnpaidItems(p.id).reduce((s, x) => s + x.remaining, 0);
                    return `<div class="border border-salmon-100 rounded-xl p-3 bg-cream/60 flex items-center justify-between gap-2">
                        <div class="min-w-0"><p class="font-semibold text-xs truncate">${p.name}</p><p class="text-[11px] font-bold text-indigo-700">${fmtBRL(pending)}</p></div>
                        ${isAdmin && pending > 0.009 ? `<button type="button" onclick="openPayStaffModal('${p.id}')" class="text-[11px] font-semibold bg-indigo-600 text-white px-2.5 py-1 rounded-lg">Pagar</button>` : ''}
                    </div>`;
                }).join('') || '<p class="text-xs text-warm-muted">Sem comissões.</p>';
            }
            const txTbody = document.getElementById('transactions-tbody');
            if (txTbody) {
                txTbody.innerHTML = caixaTx.map((t) => `
                    <tr>
                        <td class="px-3 py-2 text-warm-muted whitespace-nowrap text-center">${fmtTxDateTime(t)}</td>
                        <td class="px-3 py-2 truncate text-left">${t.description}</td>
                        <td class="px-3 py-2 text-left"><span class="text-[10px] font-semibold px-2 py-0.5 rounded-md ${t.type === 'entrada' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">${t.type === 'entrada' ? 'Entrada' : 'Saída'}</span></td>
                        <td class="px-3 py-2 text-center font-semibold ${t.type === 'entrada' ? 'text-emerald-700' : 'text-rose-600'}">${fmtBRL(t.amount)}</td>
                        <td class="px-3 py-2 text-center whitespace-nowrap space-x-1">
                            ${Array.isArray(t.payoutDetails) ? `<button type="button" onclick="openStaffPayoutDetailWindow('${t.id}')" class="text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md">Ver</button>` : ''}
                            ${canUndoTransaction(t) ? `<button type="button" onclick="undoTransaction('${t.id}')" class="text-[10px] font-semibold text-rose-600 bg-rose-50 px-2 py-1 rounded-md">Desfazer</button>` : ''}
                        </td>
                    </tr>
                `).join('') || '<tr><td colspan="5" class="p-4 text-center text-warm-muted">Nenhum lançamento encontrado.</td></tr>';
            }
            if (activeTab === 'atendese') {
                renderAtendeseCalendar();
                renderAtendese();
            }
            if (activeTab === 'dashboard' || activeTab === 'financeiro') {
                renderCharts({ isIndividualView, rev, exp: expAll, pendingComm: totalPendingComm, discounts: profDiscounts, dashAppts, activeCaixaProfId, caixaRev, caixaExp, caixaPending, caixaDiscounts });
            }
            if (window.lucide) lucide.createIcons();
        }
