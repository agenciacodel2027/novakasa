// Gestão da imobiliária: Hoje (o painel diz o que fazer), clientes com combinação automática,
// agenda de visitas, aluguéis (vencimento, cobrança, repasse), dados do proprietário (só equipe),
// "escrever o anúncio" e dica de preço. Dados privados: neste aparelho e, com o site ligado ao
// GitHub e a senha do escritório, sincronizados trancados (AES) para toda a equipe.
(function () {
  const P = window.NKP, C = NK.config;
  const $ = s => document.querySelector(s);
  const esc = NK.esc;
  const CHAVE = "novakasa_gestao";
  const hojeISO = () => new Date().toISOString().slice(0, 10);
  const mesAtual = () => hojeISO().slice(0, 7);
  const dinheiro = v => "R$ " + Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  const num = t => Number(String(t || "").replace(/\D/g, "")) || 0;
  const dataBR = d => d ? d.split("-").reverse().join("/") : "";
  const dias = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  // ---------- Dados ----------
  let G = carregar();
  // Site de demonstração: alguns dados ILUSTRATIVOS para a gestão não abrir vazia.
  if (C.amostra && !G.em && !G.clientes.length && !localStorage.getItem(CHAVE + "_semexemplo")) {
    const d = new Date(), iso = n => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    G.clientes = [
      { id: "cx1", exemplo: true, nome: "Ana (exemplo)", tel: "", quer: "venda", tipo: "casa", max: 0, quartos: 3, bairros: "Jardim Vitória, Boa Esperança", origem: "Instagram", etapa: "atendimento", pagamento: "Financiamento + FGTS", proximo: iso(0), corretor: "Dayana", obs: "Quer quintal para o cachorro.", criado: iso(-3), avisados: [] },
      { id: "cx2", exemplo: true, nome: "Carlos (exemplo)", tel: "", quer: "aluguel", tipo: "comercial", max: 1000, quartos: 0, bairros: "Brasil Novo", origem: "WhatsApp", etapa: "novo", pagamento: "", proximo: "", corretor: "", obs: "Vai abrir uma loja de roupas.", criado: iso(-2), avisados: [] },
      { id: "cx3", exemplo: true, nome: "Família Souza (exemplo)", tel: "", quer: "venda", tipo: "casa", max: 0, quartos: 4, bairros: "", origem: "Indicação", etapa: "visita", pagamento: "À vista", proximo: iso(2), corretor: "Dayana", obs: "Precisam de piscina.", criado: iso(-6), avisados: [] }
    ];
    G.visitas = [{ id: "vx1", exemplo: true, dia: iso(0), hora: "16:00", imovel: "nk4", cliente: "cx3", corretor: "Dayana", obs: "Pegar a chave na imobiliária", feita: false }];
    G.contratos = [{ id: "kx1", exemplo: true, imovel: "ex10", valor: 1350, dia: Math.min(28, d.getDate() + 3), inquilino: "Inquilino (exemplo)", telInq: "", dono: "Proprietário (exemplo)", telDono: "", inicio: iso(-20), fim: iso(345), taxa: 10, indice: "IGP-M", garantia: "Caução", pagos: [], repassados: [] }];
  }
  function carregar() {
    try { const g = JSON.parse(localStorage.getItem(CHAVE) || "null"); if (g) return Object.assign({ em: 0, clientes: [], visitas: [], contratos: [], donos: {} }, g); } catch (e) {}
    return { em: 0, clientes: [], visitas: [], contratos: [], donos: {} };
  }
  let timerSync = null;
  function gravar() {
    G.em = Date.now();
    localStorage.setItem(CHAVE, JSON.stringify(G));
    clearTimeout(timerSync); timerSync = setTimeout(subir, 1500);
  }
  const imoveis = () => P.imoveis;
  const imovel = id => imoveis().find(i => i.id === id);
  const cliente = id => G.clientes.find(c => c.id === id);
  const linkImovel = id => location.href.replace(/admin\.html.*$/, "") + "#imovel-" + id;
  function wa(tel, texto) {
    let d = String(tel || "").replace(/\D/g, "");
    if (d && d.length <= 11) d = "55" + d;
    return "https://wa.me/" + d + "?text=" + encodeURIComponent(texto);
  }
  const ETAPAS = { novo: "Novo", atendimento: "Em atendimento", visita: "Visita marcada", proposta: "Proposta", fechou: "Fechou", perdido: "Não fechou" };
  const ativo = c => c.etapa !== "fechou" && c.etapa !== "perdido";

  // ---------- Combinação cliente x imóvel ----------
  function combina(c, im) {
    if (!NK.ativo(im)) return 0;
    if (c.quer && im.finalidade !== c.quer) return 0;
    if (c.tipo && im.tipo !== c.tipo) return 0;
    if (c.max && Number(im.preco) && Number(im.preco) > c.max * 1.1) return 0;
    if (c.quartos && im.quartos && im.quartos < c.quartos) return 0;
    let pontos = 1;
    const bairros = String(c.bairros || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
    if (bairros.length) pontos += bairros.some(b => String(im.bairro || "").toLowerCase().includes(b)) ? 2 : 0;
    if (c.max && Number(im.preco) && Number(im.preco) <= c.max) pontos += 1;
    if (c.quartos && im.quartos >= c.quartos) pontos += 1;
    return pontos;
  }
  const imoveisDo = c => imoveis().map(im => ({ im, p: combina(c, im) })).filter(x => x.p).sort((a, b) => b.p - a.p).map(x => x.im);
  const clientesDo = im => G.clientes.filter(c => ativo(c) && combina(c, im)).sort((a, b) => combina(b, im) - combina(a, im));
  function mensagemImoveis(c, lista) {
    return `Olá, ${c.nome.split(" ")[0]}! Aqui é da Nova Kasa Imobiliária. Separei ${lista.length > 1 ? "estes imóveis" : "este imóvel"} com o perfil que você procura:\n\n` +
      lista.slice(0, 5).map(im => `🏠 ${im.titulo} (${im.bairro}) — ${NK.preco(im)}\n${linkImovel(im.id)}`).join("\n\n") +
      "\n\nQuer marcar uma visita?";
  }

  // ---------- Hoje ----------
  function hoje() {
    const h = new Date().getHours();
    $("#hoje-titulo").textContent = (h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite") + "! 👋";
    const ims = imoveis(), disp = ims.filter(NK.ativo), d = hojeISO(), mes = mesAtual();
    const visitasHoje = G.visitas.filter(v => v.dia === d && !v.feita);
    const fechadosMes = ims.filter(i => !NK.ativo(i) && String(i.fechadoEm || "").startsWith(mes)).length;
    const contratos = G.contratos.filter(k => !k.fim || k.fim >= d);
    const atrasados = contratos.filter(k => situacaoMes(k).tipo === "atrasado");
    $("#numeros-hoje").innerHTML = `
      <div><b>${disp.length}</b><span>imóveis no site</span></div>
      <div><b>${G.clientes.filter(ativo).length}</b><span>clientes em atendimento</span></div>
      <div><b>${visitasHoje.length}</b><span>visitas hoje</span></div>
      <div class="destaque-fechados"><b>${fechadosMes}</b><span>negócios no mês</span></div>
      <div><b>${dinheiro(contratos.reduce((s, k) => s + k.valor * (k.taxa || 0) / 100, 0))}</b><span>taxa de adm. por mês</span></div>`;

    const S = [];
    const add = (nivel, ic, titulo, texto, botao) => S.push({ nivel, ic, titulo, texto, botao });

    visitasHoje.sort((a, b) => a.hora.localeCompare(b.hora)).forEach(v => {
      const im = imovel(v.imovel), c = cliente(v.cliente);
      add("urgente", "📅", `Visita hoje às ${v.hora}: ${im ? im.titulo : "imóvel"}`, (c ? c.nome + " · " : "") + (v.obs || (im ? im.bairro : "")),
        c && c.tel ? { rotulo: "Confirmar no WhatsApp", href: wa(c.tel, `Olá, ${c.nome.split(" ")[0]}! Confirmando nossa visita hoje às ${v.hora}${im ? " no imóvel " + im.titulo + " (" + im.bairro + ")" : ""}. Até já! — Nova Kasa`) } : { rotulo: "Ver agenda", aba: "agenda" });
    });
    G.clientes.filter(c => ativo(c) && c.proximo && c.proximo <= d).forEach(c => add("urgente", "📞", `Retornar para ${c.nome}`, c.proximo < d ? `Estava marcado para ${dataBR(c.proximo)}.` : "Combinado para hoje.",
      c.tel ? { rotulo: "Chamar no WhatsApp", href: wa(c.tel, `Olá, ${c.nome.split(" ")[0]}! Tudo bem? Aqui é da Nova Kasa. Passando para saber se ainda está procurando imóvel.`) } : { rotulo: "Abrir cliente", aba: "clientes" }));
    G.clientes.filter(c => c.etapa === "novo" && c.criado && dias(c.criado, d) >= 1).forEach(c => add("urgente", "⏰", `${c.nome} está sem resposta há ${dias(c.criado, d)} dia(s)`, "Cliente novo esfria rápido. Responda hoje.", { rotulo: "Abrir clientes", aba: "clientes" }));
    contratos.forEach(k => {
      const s = situacaoMes(k), im = imovel(k.imovel);
      if (s.tipo === "atrasado") add("urgente", "💸", `Aluguel atrasado: ${k.inquilino}`, `${dinheiro(k.valor)}, venceu dia ${k.dia}. ${im ? im.titulo : ""}`, { rotulo: "Cobrar no WhatsApp", href: wa(k.telInq, msgCobranca(k)) });
      else if (s.tipo === "vence" && s.faltam <= 5) add("normal", "🗓️", `Aluguel vence ${s.faltam === 0 ? "hoje" : "em " + s.faltam + " dia(s)"}: ${k.inquilino}`, dinheiro(k.valor), { rotulo: "Lembrar no WhatsApp", href: wa(k.telInq, msgLembrete(k)) });
      if (k.fim && dias(d, k.fim) >= 0 && dias(d, k.fim) <= 60) add("normal", "📄", `Contrato de ${k.inquilino} termina em ${dataBR(k.fim)}`, "Hora de conversar sobre renovação.", { rotulo: "Ver aluguéis", aba: "alugueis" });
      if (k.inicio && k.inicio.slice(5, 7) === d.slice(5, 7) && k.inicio.slice(0, 4) < d.slice(0, 4)) add("normal", "📈", `Reajuste anual de ${k.inquilino} é este mês`, `Índice: ${k.indice || "combinado"}.`, { rotulo: "Ver aluguéis", aba: "alugueis" });
    });
    disp.forEach(im => {
      const cs = clientesDo(im).filter(c => !(c.avisados || []).includes(im.id));
      if (cs.length) add("bom", "🎯", `${cs.length} cliente(s) combinam com "${im.titulo}"`, cs.slice(0, 3).map(c => c.nome).join(", ") + (cs.length > 3 ? "…" : ""), { rotulo: "Ver e avisar", acao: () => { P.irPara("clientes"); mostrarCombinaImovel(im.id); } });
    });
    const fila = disp.filter(i => !i.postado);
    if (fila.length) add("normal", "📸", `${fila.length} imóvel(is) ainda não postado(s) no Instagram`, fila.slice(0, 3).map(i => i.titulo).join(" · "), { rotulo: "Abrir o robô", aba: "post" });
    disp.filter(i => !(i.fotos || []).length).forEach(i => add("normal", "🖼️", `"${i.titulo}" está sem foto`, "Anúncio com foto recebe muito mais contato.", { rotulo: "Colocar fotos", editar: i.id }));
    disp.filter(i => !i.lat && !i.rua).forEach(i => add("normal", "📍", `"${i.titulo}" está com o pino aproximado no mapa`, "Coloque rua e número: o pino vai para o ponto certo.", { rotulo: "Acertar endereço", editar: i.id }));
    disp.filter(i => String(i.descricao || "").length < 80).forEach(i => add("normal", "✍️", `"${i.titulo}" tem descrição curta`, "Use o botão ✨ Escrever o anúncio pra mim.", { rotulo: "Melhorar", editar: i.id }));
    disp.filter(i => i.criadoEm && dias(i.criadoEm, d) > 45).forEach(i => add("normal", "🐢", `"${i.titulo}" está há ${dias(i.criadoEm, d)} dias no ar`, "Vale revisar o preço ou repostar com outro gancho.", { rotulo: "Revisar", editar: i.id }));
    const vistos = NK.visitas(), top = [...disp].sort((a, b) => (vistos[b.id] || 0) - (vistos[a.id] || 0))[0];
    if (top && vistos[top.id] >= 3) add("bom", "🔥", `O mais visto do site: "${top.titulo}" (${vistos[top.id]} visualizações)`, "Bom candidato para impulsionar no Instagram.", { rotulo: "Fazer post", acao: () => { P.irPara("post"); $("#post-imovel").value = top.id; $("#post-imovel").dispatchEvent(new Event("change")); } });
    if (!P.ghConf()) add("normal", "🌐", "O site ainda não está ligado à internet de verdade", "Quando quiserem, liguem em \"Salvar e publicar\": tudo cai no site sozinho.", { rotulo: "Ver como", aba: "dados" });
    if (!S.length) add("bom", "✅", "Tudo em dia por aqui", "Nenhuma pendência. Bom momento para captar imóveis novos.", null);

    const ordem = { urgente: 0, normal: 1, bom: 2 };
    S.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
    acoesHoje = S.map(s => s.botao);
    $("#sugestoes").innerHTML = S.map((s, n) => `
      <div class="sugestao ${s.nivel}"><span class="ic">${s.ic}</span><div><b>${esc(s.titulo)}</b><small>${esc(s.texto || "")}</small></div>
      ${s.botao ? (s.botao.href ? `<a class="botao botao-claro" target="_blank" rel="noopener" href="${s.botao.href}">${s.botao.rotulo}</a>` : `<button class="botao botao-claro" data-sug="${n}">${s.botao.rotulo}</button>`) : ""}</div>`).join("") + raioX();
  }
  let acoesHoje = [];
  $("#sugestoes").addEventListener("click", e => {
    const b = e.target.closest("[data-sug]"); if (!b) return;
    const a = acoesHoje[b.dataset.sug]; if (!a) return;
    if (a.aba) P.irPara(a.aba); else if (a.editar) P.editar(a.editar); else if (a.acao) a.acao();
  });

  function barras(titulo, mapa) {
    const itens = Object.entries(mapa).sort((a, b) => b[1] - a[1]).slice(0, 6), max = Math.max(1, ...itens.map(x => x[1]));
    return `<div class="bloco"><h3>${titulo}</h3>${itens.length ? itens.map(([k, v]) => `<div class="barra-linha"><span>${esc(k)}</span><i style="width:${Math.max(6, v / max * 100)}%"></i><b>${v}</b></div>`).join("") : '<small style="color:var(--suave)">Ainda sem dados.</small>'}</div>`;
  }
  function raioX() {
    const conta = (lista, f) => lista.reduce((m, x) => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
    const funil = {}; Object.entries(ETAPAS).forEach(([k, t]) => funil[t] = G.clientes.filter(c => c.etapa === k).length);
    const procura = {}; G.clientes.filter(ativo).forEach(c => String(c.bairros || "").split(",").map(s => s.trim()).filter(Boolean).forEach(b => procura[b] = (procura[b] || 0) + 1));
    const fechados = imoveis().filter(i => !NK.ativo(i) && i.criadoEm && i.fechadoEm);
    const media = fechados.length ? Math.round(fechados.reduce((s, i) => s + dias(i.criadoEm, i.fechadoEm), 0) / fechados.length) : null;
    const vistos = NK.visitas(), maisVistos = {}; imoveis().filter(NK.ativo).forEach(i => { if (vistos[i.id]) maisVistos[i.titulo.slice(0, 22)] = vistos[i.id]; });
    return `<h2 style="margin:28px 0 0">Raio-x da imobiliária</h2><div class="raio-x">
      ${barras("Funil de clientes", funil)}
      ${barras("De onde vêm os clientes", conta(G.clientes, c => c.origem))}
      ${barras("Bairros mais procurados", procura)}
      ${barras("Imóveis mais vistos no site", maisVistos)}
      <div class="bloco"><h3>Velocidade</h3><p style="margin:0">${media === null ? "Quando um imóvel cadastrado aqui for vendido ou alugado, o painel mostra quantos dias levou." : `Em média, um imóvel leva <b>${media} dias</b> do cadastro até fechar.`}</p></div>
    </div>`;
  }

  // ---------- Clientes ----------
  const fc = $("#form-cliente");
  fc.tipo.innerHTML = '<option value="">Qualquer tipo</option>' + Object.entries(NK.TIPOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  fc.etapa.innerHTML = Object.entries(ETAPAS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  fc.max.addEventListener("input", () => { const n = num(fc.max.value); fc.max.value = n ? n.toLocaleString("pt-BR") : ""; });
  let editCli = null, filtroEtapa = "ativos";
  $("#novo-cliente").onclick = () => { editCli = null; fc.reset(); fc.hidden = false; fc.nome.focus(); };
  $("#cancelar-cliente").onclick = () => { fc.hidden = true; editCli = null; };
  $("#busca-cliente").oninput = clientes;
  fc.addEventListener("submit", e => {
    e.preventDefault();
    const d = { nome: fc.nome.value.trim(), tel: fc.tel.value.trim(), quer: fc.quer.value, tipo: fc.tipo.value, max: num(fc.max.value), quartos: Number(fc.quartos.value || 0),
      bairros: fc.bairros.value.trim(), origem: fc.origem.value, etapa: fc.etapa.value, pagamento: fc.pagamento.value, proximo: fc.proximo.value, corretor: fc.corretor.value.trim(), obs: fc.obs.value.trim() };
    if (editCli) Object.assign(editCli, d); else G.clientes.unshift(Object.assign({ id: novoId("c"), criado: hojeISO(), avisados: [] }, d));
    gravar(); fc.hidden = true;
    const c = editCli || G.clientes[0]; editCli = null; clientes();
    const n = imoveisDo(c).length;
    P.avisar(n ? `Cliente salvo. ${n} imóvel(is) combinam com o perfil.` : "Cliente salvo. O painel avisa quando entrar um imóvel que combine.");
    if (n) mostrarCombinaCliente(c.id);
  });
  function clientes() {
    const conta = k => G.clientes.filter(c => c.etapa === k).length;
    $("#funil").innerHTML = Object.entries(ETAPAS).map(([k, t]) => `<div class="${k === "fechou" ? "destaque-fechados" : ""}"><b>${conta(k)}</b><span>${t}</span></div>`).join("");
    $("#filtro-etapa").innerHTML = [["ativos", "Em atendimento"], ["todos", "Todos"], ...Object.entries(ETAPAS)].map(([k, t]) => `<button type="button" data-e="${k}" class="${filtroEtapa === k ? "ativo" : ""}">${t}</button>`).join("");
    const q = $("#busca-cliente").value.trim().toLowerCase();
    const lista = G.clientes.filter(c => (filtroEtapa === "todos" || (filtroEtapa === "ativos" ? ativo(c) : c.etapa === filtroEtapa)) && (!q || (c.nome + " " + c.tel).toLowerCase().includes(q)));
    const d = hojeISO();
    $("#tabela-clientes").innerHTML = lista.length ? lista.map(c => {
      const n = imoveisDo(c).length;
      const procura = [c.quer === "aluguel" ? "Alugar" : c.quer === "venda" ? "Comprar" : "", c.tipo ? NK.TIPOS[c.tipo] : "", c.quartos ? c.quartos + "+ quartos" : "", c.max ? "até " + dinheiro(c.max) : "", c.bairros].filter(Boolean).join(" · ");
      return `<tr>
        <td><b>${esc(c.nome)}</b><br><small style="color:var(--suave)">${esc(c.tel || "sem telefone")} · ${esc(c.origem || "")}${c.corretor ? " · " + esc(c.corretor) : ""}</small></td>
        <td><small>${esc(procura || "—")}</small></td>
        <td><select class="situacao" data-cli="${c.id}">${Object.entries(ETAPAS).map(([v, t]) => `<option value="${v}" ${c.etapa === v ? "selected" : ""}>${t}</option>`).join("")}</select></td>
        <td>${c.proximo ? `<span class="etiqueta ${c.proximo < d ? "vermelho" : c.proximo === d ? "laranja" : ""}">${dataBR(c.proximo)}</span>` : "—"}</td>
        <td>${n ? `<button class="etiqueta verde" data-comb="${c.id}" style="border:0;cursor:pointer">🏠 ${n} imóvel(is)</button>` : '<small style="color:var(--suave)">nenhum ainda</small>'}</td>
        <td><div class="acoes">${c.tel ? `<a href="${wa(c.tel, "Olá, " + c.nome.split(" ")[0] + "! Aqui é da Nova Kasa Imobiliária.")}" target="_blank" rel="noopener"><button>WhatsApp</button></a>` : ""}
          <button data-edcli="${c.id}">Editar</button><button data-apcli="${c.id}" class="perigo">Apagar</button></div></td></tr>`;
    }).join("") : `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--suave)">Nenhum cliente aqui. Toque em "Novo cliente" e guarde o que a pessoa procura.</td></tr>`;
  }
  $("#filtro-etapa").addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (b) { filtroEtapa = b.dataset.e; clientes(); } });
  $("#tabela-clientes").addEventListener("change", e => {
    const s = e.target.closest("[data-cli]"); if (!s) return;
    const c = cliente(s.dataset.cli); c.etapa = s.value; gravar(); clientes(); P.avisar("Etapa: " + ETAPAS[c.etapa] + ".");
  });
  $("#tabela-clientes").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.comb) mostrarCombinaCliente(b.dataset.comb);
    if (b.dataset.edcli) {
      const c = editCli = cliente(b.dataset.edcli); fc.hidden = false;
      ["nome", "tel", "quer", "tipo", "quartos", "bairros", "origem", "etapa", "pagamento", "proximo", "corretor", "obs"].forEach(k => fc[k].value = c[k] ?? "");
      fc.max.value = c.max ? c.max.toLocaleString("pt-BR") : ""; window.scrollTo(0, 0);
    }
    if (b.dataset.apcli) { const c = cliente(b.dataset.apcli); if (confirm("Apagar o cliente " + c.nome + "?")) { G.clientes = G.clientes.filter(x => x !== c); gravar(); clientes(); } }
  });
  function mostrarCombinaCliente(id) {
    const c = cliente(id), lista = imoveisDo(c), box = $("#combina-box");
    box.hidden = false;
    box.innerHTML = `<h3 style="margin-top:0">🏠 Imóveis para ${esc(c.nome)}</h3>` + lista.map(im => `
      <div class="combina-item"><div class="mini">${NK.imagem(im)}</div><div><b>${esc(im.titulo)}</b><br><small>${esc(im.bairro)} · ${NK.preco(im)}</small></div></div>`).join("") +
      `<div class="linha-botoes">${c.tel ? `<a class="botao botao-whats" target="_blank" rel="noopener" href="${wa(c.tel, mensagemImoveis(c, lista))}" data-avisou="${c.id}">Mandar todos no WhatsApp</a>` : "<small>Cadastre o WhatsApp do cliente para mandar com um toque.</small>"}</div>`;
    box.scrollIntoView({ behavior: "smooth" });
  }
  function mostrarCombinaImovel(imId) {
    const im = imovel(imId), cs = clientesDo(im), box = $("#combina-box");
    box.hidden = false;
    box.innerHTML = `<h3 style="margin-top:0">🎯 Clientes para "${esc(im.titulo)}"</h3>` + cs.map(c => `
      <div class="combina-item"><div><b>${esc(c.nome)}</b><br><small>${esc(c.tel || "sem telefone")} · ${ETAPAS[c.etapa]}</small></div>
      ${c.tel ? `<a class="botao botao-whats" target="_blank" rel="noopener" href="${wa(c.tel, mensagemImoveis(c, [im]))}" data-avisou="${c.id}" data-im="${im.id}">Avisar</a>` : ""}</div>`).join("");
    box.scrollIntoView({ behavior: "smooth" });
  }
  $("#combina-box").addEventListener("click", e => {
    const a = e.target.closest("[data-avisou]"); if (!a) return;
    const c = cliente(a.dataset.avisou); if (!c) return;
    const ids = a.dataset.im ? [a.dataset.im] : imoveisDo(c).map(i => i.id);
    c.avisados = [...new Set([...(c.avisados || []), ...ids])];
    if (c.etapa === "novo") c.etapa = "atendimento";
    gravar(); setTimeout(clientes, 300);
  });

  // ---------- Agenda ----------
  const fv = $("#form-visita");
  function opcoesImoveis(sel, filtro) {
    sel.innerHTML = imoveis().filter(filtro || (() => true)).map(i => `<option value="${i.id}">${esc(i.titulo)} — ${esc(i.bairro)}</option>`).join("");
  }
  function agenda() {
    opcoesImoveis(fv.imovel, NK.ativo);
    fv.cliente.innerHTML = '<option value="">— sem cliente cadastrado —</option>' + G.clientes.filter(ativo).map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join("");
    if (!fv.dia.value) fv.dia.value = hojeISO();
    const d = hojeISO();
    const lista = [...G.visitas].sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
    const futuras = lista.filter(v => v.dia >= d || !v.feita), grupos = {};
    futuras.forEach(v => (grupos[v.dia] = grupos[v.dia] || []).push(v));
    $("#lista-visitas").innerHTML = Object.keys(grupos).length ? Object.entries(grupos).map(([dia, vs]) => `
      <div class="dia-visitas"><h3>${dia === d ? "Hoje" : new Date(dia + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })}${dia < d ? " (passou)" : ""}</h3>
      ${vs.map(v => { const im = imovel(v.imovel), c = cliente(v.cliente); return `
        <div class="visita ${v.feita ? "feita" : ""}"><span class="hora">${v.hora}</span>
          <div><b>${esc(im ? im.titulo : "Imóvel apagado")}</b><br><small>${c ? esc(c.nome) : "Sem cliente"}${v.corretor ? " · " + esc(v.corretor) : ""}${v.obs ? " · " + esc(v.obs) : ""}</small></div>
          ${c && c.tel ? `<a class="botao botao-whats" target="_blank" rel="noopener" href="${wa(c.tel, `Olá, ${c.nome.split(" ")[0]}! Confirmando a visita ${dia === d ? "hoje" : "em " + dataBR(dia)} às ${v.hora}${im ? " no imóvel " + im.titulo + " (" + im.bairro + ")" : ""}. Qualquer coisa, é só chamar. — Nova Kasa`)}">Confirmar</a>` : ""}
          <a class="botao botao-claro" target="_blank" rel="noopener" href="${linkAgenda(v, im, c)}">Google Agenda</a>
          ${v.feita ? '<span class="etiqueta verde">feita</span>' : `<button class="botao botao-claro" data-feita="${v.id}">Feita</button>`}
          <button class="botao botao-claro" data-apvis="${v.id}">Desmarcar</button></div>`; }).join("")}</div>`).join("")
      : '<div class="bloco" style="text-align:center;color:var(--suave)">Nenhuma visita marcada.</div>';
  }
  function linkAgenda(v, im, c) {
    const ini = (v.dia + "T" + v.hora).replace(/[-:]/g, "") + "00";
    const fimD = new Date(v.dia + "T" + v.hora); fimD.setHours(fimD.getHours() + 1);
    const p = n => String(n).padStart(2, "0");
    const fim = `${fimD.getFullYear()}${p(fimD.getMonth() + 1)}${p(fimD.getDate())}T${p(fimD.getHours())}${p(fimD.getMinutes())}00`;
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent("Visita: " + (im ? im.titulo : "imóvel")) +
      "&dates=" + ini + "/" + fim + "&details=" + encodeURIComponent((c ? "Cliente: " + c.nome + " " + (c.tel || "") + "\n" : "") + (v.obs || "")) +
      "&location=" + encodeURIComponent(im ? [im.rua, im.numero, im.bairro, C.cidade].filter(Boolean).join(", ") : "");
  }
  fv.addEventListener("submit", e => {
    e.preventDefault();
    const v = { id: novoId("v"), dia: fv.dia.value, hora: fv.hora.value, imovel: fv.imovel.value, cliente: fv.cliente.value, corretor: fv.corretor.value.trim(), obs: fv.obs.value.trim(), feita: false };
    G.visitas.push(v);
    const c = cliente(v.cliente); if (c && (c.etapa === "novo" || c.etapa === "atendimento")) c.etapa = "visita";
    gravar(); fv.obs.value = ""; agenda(); P.avisar("Visita marcada. Mande a confirmação pelo WhatsApp.");
  });
  $("#lista-visitas").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.feita) { G.visitas.find(v => v.id === b.dataset.feita).feita = true; gravar(); agenda(); P.avisar("Visita feita. Atualize a etapa do cliente em Clientes."); }
    if (b.dataset.apvis && confirm("Desmarcar esta visita?")) { G.visitas = G.visitas.filter(v => v.id !== b.dataset.apvis); gravar(); agenda(); }
  });

  // ---------- Aluguéis ----------
  const fk = $("#form-contrato");
  fk.valor.addEventListener("input", () => { const n = num(fk.valor.value); fk.valor.value = n ? n.toLocaleString("pt-BR") : ""; });
  let editK = null;
  $("#novo-contrato").onclick = () => { editK = null; fk.reset(); opcoesImoveis(fk.imovel, i => i.finalidade === "aluguel"); fk.inicio.value = hojeISO(); fk.hidden = false; };
  $("#cancelar-contrato").onclick = () => { fk.hidden = true; editK = null; };
  fk.imovel.addEventListener("change", () => { const im = imovel(fk.imovel.value), dn = im && G.donos[im.id]; if (im && Number(im.preco) && !fk.valor.value) fk.valor.value = Number(im.preco).toLocaleString("pt-BR"); if (dn && !fk.dono.value) { fk.dono.value = dn.nome || ""; fk.telDono.value = dn.tel || ""; } });
  function situacaoMes(k) {
    const mes = mesAtual(), hoje = new Date();
    if ((k.pagos || []).includes(mes)) return { tipo: "pago" };
    if (k.inicio && k.inicio.slice(0, 7) > mes) return { tipo: "futuro" };
    const faltam = k.dia - hoje.getDate();
    return faltam < 0 ? { tipo: "atrasado", faltam } : { tipo: "vence", faltam };
  }
  const msgLembrete = k => `Olá, ${k.inquilino.split(" ")[0]}! Lembrete da Nova Kasa: o aluguel de ${dinheiro(k.valor)} vence dia ${k.dia}. Qualquer dúvida, estamos aqui.`;
  const msgCobranca = k => `Olá, ${k.inquilino.split(" ")[0]}! Aqui é da Nova Kasa. Não identificamos o pagamento do aluguel de ${dinheiro(k.valor)}, que venceu dia ${k.dia}. Pode nos enviar o comprovante, por favor?`;
  fk.addEventListener("submit", e => {
    e.preventDefault();
    const d = { imovel: fk.imovel.value, valor: num(fk.valor.value), dia: Number(fk.dia.value), inquilino: fk.inquilino.value.trim(), telInq: fk.telInq.value.trim(), dono: fk.dono.value.trim(), telDono: fk.telDono.value.trim(),
      inicio: fk.inicio.value, fim: fk.fim.value, taxa: Number(fk.taxa.value || 0), indice: fk.indice.value, garantia: fk.garantia.value };
    if (editK) Object.assign(editK, d); else G.contratos.unshift(Object.assign({ id: novoId("k"), pagos: [], repassados: [] }, d));
    gravar(); fk.hidden = true; editK = null; alugueis();
    const im = imovel(d.imovel);
    if (im && NK.ativo(im) && confirm("Marcar \"" + im.titulo + "\" como ALUGADO no site? Ele sai da vitrine e vira prova social.")) P.mudarSituacao(im.id, "alugado");
    else P.avisar("Contrato salvo.");
  });
  function alugueis() {
    const d = hojeISO(), mes = mesAtual();
    const ativos = G.contratos.filter(k => !k.fim || k.fim >= d);
    const receita = ativos.reduce((s, k) => s + k.valor, 0);
    $("#numeros-alugueis").innerHTML = `
      <div><b>${ativos.length}</b><span>contratos ativos</span></div>
      <div><b>${dinheiro(receita)}</b><span>em aluguéis por mês</span></div>
      <div class="destaque-fechados"><b>${dinheiro(ativos.reduce((s, k) => s + k.valor * k.taxa / 100, 0))}</b><span>taxa de adm. por mês</span></div>
      <div><b>${ativos.filter(k => (k.pagos || []).includes(mes)).length}/${ativos.length}</b><span>pagos este mês</span></div>
      <div><b>${ativos.filter(k => situacaoMes(k).tipo === "atrasado").length}</b><span>em atraso</span></div>`;
    $("#tabela-contratos").innerHTML = G.contratos.length ? G.contratos.map(k => {
      const im = imovel(k.imovel), s = situacaoMes(k), repasse = k.valor * (1 - k.taxa / 100), repassado = (k.repassados || []).includes(mes);
      const etq = { pago: '<span class="etiqueta verde">pago</span>', atrasado: `<span class="etiqueta vermelho">atrasado (dia ${k.dia})</span>`, vence: `<span class="etiqueta ${s.faltam <= 5 ? "laranja" : ""}">vence dia ${k.dia}</span>`, futuro: '<span class="etiqueta">começa depois</span>' }[s.tipo];
      const terminando = k.fim && dias(d, k.fim) <= 60;
      return `<tr>
        <td><b>${esc(im ? im.titulo : "Imóvel")}</b><br><small style="color:var(--suave)">${esc(k.inquilino)}${k.dono ? " · dono: " + esc(k.dono) : ""} · ${esc(k.garantia || "")}</small></td>
        <td>${dinheiro(k.valor)}<br><small style="color:var(--suave)">taxa ${k.taxa}%</small></td>
        <td>${etq}</td>
        <td>${dinheiro(repasse)}<br>${repassado ? '<span class="etiqueta verde">repassado</span>' : '<small style="color:var(--suave)">a repassar</small>'}</td>
        <td><small>${dataBR(k.inicio)} → ${k.fim ? `<span class="etiqueta ${terminando ? "laranja" : ""}">${dataBR(k.fim)}</span>` : "sem fim"}<br>reajuste: ${esc(k.indice)} em ${k.inicio ? new Date(k.inicio + "T12:00").toLocaleDateString("pt-BR", { month: "long" }) : "—"}</small></td>
        <td><div class="acoes">
          <button data-pago="${k.id}">${s.tipo === "pago" ? "Desfazer pago" : "Recebi"}</button>
          ${k.telInq && s.tipo !== "pago" ? `<a target="_blank" rel="noopener" href="${wa(k.telInq, s.tipo === "atrasado" ? msgCobranca(k) : msgLembrete(k))}"><button>${s.tipo === "atrasado" ? "Cobrar" : "Lembrar"}</button></a>` : ""}
          <button data-repasse="${k.id}">${repassado ? "Desfazer repasse" : "Repassei"}</button>
          <button data-edk="${k.id}">Editar</button><button data-apk="${k.id}" class="perigo">Apagar</button></div></td></tr>`;
    }).join("") : `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--suave)">Nenhum contrato. Toque em "Novo contrato" quando alugar um imóvel.</td></tr>`;
  }
  $("#tabela-contratos").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const mes = mesAtual();
    const alterna = (k, campo) => { k[campo] = k[campo] || []; k[campo] = k[campo].includes(mes) ? k[campo].filter(m => m !== mes) : [...k[campo], mes]; };
    if (b.dataset.pago) { const k = G.contratos.find(x => x.id === b.dataset.pago); alterna(k, "pagos"); gravar(); alugueis(); }
    if (b.dataset.repasse) {
      const k = G.contratos.find(x => x.id === b.dataset.repasse); alterna(k, "repassados"); gravar(); alugueis();
      if (k.repassados.includes(mes) && k.telDono) window.open(wa(k.telDono, `Olá, ${k.dono.split(" ")[0]}! Aqui é da Nova Kasa. Fizemos o repasse do aluguel deste mês: ${dinheiro(k.valor * (1 - k.taxa / 100))} (aluguel de ${dinheiro(k.valor)} menos ${k.taxa}% de administração).`), "_blank", "noopener");
    }
    if (b.dataset.edk) {
      const k = editK = G.contratos.find(x => x.id === b.dataset.edk); opcoesImoveis(fk.imovel); fk.hidden = false;
      ["imovel", "dia", "inquilino", "telInq", "dono", "telDono", "inicio", "fim", "taxa", "indice", "garantia"].forEach(n => fk[n].value = k[n] ?? "");
      fk.valor.value = k.valor.toLocaleString("pt-BR"); window.scrollTo(0, 0);
    }
    if (b.dataset.apk && confirm("Apagar este contrato?")) { G.contratos = G.contratos.filter(x => x.id !== b.dataset.apk); gravar(); alugueis(); }
  });

  // ---------- Formulário do imóvel: proprietário, escrever anúncio, dica de preço ----------
  const DONO = ["nome", "tel", "comissao", "exclusivo", "chaves", "obs"];
  function preencherDono(id) { const d = (id && G.donos[id]) || {}; DONO.forEach(k => $("#dono-" + k).value = d[k] ?? ""); }
  function salvarDono(id) {
    const d = {}; DONO.forEach(k => d[k] = $("#dono-" + k).value.trim());
    if (DONO.some(k => d[k])) G.donos[id] = d; else delete G.donos[id];
    gravar();
  }
  const form = $("#form");
  const TIPO_NOME = { casa: "Casa", apartamento: "Apartamento", terreno: "Lote", rural: "Chácara", comercial: "Ponto comercial" };
  $("#escrever").onclick = () => {
    const t = form.tipo.value, q = Number(form.quartos.value || 0), b = Number(form.banheiros.value || 0), v = Number(form.vagas.value || 0), a = Number(form.area.value || 0);
    const bairro = form.bairro.value.trim(), preco = num(form.preco.value), aluguel = form.finalidade.value === "aluguel";
    const no = bairro ? (/^(zona|vila)/i.test(bairro) ? "na " : "no ") + bairro : "";
    const titulo = [TIPO_NOME[t] || "Imóvel", q ? q + (q > 1 ? " quartos" : " quarto") : "", v ? "com " + v + (v > 1 ? " vagas" : " vaga") : "", a && !q ? a.toLocaleString("pt-BR") + " m²" : "", no, aluguel ? "para alugar" : ""].filter(Boolean).join(" ");
    const frases = [];
    frases.push(aluguel ? `${TIPO_NOME[t] || "Imóvel"} disponível para locação ${no}, em ${C.cidade.replace("-", " - ")}.` : `${TIPO_NOME[t] || "Imóvel"} à venda ${no}, em ${C.cidade.replace("-", " - ")}.`);
    const comodos = [q ? q + (q > 1 ? " quartos" : " quarto") : "", b ? b + (b > 1 ? " banheiros" : " banheiro") : "", v ? "garagem para " + v + (v > 1 ? " carros" : " carro") : ""].filter(Boolean);
    if (comodos.length) frases.push("São " + comodos.join(", ").replace(/, ([^,]*)$/, " e $1") + ".");
    if (a) frases.push(`${t === "terreno" || t === "rural" ? "Área total" : "Área"} de ${a.toLocaleString("pt-BR")} m².`);
    frases.push(preco ? (aluguel ? `Aluguel de ${dinheiro(preco)} por mês.` : `Valor: ${dinheiro(preco)}.`) : "Valor sob consulta.");
    if (!aluguel && t !== "comercial") frases.push("Consulte as condições de pagamento e financiamento.");
    frases.push("Agende sua visita com a Nova Kasa Imobiliária.");
    if (!form.titulo.value.trim() || confirm("Trocar o título atual pelo sugerido?\n\n" + titulo)) form.titulo.value = titulo;
    const desc = frases.join(" ");
    if (!form.descricao.value.trim()) form.descricao.value = desc;
    else if (confirm("Já tem descrição. Colocar a sugerida no começo e manter a sua depois?")) form.descricao.value = desc + "\n\n" + form.descricao.value.trim();
    P.avisar("Pronto. Confira e acrescente o que o imóvel tem de especial.");
  };
  function dicaPreco() {
    const t = form.tipo.value, f = form.finalidade.value, a = Number(form.area.value || 0), bairro = form.bairro.value.trim().toLowerCase();
    const parecidos = imoveis().filter(i => i.tipo === t && i.finalidade === f && Number(i.preco) > 0 && !i.exemplo);
    const el = $("#dica-preco");
    if (!parecidos.length) { el.textContent = ""; return; }
    const doBairro = parecidos.filter(i => String(i.bairro).toLowerCase() === bairro), base = doBairro.length ? doBairro : parecidos;
    const comArea = base.filter(i => Number(i.area) > 0);
    if (a && comArea.length) {
      const m2 = comArea.map(i => i.preco / i.area).sort((x, y) => x - y)[Math.floor(comArea.length / 2)];
      el.textContent = `💡 Pelos ${comArea.length} parecido(s)${doBairro.length ? " do bairro" : ""}: uns ${dinheiro(Math.round(m2 * a / 1000) * 1000)} (${dinheiro(m2)}/m²)`;
    } else {
      const media = base.reduce((s, i) => s + Number(i.preco), 0) / base.length;
      el.textContent = `💡 Média de ${base.length} parecido(s)${doBairro.length ? " do bairro" : ""}: ${dinheiro(Math.round(media / 100) * 100)}`;
    }
  }
  ["tipo", "finalidade", "area", "bairro"].forEach(n => form[n].addEventListener("input", dicaPreco));
  ["tipo", "finalidade"].forEach(n => form[n].addEventListener("change", dicaPreco));

  // ---------- Sincronizar (trancado com a senha do escritório) ----------
  const b64 = buf => { let s = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const deB64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  async function chaveDe(senha, sal) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sal, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function trancar(obj, senha) {
    const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const dados = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chaveDe(senha, sal), new TextEncoder().encode(JSON.stringify(obj)));
    return JSON.stringify({ v: 1, sal: b64(sal), iv: b64(iv), dados: b64(dados) });
  }
  async function destrancar(texto, senha) {
    const o = JSON.parse(texto);
    const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(o.iv) }, await chaveDe(senha, deB64(o.sal)), deB64(o.dados));
    return JSON.parse(new TextDecoder().decode(claro));
  }
  const ARQ = "privado/gestao.json";
  async function subir() {
    const conf = P.ghConf(); if (!conf || !conf.senha) return;
    try {
      const texto = await trancar(G, conf.senha);
      await P.ghGravar(conf, ARQ, btoa(unescape(encodeURIComponent(texto))), "Gestão atualizada (trancada)");
    } catch (e) { P.avisar("Não sincronizou a gestão: " + e.message); }
  }
  async function baixar() {
    const conf = P.ghConf(); if (!conf || !conf.senha) return;
    try {
      const r = await P.ghApi(conf, "/contents/" + ARQ); if (!r) { if (G.em) subir(); return; }
      const remoto = await destrancar(decodeURIComponent(escape(atob(r.content.replace(/\n/g, "")))), conf.senha);
      if (Number(remoto.em) > Number(G.em)) { G = Object.assign({ clientes: [], visitas: [], contratos: [], donos: {} }, remoto); localStorage.setItem(CHAVE, JSON.stringify(G)); atualizarTela(); P.avisar("Gestão atualizada com os outros aparelhos."); }
      else if (Number(remoto.em) < Number(G.em)) subir();
    } catch (e) { P.avisar(e.name === "OperationError" ? "A senha do escritório não confere com a dos outros aparelhos." : "Não baixou a gestão: " + e.message); }
  }
  function atualizarTela() {
    const aba = document.querySelector(".lado button.ativo"); const n = aba && aba.dataset.aba;
    if (NKG[n]) NKG[n]();
  }

  // ---------- Para o admin.js ----------
  const NKG = window.NKG = {
    hoje, clientes, agenda, alugueis, preencherDono, salvarDono, sincronizar: baixar,
    clientesDoImovel: id => { const im = imovel(id); return im ? clientesDo(im) : []; },
    mostrarCombinaImovel: id => { P.irPara("clientes"); mostrarCombinaImovel(id); },
    exportar: () => G,
    importar: g => { G = Object.assign({ clientes: [], visitas: [], contratos: [], donos: {} }, g); gravar(); }
  };
  // "Começar do zero" no painel também limpa os exemplos da gestão
  const zerar = $("#zerar");
  if (zerar) zerar.addEventListener("click", () => setTimeout(() => {
    if (!P.imoveis.length) { G = { em: 0, clientes: [], visitas: [], contratos: [], donos: {} }; localStorage.setItem(CHAVE + "_semexemplo", "1"); gravar(); }
  }, 50));
  hoje();
  baixar();
})();
