        function renderVenda() {
            const sel = document.getElementById(`${pref}-produto`);
            sel.innerHTML = '<option value="">Selecione o produto</option>' + (state.stock || []).filter((x) => x.kind === 'venda' && x.qty > 0)
                .map((x) => `<option value="${x.id}">${x.name} ${x.brand || ''} • ${fmtBRL(x.price)} (${x.qty})</option>`).join('');
            document.getElementById(`${pref}-lista`).innerHTML = venda.map((i, n) => `<p class="flex justify-between"><span>${i.qtd}x ${i.name}: ${fmtBRL(i.qtd * i.price)}</span><button type="button" onclick="tirarVenda(${n})">Remover</button></p>`).join('')
                + (venda.length ? `<p class="font-bold">Produtos: ${fmtBRL(totalVenda())} ${pref === 'venda' ? '(somado ao valor do serviço)' : ''}</p>` : '');
        }
        function addVenda() {
            const x = (state.stock || []).find((p) => p.id === document.getElementById(`${pref}-produto`).value);
            const qtd = Math.floor(Number(document.getElementById(`${pref}-qtd`).value));
            if (!x || !(qtd > 0)) return;
            const ja = venda.filter((i) => i.id === x.id).reduce((v, i) => v + i.qtd, 0);
            if (ja + qtd > x.qty) return showToast('Quantidade maior que o estoque.', 'error');
            venda.push({ id: x.id, name: x.name, price: Number(x.price || 0), qtd });
            renderVenda();
        }
        function tirarVenda(n) { venda.splice(n, 1); renderVenda(); }
        function verEstoque(v) { estoqueVista = v; renderEstoque(); }

        function renderEstoque() {
            const el = document.getElementById('tab-estoque');
            if (!el) return;
            const admin = isCurrentUserAdmin();
            const item = (x) => `<div class="flex justify-between items-center gap-2 py-2 border-b border-slate-100">
                <div><p class="font-semibold">${x.name} ${x.brand ? `• ${x.brand}` : ''}</p>
                <p class="text-xs text-slate-500">${x.supplier || 'Sem fornecedor'} • Custo ${fmtBRL(x.cost)}${x.kind === 'venda' ? ` • Venda ${fmtBRL(x.price)}` : ''}</p>
                <p class="text-xs ${x.qty <= x.min ? 'text-rose-600 font-bold' : 'text-slate-600'}">Quantidade: ${x.qty}${x.qty <= x.min ? ' (repor)' : ''}</p></div>
                ${admin ? `<div class="flex items-center gap-2 text-xs font-semibold"><button type="button" onclick="ajustarProduto('${x.id}', -1)" title="Remover 1" class="w-9 h-9 rounded-lg border border-slate-300 text-lg leading-none">−</button><button type="button" onclick="ajustarProduto('${x.id}', 1)" title="Adicionar 1" class="w-9 h-9 rounded-lg border border-slate-300 text-lg leading-none">+</button><button type="button" onclick="formProduto('${x.id}')">Editar</button></div>` : ''}</div>`;
            const bloco = (titulo, lista) => `<div class="bg-white rounded-2xl border border-slate-200 p-4"><p class="font-bold mb-1">${titulo}</p>${lista.map(item).join('') || '<p class="text-sm text-slate-500">Nenhum produto.</p>'}</div>`;
            const de = (kind, setor) => (state.stock || []).filter((x) => x.kind === kind && (!setor || x.setor === setor)).sort((a, b) => a.name.localeCompare(b.name));
            const aba = (v, t) => `<button type="button" onclick="verEstoque('${v}')" class="px-3 py-2 rounded-xl text-sm font-semibold ${estoqueVista === v ? 'bg-slate-800 text-white' : 'bg-white border border-slate-200'}">${t}</button>`;
            el.innerHTML = `<div class="flex flex-wrap gap-2">${aba('uso', 'Uso no salão')}${aba('venda', 'Venda')}${admin ? '<button type="button" onclick="formProduto()" class="ml-auto px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white">Novo produto</button>' : ''}</div>`
                + (estoqueVista === 'uso' ? bloco('Cabeleireiros', de('uso', 'Cabelo')) + bloco('Manicures', de('uso', 'Manicure')) : bloco('Produtos à venda', de('venda')));
        }
        function formProduto(id) {
            if (!isCurrentUserAdmin()) return;
            const x = (state.stock || []).find((p) => p.id === id) || { kind: estoqueVista, setor: 'Cabelo' };
            const op = (v, t, atual) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${t}</option>`;
            janela(id ? 'Editar produto' : 'Novo produto', `<form onsubmit="salvarProduto(event, '${id || ''}')" class="space-y-2">
                <select id="pr-kind" onchange="document.getElementById('pr-setor').classList.toggle('hidden', this.value === 'venda')" class="w-full border rounded-lg p-2">${op('uso', 'Uso no salão', x.kind)}${op('venda', 'Venda', x.kind)}</select>
                <select id="pr-setor" class="${x.kind === 'venda' ? 'hidden ' : ''}w-full border rounded-lg p-2">${op('Cabelo', 'Cabeleireiros (uso)', x.setor)}${op('Manicure', 'Manicures (uso)', x.setor)}</select>
                ${CAMPOS.map(([k, t, tipo]) => `<label class="block text-xs">${t}<input id="pr-${k}" type="${tipo}" min="0" step="${k === 'qty' || k === 'min' ? 1 : 0.01}" value="${x[k] ?? ''}" ${k === 'name' ? 'required' : ''} class="w-full border rounded-lg p-2 text-sm"></label>`).join('')}
                <button type="submit" class="w-full py-2 rounded-xl bg-emerald-600 text-white font-semibold">Salvar</button>
                ${id ? `<button type="button" onclick="excluirProduto('${id}')" class="w-full py-2 text-rose-700">Excluir produto</button>` : ''}</form>`);
        }
        function salvarProduto(e, id) {
            e.preventDefault();
            if (!isCurrentUserAdmin()) return;
            const data = { kind: document.getElementById('pr-kind').value, setor: document.getElementById('pr-kind').value === 'venda' ? '' : document.getElementById('pr-setor').value };
            CAMPOS.forEach(([k, , tipo]) => { const v = document.getElementById(`pr-${k}`).value.trim(); data[k] = tipo === 'number' ? Math.max(0, Number(v || 0)) : limpar(v); });
            const x = state.stock.find((p) => p.id === id);
            const novoId = x ? id : uid();
            const entrou = data.qty - (x ? x.qty : 0);
            if (x) Object.assign(x, data); else state.stock.push({ id: novoId, ...data });
            estoqueVista = data.kind;
            document.getElementById('modal-extra').remove();
            saveState(['stock']);
            if (entrou > 0) perguntarCompra(novoId, entrou);
        }
        function perguntarCompra(id, qtd) {
            const x = state.stock.find((p) => p.id === id);
            if (!x) return;
            if (!(x.cost > 0)) return showToast('Produto sem custo: nada foi lançado no Caixa.', 'error');
            janela('Entrada no estoque', `<p class="mb-3">${qtd}x ${x.name}: ${fmtBRL(qtd * x.cost)}</p>
                <button type="button" onclick="lancarCompra('${id}', ${qtd})" class="w-full py-2 mb-2 rounded-xl bg-rose-600 text-white font-semibold">Foi compra: lançar no Caixa</button>
                <button type="button" onclick="document.getElementById('modal-extra').remove()" class="w-full py-2 rounded-xl border border-slate-300 font-semibold">Só corrigir o estoque</button>`);
        }
        function lancarCompra(id, qtd) {
            const x = state.stock.find((p) => p.id === id);
            if (!isCurrentUserAdmin() || !x) return;
            document.getElementById('modal-extra').remove();
            state.transactions.push({ id: uid(), date: getTodayISO(), time: getNowTimeHHMM(), createdAt: Date.now(), type: 'saida', expenseKind: 'compra_estoque',
                description: `Compra de produto (${x.kind === 'venda' ? 'venda' : 'uso no salão'}): ${qtd}x ${x.name}${x.supplier ? ` - ${x.supplier}` : ''}`,
                amount: Number((qtd * x.cost).toFixed(2)) });
            saveState(['transactions']);
            showToast('Compra lançada no Caixa.');
        }

        function ajustarProduto(id, delta) {
            const x = state.stock.find((p) => p.id === id);
            if (!isCurrentUserAdmin() || !x || x.qty + delta < 0) return;
            x.qty += delta;
            saveState(['stock']);
            if (delta > 0) perguntarCompra(id, delta);
        }
        function excluirProduto(id) {
            if (!isCurrentUserAdmin() || !confirm('Excluir este produto?')) return;
            state.stock = state.stock.filter((p) => p.id !== id);
            document.getElementById('modal-extra').remove();
            saveState(['stock']);
        }

        function abrirVendaAvulsa() {
            venda = [];
            pref = 'av';
            janela('Venda avulsa', `<div class="space-y-2">
                <input id="av-cliente" maxlength="60" placeholder="Nome de quem comprou (opcional)" class="w-full border rounded-lg p-2">
                <div class="flex gap-2"><select id="av-produto" class="flex-1 border rounded-lg p-2"></select>
                <input id="av-qtd" type="number" min="1" value="1" class="w-16 border rounded-lg p-2">
                <button type="button" onclick="addVenda()" class="px-3 rounded-lg bg-slate-100 font-semibold">Adicionar</button></div>
                <div id="av-lista"></div>
                <select id="av-pm" class="w-full border rounded-lg p-2">${state.paymentMethods.map((m) => `<option value="${m.id}">${m.name || m.type} (taxa ${Number(m.fee || 0)}%)</option>`).join('')}</select>
                <label class="flex gap-2"><input id="av-taxa" type="checkbox"> Repassar a taxa a quem compra</label>
                <button type="button" onclick="confirmarVendaAvulsa()" class="w-full py-2 rounded-xl bg-emerald-600 text-white font-semibold">Confirmar venda</button></div>`);
            renderVenda();
        }
        function confirmarVendaAvulsa() {
            const pm = state.paymentMethods.find((m) => m.id === document.getElementById('av-pm').value);
            if (!venda.length || !pm) return showToast('Adicione um produto e a forma de pagamento.', 'error');
            if (venda.some((i) => (state.stock.find((p) => p.id === i.id)?.qty || 0) < venda.filter((v) => v.id === i.id).reduce((t, v) => t + v.qtd, 0))) return showToast('Estoque insuficiente.', 'error');
            const method = pm.name || pm.type, taxa = Number(pm.fee || 0) / 100;
            const repassa = document.getElementById('av-taxa').checked, total = totalVenda();
            const nome = limpar(document.getElementById('av-cliente').value.trim());
            const cobrado = Number((repassa ? total * (1 + taxa) : total).toFixed(2));
            venda.forEach((i) => { state.stock.find((p) => p.id === i.id).qty -= i.qtd; });
            state.transactions.push({ id: uid(), date: getTodayISO(), time: getNowTimeHHMM(), createdAt: Date.now(), type: 'entrada', paymentMethod: method,
                description: `Venda avulsa: ${venda.map((i) => `${i.qtd}x ${i.name}`).join(', ')}${nome ? ` - ${nome}` : ''} (${method})`,
                amount: Number((repassa ? total : total * (1 - taxa)).toFixed(2)), charged: cobrado, itens: venda.map((i) => ({ ...i })) });
            venda = [];
            document.getElementById('modal-extra').remove();
            saveState(['transactions', 'stock']);
            showToast(`Venda registrada: ${fmtBRL(cobrado)}`);
        }
