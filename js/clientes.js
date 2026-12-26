        function jumpToClientLetter(letter) {
            const target = document.getElementById(`clients-section-${letter}`);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function clearClientsSearch() {
            const input = document.getElementById('clients-search-input');
            if (input) input.value = '';
            renderAll();
        }

        function saveClient(e) {
            e.preventDefault();
            const id = document.getElementById('client-id')?.value || '';
            const name = limpar((document.getElementById('client-name')?.value || '').trim());
            const rawPhone = (document.getElementById('client-phone')?.value || '').trim();
            const validPhone = normalizePhone11(rawPhone);
            if (!name) { showToast('Informe o nome da cliente.', 'error'); return; }
            if (!validPhone) { showToast('Informe um WhatsApp válido com 11 dígitos.', 'error'); return; }
            const bDay = document.getElementById('client-birth-day')?.value || '';
            const bMonth = document.getElementById('client-birth-month')?.value || '';
            const birthday = (bDay && bMonth) ? `${bMonth}-${bDay}` : '';
            const address = (document.getElementById('client-address')?.value || '').trim();

            if (!Array.isArray(state.clients)) state.clients = [];
            if (state.clients.some((c) => c.id !== id && (c.name || '').toLowerCase() === name.toLowerCase())) { showToast('Já existe cliente com esse nome. Diferencie com sobrenome ou apelido.', 'error'); return; }
            const keys = ['clients'];
            if (id) {
                const c = state.clients.find((x) => x.id === id);
                if (c) {
                    const antigo = (c.name || '').toLowerCase();
                    state.appointments.forEach((a) => { if (!a.isBlocked && (a.clientName || '').toLowerCase() === antigo) { a.clientName = name; a.clientPhone = validPhone; } });
                    c.apelido = limpar((document.getElementById('client-apelido')?.value || '').trim());
                    const nasc = birthday && (c.birthday || '').endsWith(birthday) ? c.birthday : birthday;
                    Object.assign(c, { name, phone: validPhone, birthday: nasc, address });
                    keys.push('appointments');
                }
            } else {
                state.clients.push({ apelido: limpar((document.getElementById('client-apelido')?.value || '').trim()), id: uid(), name, phone: validPhone, birthday, address });
            }
            if (document.getElementById('client-id')) document.getElementById('client-id').value = '';
            e.target.reset();
            closeModal('modal-client');
            saveState(keys);
            showToast(id ? 'Cliente atualizada!' : 'Cliente cadastrada!');
        }

        function editClient(id) {
            populateBirthdayDaySelect();
            const c = (state.clients || []).find((x) => x.id === id);
            if (!c) return;
            document.getElementById('client-id').value = c.id;
            document.getElementById('client-name').value = c.name || '';
            document.getElementById('client-phone').value = c.phone || '';
            const { day, month } = parseClientBirthday(c.birthday);
            if (document.getElementById('client-birth-day')) document.getElementById('client-birth-day').value = day;
            if (document.getElementById('client-birth-month')) document.getElementById('client-birth-month').value = month;
            if (document.getElementById('client-address')) document.getElementById('client-address').value = c.address || '';
            document.getElementById('modal-client-title').textContent = 'Editar Cliente';
            document.getElementById('client-apelido').value = c.apelido || '';
            openModal('modal-client');
        }

        function deleteClient(id) {
            if (!isCurrentUserAdmin()) { showToast('Apenas administradores podem excluir.', 'error'); return; }
            const c = (state.clients || []).find((x) => x.id === id);
            if (!c) return;
            document.getElementById('delete-client-id').value = c.id;
            const msgEl = document.getElementById('delete-client-msg');
            if (msgEl) msgEl.textContent = `Deseja realmente excluir "${c.name}"? O histórico de agendamentos não será apagado.`;
            openModal('modal-confirm-delete-client');
        }

        function confirmDeleteClient() {
            if (!isCurrentUserAdmin()) { showToast('Apenas administradores podem excluir.', 'error'); return; }
            const id = document.getElementById('delete-client-id')?.value || '';
            if (!id) return;
            state.clients = (state.clients || []).filter((c) => c.id !== id);
            closeModal('modal-confirm-delete-client');
            saveState(['clients']);
            showToast('Cliente excluída.');
        }

        function parseClientBirthday(bday) {
            if (!bday) return { day: '', month: '' };
            const s = String(bday).trim();
            if (s.length >= 10 && s[4] === '-' && s[7] === '-') {
                return { month: s.slice(5, 7), day: s.slice(8, 10) };
            }
            if (s.length === 5 && s[2] === '-') {
                return { month: s.slice(0, 2), day: s.slice(3, 5) };
            }
            return { day: '', month: '' };
        }

        function isClientBirthdayOn(clientName, isoDate, phone) {
            const targetName = (clientName || '').trim().toLowerCase();
            if (!targetName || !isoDate) return false;
            const dateStr = String(isoDate).trim();
            const targetMonth = dateStr.length >= 10 && dateStr[4] === '-' && dateStr[7] === '-'
                ? dateStr.slice(5, 7)
                : (dateStr.length === 5 && dateStr[2] === '-' ? dateStr.slice(0, 2) : '');
            const targetDay = dateStr.length >= 10 && dateStr[4] === '-' && dateStr[7] === '-'
                ? dateStr.slice(8, 10)
                : (dateStr.length === 5 && dateStr[2] === '-' ? dateStr.slice(3, 5) : '');
            if (!targetMonth || !targetDay) return false;
            const client = phone ? (state.clients || []).find((c) => (c.name || '').trim().toLowerCase() === targetName && c.phone === phone) : acharCliente(clientName);
            if (!client || !client.birthday) return false;
            const { day, month } = parseClientBirthday(client.birthday);
            return day === targetDay && month === targetMonth;
        }

        function populateBirthdayDaySelect() {
            const ids = ['client-birth-day', 'appt-client-birth-day'];
            ids.forEach((id) => {
                const sel = document.getElementById(id);
                if (!sel || sel.options.length > 1) return;
                for (let d = 1; d <= 31; d++) {
                    const dd = String(d).padStart(2, '0');
                    const opt = document.createElement('option');
                    opt.value = dd;
                    opt.textContent = dd;
                    sel.appendChild(opt);
                }
            });
        }

        function abrirHistorico(id) {
            const c = state.clients.find((x) => x.id === id);
            if (!c) return;
            const todos = atendimentosDe(c);
            const visitas = todos.filter(foiAtendida);
            const linhas = todos.map((a) => `<div class="py-2 border-b border-slate-100"><p class="font-semibold">${dataBR(a.datetime)} • ${a.serviceName}</p>
                <p class="text-xs text-slate-500">${a.profName || '—'} • ${fmtBRL(a.price)} • ${a.status}</p></div>`).join('');
            janela(comApelido(c.name), `<p class="mb-2">${visitas.length} atendimento(s) • Total pago: ${fmtBRL(todos.reduce((v, a) => v + Number(a.paidAmount || 0), 0))}</p>
                <label class="text-xs font-semibold">Coloração, alergias e observações</label>
                <textarea id="ficha-notas" rows="3" class="w-full border border-slate-200 rounded-lg p-2">${c.notas || ''}</textarea>
                <button type="button" onclick="salvarNotas('${c.id}')" class="text-xs font-semibold bg-slate-800 text-white rounded-lg px-3 py-1.5 mb-2">Salvar anotações</button>
                ${linhas || '<p class="text-slate-500">Sem atendimentos.</p>'}`);
        }

        function salvarNotas(id) {
            const c = state.clients.find((x) => x.id === id);
            if (!c) return;
            c.notas = limpar(document.getElementById('ficha-notas').value.trim());
            saveState(['clients']);
            showToast('Anotações salvas.');
        }

        function abrirSemRetorno() {
            const hoje = getTodayISO();
            const lista = state.clients.map((c) => {
                const todos = atendimentosDe(c);
                const ultimo = todos.find(foiAtendida);
                const marcado = todos.some((a) => a.status === 'Agendado' && a.datetime.slice(0, 10) >= hoje);
                const dias = ultimo ? Math.floor((new Date(`${hoje}T12:00`) - new Date(`${ultimo.datetime.slice(0, 10)}T12:00`)) / 86400000) : 0;
                return { c, ultimo, dias, marcado };
            }).filter((x) => x.dias > 60 && !x.marcado).sort((a, b) => a.dias - b.dias);
            const linhas = lista.map(({ c, ultimo, dias }) => `<div class="flex justify-between items-center gap-2 py-2 border-b border-slate-100">
                <div><p class="font-semibold">${comApelido(c.name)}</p><p class="text-xs text-slate-500">${dias} dias • ${ultimo.serviceName}</p>
                ${c.contatoEm ? `<p class="text-[11px] text-emerald-700">Contato aberto em ${dataBR(c.contatoEm)} por ${c.contatoPor}</p>` : ''}</div>
                ${c.phone ? `<button type="button" onclick="chamarCliente('${c.id}')" class="text-xs font-semibold bg-emerald-600 text-white rounded-lg px-3 py-1.5">WhatsApp</button>` : ''}</div>`).join('');
            janela('Sem retorno há mais de 60 dias', linhas || '<p class="text-slate-500">Nenhuma cliente nesta situação.</p>');
        }

        function chamarCliente(id) {
            const c = state.clients.find((x) => x.id === id);
            if (!c) return;
            openWhatsApp(c.phone, `Olá, ${c.name}! Sentimos sua falta no Salão da Lu. Quer agendar um horário?`);
            c.contatoEm = getTodayISO();
            c.contatoPor = limpar(getCurrentUserProf()?.name || currentSession?.email || 'Sistema');
            saveState(['clients']);
            abrirSemRetorno();
        }

        function acharCliente(nome) {
            const iguais = (state.clients || []).filter((c) => (c.name || '').trim().toLowerCase() === (nome || '').trim().toLowerCase());
            if (iguais.length < 2) return iguais[0] || null;
            return iguais.find((c) => c.id === document.getElementById('appt-client')?.dataset.clientId) || null;
        }

        function getClientPendingDebt(clientName, phone = acharCliente(clientName)?.phone) {
            const target = (clientName || '').trim().toLowerCase();
            if (!target) return 0;
            return (state.appointments || [])
                .filter((a) => !a.isBlocked && (a.status === 'Ficha' || a.status === 'Fixa') && (a.clientName || '').trim().toLowerCase() === target)
                .reduce((sum, a) => sum + Math.max(0, Number(a.price || 0) - Number(a.paidAmount || 0)), 0);
        }

        function checkClientRegistration() {
            const nameRaw = (document.getElementById('appt-client')?.value || '').trim();
            const name = nameRaw.toLowerCase();
            const wrap = document.getElementById('appt-new-client-phone-wrap');
            const phoneInput = document.getElementById('appt-client-phone');
            if (wrap && phoneInput) {
                const exists = (state.clients || []).some((c) => (c.name || '').trim().toLowerCase() === name);
                const show = Boolean(name) && !exists;
                wrap.classList.toggle('hidden', !show);
                phoneInput.required = show;
            }

            const editId = document.getElementById('appt-edit-id')?.value || '';
            const debtWrap = document.getElementById('appt-debt-warning-wrap');
            const debtText = document.getElementById('appt-debt-warning-text');
            const debtConfirm = document.getElementById('appt-debt-confirm');
            const debt = !editId ? getClientPendingDebt(nameRaw) : 0;
            if (debtWrap && debtText && debtConfirm) {
                const hasDebt = debt > 0;
                debtWrap.classList.toggle('hidden', !hasDebt);
                debtConfirm.required = hasDebt;
                if (!hasDebt) debtConfirm.checked = false;
                if (hasDebt) {
                    debtText.textContent = `Atenção: ${nameRaw} possui ${fmtBRL(debt)} em aberto (Ficha). Confirme para agendar mesmo assim.`;
                }
            }

            const bdayWrap = document.getElementById('appt-birthday-warning-wrap');
            const dtVal = (document.getElementById('appt-datetime')?.value || getTodayISO()).slice(0, 10);
            if (bdayWrap) {
                bdayWrap.classList.toggle('hidden', !isClientBirthdayOn(nameRaw, dtVal));
            }
        }

        function sendBirthdayWhatsApp(name, phone) {
            openWhatsApp(phone, `Olá, ${name}! Feliz aniversário! 🎉🎂\n\nA equipe do Salão da Lu deseja um dia maravilhoso, cheio de saúde, alegria e sucesso! 💖`);
        }

        function renderClientSuggestions() {
            const input = document.getElementById('appt-client');
            const box = document.getElementById('appt-client-suggestions');
            if (!input || !box) return;
            const q = input.value.trim().toLowerCase();
            const list = (state.clients || []).filter((c) => !q || (c.name || '').toLowerCase().includes(q)).slice(0, 8);
            if (!list.length) {
                box.classList.add('hidden');
                box.innerHTML = '';
                return;
            }
            box.innerHTML = list.map((c) => `
                <button type="button" onmousedown="selectClientSuggestion('${c.id}')" class="w-full text-left px-3 py-2 hover:bg-salmon-50 flex items-center justify-between gap-2">
                    <span class="font-semibold text-warm-text truncate">${comApelido(c.name)}</span>
                    <span class="text-[10px] text-warm-muted shrink-0">${c.phone || ''}</span>
                </button>
            `).join('');
            box.classList.remove('hidden');
        }

        function selectClientSuggestion(id) {
            const input = document.getElementById('appt-client');
            const c = state.clients.find((x) => x.id === id);
            if (!c) return;
            const name = c.name;
            if (input) input.dataset.clientId = id;
            const box = document.getElementById('appt-client-suggestions');
            if (input) input.value = name;
            if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
            checkClientRegistration();
        }
