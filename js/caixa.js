        function setCaixaProfFilter(profId) {
            caixaProfFilter = profId || 'all';
            renderAll();
        }

        function setCaixaPeriodFilter(period) {
            caixaPeriodFilter = period || 'month';
            toggleCaixaCustomPeriod();
            renderAll();
        }

        function toggleCaixaCustomPeriod() {
            const isCustom = (document.getElementById('caixa-period-filter')?.value || caixaPeriodFilter) === 'custom';
            document.getElementById('caixa-custom-period-wrap')?.classList.toggle('hidden', !isCustom);
        }

        function formatPaymentMethodLabel(pm) {
            if (!pm) return '—';
            const feeTxt = Number(pm.fee || 0) > 0 ? `${Number(pm.fee).toFixed(2).replace('.', ',')}%` : '0%';
            const base = pm.name || pm.type || 'Método';
            const extra = [pm.brand, pm.machine].filter(Boolean).join(' • ');
            return `${base}${extra ? ` (${extra})` : ''} — ${feeTxt}`;
        }

        function getSelectedChargePaymentMethod() {
            const selId = document.getElementById('charge-method')?.value;
            const list = state.paymentMethods || [];
            return list.find((m) => m.id === selId) || list[0] || null;
        }

        function togglePaymentMethodCardFields() {
            const type = document.getElementById('pm-type')?.value || '';
            const isCard = type.toLowerCase().includes('cartão');
            document.getElementById('pm-card-fields')?.classList.toggle('hidden', !isCard);
        }

        function savePaymentMethod(e) {
            e.preventDefault();
            if (!isCurrentUserAdmin()) {
                showToast('Apenas administradores podem alterar métodos de pagamento.', 'error');
                return;
            }
            const id = document.getElementById('pm-id')?.value || '';
            const type = document.getElementById('pm-type').value;
            const isCard = type.toLowerCase().includes('cartão');
            const nameInput = (document.getElementById('pm-name').value || '').trim();
            const brand = isCard ? (document.getElementById('pm-brand').value || '').trim() : '';
            const machine = isCard ? (document.getElementById('pm-machine').value || '').trim() : '';
            const fee = Math.max(0, Number(document.getElementById('pm-fee').value) || 0);
            const name = nameInput || (isCard ? [type, brand, machine].filter(Boolean).join(' ') : type);

            if (!Array.isArray(state.paymentMethods)) state.paymentMethods = [];
            if (id) {
                const pm = state.paymentMethods.find((x) => x.id === id);
                if (pm) { pm.type = type; pm.name = name; pm.brand = brand; pm.machine = machine; pm.fee = fee; }
            } else {
                state.paymentMethods.push({ id: uid(), type, name, brand, machine, fee });
            }
            document.getElementById('pm-id').value = '';
            e.target.reset();
            togglePaymentMethodCardFields();
            closeModal('modal-payment-method');
            saveState(['paymentMethods']);
            showToast(id ? 'Método de cobrança atualizado!' : 'Método de cobrança cadastrado!');
        }

        function editPaymentMethod(id) {
            if (!isCurrentUserAdmin()) {
                showToast('Apenas administradores podem editar métodos de pagamento.', 'error');
                return;
            }
            const pm = (state.paymentMethods || []).find((x) => x.id === id);
            if (!pm) return;
            document.getElementById('pm-id').value = pm.id;
            document.getElementById('pm-type').value = pm.type || 'Pix';
            document.getElementById('pm-name').value = pm.name || '';
            document.getElementById('pm-brand').value = pm.brand || '';
            document.getElementById('pm-machine').value = pm.machine || '';
            document.getElementById('pm-fee').value = Number(pm.fee || 0);
            document.getElementById('modal-pm-title').textContent = 'Editar Método de Cobrança';
            togglePaymentMethodCardFields();
            openModal('modal-payment-method');
        }

        function deletePaymentMethod(id) {
            if (!isCurrentUserAdmin()) {
                showToast('Apenas administradores podem excluir métodos de pagamento.', 'error');
                return;
            }
            state.paymentMethods = (state.paymentMethods || []).filter((x) => x.id !== id);
            saveState(['paymentMethods']);
            showToast('Método de cobrança excluído.');
        }

        function openChargeModal(id) {
            venda = [];
            pref = 'venda';
            renderVenda();
            const appt = (state.appointments || []).find((a) => a.id === id);
            if (!appt) return;
            const paid = Number(appt.paidAmount || 0);
            const remaining = Math.max(0, Number(appt.price || 0) - paid);
            document.getElementById('charge-appt-id').value = appt.id;
            const pmSel = document.getElementById('charge-method');
            const methods = state.paymentMethods || [];
            if (pmSel) {
                pmSel.innerHTML = methods.length
                    ? methods.map((m) => `<option value="${m.id}">${formatPaymentMethodLabel(m)}</option>`).join('')
                    : `<option value="">Nenhum método cadastrado (vá em Serviços & Taxas)</option>`;
                const match = methods.find((m) => m.name === appt.paymentMethod || m.type === appt.paymentMethod);
                if (match) pmSel.value = match.id;
            }
            document.getElementById('charge-pass-fee').checked = false;
            const servicePriceEl = document.getElementById('charge-service-price');
            if (servicePriceEl) servicePriceEl.value = Number(appt.price || 0).toFixed(2);
            const assistCb = document.getElementById('charge-has-assistant');
            const assistSel = document.getElementById('charge-assistant-prof');
            const assistAmt = document.getElementById('charge-assistant-amount');
            const visibleProfs = (state.professionals || []).filter((p) => (p.email || '').toLowerCase() !== HIDDEN_MAINTENANCE_EMAIL);
            if (assistSel) {
                assistSel.innerHTML = `<option value="">Selecione...</option>` + visibleProfs.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
                assistSel.value = appt.assistantProfId || '';
            }
            if (assistAmt) assistAmt.value = appt.assistantAmount ? Number(appt.assistantAmount).toFixed(2) : '';
            if (assistCb) assistCb.checked = Boolean(appt.assistantProfId && Number(appt.assistantAmount || 0) > 0);
            toggleChargeAssistant();
            const chargeAmtEl = document.getElementById('charge-amount');
            if (chargeAmtEl) {
                chargeAmtEl.value = remaining.toFixed(2);
                chargeAmtEl.max = remaining.toFixed(2);
            }
            const summaryEl = document.getElementById('charge-summary');
            if (summaryEl) {
                summaryEl.innerHTML = `
                    <div><strong>Cliente:</strong> ${appt.clientName}</div>
                    <div><strong>Serviço:</strong> ${appt.serviceName} (${fmtBRL(appt.price)})</div>
                    ${paid > 0 ? `<div class="text-emerald-700"><strong>Já pago:</strong> ${fmtBRL(paid)} • <strong>Restante:</strong> ${fmtBRL(remaining)}</div>` : ''}
                    <div><strong>Horário:</strong> ${fmtDateTimeShort(appt.datetime)}</div>
                `;
            }
            updateChargeTotal();
            openModal('modal-charge');
        }

        function onChargeServicePriceInput() {
            const appt = (state.appointments || []).find((a) => a.id === document.getElementById('charge-appt-id').value);
            if (!appt) return;
            const paid = Number(appt.paidAmount || 0);
            const servicePriceEl = document.getElementById('charge-service-price');
            const newPrice = Math.max(paid, Number(servicePriceEl?.value || 0));
            const newRemaining = Math.max(0, newPrice - paid);
            const chargeAmtEl = document.getElementById('charge-amount');
            if (chargeAmtEl) {
                chargeAmtEl.max = newRemaining.toFixed(2);
                chargeAmtEl.value = newRemaining.toFixed(2);
            }
            updateChargeTotal();
        }

        function updateChargeTotal() {
            const appt = (state.appointments || []).find((a) => a.id === document.getElementById('charge-appt-id').value);
            if (!appt) return;
            const paid = Number(appt.paidAmount || 0);
            const servicePriceEl = document.getElementById('charge-service-price');
            const effectivePrice = servicePriceEl && servicePriceEl.value !== ''
                ? Math.max(paid, Number(servicePriceEl.value || 0))
                : Number(appt.price || 0);
            const remaining = Math.max(0, effectivePrice - paid);
            const chargeAmtEl = document.getElementById('charge-amount');
            let payNow = Math.max(0, Number(chargeAmtEl?.value || 0));
            const exceeds = payNow > remaining + 0.009;
            if (exceeds && chargeAmtEl) {
                payNow = remaining;
                chargeAmtEl.value = remaining.toFixed(2);
                showToast(`O valor não pode ser maior que o saldo devido (${fmtBRL(remaining)}).`, 'error');
            }
            const pm = getSelectedChargePaymentMethod();
            const passFee = document.getElementById('charge-pass-fee').checked;
            const feeRate = pm ? (Number(pm.fee || 0) / 100) : 0;
            const total = passFee ? payNow * (1 + feeRate) : payNow;
            const hint = document.getElementById('charge-remaining-hint');
            if (hint) {
                const leftAfter = Math.max(0, remaining - payNow);
                hint.classList.toggle('hidden', leftAfter <= 0.009);
                hint.textContent = `Pagamento parcial: restarão ${fmtBRL(leftAfter)} na Ficha.`;
            }
            document.getElementById('charge-total-preview').textContent = `Total a cobrar agora: ${fmtBRL(total)}${passFee && feeRate > 0 ? ' (c/ taxa)' : ''}`;
        }

        function confirmCharge(e) {
            const enviarZap = !e?.submitter?.dataset?.semZap;
            e.preventDefault();
            const appt = (state.appointments || []).find((a) => a.id === document.getElementById('charge-appt-id').value);
            if (!appt) return;
            const pm = getSelectedChargePaymentMethod();
            if (!pm) {
                showToast('Cadastre um método de cobrança na aba Serviços & Taxas primeiro.', 'error');
                return;
            }
            const paid = Number(appt.paidAmount || 0);
            const servicePriceEl = document.getElementById('charge-service-price');
            if (servicePriceEl && servicePriceEl.value !== '') {
                const adjusted = Math.max(paid, Number(servicePriceEl.value || 0));
                appt.price = Number(adjusted.toFixed(2));
            }
            const remaining = Math.max(0, Number(appt.price || 0) - paid);
            const payNow = Math.max(0, Number(document.getElementById('charge-amount')?.value || 0));
            if (payNow <= 0) { showToast('Informe um valor válido.', 'error'); return; }
            if (payNow > remaining + 0.009) {
                showToast(`Valor inválido: o saldo devido é de ${fmtBRL(remaining)}.`, 'error');
                return;
            }
            const method = pm.name || pm.type;
            const passFee = document.getElementById('charge-pass-fee').checked;
            const feeRate = Number(pm.fee || 0) / 100;
            const charged = passFee ? payNow * (1 + feeRate) : payNow;
            const net = passFee ? payNow : payNow * (1 - feeRate);

            const hasAssistant = Boolean(document.getElementById('charge-has-assistant')?.checked);
            const assistProfId = hasAssistant ? (document.getElementById('charge-assistant-prof')?.value || '') : '';
            const assistAmount = hasAssistant ? Math.max(0, Number(document.getElementById('charge-assistant-amount')?.value || 0)) : 0;
            const assistProf = assistProfId ? (state.professionals || []).find((p) => p.id === assistProfId) : null;
            if (assistProf && assistAmount > 0) {
                appt.assistantProfId = assistProf.id;
                appt.assistantProfName = assistProf.name;
                appt.assistantAmount = Number(assistAmount.toFixed(2));
                if (typeof appt.assistantPaidAmount !== 'number') appt.assistantPaidAmount = 0;
            } else if (!hasAssistant) {
                appt.assistantProfId = '';
                appt.assistantProfName = '';
                appt.assistantAmount = 0;
            }

            const newPaidTotal = Number(appt.paidAmount || 0) + payNow;
            appt.paidAmount = Number(newPaidTotal.toFixed(2));
            appt.paymentMethod = method;
            const nowTime = getNowTimeHHMM();
            if (!appt.billedDate) appt.billedDate = (appt.datetime || getTodayISO()).slice(0, 10);
            if (!appt.billedTime) appt.billedTime = nowTime;
            appt.paidDate = getTodayISO();
            appt.paidTime = nowTime;
            const remainingAfter = Math.max(0, Number(appt.price || 0) - appt.paidAmount);
            if (remainingAfter <= 0.01) {
                appt.status = 'Concluído';
                appt.chargedAmount = Number(charged.toFixed(2));
            } else {
                appt.status = 'Ficha';
            }
            const txId = uid();
            const paidAt = Date.now();
            const assistTag = (assistProf && assistAmount > 0) ? ` • Aux: ${assistProf.name} (${fmtBRL(assistAmount)})` : '';
            state.transactions.push({
                id: txId, date: getTodayISO(), time: nowTime, createdAt: paidAt,
                description: `${appt.serviceName} - ${appt.clientName} (${method}${remainingAfter > 0.01 ? ' • Parcial' : ''})${assistTag}`,
                type: 'entrada', paymentMethod: method, amount: Number(net.toFixed(2)), charged: Number(charged.toFixed(2)),
                apptId: appt.id, profId: appt.profId || '', payAmount: Number(payNow.toFixed(2)),
                assistantProfId: assistProf?.id || '', assistantProfName: assistProf?.name || '', assistantAmount: Number(assistAmount.toFixed(2))
            });
            const produtos = venda.map((i) => ({ ...i }));
            const vendaTotal = totalVenda();
            const vendaCobrada = passFee ? vendaTotal * (1 + feeRate) : vendaTotal;
            if (produtos.length) {
                produtos.forEach((i) => { const x = state.stock.find((p) => p.id === i.id); if (x) x.qty -= i.qtd; });
                state.transactions.push({ id: uid(), date: getTodayISO(), time: nowTime, createdAt: paidAt, type: 'entrada', paymentMethod: method,
                    description: `Venda: ${produtos.map((i) => `${i.qtd}x ${i.name}`).join(', ')} - ${appt.clientName} (${method})`,
                    amount: Number((passFee ? vendaTotal : vendaTotal * (1 - feeRate)).toFixed(2)), charged: Number(vendaCobrada.toFixed(2)), itens: produtos });
                venda = [];
            }
            appt.lastChargeTxId = txId;
            appt.lastChargeAt = paidAt;
            closeModal('modal-charge');
            saveState(['appointments', 'transactions', 'stock']);
            showToast(remainingAfter <= 0.01 ? `Quitado! Recebimento de ${fmtBRL(charged)} registrado.` : `Pagamento parcial de ${fmtBRL(charged)} registrado!`);

            if (appt.clientPhone) {
                const feeAmount = passFee ? charged - payNow : 0;
                const leftAfter = Math.max(0, Number(appt.price || 0) - appt.paidAmount);
                const lines = [
                    `Olá, ${appt.clientName}! Obrigado por escolher o Salão da Lu 💖`,
                    ``,
                    `*Resumo do atendimento:*`,
                    `• ${appt.serviceName}: ${fmtBRL(appt.price)}`,
                    ...(feeAmount > 0 ? [`• Taxa (${method}): ${fmtBRL(feeAmount)}`] : []),
                    ...(leftAfter > 0.01 ? [`• Saldo em aberto (Ficha): ${fmtBRL(leftAfter)}`] : []),
                    ...produtos.map((i) => `• ${i.qtd}x ${i.name}: ${fmtBRL(i.qtd * i.price)}`),
                    ...(vendaTotal ? [`• Total pago hoje: ${fmtBRL(charged + vendaCobrada)}`] : []),
                    `• Forma de pagamento: ${method}`,
                    `*Total cobrado agora: ${fmtBRL(charged)}*`
                ];
                if (enviarZap) openWhatsApp(appt.clientPhone, lines.join('\n'));
            }
        }

        function toggleChargeAssistant() {
            const checked = Boolean(document.getElementById('charge-has-assistant')?.checked);
            document.getElementById('charge-assistant-wrap')?.classList.toggle('hidden', !checked);
        }

        function canUndoTransaction(tx) {
            if (!tx || !tx.createdAt) return false;
            if (isCurrentUserAdmin()) return true;
            const elapsed = Date.now() - Number(tx.createdAt);
            const ONE_HOUR = 60 * 60 * 1000;
            const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;
            if (tx.itens) return elapsed <= ONE_HOUR;
            if (tx.type === 'entrada' && tx.apptId) return elapsed <= ONE_HOUR;
            if (tx.type === 'saida' && Array.isArray(tx.payoutDetails)) return false;
            if (tx.type === 'saida') return isCurrentUserAdmin();
            return false;
        }

        function undoTransaction(txId) {
            const tx = (state.transactions || []).find((t) => t.id === txId);
            if (!tx) return;
            if (!canUndoTransaction(tx)) {
                showToast('O prazo para desfazer este lançamento já expirou.', 'error');
                return;
            }
            if (tx.expenseKind === 'desconto_prof' && getProfDiscounts(tx.profId) < Number(tx.amount) - 0.009) {
                showToast('Este vale já foi descontado: desfaça primeiro o pagamento da comissão.', 'error');
                return;
            }
            (tx.itens || []).forEach((i) => { const x = state.stock.find((p) => p.id === i.id); if (x) x.qty += i.qtd; });
            if (tx.type === 'entrada' && tx.apptId) {
                const appt = (state.appointments || []).find((a) => a.id === tx.apptId);
                if (appt && (Number(appt.staffPaidAmount) > 0 || Number(appt.assistantPaidAmount) > 0)) {
                    showToast('Comissão já paga: desfaça primeiro o pagamento da comissão.', 'error');
                    return;
                }
                if (appt) {
                    const nextPaid = Math.max(0, Number(appt.paidAmount || 0) - Number(tx.payAmount || tx.amount || 0));
                    appt.paidAmount = Number(nextPaid.toFixed(2));
                    appt.status = nextPaid > 0.009 ? 'Ficha' : 'Agendado';
                    if (nextPaid <= 0.009) appt.paidDate = '';
                }
            } else if (tx.type === 'saida' && Array.isArray(tx.payoutDetails)) {
                tx.payoutDetails.forEach((d) => {
                    const appt = (state.appointments || []).find((a) => a.id === d.apptId);
                    if (appt) {
                        if (d.isAssistant) {
                            appt.assistantPaidAmount = Number(Math.max(0, Number(appt.assistantPaidAmount || 0) - Number(d.paid || 0)).toFixed(2));
                        } else {
                            appt.staffPaidAmount = Number(Math.max(0, Number(appt.staffPaidAmount || 0) - Number(d.paid || 0)).toFixed(2));
                        }
                    }
                });
            }
            state.transactions = (state.transactions || []).filter((t) => t.id !== txId);
            saveState(['appointments', 'transactions', 'stock']);
            showToast('Lançamento desfeito com sucesso.');
        }

        function openStaffPayoutDetailWindow(txId) {
            const tx = (state.transactions || []).find((t) => t.id === txId);
            if (!tx || !Array.isArray(tx.payoutDetails)) return;
            const win = window.open('', '_blank', 'width=760,height=620');
            if (!win) { showToast('Permita pop-ups para visualizar o comprovante.', 'error'); return; }
            const rows = tx.payoutDetails.map((d) => `
                <tr>
                    <td>${fmtDateTimeShort(d.datetime)}</td>
                    <td>${d.clientName}</td>
                    <td>${d.serviceName}</td>
                    <td>${fmtBRL(d.charged)}</td>
                    <td><strong>${fmtBRL(d.paid)}</strong></td>
                </tr>
            `).join('');
            const htmlDoc = [
                '<!DOCTYPE html><html><head><title>Comprovante de Pagamento - Salão da Lu</title>',
                '<style>body{font-family:Inter,Arial,sans-serif;padding:24px;color:#3D3130}h2{margin:0 0 6px}p{margin:0 0 14px;color:#7A6866;font-size:13px}table{width:100%;border-collapse:collapse;font-size:13px;margin-top:12px}th,td{border:1px solid #F7D1C4;padding:8px;text-align:left}th{background:#FDE8E1;color:#A84246}.total{margin-top:16px;font-size:16px;font-weight:bold;text-align:right;color:#047857}</style>',
                '</head><body>',
                `<h2>Comprovante de Pagamento — ${tx.profName || 'Profissional'}</h2>`,
                `<p>Pagamento realizado em: ${tx.time || fmtTimeFromTS(tx.createdAt) ? `${tx.time || fmtTimeFromTS(tx.createdAt)} - ` : ''}${tx.date ? `${tx.date.slice(8, 10)}/${tx.date.slice(5, 7)}/${tx.date.slice(0, 4)}` : '-'} • Salão da Lu (BellaGestão V1)</p>`,
                '<table><thead><tr><th>Hora/Data</th><th>Cliente</th><th>Serviço</th><th>Valor Cobrado</th><th>Valor Pago</th></tr></thead>',
                `<tbody>${rows}</tbody></table>`,
                `<div class="total">Total pago: ${fmtBRL(tx.amount)}</div>`,
                '<\/body><\/html>'
            ].join('');
            win.document.open();
            win.document.write(htmlDoc);
            win.document.close();
            win.focus();
        }

        function saveExpense(e) {
            e.preventDefault();
            const profId = document.getElementById('expense-prof')?.value || '';
            const prof = profId ? (state.professionals || []).find((p) => p.id === profId) : null;
            const rawDesc = document.getElementById('expense-desc').value.trim();
            state.transactions.push({
                id: uid(),
                date: document.getElementById('expense-date').value || getTodayISO(),
                time: getNowTimeHHMM(),
                createdAt: Date.now(),
                description: prof ? `${rawDesc} (Desconto: ${prof.name})` : rawDesc,
                type: 'saida',
                expenseKind: prof ? 'desconto_prof' : 'geral',
                profId: prof?.id || '',
                profName: prof?.name || '',
                amount: Number(document.getElementById('expense-amount').value) || 0
            });
            e.target.reset();
            closeModal('modal-expense');
            saveState(['transactions']);
            showToast(prof ? `Desconto lançado para ${prof.name}!` : 'Despesa lançada!');
        }

        function getProfDiscounts(profId) {
            return (state.transactions || [])
                .filter((t) => t.type === 'saida' && t.expenseKind === 'desconto_prof' && t.profId === profId)
                .reduce((s, t) => s + Number(t.amount || 0), 0)
                - (state.transactions || []).filter((t) => t.profId === profId).reduce((s, t) => s + Number(t.discountApplied || 0), 0);
        }

        function getProfUnpaidItems(profId) {
            if (!profId) return [];
            const prof = (state.professionals || []).find((p) => p.id === profId);
            const items = [];

            (state.appointments || []).forEach((a) => {
                if (!a || a.isBlocked || a.status === 'Cancelado' || a.status === 'Não compareceu') return;
                const paidBase = Number(a.paidAmount || 0);
                if (paidBase <= 0.009) return;

                if (a.profId === profId) {
                    const commRate = Number(a.commission ?? prof?.commission ?? 0) / 100;
                    const parteAux = a.assistantProfId && a.assistantProfId !== profId ? Number(a.assistantAmount || 0) : 0;
                    const grossComm = Math.max(0, paidBase * commRate - parteAux);
                    const alreadyPaid = Number(a.staffPaidAmount || 0);
                    const remaining = Math.max(0, Number((grossComm - alreadyPaid).toFixed(2)));
                    if (remaining > 0.009) {
                        items.push({
                            apptId: a.id,
                            datetime: a.datetime,
                            clientName: a.clientName || 'Cliente',
                            serviceName: a.serviceName || 'Serviço',
                            charged: paidBase,
                            remaining,
                            isAssistant: false
                        });
                    }
                }

                if (a.assistantProfId === profId && Number(a.assistantAmount || 0) > 0) {
                    const assistGross = Number(a.assistantAmount || 0);
                    const assistPaid = Number(a.assistantPaidAmount || 0);
                    const remaining = Math.max(0, Number((assistGross - assistPaid).toFixed(2)));
                    if (remaining > 0.009) {
                        items.push({
                            apptId: a.id,
                            datetime: a.datetime,
                            clientName: a.clientName || 'Cliente',
                            serviceName: `${a.serviceName || 'Serviço'} (Auxiliar)`,
                            charged: paidBase,
                            remaining,
                            isAssistant: true
                        });
                    }
                }
            });

            return items;
        }

        function openPayStaffModal(profId) {
            if (!isCurrentUserAdmin()) { showToast('Apenas administradores.', 'error'); return; }
            if (!isCurrentUserAdmin()) {
                showToast('Apenas administradores podem pagar comissões.', 'error');
                return;
            }
            const prof = (state.professionals || []).find((p) => p.id === profId);
            if (!prof) return;
            const items = getProfUnpaidItems(profId);
            const total = items.reduce((s, x) => s + Number(x.remaining || 0), 0);

            const idEl = document.getElementById('pay-staff-id');
            const titleEl = document.getElementById('pay-staff-title');
            const itemsEl = document.getElementById('pay-staff-items');
            const totalEl = document.getElementById('pay-staff-total-preview');

            if (idEl) idEl.value = prof.id;
            if (titleEl) titleEl.textContent = `Pagar ${prof.name}`;
            if (itemsEl) {
                itemsEl.innerHTML = items.length
                    ? items.map((d) => `
                        <div class="flex items-center justify-between gap-2 bg-cream border border-salmon-100 rounded-xl px-3 py-2">
                            <div class="min-w-0">
                                <p class="font-semibold truncate">${d.clientName} — ${d.serviceName}</p>
                                <p class="text-[10px] text-warm-muted">${fmtDateTimeShort(d.datetime)}</p>
                            </div>
                            <span class="font-bold text-indigo-700 shrink-0">${fmtBRL(d.remaining)}</span>
                        </div>
                    `).join('')
                    : '<p class="text-warm-muted text-center py-3">Nenhuma comissão pendente.</p>';
            }
            if (totalEl) totalEl.textContent = `Comissão: ${fmtBRL(total)} • Vales: ${fmtBRL(Math.min(total, getProfDiscounts(profId)))} • A pagar: ${fmtBRL(Math.max(0, total - getProfDiscounts(profId)))}`;
            openModal('modal-pay-staff');
        }

        function confirmStaffPayout(e) {
            e.preventDefault();
            if (!isCurrentUserAdmin()) { showToast('Apenas administradores.', 'error'); return; }
            e.preventDefault();
            if (!isCurrentUserAdmin()) {
                showToast('Apenas administradores podem confirmar pagamentos.', 'error');
                return;
            }
            const profId = document.getElementById('pay-staff-id')?.value || '';
            const prof = (state.professionals || []).find((p) => p.id === profId);
            if (!prof) return;
            const items = getProfUnpaidItems(profId);
            if (!items.length) {
                closeModal('modal-pay-staff');
                return;
            }

            const payoutDetails = [];
            let totalPaid = 0;

            items.forEach((d) => {
                const appt = (state.appointments || []).find((a) => a.id === d.apptId);
                if (!appt) return;
                const amount = Number(d.remaining || 0);
                if (d.isAssistant) {
                    appt.assistantPaidAmount = Number((Number(appt.assistantPaidAmount || 0) + amount).toFixed(2));
                } else {
                    appt.staffPaidAmount = Number((Number(appt.staffPaidAmount || 0) + amount).toFixed(2));
                }
                totalPaid += amount;
                payoutDetails.push({
                    apptId: appt.id,
                    datetime: appt.datetime,
                    clientName: appt.clientName,
                    serviceName: d.serviceName,
                    charged: d.charged,
                    paid: amount,
                    isAssistant: d.isAssistant
                });
            });

            const desconto = Number(Math.min(totalPaid, Math.max(0, getProfDiscounts(profId))).toFixed(2));
            if (totalPaid > 0) {
                state.transactions.push({
                    id: uid(),
                    date: getTodayISO(),
                    time: getNowTimeHHMM(),
                    createdAt: Date.now(),
                    description: `Pagamento comissão - ${prof.name}`,
                    type: 'saida',
                    expenseKind: 'comissao',
                    profId: prof.id,
                    profName: prof.name,
                    amount: Number((totalPaid - desconto).toFixed(2)),
                    discountApplied: desconto,
                    payoutDetails
                });
            }

            closeModal('modal-pay-staff');
            saveState(['appointments', 'transactions']);
            showToast(`Pagamento de ${fmtBRL(totalPaid - desconto)} registrado para ${prof.name}!`);
        }

        function renderCharts({ isIndividualView, rev, exp, pendingComm, discounts, dashAppts, activeCaixaProfId, caixaRev, caixaExp, caixaPending, caixaDiscounts }) {
            if (typeof Chart === 'undefined') return;
            const c1El = document.getElementById('dash-chart-1');
            const c2El = document.getElementById('dash-chart-2');
            const ccEl = document.getElementById('caixa-chart');
            const c1Title = document.getElementById('dash-chart-1-title');
            const c2Title = document.getElementById('dash-chart-2-title');
            const ccTitle = document.getElementById('caixa-chart-title');

            if (c1El) {
                if (dashChart1) dashChart1.destroy();
                if (isIndividualView) {
                    if (c1Title) c1Title.textContent = 'Atendimentos por Status';
                    const counts = { Agendado: 0, Concluído: 0, Ficha: 0 };
                    dashAppts.forEach((a) => {
                        if (a.isBlocked) return;
                        if (a.status === 'Agendado') counts.Agendado++;
                        else if (a.status === 'Concluído') counts.Concluído++;
                        else if (a.status === 'Ficha' || a.status === 'Fixa') counts.Ficha++;
                    });
                    dashChart1 = new Chart(c1El, {
                        type: 'bar',
                        data: {
                            labels: ['Agendados', 'Concluídos', 'Ficha'],
                            datasets: [{ label: 'Atendimentos', data: [counts.Agendado, counts.Concluído, counts.Ficha], backgroundColor: ['#F28482', '#10B981', '#F59E0B'], borderRadius: 8 }]
                        },
                        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
                    });
                } else {
                    if (c1Title) c1Title.textContent = 'Entradas vs. Saídas';
                    dashChart1 = new Chart(c1El, {
                        type: 'bar',
                        data: {
                            labels: ['Entradas', 'Saídas', 'Saldo'],
                            datasets: [{ label: 'R$', data: [rev, exp, rev - exp], backgroundColor: ['#10B981', '#F43F5E', '#6366F1'], borderRadius: 8 }]
                        },
                        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
                    });
                }
            }

            if (c2El) {
                if (dashChart2) dashChart2.destroy();
                if (c2Title) c2Title.textContent = 'Formas de Pagamento (mês)';
                const pmTotals = {};
                const porId = new Map(dashAppts.map((a) => [a.id, a]));
                (state.transactions || []).filter((t) => t.type === 'entrada' && porId.has(t.apptId) && (t.date || '').startsWith(getTodayISO().slice(0, 7))).forEach((t) => {
                    const key = t.paymentMethod || porId.get(t.apptId).paymentMethod || 'Outro';
                    pmTotals[key] = (pmTotals[key] || 0) + Number(t.charged || t.amount || 0);
                });
                const labels = Object.keys(pmTotals);
                dashChart2 = new Chart(c2El, {
                    type: 'doughnut',
                    data: {
                        labels: labels.length ? labels : ['Sem recebimentos'],
                        datasets: [{ data: labels.length ? Object.values(pmTotals) : [1], backgroundColor: labels.length ? ['#F28482', '#6366F1', '#10B981', '#F59E0B', '#0EA5E9', '#EC4899'] : ['#F3E8E5'] }]
                    },
                    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } }
                });
            }

            if (ccEl) {
                if (caixaChart) {
                    caixaChart.destroy();
                    caixaChart = null;
                }
                const isCaixaIndividual = activeCaixaProfId !== 'all' && activeCaixaProfId !== '__none__';
                const profObj = isCaixaIndividual ? (state.professionals || []).find((p) => p.id === activeCaixaProfId) : null;
                if (ccTitle) {
                    ccTitle.textContent = isCaixaIndividual
                        ? `Comissões vs. Descontos${profObj ? ` — ${profObj.name}` : ''}`
                        : 'Entradas vs. Saídas do Caixa';
                }
                const drawCaixaChart = () => {
                    const canvas = document.getElementById('caixa-chart');
                    if (!canvas || canvas.offsetParent === null) return;
                    const rect = canvas.getBoundingClientRect();
                    if (rect.width <= 0 || rect.height <= 0) return;
                    if (caixaChart) {
                        caixaChart.destroy();
                        caixaChart = null;
                    }
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;
                    const pendingVal = Math.max(0, Number(caixaPending || 0));
                    const discountVal = Math.max(0, Number(caixaDiscounts || 0));
                    const paidOutVal = (lastCaixaRecords || []).filter((t) => Array.isArray(t.payoutDetails)).reduce((v, t) => v + Number(t.amount || 0), 0);
                    const netPending = Math.max(0, pendingVal - discountVal);
                    const revVal = Math.max(0, Number(caixaRev || 0));
                    const expVal = Math.max(0, Number(caixaExp || 0));
                    const useIndividualPaidFallback = isCaixaIndividual && pendingVal === 0 && discountVal === 0 && expVal > 0;
                    if (ccTitle && isCaixaIndividual) {
                        ccTitle.textContent = useIndividualPaidFallback
                            ? `Comissões Pagas vs. Descontos${profObj ? ` — ${profObj.name}` : ''}`
                            : `Comissões vs. Descontos${profObj ? ` — ${profObj.name}` : ''}`;
                    }
                    caixaChart = new Chart(ctx, {
                        type: 'bar',
                        data: isCaixaIndividual
                            ? (useIndividualPaidFallback
                                ? {
                                    labels: ['Comissão paga', 'Vales e outras saídas', 'Total Saídas'],
                                    datasets: [{
                                        label: 'R$',
                                        data: [paidOutVal, Math.max(0, expVal - paidOutVal), expVal],
                                        backgroundColor: ['#10B981', '#F43F5E', '#6366F1'],
                                        borderRadius: 8
                                    }]
                                }
                                : {
                                    labels: ['A receber', 'Descontos', 'Líquido'],
                                    datasets: [{
                                        label: 'R$',
                                        data: [pendingVal, discountVal, netPending],
                                        backgroundColor: ['#6366F1', '#F43F5E', '#10B981'],
                                        borderRadius: 8
                                    }]
                                })
                            : {
                                labels: ['Entradas', 'Saídas', 'Saldo'],
                                datasets: [{
                                    label: 'R$',
                                    data: [revVal, expVal, revVal - expVal],
                                    backgroundColor: ['#10B981', '#F43F5E', '#3D3130'],
                                    borderRadius: 8
                                }]
                            },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            animation: false,
                            plugins: { legend: { display: false } },
                            scales: { y: { beginAtZero: true } }
                        }
                    });
                };
                requestAnimationFrame(drawCaixaChart);
            }
        }
