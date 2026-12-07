/* =========================================================
   Femik — Avaliação automática do Raio-X digital (v2, dez 2026)
   Usada pelo formulário (/form/, vai no e-mail) e pelo CRM
   (cópia em crm-femik/js/vendor/raiox-evaluate.js — o CRM
   recalcula a avaliação a partir das respostas brutas).
   Se mudar este arquivo, copie-o de novo para o CRM.

   Regra principal: RESPOSTA QUE FALTA NÃO VIRA NOTA.
   - Cada nota (0–100) só existe se houver respostas que a sustentem;
     sem dado, a nota é null ("sem dado"), nunca um valor "neutro".
   - Temperatura = média ponderada só dos sinais respondidos
     (urgência 40%, investimento 30%, insatisfação 30%). Com menos de
     2 desses 3 sinais, o lead fica "⚪ Inconclusivo".
   - Completude = quanto das perguntas que pesam na avaliação foi respondido.
   ========================================================= */
(function () {
  const SPEND_STOPS = [0, 500, 1000, 2500, 5000, 10000, 25000, 50000];
  const CURRENCIES = { BRL: "R$", CAD: "CA$", EUR: "€", USD: "US$" };
  const TO_CAD = { BRL: 0.25, CAD: 1, EUR: 1.5, USD: 1.37 };

  // Perguntas que alimentam a avaliação (as de texto livre e de dados não entram)
  const KEY_QUESTIONS = ["projectType", "start", "spend", "sat", "tools", "timeloss", "q4", "q5", "y1", "y3"];
  const WEIGHTS = { urgency: 0.4, invest: 0.3, pain: 0.3 };
  const MIN_SIGNALS = 2;

  const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

  function answered(a, id) {
    const x = a[id];
    if (x === undefined || x === null) return false;
    if (typeof x === "string") return x.trim() !== "";
    if (id === "sat") return Object.values(x).some((v) => typeof v === "number");
    if (id === "spend") return x.idx !== undefined || !!x.notSay;
    if ("v" in x) return Array.isArray(x.v) ? x.v.length > 0 : !!x.v;
    return Object.keys(x).length > 0;
  }

  function evaluate(a, opts) {
    a = a || {};
    const skipped = (opts && opts.skipped) || [];
    const pick = (id) => (a[id] && a[id].v) || [];
    const has = (id, opt) => { const v = pick(id); return Array.isArray(v) ? v.includes(opt) : v === opt; };
    const avg = (xs) => xs.reduce((x, y) => x + y, 0) / xs.length;

    // Completude
    const done = KEY_QUESTIONS.filter((id) => answered(a, id));
    const completeness = clamp((done.length / KEY_QUESTIONS.length) * 100);

    // Satisfação (1–5; 0 = "não temos", que conta como 1: falta a ferramenta)
    const sat = a.sat || {};
    const satVals = Object.values(sat).filter((v) => typeof v === "number");
    const satAvg = satVals.filter((v) => v > 0).length ? avg(satVals.filter((v) => v > 0)) : null;
    const satAvgAll = satVals.length ? avg(satVals.map((v) => (v === 0 ? 1 : v))) : null;

    // Insatisfação (dor): só com notas respondidas
    const pain = satAvgAll === null ? null : clamp(100 - ((satAvgAll - 1) / 4) * 100);

    // Clareza de marca: só se respondeu a pergunta de missão/slogan (q5)
    let brand = null;
    if (answered(a, "q5")) {
      brand = { both: 90, mission: 70, slogan: 60, developing: 40, none: 20 }[pick("q5")] ?? 40;
      if (has("q3", "searching")) brand -= 15;
      if (has("q7", "defining")) brand -= 15;
      if (has("q8", "unclear")) brand -= 10;
      if (has("y5", "undefined")) brand -= 10;
      if (pick("values").length >= 3) brand += 10;
      brand = clamp(brand);
    }

    // Maturidade digital: média só das partes respondidas (precisa de satisfação, ferramentas ou canais)
    const pro = ["crm", "erp", "booking", "ecommerce", "automation_tools", "accounting"];
    const parts = [];
    if (satAvgAll !== null) parts.push([((satAvgAll - 1) / 4) * 100, 40]);
    if (answered(a, "tools")) parts.push([(Math.min(pick("tools").filter((x) => pro.includes(x)).length, 3) / 3) * 100, 20]);
    if (answered(a, "q4")) parts.push([has("q4", "nochannel") ? 0 : (Math.min(pick("q4").filter((x) => !["nochannel", "other"].includes(x)).length, 3) / 3) * 100, 15]);
    const core = parts.length > 0;
    const website = String((a.contact || {}).website || "").trim();
    if (core && (website || answered(a, "q19"))) parts.push([website || !has("q19", "nosite") ? 100 : 0, 10]);
    if (core && brand !== null) parts.push([brand, 15]);
    const maturity = core ? clamp(parts.reduce((s, [v, w]) => s + v * w, 0) / parts.reduce((s, [, w]) => s + w, 0)) : null;

    // Urgência: só pelo prazo informado
    const urgency = answered(a, "start") ? ({ asap: 100, weeks: 80, months: 50, planning: 20 }[pick("start")] ?? null) : null;

    // Capacidade de investimento (pelo gasto do último ano, convertido para CAD)
    const sp = a.spend;
    let invest = null, spendText = "—";
    if (sp && !sp.notSay && sp.idx !== undefined) {
      const cad = SPEND_STOPS[sp.idx] * (TO_CAD[sp.cur] || 1);
      invest = sp.idx === 0 ? 10 : cad < 1000 ? 30 : cad < 4000 ? 50 : cad < 10000 ? 70 : cad < 30000 ? 85 : 95;
      const sym = CURRENCIES[sp.cur] || "";
      const v = SPEND_STOPS[sp.idx].toLocaleString("pt-BR");
      spendText = sp.idx === 0 ? "Nada" : sp.idx === SPEND_STOPS.length - 1 ? `${sym} ${v}+` : `Até ${sym} ${v}`;
    } else if (sp && sp.notSay) spendText = "Preferiu não dizer";

    // Temperatura: só com sinais reais
    const signals = { urgency, invest, pain };
    const present = Object.keys(WEIGHTS).filter((k) => signals[k] !== null);
    const missing = Object.keys(WEIGHTS).filter((k) => signals[k] === null);
    let temp = null, tempLabel = "⚪ Inconclusivo";
    if (present.length >= MIN_SIGNALS) {
      const w = present.reduce((s, k) => s + WEIGHTS[k], 0);
      temp = clamp(present.reduce((s, k) => s + signals[k] * WEIGHTS[k], 0) / w);
      tempLabel = temp >= 70 ? "🔥 Quente" : temp >= 45 ? "🌤️ Morno" : "❄️ Frio";
    }
    const confidence = present.length === 3 && completeness >= 70 ? "alta" : present.length >= MIN_SIGNALS && completeness >= 40 ? "média" : "baixa";

    // Serviços sugeridos (linhas da Femik) — pontos só por respostas dadas
    const low = (k) => sat[k] !== undefined && sat[k] <= 2;
    const svc = { Websites: 0, "Tráfego": 0, "Automação": 0, "Análise de Dados": 0 };
    const t = pick("projectType");
    if (t.includes("site_new") || t.includes("redesign") || t.includes("brand")) svc.Websites += 3;
    if (has("q19", "nosite")) svc.Websites += 3;
    if (low("site")) svc.Websites += 2;
    svc.Websites += Math.min(pick("q19").filter((x) => !["nosite", "satisfied", "other"].includes(x)).length, 3);
    if (t.includes("traffic")) svc["Tráfego"] += 3;
    if (low("social")) svc["Tráfego"] += 2;
    if (has("q4", "nochannel")) svc["Tráfego"] += 2;
    if (has("q19", "seo")) svc["Tráfego"] += 2;
    if (has("y1", "clients")) svc["Tráfego"] += 1;
    if (has("y1", "revenue")) svc["Tráfego"] += 1;
    if (has("q22", "seo")) svc["Tráfego"] += 1;
    if (t.includes("automation")) svc["Automação"] += 3;
    if (low("process")) svc["Automação"] += 2;
    if (low("automation")) svc["Automação"] += 2;
    svc["Automação"] += Math.min(pick("timeloss").filter((x) => ["messages", "quotes", "scheduling", "billing", "onboarding"].includes(x)).length, 3);
    if (has("q18", "automate")) svc["Automação"] += 2;
    ["chat", "booking", "crm"].forEach((x) => { if (has("q22", x)) svc["Automação"] += 1; });
    if (has("y1", "organize")) svc["Automação"] += 1;
    if (t.includes("data")) svc["Análise de Dados"] += 3;
    if (low("org")) svc["Análise de Dados"] += 2;
    if (pick("tools").length && pick("tools").every((x) => ["sheets", "paper", "none"].includes(x))) svc["Análise de Dados"] += 1;
    if (has("y3", "predictable")) svc["Análise de Dados"] += 1;
    ["reports", "sales_control"].forEach((x) => { if (has("timeloss", x)) svc["Análise de Dados"] += 1; });
    if (has("q22", "crm")) svc["Análise de Dados"] += 1;
    const services = Object.entries(svc).filter(([, s]) => s > 0).sort((x, y) => y[1] - x[1])
      .map(([name, score]) => ({ name, score, stars: score >= 6 ? 3 : score >= 3 ? 2 : 1 }));

    // Pontos de atenção
    const unsureMap = { q2: ["nostory"], q3: ["searching"], q4: ["nochannel"], q5: ["developing"], y5: ["undefined"], q7: ["defining"], q8: ["unclear"], q10: ["unsure"], q22: ["guidance"], projectType: ["unsure"] };
    const unsure = Object.entries(unsureMap).filter(([q, ids]) => ids.some((id) => has(q, id))).length;
    const alerts = [];
    if (temp === null) alerts.push(`Avaliação inconclusiva: faltam respostas sobre ${missing.map((k) => ({ urgency: "prazo", invest: "investimento", pain: "satisfação" })[k]).join(", ")}`);
    else if (completeness < 40) alerts.push(`Respondeu pouco (completude ${completeness}%) — avaliação pouco confiável; vale uma conversa antes da proposta`);
    if (unsure >= 3) alerts.push(`Muitas respostas "ainda não sei" (${unsure}) — vale uma conversa curta de alinhamento antes da proposta`);
    if (pick("q22").length >= 7) alerts.push(`Pediu muitas funcionalidades (${pick("q22").length}) — propor o projeto em fases`);
    if ((has("q22", "store") || has("q22", "payment") || has("q18", "sell")) && invest !== null && invest <= 50) alerts.push("Quer loja/pagamento online, mas o investimento declarado é baixo — apresentar opção enxuta ou em fases");
    if (pick("start") === "asap" && pick("q22").length >= 6) alerts.push("Prazo urgente com escopo grande");
    if (has("q10", "international") || has("y5", "international") || has("q22", "languages")) alerts.push("Interesse internacional — considerar site multilíngue");
    if (t.includes("redesign") && sat.site >= 4) alerts.push("Diz estar satisfeito com o site, mas pede redesign — investigar o motivo real");
    if (pick("q5") === "none") alerts.push("Quer ajuda com missão/slogan — oportunidade de branding");
    if (has("q16", "suggest")) alerts.push("Quer que a Femik proponha a paleta de cores");
    if (skipped.length >= 6) alerts.push(`Pulou ${skipped.length} perguntas`);

    return { version: 2, temp, tempLabel, confidence, completeness, maturity, brand, urgency, invest, pain, services, alerts, spendText, satAvg, missing };
  }

  const stars = (n) => "★".repeat(n) + "☆".repeat(3 - n);
  const servicesText = (ev) => ev.services.map((s) => `${s.name} ${stars(s.stars)}`).join(" · ");
  const score = (v) => (v === null || v === undefined ? "sem dado" : `${v}/100`);

  const api = { evaluate, servicesText, score, stars, answered, KEY_QUESTIONS, SPEND_STOPS, CURRENCIES, TO_CAD };
  if (typeof window !== "undefined") window.FemikEvaluate = api;
  if (typeof globalThis !== "undefined") globalThis.FemikEvaluate = api;
})();
