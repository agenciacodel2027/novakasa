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
    try { const g = JSON.parse(localStorage.getItem(CHAVE) || "null"); if (g) return Object.assign({ em: 0, clientes: [], visitas: [], contratos: [], donos: {}, chaves: [], compromissos: [], docs: [] }, g); } catch (e) {}
    return { em: 0, clientes: [], visitas: [], contratos: [], donos: {}, chaves: [], compromissos: [], docs: [] };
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
      <div class="destaque-fechados"><b>${fechadosMes}</b><span>negócios no mês</span></div>`;

    const S = [];
    const add = (nivel, ic, titulo, texto, botao) => S.push({ nivel, ic, titulo, texto, botao });

    visitasHoje.sort((a, b) => a.hora.localeCompare(b.hora)).forEach(v => {
      const im = imovel(v.imovel), c = cliente(v.cliente);
      add("urgente", "📅", `Visita hoje às ${v.hora}: ${im ? im.titulo : "imóvel"}`, (c ? c.nome + " · " : "") + (v.obs || (im ? im.bairro : "")),
        c && c.tel ? { rotulo: "Confirmar no WhatsApp", href: wa(c.tel, `Olá, ${c.nome.split(" ")[0]}! Confirmando nossa visita hoje às ${v.hora}${im ? " no imóvel " + im.titulo + " (" + im.bairro + ")" : ""}. Até já! — Nova Kasa`) } : { rotulo: "Ver agenda", aba: "agenda" });
    });
    (G.compromissos || []).filter(m => m.dia === d && !m.feito).sort((a, b) => (a.hora || "").localeCompare(b.hora || "")).forEach(m =>
      add("urgente", "📌", `${m.hora ? m.hora + " · " : "Hoje · "}${m.titulo}`, m.obs || "Compromisso de hoje.", { rotulo: "Ver agenda", aba: "agenda" }));
    (G.docs || []).filter(x => x.vence && x.situacao !== "encerrado" && dias(d, x.vence) <= 15).forEach(x => add(x.vence < d ? "urgente" : "normal", "⚖️", `${x.tipo} ${x.vence < d ? "venceu" : "vence"} em ${dataBR(x.vence)}`, x.partes || "", { rotulo: "Ver jurídico", aba: "juridico" }));
    (G.chaves || []).filter(k => k.fora && k.volta && k.volta < d).forEach(k => add("urgente", "🔑", `Chave ${k.codigo} não voltou`, `Está com ${k.fora.com}${k.fora.tel ? " (" + k.fora.tel + ")" : ""} desde ${dataBR(k.fora.desde)}.`,
      k.fora.tel ? { rotulo: "Pedir no WhatsApp", href: wa(k.fora.tel, `Olá, ${k.fora.com.split(" ")[0]}! Aqui é da Nova Kasa. Pode devolver a chave ${k.codigo} (${tituloChave(k)}) na imobiliária, por favor? Obrigada!`) } : { rotulo: "Ver chaves", aba: "chaves" }));
    G.clientes.filter(c => ativo(c) && c.proximo && c.proximo <= d).forEach(c => add("urgente", "📞", `Retornar para ${c.nome}`, c.proximo < d ? `Estava marcado para ${dataBR(c.proximo)}.` : "Combinado para hoje.",
      c.tel ? { rotulo: "Chamar no WhatsApp", href: wa(c.tel, `Olá, ${c.nome.split(" ")[0]}! Tudo bem? Aqui é da Nova Kasa. Passando para saber se ainda está procurando imóvel.`) } : { rotulo: "Abrir cliente", aba: "clientes" }));
    G.clientes.filter(c => c.etapa === "novo" && c.criado && dias(c.criado, d) >= 1).forEach(c => add("urgente", "⏰", `${c.nome} está sem resposta há ${dias(c.criado, d)} dia(s)`, "Cliente novo esfria rápido. Responda hoje.", { rotulo: "Abrir clientes", aba: "clientes" }));
    contratos.forEach(k => {
      const s = situacaoMes(k), im = imovel(k.imovel);
      if (s.tipo === "atrasado") add("urgente", "💸", `Aluguel atrasado: ${k.inquilino}`, `${dinheiro(k.valor)}, venceu dia ${k.dia}. ${im ? im.titulo : ""}`, { rotulo: "Cobrar no WhatsApp", href: wa(k.telInq, msgCobranca(k)) });
      else if (s.tipo === "vence" && s.faltam <= 5) add("normal", "🗓️", `Aluguel vence ${s.faltam === 0 ? "hoje" : "em " + s.faltam + " dia(s)"}: ${k.inquilino}`, dinheiro(k.valor), { rotulo: "Lembrar no WhatsApp", href: wa(k.telInq, msgLembrete(k)) });
      if (k.fim && dias(d, k.fim) >= 0 && dias(d, k.fim) <= 60) add("normal", "📄", `Contrato de ${k.inquilino} termina em ${dataBR(k.fim)}`, "Renovar ou combinar a entrega do imóvel e das chaves.", k.telInq ? { rotulo: "Avisar no WhatsApp", href: wa(k.telInq, msgFim(k)) } : { rotulo: "Ver aluguéis", aba: "alugueis" });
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
      <div class="sugestao ${s.nivel}${n >= 3 ? " escondida" : ""}"><span class="ic">${s.ic}</span><div><b>${esc(s.titulo)}</b><small>${esc(s.texto || "")}</small></div>
      ${s.botao ? (s.botao.href ? `<a class="botao botao-claro" target="_blank" rel="noopener" href="${s.botao.href}">${s.botao.rotulo}</a>` : `<button class="botao botao-claro" data-sug="${n}">${s.botao.rotulo}</button>`) : ""}</div>`).join("")
      + `<button type="button" class="hoje-mais" id="hoje-mais">${S.length > 3 ? "Ver mais " + (S.length - 3) + " aviso(s) e o resumo" : "Ver o resumo"}</button>`
      + raioX().replace('<h2 ', '<h2 class="escondida" ').replace('class="raio-x"', 'class="raio-x escondida"');
  }
  let acoesHoje = [];
  $("#sugestoes").addEventListener("click", e => {
    if (e.target.closest("#hoje-mais")) { $("#sugestoes").querySelectorAll(".escondida").forEach(x => x.classList.remove("escondida")); e.target.closest("#hoje-mais").remove(); return; }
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
    compromissos();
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
  const msgFim = k => `Olá, ${k.inquilino.split(" ")[0]}! Tudo bem? Aqui é da Nova Kasa. Seu contrato de aluguel termina em ${dataBR(k.fim)}. Vamos conversar sobre a renovação? Se for sair, combinamos juntos a vistoria e a entrega do imóvel e das chaves.`;
  const msgCobranca = k => `Olá, ${k.inquilino.split(" ")[0]}! Aqui é da Nova Kasa. Não identificamos o pagamento do aluguel de ${dinheiro(k.valor)}, que venceu dia ${k.dia}. Pode nos enviar o comprovante, por favor?`;
  fk.addEventListener("submit", e => {
    e.preventDefault();
    const d = { imovel: fk.imovel.value, valor: num(fk.valor.value), dia: Number(fk.dia.value), inquilino: fk.inquilino.value.trim(), telInq: fk.telInq.value.trim(), dono: fk.dono.value.trim(), telDono: fk.telDono.value.trim(),
      cpfInq: fk.cpfInq.value.trim(), pixDono: fk.pixDono.value.trim(),
      inicio: fk.inicio.value, fim: fk.fim.value, taxa: Number(fk.taxa.value || 0), indice: fk.indice.value, garantia: fk.garantia.value };
    if (editK) Object.assign(editK, d); else G.contratos.unshift(Object.assign({ id: novoId("k"), pagos: [], repassados: [] }, d));
    gravar(); fk.hidden = true; editK = null; alugueis();
    const im = imovel(d.imovel);
    // Baixa automática: contrato salvo = imóvel ALUGADO no site (sai da vitrine e entra em "negócios fechados")
    if (im && NK.ativo(im) && (!d.inicio || d.inicio <= hojeISO())) { P.mudarSituacao(im.id, "alugado"); P.avisar("Contrato salvo. \"" + im.titulo + "\" virou ALUGADO no site."); }
    else P.avisar("Contrato salvo.");
  });
  function alugueis() {
    prepararRelatorio();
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
        <td>${dinheiro(k.valor)}<br><small style="color:var(--suave)">imobiliária ${dinheiro(k.valor * k.taxa / 100)} (${k.taxa}%)</small></td>
        <td>${etq}${etiquetaCob(k)}</td>
        <td>${dinheiro(repasse)}<br>${repassado ? '<span class="etiqueta verde">repassado</span>' : '<small style="color:var(--suave)">a repassar</small>'}</td>
        <td><small>${dataBR(k.inicio)} → ${k.fim ? `<span class="etiqueta ${terminando ? "laranja" : ""}">${dataBR(k.fim)}</span>` : "sem fim"}<br>reajuste: ${esc(k.indice)} em ${k.inicio ? new Date(k.inicio + "T12:00").toLocaleDateString("pt-BR", { month: "long" }) : "—"}</small></td>
        <td><div class="acoes">
          <button data-pago="${k.id}">${s.tipo === "pago" ? "Desfazer pago" : "Recebi"}</button>
          ${k.telInq && s.tipo !== "pago" ? `<a target="_blank" rel="noopener" href="${wa(k.telInq, s.tipo === "atrasado" ? msgCobranca(k) : msgLembrete(k))}"><button>${s.tipo === "atrasado" ? "Cobrar" : "Lembrar"}</button></a>` : ""}
          <button data-repasse="${k.id}">${repassado ? "Desfazer repasse" : "Repassei"}</button>
          ${s.tipo !== "pago" && cobLigada() ? `<button data-cob="${k.id}">🔗 Cobrança</button>` : ""}${s.tipo !== "pago" ? `<button data-pix="${k.id}">💠 PIX</button>` : ""}${s.tipo === "pago" ? `<button data-recibo="${k.id}">🧾 Recibo</button>` : ""}${repassado ? `<button data-recrep="${k.id}">🧾 Recibo do dono</button>` : ""}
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
      ["imovel", "dia", "inquilino", "telInq", "cpfInq", "dono", "telDono", "pixDono", "inicio", "fim", "taxa", "indice", "garantia"].forEach(n => fk[n].value = k[n] ?? "");
      fk.valor.value = k.valor.toLocaleString("pt-BR"); window.scrollTo(0, 0);
    }
    if (b.dataset.cob) cobrarAuto(G.contratos.find(x => x.id === b.dataset.cob), b);
    if (b.dataset.pix) cobrarPix(G.contratos.find(x => x.id === b.dataset.pix));
    if (b.dataset.recibo) recibo(G.contratos.find(x => x.id === b.dataset.recibo), "inquilino");
    if (b.dataset.recrep) recibo(G.contratos.find(x => x.id === b.dataset.recrep), "dono");
    if (b.dataset.apk && confirm("Apagar este contrato?")) { G.contratos = G.contratos.filter(x => x.id !== b.dataset.apk); gravar(); alugueis(); }
  });


  // ---------- Avisar no celular: Google Agenda (Android) ou arquivo de agenda (iPhone) ----------
  const p2 = n => String(n).padStart(2, "0");
  const carimbo = dt => `${dt.getFullYear()}${p2(dt.getMonth() + 1)}${p2(dt.getDate())}T${p2(dt.getHours())}${p2(dt.getMinutes())}00`;
  function linkGoogle(titulo, dia, hora, detalhes, local) {
    const ini = new Date(dia + "T" + (hora || "09:00")), fim = new Date(ini); fim.setHours(fim.getHours() + 1);
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(titulo) + "&dates=" + carimbo(ini) + "/" + carimbo(fim) +
      "&details=" + encodeURIComponent(detalhes || "") + "&location=" + encodeURIComponent(local || "");
  }
  function baixarIcs(titulo, dia, hora, detalhes, antes) {
    const ini = new Date(dia + "T" + (hora || "09:00")), fim = new Date(ini); fim.setHours(fim.getHours() + 1);
    const limpa = t => String(t || "").replace(/[,;]/g, " ").replace(/\n/g, "\\n");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NovaKasa//Painel//PT", "BEGIN:VEVENT", "UID:" + novoId("nk") + "@novakasa", "DTSTAMP:" + carimbo(new Date()),
      "DTSTART:" + carimbo(ini), "DTEND:" + carimbo(fim), "SUMMARY:" + limpa(titulo), "DESCRIPTION:" + limpa(detalhes),
      "BEGIN:VALARM", "TRIGGER:-PT" + (Number(antes) || 30) + "M", "ACTION:DISPLAY", "DESCRIPTION:" + limpa(titulo), "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.download = "compromisso.ics"; a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.click();
  }
  const ehIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  function avisarNoCelular(titulo, dia, hora, detalhes, antes, local) {
    if (ehIphone) baixarIcs(titulo, dia, hora, detalhes, antes);
    else window.open(linkGoogle(titulo, dia, hora, detalhes, local), "_blank", "noopener");
  }

  // ---------- Compromissos do dia (com notificação) ----------
  const fcm = $("#form-comp");
  function compromissos() {
    if (!fcm.dia.value) fcm.dia.value = hojeISO();
    const d = hojeISO();
    const lista = [...(G.compromissos || [])].filter(m => m.dia >= d || !m.feito).sort((a, b) => (a.dia + (a.hora || "")).localeCompare(b.dia + (b.hora || "")));
    const grupos = {}; lista.forEach(m => (grupos[m.dia] = grupos[m.dia] || []).push(m));
    $("#lista-comp").innerHTML = lista.length ? Object.entries(grupos).map(([dia, ms]) => `
      <div class="dia-visitas"><h3>${dia === d ? "Hoje" : new Date(dia + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })}${dia < d ? " (passou)" : ""}</h3>
      ${ms.map(m => `<div class="visita ${m.feito ? "feita" : ""}"><span class="hora">${m.hora || "—"}</span>
        <div><b>${esc(m.titulo)}</b>${m.obs ? `<br><small>${esc(m.obs)}</small>` : ""}<br><small style="color:var(--suave)">🔔 avisa ${m.antes >= 60 ? m.antes / 60 + " h" : m.antes + " min"} antes</small></div>
        <button class="botao botao-claro" data-celcomp="${m.id}">📱 Avisar no celular</button>
        ${m.feito ? '<span class="etiqueta verde">feito</span>' : `<button class="botao botao-claro" data-feitocomp="${m.id}">Feito</button>`}
        <button class="botao botao-claro" data-apcomp="${m.id}">Apagar</button></div>`).join("")}</div>`).join("")
      : '<div class="bloco" style="text-align:center;color:var(--suave)">Nenhum compromisso marcado.</div>';
    estadoNotificacao();
  }
  fcm.addEventListener("submit", e => {
    e.preventDefault();
    const m = { id: novoId("m"), dia: fcm.dia.value, hora: fcm.hora.value, titulo: fcm.titulo.value.trim(), obs: fcm.obs.value.trim(), antes: Number(fcm.antes.value), feito: false };
    G.compromissos = G.compromissos || []; G.compromissos.push(m); gravar();
    fcm.titulo.value = ""; fcm.obs.value = ""; compromissos();
    P.avisar("Compromisso marcado. 🔔");
    if (fcm.celular.checked) avisarNoCelular(m.titulo, m.dia, m.hora, m.obs, m.antes);
  });
  $("#lista-comp").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const m = (G.compromissos || []).find(x => x.id === (b.dataset.celcomp || b.dataset.feitocomp || b.dataset.apcomp)); if (!m) return;
    if (b.dataset.celcomp) avisarNoCelular(m.titulo, m.dia, m.hora, m.obs, m.antes);
    if (b.dataset.feitocomp) { m.feito = true; gravar(); compromissos(); }
    if (b.dataset.apcomp && confirm("Apagar este compromisso?")) { G.compromissos = G.compromissos.filter(x => x.id !== m.id); gravar(); compromissos(); }
  });
  // Notificação na tela do celular ou do computador, com o painel aberto (ou instalado na tela inicial)
  let swReg = null;
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then(r => swReg = r).catch(() => {});
  function estadoNotificacao() {
    const b = $("#ligar-notif"), t = $("#notif-estado"); if (!b) return;
    if (!("Notification" in window)) { b.hidden = true; t.textContent = "Este navegador não mostra notificações. Use o botão 📱 Avisar no celular."; return; }
    const ok = Notification.permission === "granted";
    b.hidden = ok; t.textContent = ok ? "🔔 Notificações ligadas neste aparelho." : Notification.permission === "denied" ? "As notificações foram bloqueadas neste navegador. Libere nas configurações do site." : "";
  }
  $("#ligar-notif").onclick = async () => { await Notification.requestPermission(); estadoNotificacao(); if (Notification.permission === "granted") notificar("Nova Kasa", "Pronto! Os compromissos vão avisar por aqui."); };
  function notificar(titulo, corpo) {
    const op = { body: corpo, tag: titulo + corpo };
    if (swReg && swReg.showNotification) swReg.showNotification(titulo, op); else try { new Notification(titulo, op); } catch (e) {}
  }
  function conferirAvisos() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const agora = Date.now(), avisados = JSON.parse(localStorage.getItem("novakasa_avisados") || "[]");
    const itens = [...(G.compromissos || []).filter(m => !m.feito).map(m => ({ id: m.id, quando: m.dia + "T" + (m.hora || "09:00"), antes: m.antes || 30, titulo: m.titulo, obs: m.obs })),
      ...G.visitas.filter(v => !v.feita).map(v => { const im = imovel(v.imovel); return { id: v.id, quando: v.dia + "T" + v.hora, antes: 60, titulo: "Visita: " + (im ? im.titulo : "imóvel"), obs: v.obs }; })];
    itens.forEach(i => {
      const t = new Date(i.quando).getTime();
      if (agora >= t - i.antes * 60000 && agora < t + 3600000 && !avisados.includes(i.id)) {
        notificar("🔔 " + i.titulo, "Às " + i.quando.slice(11, 16) + (i.obs ? " · " + i.obs : "")); avisados.push(i.id);
      }
    });
    localStorage.setItem("novakasa_avisados", JSON.stringify(avisados.slice(-300)));
  }
  setInterval(conferirAvisos, 30000); setTimeout(conferirAvisos, 3000);

  // ---------- Controle de chaves ----------
  const CORES = { vermelho: "#D32F2F", azul: "#1E50C8", verde: "#2E7D32", amarelo: "#F2C200", laranja: "#F15A22", roxo: "#7B3FA0", preto: "#222", branco: "#ddd" };
  const tituloChave = k => { const im = imovel(k.imovel); return im ? im.titulo : (k.descricao || "chave"); };
  const enderecoChave = k => { const im = imovel(k.imovel); return im ? [im.rua, im.numero, im.bairro].filter(Boolean).join(", ") : ""; };
  const fch = $("#form-chave"); let editCh = null;
  function proximoCodigo() { const n = (G.chaves || []).reduce((m, k) => Math.max(m, Number(String(k.codigo).replace(/\D/g, "")) || 0), 0) + 1; return "NK-" + String(n).padStart(3, "0"); }
  $("#nova-chave").onclick = () => { editCh = null; fch.reset(); opcoesImoveis(fch.imovel); fch.imovel.insertAdjacentHTML("afterbegin", '<option value="">— outra (sem imóvel cadastrado) —</option>'); fch.codigo.value = proximoCodigo(); fch.hidden = false; };
  $("#cancelar-chave").onclick = () => { fch.hidden = true; editCh = null; };
  fch.addEventListener("submit", e => {
    e.preventDefault();
    const d = { codigo: fch.codigo.value.trim().toUpperCase(), imovel: fch.imovel.value, cor: fch.cor.value, copias: Number(fch.copias.value || 1), local: fch.local.value.trim(), descricao: fch.descricao.value.trim() };
    if ((G.chaves || []).some(k => k.codigo === d.codigo && k !== editCh)) { alert("Já existe uma chave com o número " + d.codigo + "."); return; }
    G.chaves = G.chaves || [];
    if (editCh) Object.assign(editCh, d); else G.chaves.unshift(Object.assign({ id: novoId("c"), fora: null, historico: [] }, d));
    gravar(); fch.hidden = true; editCh = null; chaves(); P.avisar("Chave guardada: " + d.codigo + ".");
  });
  function chaves() {
    const busca = ($("#busca-chave").value || "").toLowerCase(), d = hojeISO(), lista = G.chaves || [];
    const fora = lista.filter(k => k.fora), atrasadas = fora.filter(k => k.volta && k.volta < d);
    $("#numeros-chaves").innerHTML = `<div><b>${lista.length}</b><span>chaves cadastradas</span></div><div><b>${lista.length - fora.length}</b><span>na imobiliária</span></div>
      <div class="destaque-fechados"><b>${fora.length}</b><span>emprestadas agora</span></div><div><b>${atrasadas.length}</b><span>passaram do dia de voltar</span></div>`;
    const vis = lista.filter(k => !busca || [k.codigo, tituloChave(k), enderecoChave(k), k.cor, k.local, k.descricao, k.fora && k.fora.com].join(" ").toLowerCase().includes(busca))
      .sort((a, b) => (b.fora ? 1 : 0) - (a.fora ? 1 : 0) || String(a.codigo).localeCompare(String(b.codigo)));
    $("#tabela-chaves").innerHTML = vis.length ? vis.map(k => {
      const atras = k.fora && k.volta && k.volta < d;
      return `<tr><td><span class="chave-codigo" style="--cor:${CORES[k.cor] || "#999"}">${esc(k.codigo)}</span></td>
        <td><b>${esc(tituloChave(k))}</b><br><small style="color:var(--suave)">${esc(enderecoChave(k) || k.descricao || "")}${k.copias > 1 ? " · " + k.copias + " cópias" : ""}</small></td>
        <td><small>chaveiro ${esc(k.cor || "—")}<br>${esc(k.local || "")}</small></td>
        <td>${k.fora ? `<span class="etiqueta ${atras ? "vermelho" : "laranja"}">com ${esc(k.fora.com)}</span><br><small style="color:var(--suave)">desde ${dataBR(k.fora.desde)}${k.volta ? " · volta " + dataBR(k.volta) : ""}${k.fora.motivo ? " · " + esc(k.fora.motivo) : ""}</small>` : '<span class="etiqueta verde">na imobiliária</span>'}</td>
        <td><div class="acoes">${k.fora ? `<button data-devolveu="${k.id}">Devolveu</button>${k.fora.tel ? `<a target="_blank" rel="noopener" href="${wa(k.fora.tel, `Olá, ${k.fora.com.split(" ")[0]}! Aqui é da Nova Kasa. Pode devolver a chave ${k.codigo} (${tituloChave(k)}) na imobiliária, por favor? Obrigada!`)}"><button>Pedir de volta</button></a>` : ""}` : `<button data-emprestar="${k.id}">Emprestar</button>`}
          <button data-histch="${k.id}">Histórico</button><button data-edch="${k.id}">Editar</button><button data-apch="${k.id}" class="perigo">Apagar</button></div></td></tr>`;
    }).join("") : `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--suave)">${lista.length ? "Nenhuma chave com esse nome." : "Nenhuma chave ainda. Toque em \"Nova chave\": o painel dá um número para cada uma, e você imprime a etiqueta do chaveiro."}</td></tr>`;
  }
  $("#busca-chave").addEventListener("input", chaves);
  $("#tabela-chaves").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const k = (G.chaves || []).find(x => x.id === (b.dataset.emprestar || b.dataset.devolveu || b.dataset.histch || b.dataset.edch || b.dataset.apch)); if (!k) return;
    if (b.dataset.emprestar) {
      const com = prompt("Com quem a chave " + k.codigo + " vai ficar? (cliente, corretor, pedreiro...)"); if (!com) return;
      const tel = prompt("WhatsApp dessa pessoa (opcional, para lembrar de devolver):") || "";
      const motivo = prompt("Para quê? (ex.: visita, vistoria, obra)") || "";
      const volta = prompt("Até que dia volta? (dd/mm, ou deixe em branco para hoje)") || "";
      let dv = hojeISO(); const m = volta.match(/(\d{1,2})\/(\d{1,2})/); if (m) dv = new Date().getFullYear() + "-" + p2(m[2]) + "-" + p2(m[1]);
      k.fora = { com: com.trim(), tel: tel.trim(), motivo: motivo.trim(), desde: hojeISO(), hora: new Date().toTimeString().slice(0, 5) }; k.volta = dv;
      k.historico = k.historico || []; k.historico.unshift({ acao: "saiu", com: k.fora.com, motivo: k.fora.motivo, em: hojeISO() + " " + k.fora.hora });
      gravar(); chaves(); P.avisar("Chave " + k.codigo + " com " + k.fora.com + ".");
    }
    if (b.dataset.devolveu) { k.historico = k.historico || []; k.historico.unshift({ acao: "voltou", com: k.fora.com, em: hojeISO() + " " + new Date().toTimeString().slice(0, 5) }); k.fora = null; k.volta = ""; gravar(); chaves(); P.avisar("Chave " + k.codigo + " de volta. ✔"); }
    if (b.dataset.histch) alert("Histórico da chave " + k.codigo + "\n\n" + ((k.historico || []).map(h => h.em.split(" ")[0].split("-").reverse().join("/") + " " + (h.em.split(" ")[1] || "") + " · " + (h.acao === "saiu" ? "saiu com " : "voltou de ") + h.com + (h.motivo ? " (" + h.motivo + ")" : "")).join("\n") || "Nenhum movimento ainda."));
    if (b.dataset.edch) { editCh = k; opcoesImoveis(fch.imovel); fch.imovel.insertAdjacentHTML("afterbegin", '<option value="">— outra (sem imóvel cadastrado) —</option>'); ["codigo", "imovel", "cor", "copias", "local", "descricao"].forEach(n => fch[n].value = k[n] ?? ""); fch.hidden = false; window.scrollTo(0, 0); }
    if (b.dataset.apch && confirm("Apagar a chave " + k.codigo + "?")) { G.chaves = G.chaves.filter(x => x !== k); gravar(); chaves(); }
  });
  // Etiquetas para imprimir e prender no chaveiro (sem endereço: se a chave cair, ninguém sabe de onde é)
  $("#etiquetas-chaves").onclick = () => {
    const lista = G.chaves || []; if (!lista.length) { P.avisar("Cadastre as chaves primeiro."); return; }
    imprimir("Etiquetas das chaves", `<style>.et{display:inline-flex;align-items:center;gap:3mm;width:58mm;height:22mm;border:1px dashed #999;margin:1.5mm;padding:2mm 3mm;box-sizing:border-box;vertical-align:top;page-break-inside:avoid}
      .et i{width:6mm;height:16mm;border-radius:2mm;flex:none}.et b{font:800 17pt Arial;color:#2E3192;letter-spacing:.02em}.et small{display:block;font:9pt Arial;color:#555}</style>
      <p style="font:10pt Arial;color:#555">Recorte e prenda no chaveiro. A etiqueta mostra só o número e a cor: o endereço fica no painel, por segurança.</p>` +
      lista.map(k => `<div class="et"><i style="background:${CORES[k.cor] || "#999"}"></i><div><b>${esc(k.codigo)}</b><small>Nova Kasa Imobiliária</small><small>${k.copias > 1 ? k.copias + " cópias" : "1 chave"} · ${esc(k.cor || "")}</small></div></div>`).join(""));
  };
  $("#lista-chaves-imp").onclick = () => {
    const lista = [...(G.chaves || [])].sort((a, b) => String(a.codigo).localeCompare(String(b.codigo)));
    imprimir("Quadro de chaves", `<h2 style="font:700 16pt Arial;color:#2E3192">Quadro de chaves · Nova Kasa</h2><p style="font:10pt Arial">Impresso em ${new Date().toLocaleString("pt-BR")}</p>
      <table class="rel"><tr><th>Nº</th><th>Cor</th><th>Imóvel</th><th>Onde fica</th><th>Situação</th></tr>${lista.map(k => `<tr><td><b>${esc(k.codigo)}</b></td><td>${esc(k.cor || "")}</td><td>${esc(tituloChave(k))}<br><small>${esc(enderecoChave(k))}</small></td><td>${esc(k.local || "")}</td><td>${k.fora ? "com " + esc(k.fora.com) + " desde " + dataBR(k.fora.desde) : "na imobiliária"}</td></tr>`).join("")}</table>`);
  };

  // ---------- Imprimir / salvar em PDF ----------
  function imprimir(titulo, corpo) {
    const w = window.open("", "_blank"); if (!w) { alert("Libere as janelas (pop-up) deste site para imprimir."); return; }
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
      body{font-family:Arial,sans-serif;color:#111;margin:12mm}@page{size:A4;margin:12mm}
      table.rel{border-collapse:collapse;width:100%;font-size:9.5pt;margin:4mm 0}table.rel th,table.rel td{border:1px solid #ccc;padding:2mm 2.5mm;text-align:left;vertical-align:top}
      table.rel th{background:#2E3192;color:#fff}table.rel tr.total td{font-weight:700;background:#f3f3f8}.dir{text-align:right!important}
      .topo{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #F15A22;padding-bottom:3mm;margin-bottom:4mm}
      .resumo{display:flex;gap:4mm;margin:3mm 0}.resumo div{flex:1;border:1px solid #ddd;border-radius:2mm;padding:3mm}.resumo b{display:block;font-size:14pt;color:#2E3192}.resumo span{font-size:8.5pt;color:#555}
      .botao-imp{position:fixed;top:8px;right:8px;padding:10px 18px;background:#F15A22;color:#fff;border:0;border-radius:8px;font-size:14px;cursor:pointer}@media print{.botao-imp{display:none}}
      </style></head><body><button class="botao-imp" onclick="print()">Imprimir / salvar PDF</button>${corpo}</body></html>`);
    w.document.close();
  }

  // ---------- Relatórios de aluguel ----------
  function relatorioAluguel() {
    const mes = $("#rel-mes").value || mesAtual(), dono = $("#rel-dono").value;
    const [a, m] = mes.split("-"), nomeMes = new Date(a, m - 1, 15).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const fimMes = mes + "-31", iniMes = mes + "-01";
    const ks = G.contratos.filter(k => (!k.inicio || k.inicio <= fimMes) && (!k.fim || k.fim >= iniMes) && (!dono || k.dono === dono));
    if (!ks.length) { P.avisar("Nenhum contrato nesse mês" + (dono ? " para esse proprietário" : "") + "."); return; }
    let tot = { aluguel: 0, recebido: 0, taxa: 0, repasse: 0, repassado: 0 };
    const linhas = ks.map(k => {
      const im = imovel(k.imovel), pago = (k.pagos || []).includes(mes), rep = (k.repassados || []).includes(mes);
      const taxa = k.valor * (k.taxa || 0) / 100, repasse = k.valor - taxa;
      tot.aluguel += k.valor; if (pago) tot.recebido += k.valor; tot.taxa += taxa; tot.repasse += repasse; if (rep) tot.repassado += repasse;
      return `<tr><td>${esc(im ? im.titulo : "Imóvel")}<br><small>${esc(im ? [im.rua, im.numero, im.bairro].filter(Boolean).join(", ") : "")}</small></td><td>${esc(k.inquilino)}</td>${dono ? "" : `<td>${esc(k.dono || "")}</td>`}
        <td>dia ${k.dia}</td><td class="dir">${dinheiro(k.valor)}</td><td>${pago ? "✔ pago" : "⚠ em aberto"}</td><td class="dir">${dinheiro(taxa)} (${k.taxa}%)</td><td class="dir">${dinheiro(repasse)}</td><td>${rep ? "✔ repassado" : "a repassar"}</td></tr>`;
    }).join("");
    const abertos = ks.filter(k => !(k.pagos || []).includes(mes));
    imprimir("Relatório de aluguéis " + mes, `<div class="topo">${NK.logo(56)}<div style="text-align:right;font-size:10pt"><b style="font-size:14pt;color:#2E3192">${dono ? "Extrato do proprietário" : "Relatório de aluguéis"}</b><br>${nomeMes}${dono ? "<br>" + esc(dono) : ""}</div></div>
      <div class="resumo"><div><b>${ks.length}</b><span>contratos</span></div><div><b>${dinheiro(tot.aluguel)}</b><span>aluguéis do mês</span></div><div><b>${dinheiro(tot.recebido)}</b><span>recebido</span></div>
      <div><b>${dinheiro(tot.aluguel - tot.recebido)}</b><span>em aberto (${abertos.length})</span></div>${dono ? "" : `<div><b>${dinheiro(tot.taxa)}</b><span>taxa de administração</span></div>`}<div><b>${dinheiro(tot.repasse)}</b><span>repasse aos proprietários</span></div></div>
      <table class="rel"><tr><th>Imóvel</th><th>Inquilino</th>${dono ? "" : "<th>Proprietário</th>"}<th>Vence</th><th>Aluguel</th><th>Pagamento</th><th>Taxa adm.</th><th>Repasse</th><th>Repasse feito?</th></tr>${linhas}
      <tr class="total"><td colspan="${dono ? 3 : 4}">Total</td><td class="dir">${dinheiro(tot.aluguel)}</td><td>${dinheiro(tot.recebido)} recebido</td><td class="dir">${dinheiro(tot.taxa)}</td><td class="dir">${dinheiro(tot.repasse)}</td><td>${dinheiro(tot.repassado)} feito</td></tr></table>
      ${abertos.length ? `<p style="font-size:10pt"><b>Em aberto:</b> ${abertos.map(k => esc(k.inquilino) + " (" + dinheiro(k.valor) + ", dia " + k.dia + ")").join(" · ")}</p>` : ""}
      <p style="font-size:8.5pt;color:#666;margin-top:8mm">${esc(C.razaoSocial || C.nome || "Nova Kasa Imobiliária")}${C.cnpj ? " · CNPJ " + esc(C.cnpj) : ""} · gerado pelo painel em ${new Date().toLocaleString("pt-BR")}</p>`);
  }
  $("#rel-gerar").onclick = relatorioAluguel;
  function prepararRelatorio() {
    if (!$("#rel-mes").value) $("#rel-mes").value = mesAtual();
    const donos = [...new Set(G.contratos.map(k => k.dono).filter(Boolean))].sort();
    const atual = $("#rel-dono").value;
    $("#rel-dono").innerHTML = '<option value="">Todos (relatório da imobiliária)</option>' + donos.map(n => `<option>${esc(n)}</option>`).join("");
    $("#rel-dono").value = donos.includes(atual) ? atual : "";
  }
  // Avisar no WhatsApp todos os atrasados (ou os que vencem em até 3 dias), um de cada vez
  $("#cobrar-todos").onclick = () => {
    const d = hojeISO(), ativos = G.contratos.filter(k => (!k.fim || k.fim >= d) && k.telInq);
    const atras = ativos.filter(k => situacaoMes(k).tipo === "atrasado"), logo = ativos.filter(k => { const s = situacaoMes(k); return s.tipo === "vence" && s.faltam <= 3; });
    const terminando = ativos.filter(k => k.fim && dias(d, k.fim) >= 0 && dias(d, k.fim) <= 30 && !(k.avisoFim || "").startsWith(k.fim));
    const chavesFora = (G.chaves || []).filter(c => c.fora && c.fora.tel && c.volta && c.volta < d);
    const fila = [...atras.map(k => ({ nome: k.inquilino, tipo: "atrasado", tel: k.telInq, msg: msgCobranca(k) })),
      ...logo.map(k => ({ nome: k.inquilino, tipo: "vence logo", tel: k.telInq, msg: msgLembrete(k) })),
      ...terminando.map(k => ({ nome: k.inquilino, tipo: "contrato acabando", tel: k.telInq, msg: msgFim(k), feito: () => { k.avisoFim = k.fim + "|" + d; gravar(); } })),
      ...chavesFora.map(c => ({ nome: c.fora.com, tipo: "chave " + c.codigo, tel: c.fora.tel, msg: `Olá, ${c.fora.com.split(" ")[0]}! Tudo bem? Aqui é da Nova Kasa. A chave ${c.codigo} ficou de voltar em ${dataBR(c.volta)}. Consegue passar aqui para devolver? Obrigada!` }))];
    if (!fila.length) { P.avisar("Ninguém para avisar hoje: sem atraso, sem vencimento perto, sem contrato acabando e sem chave fora. ✔"); return; }
    let n = 0;
    const caixa = $("#fila-whats"); caixa.hidden = false;
    const mostrar = () => {
      if (n >= fila.length) { caixa.innerHTML = "✔ Todos avisados."; setTimeout(() => caixa.hidden = true, 3000); return; }
      const f = fila[n];
      caixa.innerHTML = `<b>${n + 1} de ${fila.length}</b> · ${esc(f.nome)} · <span class="etiqueta ${f.tipo === "atrasado" ? "vermelho" : "laranja"}">${esc(f.tipo)}</span>
        <a class="botao botao-whats" target="_blank" rel="noopener" id="fila-abrir" href="${wa(f.tel, f.msg)}">Abrir WhatsApp</a> <button class="botao botao-claro" id="fila-pular">Pular</button>`;
      $("#fila-abrir").onclick = () => { if (f.feito) f.feito(); setTimeout(() => { n++; mostrar(); }, 400); };
      $("#fila-pular").onclick = () => { n++; mostrar(); };
    };
    mostrar();
  };


  // ---------- Contador do aluguel: recibos ----------
  function extenso(v) {
    const u = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
    const d = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
    const c = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
    const ate999 = n => { if (n === 100) return "cem"; const p = []; if (n >= 100) { p.push(c[Math.floor(n / 100)]); n %= 100; } if (n >= 20) { p.push(d[Math.floor(n / 10)]); n %= 10; } if (n) p.push(u[n]); return p.join(" e "); };
    const reais = Math.floor(v), cent = Math.round((v - reais) * 100), mil = Math.floor(reais / 1000), resto = reais % 1000;
    let t = []; if (mil) t.push(mil === 1 ? "mil" : ate999(mil) + " mil"); if (resto) t.push(ate999(resto));
    let txt = t.join(resto && (resto < 100 || resto % 100 === 0) ? " e " : " ") || "zero";
    txt += reais === 1 ? " real" : " reais"; if (cent) txt += " e " + ate999(cent) + (cent === 1 ? " centavo" : " centavos");
    return txt;
  }
  const reais = v => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function recibo(k, para) {
    if (!k) return;
    const im = imovel(k.imovel), mes = mesAtual(), [a, m] = mes.split("-"), nomeMes = new Date(a, m - 1, 15).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const taxa = k.valor * (k.taxa || 0) / 100, repasse = k.valor - taxa, end = im ? [im.rua, im.numero, im.bairro, C.cidade].filter(Boolean).join(", ") : "";
    const empresa = esc(C.razaoSocial || "NovaKasa Imobiliária") + (C.cnpj ? ", CNPJ " + esc(C.cnpj) : "");
    const corpo = para === "inquilino"
      ? `Recebemos de <b>${esc(k.inquilino)}</b> a importância de <b>${reais(k.valor)}</b> (${extenso(k.valor)}), referente ao aluguel de <b>${nomeMes}</b> do imóvel situado em ${esc(end || (im ? im.titulo : ""))}, com vencimento no dia ${k.dia}.`
      : `Recebi de <b>${empresa}</b> a importância de <b>${reais(repasse)}</b> (${extenso(repasse)}), referente ao repasse do aluguel de <b>${nomeMes}</b> do imóvel situado em ${esc(end || (im ? im.titulo : ""))}, locado a ${esc(k.inquilino)}.`;
    const tabela = `<table class="rel" style="max-width:120mm"><tr><td>Aluguel cobrado</td><td class="dir">${reais(k.valor)}</td></tr><tr><td>Taxa de administração da imobiliária (${k.taxa}%)</td><td class="dir">− ${reais(taxa)}</td></tr><tr class="total"><td>Valor do proprietário</td><td class="dir">${reais(repasse)}</td></tr></table>`;
    const assina = para === "inquilino" ? empresa : esc(k.dono || "Proprietário");
    const via = t => `<div style="border:1px solid #ccc;border-radius:3mm;padding:7mm;margin-bottom:8mm;page-break-inside:avoid">
      <div class="topo">${NK.logo(48)}<div style="text-align:right"><b style="font-size:15pt;color:#2E3192">RECIBO ${para === "dono" ? "DE REPASSE" : "DE ALUGUEL"}</b><br><span style="font-size:13pt">${reais(para === "inquilino" ? k.valor : repasse)}</span><br><small>${t}</small></div></div>
      <p style="font-size:11.5pt;line-height:1.6">${corpo}</p>${para === "dono" ? tabela : ""}<p style="font-size:11pt">Para clareza, firmamos o presente.</p>
      <p style="text-align:right">${esc(C.cidade || "Coromandel - MG")}, ${new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}.</p>
      <p style="text-align:center;margin-top:14mm">______________________________________<br>${assina}</p></div>`;
    imprimir("Recibo " + (para === "dono" ? "de repasse " : "") + k.inquilino + " " + mes, via("1ª via") + via("2ª via"));
  }

  // ---------- Jurídico: documentos, prazos e minutas ----------
  const TIPOS_DOC = ["Contrato de locação", "Contrato de compra e venda", "Autorização de venda (exclusividade)", "Contrato de administração", "Procuração", "Escritura / registro", "Laudo de vistoria", "Notificação", "Outro"];
  const SIT_DOC = { rascunho: "Rascunho", assinatura: "Aguardando assinatura", assinado: "Assinado", encerrado: "Encerrado" };
  const fd = $("#form-doc"); let editD = null;
  fd.tipo.innerHTML = TIPOS_DOC.map(t => `<option>${t}</option>`).join("");
  fd.situacao.innerHTML = Object.entries(SIT_DOC).map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  $("#novo-doc").onclick = () => { editD = null; fd.reset(); opcoesImoveis(fd.imovel); fd.imovel.insertAdjacentHTML("afterbegin", '<option value="">— nenhum —</option>'); fd.hidden = false; };
  $("#cancelar-doc").onclick = () => { fd.hidden = true; editD = null; };
  fd.addEventListener("submit", e => {
    e.preventDefault();
    const d = { tipo: fd.tipo.value, partes: fd.partes.value.trim(), imovel: fd.imovel.value, assinado: fd.assinado.value, vence: fd.vence.value, situacao: fd.situacao.value, link: fd.link.value.trim(), obs: fd.obs.value.trim() };
    G.docs = G.docs || [];
    if (editD) Object.assign(editD, d); else G.docs.unshift(Object.assign({ id: novoId("d") }, d));
    gravar(); fd.hidden = true; editD = null; juridico(); P.avisar("Documento guardado.");
  });
  // Todos os prazos: documentos + contratos de aluguel + exclusividades dos proprietários
  function prazos() {
    const L = [];
    (G.docs || []).filter(x => x.vence && x.situacao !== "encerrado").forEach(x => L.push({ quando: x.vence, o: x.tipo + (x.partes ? " · " + x.partes : ""), de: "documento" }));
    G.contratos.filter(k => k.fim).forEach(k => L.push({ quando: k.fim, o: "Fim do contrato de locação · " + k.inquilino, de: "aluguel" }));
    G.contratos.filter(k => k.inicio).forEach(k => { const d = hojeISO(); let r = d.slice(0, 4) + k.inicio.slice(4); if (r < d) r = (Number(d.slice(0, 4)) + 1) + k.inicio.slice(4); if (r.slice(0, 4) > k.inicio.slice(0, 4)) L.push({ quando: r, o: "Reajuste (" + (k.indice || "combinado") + ") · " + k.inquilino, de: "aluguel" }); });
    Object.entries(G.donos || {}).filter(([, dn]) => dn.exclusivo).forEach(([id, dn]) => { const im = imovel(id); L.push({ quando: dn.exclusivo, o: "Fim da exclusividade · " + (im ? im.titulo : "imóvel") + (dn.nome ? " (" + dn.nome + ")" : ""), de: "exclusividade" }); });
    return L.sort((a, b) => a.quando.localeCompare(b.quando));
  }
  function juridico() {
    const d = hojeISO(), docs = G.docs || [], P2 = prazos().filter(x => x.quando >= d);
    $("#numeros-juridico").innerHTML = `<div><b>${docs.length}</b><span>documentos</span></div><div><b>${docs.filter(x => x.situacao === "assinatura").length}</b><span>aguardando assinatura</span></div>
      <div class="destaque-fechados"><b>${P2.filter(x => dias(d, x.quando) <= 30).length}</b><span>prazos em 30 dias</span></div><div><b>${prazos().filter(x => x.quando < d && x.de === "documento").length}</b><span>documentos vencidos</span></div>`;
    $("#lista-prazos").innerHTML = P2.length ? P2.slice(0, 12).map(x => { const f = dias(d, x.quando); return `<div class="visita"><span class="hora" style="min-width:90px">${dataBR(x.quando)}</span><div><b>${esc(x.o)}</b><br><small style="color:var(--suave)">${x.de}</small></div><span class="etiqueta ${f <= 7 ? "vermelho" : f <= 30 ? "laranja" : ""}">${f === 0 ? "hoje" : "em " + f + " dia(s)"}</span></div>`; }).join("") : '<div class="bloco" style="text-align:center;color:var(--suave)">Nenhum prazo pela frente.</div>';
    $("#tabela-docs").innerHTML = docs.length ? docs.map(x => { const im = imovel(x.imovel), venc = x.vence && x.vence < d && x.situacao !== "encerrado"; return `<tr>
      <td><b>${esc(x.tipo)}</b><br><small style="color:var(--suave)">${esc(x.partes || "")}${im ? " · " + esc(im.titulo) : ""}</small></td>
      <td><span class="etiqueta ${x.situacao === "assinado" ? "verde" : x.situacao === "assinatura" ? "laranja" : ""}">${SIT_DOC[x.situacao] || ""}</span></td>
      <td><small>${x.assinado ? "assinado " + dataBR(x.assinado) : ""}${x.vence ? `<br><span class="etiqueta ${venc ? "vermelho" : ""}">vence ${dataBR(x.vence)}</span>` : ""}</small></td>
      <td><div class="acoes">${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener"><button>Abrir arquivo</button></a>` : ""}<button data-eddoc="${x.id}">Editar</button><button class="perigo" data-apdoc="${x.id}">Apagar</button></div></td></tr>`; }).join("")
      : '<tr><td colspan="4" style="text-align:center;padding:30px;color:var(--suave)">Nenhum documento guardado. Os prazos dos aluguéis e das exclusividades já aparecem acima sozinhos.</td></tr>';
    const sel = $("#minuta-ref"), mod = $("#minuta-modelo").value;
    sel.innerHTML = mod === "exclusividade" ? imoveis().filter(NK.ativo).map(i => `<option value="${i.id}">${esc(i.titulo)}</option>`).join("")
      : G.contratos.map(k => { const im = imovel(k.imovel); return `<option value="${k.id}">${esc(k.inquilino)} · ${esc(im ? im.titulo : "")}</option>`; }).join("") || '<option value="">— cadastre um contrato em Aluguéis —</option>';
  }
  $("#minuta-modelo").addEventListener("change", juridico);
  $("#tabela-docs").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const x = (G.docs || []).find(y => y.id === (b.dataset.eddoc || b.dataset.apdoc)); if (!x) return;
    if (b.dataset.eddoc) { editD = x; opcoesImoveis(fd.imovel); fd.imovel.insertAdjacentHTML("afterbegin", '<option value="">— nenhum —</option>'); ["tipo", "partes", "imovel", "assinado", "vence", "situacao", "link", "obs"].forEach(n => fd[n].value = x[n] ?? ""); fd.hidden = false; window.scrollTo(0, 0); }
    if (b.dataset.apdoc && confirm("Apagar este documento da lista?")) { G.docs = G.docs.filter(y => y !== x); gravar(); juridico(); }
  });
  // Minutas: o painel preenche com os dados já cadastrados; o texto é editável antes de imprimir
  const L_ = t => `<span style="display:inline-block;min-width:45mm;border-bottom:1px solid #000">${t ? esc(t) : "&nbsp;"}</span>`;
  $("#minuta-gerar").onclick = () => {
    const mod = $("#minuta-modelo").value, ref = $("#minuta-ref").value, empresa = esc(C.razaoSocial || "NovaKasa Imobiliária") + (C.cnpj ? ", CNPJ " + esc(C.cnpj) : "") + (C.endereco ? ", com sede em " + esc(C.endereco) : "");
    const hojeExt = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
    let titulo = "", texto = "";
    if (mod === "exclusividade") {
      const im = imovel(ref); if (!im) return P.avisar("Escolha um imóvel.");
      const dn = G.donos[im.id] || {}, end = [im.rua, im.numero, im.bairro, C.cidade].filter(Boolean).join(", ");
      titulo = "AUTORIZAÇÃO DE VENDA COM EXCLUSIVIDADE";
      texto = `<p>Pelo presente instrumento, eu, ${L_(dn.nome)}, CPF nº ${L_("")}, proprietário(a) do imóvel situado em ${esc(end)} (${esc(im.titulo)}), autorizo ${empresa} a promover a ${im.finalidade === "aluguel" ? "locação" : "venda"} do referido imóvel, com <b>exclusividade</b>, pelo valor de ${L_(im.preco ? reais(im.preco) : "")}${im.finalidade === "aluguel" ? " mensais" : ""}.</p>
        <p>1. A exclusividade vale até ${L_(dn.exclusivo ? dataBR(dn.exclusivo) : "")}, podendo ser renovada por acordo entre as partes.</p>
        <p>2. Pela intermediação, a imobiliária receberá comissão de ${L_(dn.comissao ? dn.comissao + "%" : "")} sobre o valor do negócio, devida na assinatura do contrato ou do compromisso.</p>
        <p>3. A imobiliária fica autorizada a anunciar o imóvel no site, nas redes sociais e em outros meios, a fazer fotos e vídeos e a levar interessados para visitas, com aviso prévio ao(à) proprietário(a).</p>
        <p>4. Se o negócio for fechado durante a exclusividade, mesmo sem a participação da imobiliária, a comissão continua devida.</p>`;
    } else {
      const k = G.contratos.find(x => x.id === ref); if (!k) return P.avisar("Cadastre o contrato em Aluguéis primeiro.");
      const im = imovel(k.imovel), end = im ? [im.rua, im.numero, im.bairro, C.cidade].filter(Boolean).join(", ") : "";
      if (mod === "locacao") {
        titulo = "CONTRATO DE LOCAÇÃO DE IMÓVEL";
        texto = `<p><b>LOCADOR(A):</b> ${L_(k.dono)}, CPF nº ${L_("")}, representado(a) por sua administradora ${empresa}.</p><p><b>LOCATÁRIO(A):</b> ${L_(k.inquilino)}, CPF nº ${L_("")}.</p>
          <p><b>Cláusula 1ª · Do imóvel.</b> O imóvel objeto desta locação está situado em ${esc(end)}${im ? " (" + esc(im.titulo) + ")" : ""}, destinado a uso ${im && im.tipo === "comercial" ? "comercial" : "residencial"}.</p>
          <p><b>Cláusula 2ª · Do prazo.</b> A locação começa em ${dataBR(k.inicio)}${k.fim ? " e termina em " + dataBR(k.fim) : ", por prazo indeterminado"}. Ao final, o imóvel deve ser devolvido nas mesmas condições da vistoria de entrada, com as chaves.</p>
          <p><b>Cláusula 3ª · Do aluguel.</b> O aluguel mensal é de ${reais(k.valor)} (${extenso(k.valor)}), com vencimento todo dia ${k.dia}, pago à administradora. O atraso gera multa de 10% e juros de 1% ao mês.</p>
          <p><b>Cláusula 4ª · Do reajuste.</b> O aluguel será reajustado a cada 12 meses pelo índice ${esc(k.indice || "combinado")}.</p>
          <p><b>Cláusula 5ª · Da garantia.</b> Garantia: ${esc(k.garantia || "")}.</p>
          <p><b>Cláusula 6ª · Dos encargos.</b> Correm por conta do(a) locatário(a) as contas de água, luz, gás e o IPTU${""}, salvo acordo diferente por escrito.</p>
          <p><b>Cláusula 7ª · Da conservação.</b> O(a) locatário(a) se obriga a conservar o imóvel e não fazer obras sem autorização por escrito.</p>
          <p><b>Cláusula 8ª · Do foro.</b> Fica eleito o foro da Comarca de ${esc((C.cidade || "Coromandel - MG").split(" - ")[0])}.</p>`;
      }
      if (mod === "entrega") {
        titulo = "TERMO DE ENTREGA DE CHAVES E VISTORIA";
        const ch = (G.chaves || []).find(c => c.imovel === k.imovel);
        texto = `<p>Eu, ${L_(k.inquilino)}, declaro que ${L_("recebi / devolvi")} nesta data as chaves do imóvel situado em ${esc(end)}${ch ? " (chaveiro " + esc(ch.codigo) + ", " + ch.copias + " chave(s))" : ""}, administrado por ${empresa}.</p>
          <p>Estado do imóvel na vistoria: ${L_("")} ${L_("")}</p><p>Leitura de luz: ${L_("")} · Leitura de água: ${L_("")}</p><p>Observações: ${L_("")} ${L_("")} ${L_("")}</p>`;
      }
      if (mod === "notificacao") {
        titulo = "NOTIFICAÇÃO EXTRAJUDICIAL";
        texto = `<p>À ${L_(k.inquilino)}, locatário(a) do imóvel situado em ${esc(end)}.</p>
          <p>${empresa}, na qualidade de administradora do imóvel, vem NOTIFICÁ-LO(A) de que ${L_("constam em aberto os aluguéis de ____ / o contrato termina em " + (k.fim ? dataBR(k.fim) : "____"))}.</p>
          <p>Solicitamos ${L_("a regularização em até 10 (dez) dias / a desocupação e a entrega das chaves até ____")}, sob pena das medidas previstas na Lei nº 8.245/1991.</p>`;
      }
    }
    imprimir(titulo, `<div contenteditable="true" style="font-family:Georgia,serif;font-size:11.5pt;line-height:1.6;outline:none">
      <p style="background:#FFF4E5;border:1px solid #F7C58A;padding:3mm;font:9.5pt Arial" contenteditable="false" class="nao-imprime">✏️ Dá para clicar e mudar qualquer parte do texto antes de imprimir. Modelo de apoio: revise com o advogado antes de assinar.</p>
      <h2 style="text-align:center;font-size:14pt">${titulo}</h2>${texto}
      <p style="text-align:right;margin-top:8mm">${esc(C.cidade || "Coromandel - MG")}, ${hojeExt}.</p>
      <div style="display:flex;gap:12mm;margin-top:20mm;text-align:center;font-size:10pt"><div style="flex:1;border-top:1px solid #000;padding-top:2mm">Assinatura</div><div style="flex:1;border-top:1px solid #000;padding-top:2mm">Assinatura</div></div></div>
      <style>@media print{.nao-imprime{display:none}}</style>`);
  };


  // ---------- PIX (BR Code oficial do Banco Central, sem banco no meio) ----------
  function crc16(t) { let c = 0xFFFF; for (let i = 0; i < t.length; i++) { c ^= t.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1; c &= 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, "0"); }
  const semAcento = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 .-]/g, "").toUpperCase();
  function pixCodigo(chave, nome, cidade, valor, ref) {
    const f = (id, v) => id + String(v.length).padStart(2, "0") + v;
    const conta = f("00", "br.gov.bcb.pix") + f("01", chave);
    let p = f("00", "01") + f("26", conta) + f("52", "0000") + f("53", "986") + (valor ? f("54", Number(valor).toFixed(2)) : "") + f("58", "BR") +
      f("59", semAcento(nome).slice(0, 25) || "NOVAKASA") + f("60", semAcento(cidade).slice(0, 15) || "COROMANDEL") + f("62", f("05", (semAcento(ref).replace(/[ .-]/g, "") || "***").slice(0, 25))) + "6304";
    return p + crc16(p);
  }
  if (G.pix) { $("#pix-chave").value = G.pix.chave || ""; $("#pix-nome").value = G.pix.nome || ""; }
  $("#pix-salvar").onclick = () => {
    let chave = $("#pix-chave").value.trim(); if (!chave) return P.avisar("Coloque a chave PIX.");
    if (/^\+?[\d.\-\/() ]+$/.test(chave)) { const n = chave.replace(/\D/g, ""); chave = /[()+]/.test(chave) ? "+55" + n.replace(/^55(?=\d{10,11}$)/, "") : n; } // celular com ( ) ou +; CPF/CNPJ só números
    G.pix = { chave, nome: $("#pix-nome").value.trim() || "NOVAKASA" }; gravar(); P.avisar("Chave PIX guardada. ✔");
  };
  function cobrarPix(k) {
    if (!G.pix || !G.pix.chave) { P.avisar("Coloque a chave PIX da imobiliária primeiro (logo abaixo da tabela)."); $("#pix-chave").focus(); return; }
    const mes = mesAtual(), codigo = pixCodigo(G.pix.chave, G.pix.nome, (C.cidade || "Coromandel").split("-")[0].trim(), k.valor, "ALUGUEL" + mes.replace("-", ""));
    let qr = ""; try { const q = qrcode(0, "M"); q.addData(codigo); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2 }); } catch (e) {}
    const im = imovel(k.imovel), nomeMes = new Date(mes + "-15").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const msg = `Olá, ${k.inquilino.split(" ")[0]}! Aqui é da Nova Kasa. Segue o PIX do aluguel de ${nomeMes}: ${reais(k.valor)}, vencimento dia ${k.dia}.\n\nPIX copia e cola:\n${codigo}\n\nDepois é só mandar o comprovante por aqui. Obrigada!`;
    imprimir("PIX aluguel " + k.inquilino, `<div class="topo">${NK.logo(48)}<div style="text-align:right"><b style="font-size:15pt;color:#2E3192">Cobrança do aluguel</b><br>${nomeMes}</div></div>
      <div style="display:flex;gap:8mm;align-items:center;flex-wrap:wrap"><div>${qr}</div><div style="flex:1;min-width:70mm;font-size:11pt"><p><b>${esc(k.inquilino)}</b><br>${esc(im ? im.titulo : "")}</p>
      <p style="font-size:20pt;font-weight:800;color:#2E3192;margin:2mm 0">${reais(k.valor)}</p><p>Vencimento: dia ${k.dia}<br>Recebedor: ${esc(G.pix.nome)}</p></div></div>
      <p style="font-size:9pt;word-break:break-all;background:#f5f5fa;padding:3mm;border-radius:2mm"><b>PIX copia e cola:</b><br>${codigo}</p>
      <p class="nao-imp">${k.telInq ? `<a href="${wa(k.telInq, msg)}" target="_blank" style="display:inline-block;background:#25D366;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font:600 14px Arial">Mandar no WhatsApp do inquilino</a>` : "Sem WhatsApp do inquilino no contrato."}</p><style>@media print{.nao-imp{display:none}}</style>`);
  }

  // ---------- Cobrança automática (Central de Cobranças da agência + Asaas) ----------
  // O painel pede a cobrança à central; a central cria no Asaas (PIX, boleto e cartão num link só)
  // e avisa quando o dinheiro cai. Aqui o aluguel vira "pago" e o repasse "feito" sozinhos.
  const COB = "novakasa_cobranca";
  const cobConf = () => { try { return JSON.parse(localStorage.getItem(COB) || "null"); } catch (e) { return null; } };
  const cobLigada = () => { const c = cobConf(); return !!(c && c.url && c.esc && c.chave); };
  async function central(rota, corpo) {
    const c = cobConf();
    const r = await fetch(c.url.replace(/\/+$/, "") + "/" + rota, { method: "POST", headers: { "Content-Type": "application/json", "x-escritorio": c.esc, "x-chave": c.chave }, body: JSON.stringify(corpo || {}) });
    const j = await r.json().catch(() => ({ ok: false, erro: "a central respondeu " + r.status }));
    if (!j.ok) throw new Error(j.erro || "a central recusou");
    return j;
  }
  function cobStatus(t) { $("#cob-status").textContent = t; }
  (function prepararCob() {
    const c = cobConf();
    if (c) { $("#cob-url").value = c.url || ""; $("#cob-esc").value = c.esc || ""; $("#cob-chave").value = c.chave || ""; }
    $("#cob-ligar").onclick = async () => {
      const url = $("#cob-url").value.trim(), esc_ = $("#cob-esc").value.trim().toLowerCase(), chave = $("#cob-chave").value.trim();
      if (!url && !esc_ && !chave) { localStorage.removeItem(COB); cobStatus("Desligada."); alugueis(); return; }
      if (!/^https:\/\//.test(url) || !esc_ || !chave) return P.avisar("Preencha o endereço (https://...), o código e a chave.");
      localStorage.setItem(COB, JSON.stringify({ url, esc: esc_, chave })); cobStatus("Conferindo...");
      try { const j = await central("situacao", { meses: [mesAtual()] }); cobStatus("✔ Ligada: " + j.nome + (j.repasse_auto ? " · repasse automático ao proprietário ligado." : " · repasse ao proprietário feito por vocês.")); P.avisar("Cobrança automática ligada. ✔"); sincronizarCob(); alugueis(); }
      catch (e) { localStorage.removeItem(COB); cobStatus("Não ligou: " + e.message); }
    };
    if (cobLigada()) cobStatus("✔ Ligada. Em cada contrato aparece o botão \"Cobrança\".");
  })();
  function etiquetaCob(k) {
    const c = (k.cobrancas || {})[mesAtual()]; if (!c) return "";
    if (c.repasse_status === "falhou") return '<br><span class="etiqueta vermelho" title="' + esc(c.repasse_erro || "") + '">repasse não saiu</span>';
    if (c.repasse_status === "feito") return '<br><span class="etiqueta verde">repasse automático feito</span>';
    if (c.pago_em) return "";
    return '<br><span class="etiqueta">' + (c.status === "OVERDUE" ? "cobrança vencida" : "cobrança enviada") + "</span>";
  }
  function proximoVencimento(k) {
    const mes = mesAtual(), [a, m] = mes.split("-").map(Number), ultimo = new Date(a, m, 0).getDate();
    const v = mes + "-" + String(Math.min(k.dia, ultimo)).padStart(2, "0");
    return v < hojeISO() ? hojeISO() : v; // vencido: a cobrança nova vence hoje (multa e juros por conta do contrato)
  }
  async function cobrarAuto(k, botao) {
    if (!k) return;
    if (String(k.cpfInq || "").replace(/\D/g, "").length < 11) { P.avisar("Coloque o CPF do inquilino no contrato (Editar): o boleto e o PIX pedem."); return; }
    const mes = mesAtual();
    if (botao) { botao.disabled = true; botao.textContent = "Gerando..."; }
    try {
      const im = imovel(k.imovel), repasse = Math.round(k.valor * (1 - k.taxa / 100) * 100) / 100;
      const j = await central("cobrar", {
        contrato: k.id, mes, valor: k.valor, vencimento: proximoVencimento(k),
        descricao: "Aluguel " + mes.split("-").reverse().join("/") + " · " + (im ? im.titulo : "imóvel"),
        inquilino: { nome: k.inquilino, cpf: k.cpfInq, tel: k.telInq },
        repasse: k.pixDono ? { valor: repasse, pix: k.pixDono } : null
      });
      k.cobrancas = k.cobrancas || {}; k.cobrancas[mes] = j.cobranca; gravar(); alugueis();
      mostrarCobranca(k, j.cobranca);
    } catch (e) { P.avisar("Não gerou a cobrança: " + e.message); }
    finally { if (botao) { botao.disabled = false; botao.textContent = "🔗 Cobrança"; } }
  }
  function mostrarCobranca(k, c) {
    const nomeMes = new Date(c.mes + "-15").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const msg = `Olá, ${k.inquilino.split(" ")[0]}! Aqui é da Nova Kasa. Segue a cobrança do aluguel de ${nomeMes}: ${reais(c.valor)}.\n\nPague por PIX, boleto ou cartão neste link:\n${c.link}\n\nO pagamento é confirmado sozinho, não precisa mandar comprovante. Obrigada!`;
    imprimir("Cobrança " + k.inquilino, `<div class="topo">${NK.logo(48)}<div style="text-align:right"><b style="font-size:15pt;color:#2E3192">Cobrança do aluguel</b><br>${nomeMes}</div></div>
      <div style="display:flex;gap:8mm;align-items:center;flex-wrap:wrap">${c.pix_qr ? `<img src="data:image/png;base64,${c.pix_qr}" style="width:48mm;height:48mm" alt="QR Code do PIX">` : ""}<div style="flex:1;min-width:70mm;font-size:11pt"><p><b>${esc(k.inquilino)}</b></p>
      <p style="font-size:20pt;font-weight:800;color:#2E3192;margin:2mm 0">${reais(c.valor)}</p><p>Pague por PIX, boleto ou cartão: <a href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.link)}</a>${c.boleto ? `<br>Boleto: <a href="${esc(c.boleto)}" target="_blank" rel="noopener">abrir o boleto</a>` : ""}</p></div></div>
      ${c.pix_copia ? `<p style="font-size:9pt;word-break:break-all;background:#f5f5fa;padding:3mm;border-radius:2mm"><b>PIX copia e cola:</b><br>${esc(c.pix_copia)}</p>` : ""}
      <p class="nao-imp">${k.telInq ? `<a href="${wa(k.telInq, msg)}" target="_blank" style="display:inline-block;background:#25D366;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font:600 14px Arial">Mandar no WhatsApp do inquilino</a>` : "Sem WhatsApp do inquilino no contrato."}</p><style>@media print{.nao-imp{display:none}}</style>`);
  }
  // Busca na central o que já foi pago e repassado (mês atual e o anterior) e dá baixa sozinho.
  async function sincronizarCob() {
    if (!cobLigada()) return;
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
    try {
      const j = await central("situacao", { meses: [mesAtual(), d.toISOString().slice(0, 7)] });
      let mudou = false;
      j.cobrancas.forEach(c => {
        const k = G.contratos.find(x => x.id === c.contrato); if (!k) return;
        k.cobrancas = k.cobrancas || {};
        if (JSON.stringify(k.cobrancas[c.mes]) !== JSON.stringify(c)) { k.cobrancas[c.mes] = c; mudou = true; }
        if (c.pago_em && !(k.pagos || []).includes(c.mes)) { k.pagos = [...(k.pagos || []), c.mes]; mudou = true; P.avisar("💰 " + k.inquilino + " pagou o aluguel (" + reais(c.valor_pago || c.valor) + ")."); }
        if (c.repasse_status === "feito" && !(k.repassados || []).includes(c.mes)) { k.repassados = [...(k.repassados || []), c.mes]; mudou = true; }
      });
      if (mudou) { gravar(); alugueis(); }
    } catch (e) { cobStatus("Não conferiu os pagamentos agora: " + e.message); }
  }
  setTimeout(sincronizarCob, 2500); setInterval(sincronizarCob, 5 * 60 * 1000);

  // ---------- Backup: nuvem (todo dia, trancado) + pendrive/HD (robô do Windows) ----------
  const BK = "privado/backups/";
  async function backupNuvem(forcar) {
    const conf = P.ghConf(); if (!conf || !conf.senha) return null;
    const dia = hojeISO(); if (!forcar && localStorage.getItem("novakasa_bk_nuvem") === dia) return dia;
    const texto = await trancar({ em: Date.now(), imoveis: P.imoveis, gestao: G }, conf.senha);
    await P.ghGravar(conf, BK + dia + ".json", btoa(unescape(encodeURIComponent(texto))), "Backup do dia " + dia + " (trancado)");
    localStorage.setItem("novakasa_bk_nuvem", dia); return dia;
  }
  function backup() {
    const conf = P.ghConf(), ult = localStorage.getItem("novakasa_bk_nuvem");
    $("#numeros-backup").innerHTML = `<div><b>${P.imoveis.length}</b><span>imóveis</span></div><div><b>${G.clientes.length}</b><span>clientes</span></div><div><b>${G.contratos.length}</b><span>contratos</span></div><div class="destaque-fechados"><b>${ult ? dataBR(ult) : "—"}</b><span>último backup na nuvem</span></div>`;
    $("#bk-nuvem-status").textContent = !conf ? "Ligue o site em \"Salvar e publicar\" para o backup ir para a nuvem." : !conf.senha ? "Coloque a senha do escritório em \"Salvar e publicar\": o backup vai trancado com ela." : "✔ Ligado. Todo dia em que o painel é aberto, uma cópia trancada do dia vai para a nuvem e fica guardada.";
  }
  $("#bk-nuvem-agora").onclick = async () => { try { const d = await backupNuvem(true); if (!d) return P.avisar("Ligue o site e a senha do escritório primeiro."); P.avisar("✔ Backup na nuvem feito."); backup(); } catch (e) { P.avisar("Não fez o backup: " + e.message); } };
  $("#bk-baixar").onclick = () => $("#exportar").click();
  $("#bk-restaurar").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      let dados = JSON.parse(await f.text());
      if (dados.sal && dados.iv) { const senha = (P.ghConf() || {}).senha || prompt("Senha do escritório:"); if (!senha) return; dados = await destrancar(JSON.stringify(dados), senha); }
      if (!confirm("Trocar o que está neste aparelho pelo backup escolhido?")) return;
      if (dados.gestao) { G = Object.assign({ clientes: [], visitas: [], contratos: [], donos: {}, chaves: [], compromissos: [], docs: [] }, dados.gestao); gravar(); }
      else if (dados.clientes) { G = Object.assign({ clientes: [], visitas: [], contratos: [], donos: {}, chaves: [], compromissos: [], docs: [] }, dados); gravar(); }
      if (Array.isArray(dados.imoveis)) { NK.salvarImoveis(dados.imoveis); }
      P.avisar("Backup restaurado. Recarregando…"); setTimeout(() => location.reload(), 1200);
    } catch (err) { alert(err.name === "OperationError" ? "A senha não confere com a desse backup." : "Esse arquivo não é um backup do painel."); }
  };
  $("#bk-robo").onclick = () => {
    const conf = P.ghConf(); if (!conf) return P.avisar("Ligue o site em \"Salvar e publicar\" primeiro: o robô copia da nuvem.");
    const letra = $("#bk-letra").value, hora = $("#bk-hora").value || "12:00", base = `https://raw.githubusercontent.com/${conf.dono}/${conf.repo}/${conf.ramo || "main"}/`;
    const ps = `$ErrorActionPreference='SilentlyContinue'
$destino='${letra}:\\BACKUP NOVA KASA'
if(-not (Test-Path '${letra}:\\')){ exit }
$dia=Get-Date -Format 'yyyy-MM-dd'; $pasta=Join-Path $destino $dia
New-Item -ItemType Directory -Force $pasta | Out-Null
$base='${base}'
foreach($a in @('privado/gestao.json','imoveis-publicados.js',('privado/backups/'+$dia+'.json'))){ $n=($a -replace '/','_'); Invoke-WebRequest -UseBasicParsing ($base+$a+'?t='+[DateTime]::Now.Ticks) -OutFile (Join-Path $pasta $n) }
Get-ChildItem $destino -Directory | Sort-Object Name -Descending | Select-Object -Skip 60 | Remove-Item -Recurse -Force
"Backup feito em $(Get-Date)" | Out-File (Join-Path $destino 'ULTIMO-BACKUP.txt')`;
    const b64ps = btoa(String.fromCharCode(...new Uint8Array(new Uint16Array([...ps].map(c => c.charCodeAt(0))).buffer)));
    const bat = `@echo off\r\nchcp 65001 >nul\r\necho Instalando o robo de backup da Nova Kasa...\r\nset PASTA=%LOCALAPPDATA%\\NovaKasaBackup\r\nmkdir "%PASTA%" 2>nul\r\npowershell -NoProfile -Command "[IO.File]::WriteAllText('%PASTA%\\backup.ps1',[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${b64ps}')))"\r\nschtasks /Create /F /SC DAILY /ST ${hora} /TN "Backup Nova Kasa" /TR "powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \\"%PASTA%\\backup.ps1\\""\r\npowershell -NoProfile -ExecutionPolicy Bypass -File "%PASTA%\\backup.ps1"\r\necho.\r\necho Pronto! Todo dia as ${hora} o backup vai para ${letra}:\\BACKUP NOVA KASA\r\necho (o pendrive ou HD precisa estar ligado nesse horario)\r\npause\r\n`;
    const a = document.createElement("a"); a.download = "INSTALAR-BACKUP-NOVA-KASA.bat"; a.href = URL.createObjectURL(new Blob([bat], { type: "application/octet-stream" })); a.click();
    P.avisar("Robô baixado. Dê dois cliques nele no computador do escritório.");
  };
  setTimeout(() => backupNuvem(false).catch(() => {}), 8000);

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
      if (Number(remoto.em) > Number(G.em)) { G = Object.assign({ clientes: [], visitas: [], contratos: [], donos: {}, chaves: [], compromissos: [], docs: [] }, remoto); localStorage.setItem(CHAVE, JSON.stringify(G)); atualizarTela(); P.avisar("Gestão atualizada com os outros aparelhos."); }
      else if (Number(remoto.em) < Number(G.em)) subir();
    } catch (e) { P.avisar(e.name === "OperationError" ? "A senha do escritório não confere com a dos outros aparelhos." : "Não baixou a gestão: " + e.message); }
  }
  function atualizarTela() {
    const aba = document.querySelector(".lado button.ativo"); const n = aba && aba.dataset.aba;
    if (NKG[n]) NKG[n]();
  }

  // ---------- Para o admin.js ----------
  const NKG = window.NKG = {
    hoje, clientes, agenda, alugueis, chaves, juridico, backup, preencherDono, salvarDono, sincronizar: baixar,
    clientesDoImovel: id => { const im = imovel(id); return im ? clientesDo(im) : []; },
    mostrarCombinaImovel: id => { P.irPara("clientes"); mostrarCombinaImovel(id); },
    exportar: () => G,
    importar: g => { G = Object.assign({ clientes: [], visitas: [], contratos: [], donos: {}, chaves: [], compromissos: [], docs: [] }, g); gravar(); }
  };
  // "Começar do zero" no painel também limpa os exemplos da gestão
  const zerar = $("#zerar");
  if (zerar) zerar.addEventListener("click", () => setTimeout(() => {
    if (!P.imoveis.length) { G = { em: 0, clientes: [], visitas: [], contratos: [], donos: {}, chaves: [], compromissos: [], docs: [] }; localStorage.setItem(CHAVE + "_semexemplo", "1"); gravar(); }
  }, 50));
  hoje();
  baixar();
})();
