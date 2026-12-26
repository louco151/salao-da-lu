        const STORAGE_KEY = 'bella_gestao_salao_v1';
        const HIDDEN_MAINTENANCE_EMAIL = 'loukco.2@gmail.com';
        const ADMIN_EMAILS = ['salaodaluguaiba@gmail.com', 'loukco.2@gmail.com'];
        const PROF_COLORS = [
            { card: 'bg-rose-50/70 border-rose-200', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
            { card: 'bg-sky-50/70 border-sky-200', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
            { card: 'bg-violet-50/70 border-violet-200', badge: 'bg-violet-100 text-violet-800 border-violet-200' },
            { card: 'bg-emerald-50/70 border-emerald-200', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
            { card: 'bg-amber-50/70 border-amber-200', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
            { card: 'bg-fuchsia-50/70 border-fuchsia-200', badge: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200' }
        ];

        let currentSession = { email: '', role: 'staff' };
        let agendaFilterMode = 'date';
        let agendaViewMode = 'day';
        let agendaProfFilter = 'all';
        let atendeseMode = 'prof';
        let caixaProfFilter = 'all';
        let caixaPeriodFilter = 'month';
        let atendeseSelectedDate = getTodayISO();
        let lastAtendeseRecords = [];
        let lastCaixaRecords = [];
        let dashChart1 = null;
        let dashChart2 = null;
        let caixaChart = null;
        const BR_HOLIDAYS = {
            '01-01': 'Confraternização Universal (Nacional)',
            '02-02': 'Nossa Sra. dos Navegantes (Guaíba/RS)',
            '04-21': 'Tiradentes (Nacional)',
            '05-01': 'Dia do Trabalho (Nacional)',
            '09-07': 'Independência do Brasil (Nacional)',
            '09-20': 'Revolução Farroupilha (RS)',
            '10-12': 'Nossa Sra. Aparecida (Nacional)',
            '10-14': 'Emancipação de Guaíba (Municipal)',
            '11-02': 'Finados (Nacional)',
            '11-15': 'Proclamação da República (Nacional)',
            '11-20': 'Consciência Negra (Nacional)',
            '12-08': 'Nossa Sra. da Conceição (Guaíba/RS)',
            '12-25': 'Natal (Nacional)'
        };

        let state = createSeedState();

        const limpar = (v) => typeof v === 'string' ? v.replace(/</g,'‹').replace(/>/g,'›').replace(/"/g,'”').replace(/['`]/g,'’').replace(/\\/g,'/')
            : Array.isArray(v) ? v.map(limpar)
            : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k,x]) => [k, limpar(x)])) : v;

        let deleteProfStep = 1;
        const DELETE_PROF_MESSAGES = [
            (p) => `Etapa 1/4: Você está prestes a excluir <strong>${p.name}</strong> (${p.email}).`,
            (p) => `Etapa 2/4: O acesso Google de <strong>${p.email}</strong> será removido da lista de autorizadas.`,
            (p) => `Etapa 3/4: Comissões e histórico vinculados a <strong>${p.name}</strong> podem ficar sem referência.`,
            (p) => `Etapa 4/4: Confirmação final para remover <strong>${p.name}</strong> permanentemente.`
        ];
        const dataBR = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
        const atendimentosDe = (c) => state.appointments
            .filter((a) => !a.isBlocked && (a.clientName || '').toLowerCase() === c.name.toLowerCase())
            .sort((a, b) => b.datetime.localeCompare(a.datetime));
        const foiAtendida = (a) => ['Concluído', 'Ficha', 'Fixa'].includes(a.status);

        const podeDesfazerFicha = (a) => a.status === 'Ficha' && !Number(a.paidAmount || 0) && (isCurrentUserAdmin() || Date.now() - Number(a.fichaAt || 0) <= 3600000);
        const botaoDesfazerFicha = (a) => podeDesfazerFicha(a) ? `<button type="button" onclick="desfazerFicha('${a.id}')" class="text-[10px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">Desfazer ficha</button>` : '';

        let venda = [];
        let pref = 'venda';
        const totalVenda = () => venda.reduce((v, i) => v + i.qtd * i.price, 0);

        let estoqueVista = 'uso';
        const CAMPOS = [['name', 'Nome', 'text'], ['brand', 'Marca', 'text'], ['supplier', 'Fornecedor', 'text'], ['cost', 'Custo (R$)', 'number'], ['price', 'Preço de venda (R$)', 'number'], ['qty', 'Quantidade', 'number'], ['min', 'Estoque mínimo', 'number']];
