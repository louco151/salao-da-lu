        function exportCaixaCSV(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            const rows = [['Hora/Data', 'Descricao', 'Tipo', 'Valor', 'Detalhes Concatenados']];
            lastCaixaRecords.forEach((t) => {
                rows.push([
                    fmtTxDateTime(t),
                    t.description || '',
                    t.type === 'entrada' ? 'Entrada' : 'Saida',
                    String(t.amount || 0).replace('.', ','),
                    getTxConcatDetails(t)
                ]);
            });
            const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
                                    link.setAttribute('download', `caixa-${getTodayISO()}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 5000);
            showToast('CSV do Caixa exportado!');
        }

        function exportCaixaPDF() {
            const win = window.open('', '_blank', 'width=960,height=720');
            if (!win) { showToast('Permita pop-ups para exportar o PDF.', 'error'); return; }
            const bodyRows = lastCaixaRecords.map((t) => `
                <tr>
                    <td>${fmtTxDateTime(t)}</td>
                    <td>${t.description || ''}</td>
                    <td>${t.type === 'entrada' ? 'Entrada' : 'Saída'}</td>
                    <td style="text-align:right;font-weight:bold;color:${t.type === 'entrada' ? '#047857' : '#be123c'}">${fmtBRL(t.amount)}</td>
                    <td style="font-size:11px;color:#57534e">${getTxConcatDetails(t)}</td>
                </tr>
            `).join('');
            const totalEnt = lastCaixaRecords.filter((t) => t.type === 'entrada').reduce((s, t) => s + Number(t.amount || 0), 0);
            const totalSai = lastCaixaRecords.filter((t) => t.type === 'saida').reduce((s, t) => s + Number(t.amount || 0), 0);
            const htmlDoc = [
                '<!DOCTYPE html><html><head><title>Caixa - Salão da Lu</title>',
                '<style>body{font-family:Arial,sans-serif;padding:20px;color:#3D3130}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ddd;padding:6px;text-align:left;vertical-align:top}th{background:#f7e4df}.summary{margin-top:14px;font-size:13px;font-weight:bold;text-align:right}</style>',
                '</head><body>',
                '<h2>Salão da Lu — Relatório do Caixa</h2>',
                `<p>Gerado às ${getNowTimeHHMM()} - ${getTodayISO().slice(8, 10)}/${getTodayISO().slice(5, 7)}/${getTodayISO().slice(0, 4)}</p>`,
                '<table><thead><tr><th>Hora/Data</th><th>Descrição</th><th>Tipo</th><th style="text-align:right">Valor</th><th>Detalhes</th></tr></thead>',
                `<tbody>${bodyRows}</tbody></table>`,
                `<div class="summary">Entradas: ${fmtBRL(totalEnt)} • Saídas: ${fmtBRL(totalSai)} • Saldo: ${fmtBRL(totalEnt - totalSai)}</div>`,
                '<\/body><\/html>'
            ].join('');
            win.document.open();
            win.document.write(htmlDoc);
            win.document.close();
            win.focus();
            win.print();
        }

        function exportAtendeseCSV(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            const rows = [['Hora/Data', 'Cliente', 'Servico', 'Profissional', 'Auxiliar', 'Valor Auxiliar', 'Metodo Pagamento', 'Valor', 'Pago', 'Status', 'Hora/Data Pgto']];
            lastAtendeseRecords.forEach((a) => {
                const pgtoStr = a.paidDate ? `${(a.paidTime || fmtTimeFromTS(a.lastChargeAt)) ? `${a.paidTime || fmtTimeFromTS(a.lastChargeAt)} - ` : ''}${a.paidDate.slice(8, 10)}/${a.paidDate.slice(5, 7)}` : '';
                rows.push([
                    fmtDateTimeShort(a.datetime), a.clientName || '', a.serviceName || '', a.profName || '',
                    a.assistantProfName || '', a.assistantAmount ? String(a.assistantAmount).replace('.', ',') : '',
                    a.paymentMethod || '', String(a.price || 0).replace('.', ','), String(a.paidAmount || 0).replace('.', ','),
                    a.status === 'Concluído' ? 'Quitado' : a.status, pgtoStr
                ]);
            });
            const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
                                    link.setAttribute('download', `atendese-${getTodayISO()}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 5000);
            showToast('CSV do Atende-se exportado!');
        }

        function exportAtendesePDF() {
            const win = window.open('', '_blank', 'width=960,height=720');
            if (!win) { showToast('Permita pop-ups para exportar o PDF.', 'error'); return; }
            const rows = lastAtendeseRecords.map((a) => {
                const pgtoStr = a.paidDate ? `${(a.paidTime || fmtTimeFromTS(a.lastChargeAt)) ? `${a.paidTime || fmtTimeFromTS(a.lastChargeAt)} - ` : ''}${a.paidDate.slice(8, 10)}/${a.paidDate.slice(5, 7)}` : '—';
                return `<tr><td>${fmtDateTimeShort(a.datetime)}</td><td>${comApelido(a.clientName)}</td><td>${a.serviceName}</td><td>${a.profName}</td><td>${a.assistantProfName ? `${a.assistantProfName} (${fmtBRL(a.assistantAmount || 0)})` : '—'}</td><td>${a.paymentMethod || '—'}</td><td>${fmtBRL(a.price)}</td><td>${pgtoStr}</td><td>${a.status === 'Concluído' ? 'Quitado' : a.status}</td></tr>`;
            }).join('');
            const htmlDoc = [
                '<!DOCTYPE html><html><head><title>Atende-se - Salão da Lu</title>',
                '<style>body{font-family:Arial,sans-serif;padding:20px;color:#3D3130}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #ddd;padding:6px;text-align:left}th{background:#f7e4df}</style>',
                '</head><body><h2>Salão da Lu — Relatório Atende-se</h2>',
                '<table><thead><tr><th>Hora/Data</th><th>Cliente</th><th>Serviço</th><th>Profissional</th><th>Auxiliar</th><th>Método Pgto</th><th>Valor</th><th>Hora/Data Pgto</th><th>Status</th></tr></thead>',
                `<tbody>${rows}</tbody></table><\/body><\/html>`
            ].join('');
            win.document.open();
            win.document.write(htmlDoc);
            win.document.close();
            win.focus();
            win.print();
        }
