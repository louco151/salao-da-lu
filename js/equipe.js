        function getCurrentUserProf() {
            const email = (currentSession.email || '').toLowerCase();
            if (!email) return null;
            return (state.professionals || []).find((p) => (p.email || '').toLowerCase() === email) || null;
        }

        function getProfColor(profId) {
            const visibleProfs = (state.professionals || []).filter((p) => (p.email || '').toLowerCase() !== HIDDEN_MAINTENANCE_EMAIL);
            const idx = visibleProfs.findIndex((p) => p.id === profId);
            return PROF_COLORS[(idx >= 0 ? idx : 0) % PROF_COLORS.length];
        }

        function updateDeleteProfBtn() {
            const ack = Boolean(document.getElementById('delete-prof-ack')?.checked);
            const btn = document.getElementById('delete-prof-next-btn');
            if (!btn) return;
            btn.disabled = !ack;
            btn.textContent = deleteProfStep >= 4 ? 'Excluir definitivamente' : `Continuar (${deleteProfStep}/4)`;
        }

        function renderDeleteProfStep() {
            const id = document.getElementById('delete-prof-id')?.value || '';
            const prof = (state.professionals || []).find((p) => p.id === id);
            if (!prof) return;
            const badge = document.getElementById('delete-prof-step-badge');
            const textEl = document.getElementById('delete-prof-step-text');
            if (badge) badge.textContent = `Confirmação ${deleteProfStep} de 4`;
            if (textEl) textEl.innerHTML = `<p>${DELETE_PROF_MESSAGES[deleteProfStep - 1](prof)}</p>`;
            updateDeleteProfBtn();
        }

        function saveProf(e) {
            e.preventDefault();
            if (!isCurrentUserAdmin()) { showToast('Apenas administradores podem gerenciar a equipe.', 'error'); return; }
            const id = document.getElementById('prof-id')?.value || '';
            const name = (document.getElementById('prof-name')?.value || '').trim();
            const email = (document.getElementById('prof-email')?.value || '').trim().toLowerCase();
            const phone = (document.getElementById('prof-phone')?.value || '').trim();
            const commission = Math.max(0, Math.min(100, Number(document.getElementById('prof-comm')?.value) || 0));
            const role = (document.getElementById('prof-role')?.value || 'staff').toLowerCase();

            if (!Array.isArray(state.professionals)) state.professionals = [];
            if (id) {
                const p = state.professionals.find((x) => x.id === id);
                if (p && p.email && p.email.toLowerCase() !== email) window.removeAuthorizedUser?.(p.email);
                if (p && p.name !== name) {
                    state.appointments.forEach((a) => { if (a.profId === p.id) a.profName = name; if (a.assistantProfId === p.id) a.assistantProfName = name; });
                    state.transactions.forEach((t) => { if (t.profId === p.id) t.profName = name; if (t.assistantProfId === p.id) t.assistantProfName = name; });
                }
                if (p) { p.name = name; p.email = email; p.phone = phone; p.commission = commission; p.role = role; }
            } else {
                state.professionals.push({ id: uid(), name, email, phone, commission, role, blocked: false });
            }
            if (document.getElementById('prof-id')) document.getElementById('prof-id').value = '';
            e.target.reset();
            closeModal('modal-prof');
            saveState(['professionals', 'appointments', 'transactions']);
            const bloqueada = state.professionals.some((x) => (x.email || '').toLowerCase() === email && x.blocked);
            if (!bloqueada && email && typeof window.syncAuthorizedUser === 'function') window.syncAuthorizedUser(email, role);
            showToast(id ? 'Profissional atualizada!' : 'Profissional cadastrada!');
        }

        function editProf(id) {
            if (!isCurrentUserAdmin()) return;
            const p = (state.professionals || []).find((x) => x.id === id);
            if (!p) return;
            document.getElementById('prof-id').value = p.id;
            document.getElementById('prof-name').value = p.name || '';
            document.getElementById('prof-email').value = p.email || '';
            document.getElementById('prof-phone').value = p.phone || '';
            document.getElementById('prof-comm').value = Number(p.commission ?? 50);
            document.getElementById('prof-role').value = p.role || 'staff';
            document.getElementById('modal-prof-title').textContent = 'Editar Profissional';
            openModal('modal-prof');
        }

        function deleteProf(id) {
            if (!isCurrentUserAdmin()) return;
            const p = (state.professionals || []).find((x) => x.id === id);
            if (!p) return;
            if (ADMIN_EMAILS.includes((p.email || '').toLowerCase())) { showToast('A administradora principal não pode ser excluída.', 'error'); return; }
            if (getProfUnpaidItems(id).length) { showToast('Pague as comissões pendentes antes de excluir.', 'error'); return; }
            deleteProfStep = 1;
            document.getElementById('delete-prof-id').value = p.id;
            const ack = document.getElementById('delete-prof-ack');
            if (ack) ack.checked = false;
            renderDeleteProfStep();
            openModal('modal-confirm-delete-prof');
        }

        function advanceDeleteProfStep() {
            if (!isCurrentUserAdmin()) return;
            const id = document.getElementById('delete-prof-id')?.value || '';
            const prof = (state.professionals || []).find((p) => p.id === id);
            if (!prof) return;
            if (deleteProfStep < 4) {
                deleteProfStep += 1;
                renderDeleteProfStep();
                return;
            }
            state.professionals = (state.professionals || []).filter((p) => p.id !== id);
            closeModal('modal-confirm-delete-prof');
            saveState(['professionals']);
            if (prof.email && typeof window.removeAuthorizedUser === 'function') window.removeAuthorizedUser(prof.email);
            showToast(`${prof.name} removida.`);
        }

        function saveService(e) {
            e.preventDefault();
            const id = document.getElementById('service-id')?.value || '';
            const name = document.getElementById('service-name').value.trim();
            const price = Number(document.getElementById('service-price').value) || 0;
            if (id) {
                const s = (state.services || []).find((x) => x.id === id);
                if (s) { s.name = name; s.price = price; }
            } else {
                state.services.push({ id: uid(), name, price });
            }
            if (document.getElementById('service-id')) document.getElementById('service-id').value = '';
            e.target.reset();
            closeModal('modal-service');
            saveState(['services']);
            showToast(id ? 'Serviço atualizado!' : 'Serviço adicionado!');
        }

        function editService(id) {
            const s = (state.services || []).find((x) => x.id === id);
            if (!s) return;
            document.getElementById('service-id').value = s.id;
            document.getElementById('service-name').value = s.name || '';
            document.getElementById('service-price').value = Number(s.price) || 0;
            document.getElementById('modal-service-title').textContent = 'Editar Serviço';
            openModal('modal-service');
        }

        function deleteService(id) {
            if (!isCurrentUserAdmin()) { showToast('Apenas administradores podem excluir.', 'error'); return; }
            state.services = (state.services || []).filter((s) => s.id !== id);
            saveState(['services']);
            showToast('Serviço excluído.');
        }
