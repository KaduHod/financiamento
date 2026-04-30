function simularSAC(config) {
    const {
        saldoInicial,
        meses,
        taxaAnual,
        amortizacaoExtraMensal = 0,
        modo = "prazo",
    } = config;

    const taxaMensal = taxaAnual / 12;
    let amortizacaoFixa = saldoInicial / meses;
    let saldo = saldoInicial;
    let totalPago = 0;
    let mesAtual = 0;
    const historico = [];

    while (saldo > 0.01) {
        mesAtual++;

        // amortização extra: abate o saldo antes de calcular juros do mês
        if (amortizacaoExtraMensal > 0) {
            const extra = Math.min(amortizacaoExtraMensal, saldo);
            saldo -= extra;
            totalPago += extra;
            saldo = Math.max(0, saldo);

            if (modo === "parcela" && saldo > 0.01) {
                const mesesRestantes = meses - mesAtual;
                if (mesesRestantes > 0) {
                    amortizacaoFixa = saldo / mesesRestantes;
                }
            }
        }

        if (saldo <= 0.01) break;

        const juros = saldo * taxaMensal;
        const parcelaSAC = amortizacaoFixa + juros;

        saldo -= amortizacaoFixa;
        totalPago += parcelaSAC;

        historico.push({
            mes: mesAtual,
            parcelaSAC,
            juros,
            amortizacaoFixa,
            amortizacaoExtra: amortizacaoExtraMensal,
            totalMes: parcelaSAC + amortizacaoExtraMensal,
            saldo: Math.max(0, saldo),
        });
    }

    return {
        mesesTotal: mesAtual,
        anosTotal: mesAtual / 12,
        totalPago,
        jurosTotais: totalPago - saldoInicial,
        historico,
    };
}

function fmt(v) {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function toggleModoRenda() {
    const usarRenda = document.getElementById("usarRenda").checked;
    document.getElementById("grupo-renda").classList.toggle("hidden", !usarRenda);
    document.getElementById("grupo-parcela-alvo").classList.toggle("hidden", usarRenda);
}

function rodarSimulacao() {
    const valorImovel = parseFloat(document.getElementById("valorImovel").value);
    const entrada     = parseFloat(document.getElementById("entrada").value);
    const prazo       = parseInt(document.getElementById("prazo").value);
    const taxaAnual   = parseFloat(document.getElementById("taxaAnual").value) / 100;
    const modo        = document.getElementById("modo").value;
    const amortExtra  = parseFloat(document.getElementById("amortExtra").value) || 0;

    const usarRenda = document.getElementById("usarRenda").checked;
    let parcelaAlvo = 0;
    if (usarRenda) {
        const renda = parseFloat(document.getElementById("renda").value) || 0;
        parcelaAlvo = renda * 0.3;
    } else {
        parcelaAlvo = parseFloat(document.getElementById("parcelaAlvo").value) || 0;
    }

    const saldoInicial = valorImovel - entrada;
    if (saldoInicial <= 0) { alert("A entrada é maior ou igual ao valor do imóvel!"); return; }

    // parcela SAC do 1º mês (a maior de todas)
    const taxaMensal  = taxaAnual / 12;
    const amortFixa1  = saldoInicial / prazo;
    const juros1      = saldoInicial * taxaMensal;
    const parcelaSAC1 = amortFixa1 + juros1;

    // total que sai do bolso no 1º mês
    const totalMes1 = parcelaSAC1 + amortExtra;

    // avisos
    const avisoEl = document.getElementById("aviso-parcela");
    if (parcelaAlvo > 0 && totalMes1 > parcelaAlvo) {
        avisoEl.textContent = `Atenção: o total do 1º mês (${fmt(totalMes1)}) excede a parcela alvo de ${fmt(parcelaAlvo)}.`;
        avisoEl.classList.remove("hidden");
    } else {
        avisoEl.classList.add("hidden");
    }

    // breakdown
    document.getElementById("display-sac1").textContent     = fmt(parcelaSAC1);
    document.getElementById("display-extra").textContent    = fmt(amortExtra);
    document.getElementById("display-total1").textContent   = fmt(totalMes1);
    if (parcelaAlvo > 0) {
        document.getElementById("display-parcela-alvo").textContent = fmt(parcelaAlvo);
        document.getElementById("linha-parcela-alvo").classList.remove("hidden");
    } else {
        document.getElementById("linha-parcela-alvo").classList.add("hidden");
    }
    document.getElementById("breakdown").classList.remove("hidden");

    const semExtra = simularSAC({ saldoInicial, meses: prazo, taxaAnual, modo });
    const comExtra = simularSAC({ saldoInicial, meses: prazo, taxaAnual, amortizacaoExtraMensal: amortExtra, modo });

    renderResultados(semExtra, comExtra);
}

function renderResultados(sem, com) {
    document.getElementById("resultados").classList.remove("hidden");

    const economiaJuros = sem.jurosTotais - com.jurosTotais;
    const economiaMeses = sem.mesesTotal - com.mesesTotal;

    document.getElementById("c-sem-prazo").textContent    = `${sem.mesesTotal} meses (${sem.anosTotal.toFixed(1).replace(".", ",")} anos)`;
    document.getElementById("c-sem-total").textContent    = fmt(sem.totalPago);
    document.getElementById("c-sem-juros").textContent    = fmt(sem.jurosTotais);
    document.getElementById("c-sem-1parcela").textContent = fmt(sem.historico[0]?.parcelaSAC ?? 0);

    document.getElementById("c-com-prazo").textContent    = `${com.mesesTotal} meses (${com.anosTotal.toFixed(1).replace(".", ",")} anos)`;
    document.getElementById("c-com-total").textContent    = fmt(com.totalPago);
    document.getElementById("c-com-juros").textContent    = fmt(com.jurosTotais);
    document.getElementById("c-com-1parcela").textContent = fmt(com.historico[0]?.totalMes ?? 0);

    document.getElementById("economia-juros").textContent = fmt(economiaJuros);
    document.getElementById("economia-meses").textContent =
        `${economiaMeses} meses (${(economiaMeses / 12).toFixed(1).replace(".", ",")} anos)`;

    renderTabela(com.historico);
    renderGrafico(sem.historico, com.historico);
}

function renderTabela(historico) {
    const tbody = document.getElementById("tabela-body");
    tbody.innerHTML = "";

    const anos = {};
    historico.forEach((h) => {
        const ano = Math.ceil(h.mes / 12);
        if (!anos[ano]) anos[ano] = { juros: 0, amortFixa: 0, amortExtra: 0, saldo: 0, totais: [] };
        anos[ano].juros      += h.juros;
        anos[ano].amortFixa  += h.amortizacaoFixa;
        anos[ano].amortExtra += h.amortizacaoExtra;
        anos[ano].saldo       = h.saldo;
        anos[ano].totais.push(h.totalMes);
    });

    Object.entries(anos).forEach(([ano, d]) => {
        const tr = document.createElement("tr");
        tr.className = "border-b border-stone-100 hover:bg-stone-50 transition-colors";
        const mediaTotal = d.totais.reduce((a, b) => a + b, 0) / d.totais.length;
        tr.innerHTML = `
            <td class="py-2 px-3 text-stone-500 text-sm">${ano}º ano</td>
            <td class="py-2 px-3 text-right text-sm">${fmt(mediaTotal)}</td>
            <td class="py-2 px-3 text-right text-sm text-red-500">${fmt(d.juros)}</td>
            <td class="py-2 px-3 text-right text-sm text-blue-600">${fmt(d.amortFixa)}</td>
            <td class="py-2 px-3 text-right text-sm text-emerald-600">${fmt(d.amortExtra)}</td>
            <td class="py-2 px-3 text-right text-sm font-medium">${fmt(d.saldo)}</td>
            `;
        tbody.appendChild(tr);
    });
}

function renderGrafico(sem, com) {
    const canvas = document.getElementById("grafico");
    if (window._chartInstance) window._chartInstance.destroy();

    const filtrar = (h) => h.mes % 12 === 0 || h.mes === 1;
    const labelsSem = sem.filter(filtrar).map((h) => `Mês ${h.mes}`);
    const labelsCom = com.filter(filtrar).map((h) => `Mês ${h.mes}`);
    const labels = labelsSem.length >= labelsCom.length ? labelsSem : labelsCom;

    window._chartInstance = new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "Sem amortização extra",
                    data: sem.filter(filtrar).map((h) => Math.round(h.saldo)),
                    borderColor: "#d97706",
                    backgroundColor: "rgba(217,119,6,0.08)",
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                },
                {
                    label: "Com amortização extra",
                    data: com.filter(filtrar).map((h) => Math.round(h.saldo)),
                    borderColor: "#059669",
                    backgroundColor: "rgba(5,150,105,0.08)",
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: "top", labels: { font: { size: 12 } } },
                tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` } },
            },
            scales: {
                x: { ticks: { font: { size: 11 }, maxTicksLimit: 10 } },
                y: { ticks: { callback: (v) => "R$ " + (v / 1000).toFixed(0) + "k", font: { size: 11 } } },
            },
        },
    });
}
