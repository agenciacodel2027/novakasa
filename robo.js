// Assistente Nova Kasa: robô de atendimento do site.
// Funciona sozinho, sem servidor e sem custo: entende botões e frases simples,
// busca os imóveis cadastrados e passa o cliente para o WhatsApp já com o pedido escrito.
(function () {
  const $ = s => document.querySelector(s);
  const conversa = $("#conversa");
  const pedido = {};          // o que o cliente já contou
  let etapa = "inicio";
  let comecou = false;

  const espera = ms => new Promise(r => setTimeout(r, ms));
  const rolar = () => conversa.scrollTop = conversa.scrollHeight;

  function eu(texto) {
    const d = document.createElement("div");
    d.className = "msg eu"; d.textContent = texto;
    conversa.appendChild(d); rolar();
  }
  async function bot(texto, opcoes) {
    limparOpcoes();
    const t = document.createElement("div");
    t.className = "digitando"; t.innerHTML = "<i></i><i></i><i></i>";
    conversa.appendChild(t); rolar();
    await espera(Math.min(1300, 450 + texto.length * 9));
    t.remove();
    const d = document.createElement("div");
    d.className = "msg bot"; d.textContent = texto;
    conversa.appendChild(d);
    if (opcoes) mostrarOpcoes(opcoes);
    rolar();
  }
  function limparOpcoes() { conversa.querySelectorAll(".opcoes").forEach(o => o.remove()); }
  function mostrarOpcoes(lista) {
    const box = document.createElement("div");
    box.className = "opcoes";
    lista.forEach(op => {
      if (op.whats) {
        const a = document.createElement("a");
        a.className = "whats"; a.target = "_blank"; a.rel = "noopener";
        const n = String(op.fone || "").replace(/\D/g, "");
        a.href = n.length >= 10 ? "https://wa.me/" + (n.length <= 11 ? "55" + n : n) + "?text=" + encodeURIComponent(op.whats) : NK.linkWhats(op.whats); a.textContent = op.t;
        box.appendChild(a);
      } else {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = op.t;
        b.onclick = () => { eu(op.t); op.f(); };
        box.appendChild(b);
      }
    });
    conversa.appendChild(box);
  }

  // ---------- Menu ----------
  function menu(texto) {
    etapa = "inicio";
    return bot(texto || "Como posso ajudar?", [
      { t: "Quero comprar", f: () => comecarBusca("venda") },
      { t: "Quero alugar", f: () => comecarBusca("aluguel") },
      { t: "Anunciar meu imóvel", f: anunciar },
      { t: "Financiamento", f: financiamento },
      { t: "Falar com um corretor", f: corretor }
    ]);
  }

  // ---------- Busca guiada ----------
  function comecarBusca(fin) {
    Object.keys(pedido).forEach(k => delete pedido[k]);
    pedido.finalidade = fin;
    perguntarTipo();
  }
  function perguntarTipo() {
    etapa = "tipo";
    const ops = Object.entries(NK.TIPOS).map(([v, t]) => ({ t, f: () => { pedido.tipo = v; perguntarValor(); } }));
    ops.push({ t: "Tanto faz", f: () => { pedido.tipo = ""; perguntarValor(); } });
    bot(pedido.finalidade === "aluguel" ? "Boa! Que tipo de imóvel você quer alugar?" : "Ótimo! Que tipo de imóvel você quer comprar?", ops);
  }
  function perguntarValor() {
    etapa = "valor";
    const faixas = pedido.finalidade === "aluguel"
      ? [[1000, "Até R$ 1.000"], [1500, "Até R$ 1.500"], [2500, "Até R$ 2.500"], [0, "Acima disso / tanto faz"]]
      : [[200000, "Até R$ 200 mil"], [350000, "Até R$ 350 mil"], [600000, "Até R$ 600 mil"], [0, "Acima disso / tanto faz"]];
    bot("Até quanto você pensa em pagar? Pode tocar numa opção ou escrever o valor.",
      faixas.map(([v, t]) => ({ t, f: () => { pedido.max = v; mostrarResultado(); } })));
  }

  function buscar(p) {
    return NK_SITE.imoveis().filter(i =>
      (!p.finalidade || i.finalidade === p.finalidade) &&
      (!p.tipo || i.tipo === p.tipo) &&
      (!p.max || i.preco <= p.max) &&
      (!p.quartos || i.quartos >= p.quartos) &&
      (!p.bairro || i.bairro.toLowerCase() === p.bairro.toLowerCase())
    ).sort((a, b) => a.preco - b.preco);
  }

  function resumoPedido() {
    const partes = [];
    partes.push(pedido.finalidade === "aluguel" ? "alugar" : pedido.finalidade === "venda" ? "comprar" : "um imóvel");
    if (pedido.tipo) partes.push(NK.TIPOS[pedido.tipo].toLowerCase());
    if (pedido.quartos) partes.push("com " + pedido.quartos + "+ quartos");
    if (pedido.bairro) partes.push("no bairro " + pedido.bairro);
    if (pedido.max) partes.push("até " + NK.preco({ preco: pedido.max, finalidade: "venda" }));
    return partes.join(", ");
  }

  async function mostrarResultado() {
    etapa = "resultado";
    let lista = buscar(pedido);
    const textoWhats = "Olá, Nova Kasa! Vim pelo assistente do site. Procuro: " + resumoPedido() + ".";
    if (!lista.length) {
      await bot("No site agora não tenho nada exatamente assim. Mas a equipe recebe imóveis novos toda semana, e muitos nem chegam a ser anunciados. Quer que um corretor procure para você?", [
        { t: "Sim, falar no WhatsApp", whats: textoWhats },
        { t: "Mudar a busca", f: perguntarTipo },
        { t: "Voltar ao início", f: () => menu() }
      ]);
      return;
    }
    await bot(lista.length === 1 ? "Achei 1 imóvel que combina com você:" : `Achei ${lista.length} imóveis que combinam com você. Os ${Math.min(4, lista.length)} primeiros:`);
    lista.slice(0, 4).forEach(i => {
      const d = document.createElement("div");
      d.className = "mini-imovel";
      d.innerHTML = `<div class="foto">${NK.imagem(i)}</div><div><b>${NK.preco(i)}</b><span>${NK.esc(i.titulo)}</span><span>${NK.esc(i.bairro)}${i.exemplo ? " · exemplo" : ""}</span></div>`;
      d.onclick = () => NK_SITE.abrir(i.id);
      conversa.appendChild(d);
    });
    rolar();
    await bot("Toque num imóvel para ver os detalhes. Quer falar com um corretor sobre algum deles ou marcar uma visita?", [
      { t: "Falar no WhatsApp", whats: textoWhats + " Vi no site: " + lista.slice(0, 4).map(i => i.id.toUpperCase()).join(", ") + "." },
      { t: "Mudar a busca", f: perguntarTipo },
      { t: "Voltar ao início", f: () => menu() }
    ]);
  }

  // ---------- Anunciar ----------
  function anunciar() {
    Object.keys(pedido).forEach(k => delete pedido[k]);
    etapa = "anunciar-fin";
    bot("Que bom! Você quer vender ou alugar o seu imóvel?", [
      { t: "Vender", f: () => { pedido.finalidade = "venda"; anunciarTipo(); } },
      { t: "Alugar", f: () => { pedido.finalidade = "aluguel"; anunciarTipo(); } }
    ]);
  }
  function anunciarTipo() {
    etapa = "anunciar-tipo";
    bot("E qual é o tipo do imóvel?", Object.entries(NK.TIPOS).map(([v, t]) => ({ t, f: () => { pedido.tipo = v; anunciarBairro(); } })));
  }
  function anunciarBairro() {
    etapa = "anunciar-bairro";
    bot("Em que bairro ou região ele fica? Pode escrever aqui embaixo.");
  }
  function anunciarFim() {
    etapa = "fim";
    const txt = `Olá, Nova Kasa! Quero ${pedido.finalidade === "aluguel" ? "colocar para alugar" : "vender"} o meu imóvel: ${NK.TIPOS[pedido.tipo].toLowerCase()} no bairro ${pedido.bairro}. Podem avaliar?`;
    bot("Anotado! Agora é só mandar pelo WhatsApp: a mensagem já vai pronta. Se puder, mande também umas fotos do imóvel, que agiliza a avaliação.", [
      { t: "Enviar no WhatsApp", whats: txt },
      { t: "Voltar ao início", f: () => menu() }
    ]);
  }

  // ---------- Respostas prontas ----------
  function financiamento() {
    etapa = "fim";
    bot("Dá para comprar com financiamento bancário e usar o FGTS na entrada, dependendo do imóvel e da sua renda. O corretor faz a simulação com você, sem compromisso. Normalmente pedem documento com foto, CPF, comprovante de renda e de endereço.", [
      { t: "Fazer simulação no WhatsApp", whats: "Olá, Nova Kasa! Quero fazer uma simulação de financiamento." },
      { t: "Ver imóveis à venda", f: () => comecarBusca("venda") },
      { t: "Voltar ao início", f: () => menu() }
    ]);
  }
  function corretor() {
    etapa = "fim";
    const fone = NK.config.whatsappFinanciamento || NK.config.whatsappTexto;
    bot("Claro! Toque no botão e fale direto com o corretor no WhatsApp " + fone + ".", [
      { t: "Abrir o WhatsApp", whats: "Olá, Nova Kasa! Vim pelo site e quero falar com um corretor.", fone: NK.config.whatsappFinanciamento },
      { t: "Voltar ao início", f: () => menu() }
    ]);
  }

  // ---------- Entender o que a pessoa escreve ----------
  function normal(t) { return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  function lerValor(t) {
    const m = t.match(/(\d+(?:[.,]\d+)*)\s*(mil|k|milh)?/);
    if (!m) return 0;
    let n;
    if (m[2]) n = parseFloat(m[1].replace(/\./g, "").replace(",", ".")) * (m[2].startsWith("milh") ? 1e6 : 1e3);
    else n = Number(m[1].replace(/[.,]/g, ""));
    return n >= 300 ? Math.round(n) : 0;   // números pequenos são quartos, não preço
  }

  function entender(texto) {
    const t = normal(texto);
    const achou = {};
    if (/alug|locac|locar/.test(t)) achou.finalidade = "aluguel";
    else if (/compr|vend|adquir/.test(t)) achou.finalidade = "venda";
    if (/\bapto|apartamento|ape\b|kitnet|quitinete|flat/.test(t)) achou.tipo = "apartamento";
    else if (/terreno|lote/.test(t)) achou.tipo = "terreno";
    else if (/chacara|sitio|fazenda|rural|roca/.test(t)) achou.tipo = "rural";
    else if (/comercial|sala|loja|ponto|galpao/.test(t)) achou.tipo = "comercial";
    else if (/\bcasa/.test(t)) achou.tipo = "casa";
    const q = t.match(/(\d)\s*(quarto|qto|dorm)/);
    if (q) achou.quartos = Number(q[1]);
    const v = lerValor(t.replace(/(\d)\s*(quarto|qto|dorm)\w*/g, ""));
    if (v) achou.max = v;
    const bairros = [...new Set(NK_SITE.imoveis().map(i => i.bairro))];
    const b = bairros.find(b => t.includes(normal(b)));
    if (b) achou.bairro = b;
    return achou;
  }

  async function responderTexto(texto) {
    const t = normal(texto);

    // Etapas que esperam texto livre
    if (etapa === "anunciar-bairro") { pedido.bairro = texto.trim(); return anunciarFim(); }
    if (etapa === "valor") {
      const v = lerValor(t);
      if (v) { pedido.max = v; return mostrarResultado(); }
    }

    if (/anunciar|quero vender (minha|meu)|vender (minha|meu)|colocar (pra|para) alugar|avaliar (minha|meu)/.test(t)) return anunciar();
    if (/financ|fgts|minha casa minha vida|mcmv|simula/.test(t)) return financiamento();
    if (/visita|conhecer o imovel|ver o imovel/.test(t))
      return bot("Para agendar a visita, fale com a equipe no WhatsApp e diga qual imóvel quer ver.", [
        { t: "Agendar no WhatsApp", whats: "Olá, Nova Kasa! Quero agendar uma visita." }, { t: "Ver imóveis", f: () => menu("O que você procura?") }]);
    if (/document|papel|escritura|contrato|fiador|caucao|seguro fianca/.test(t))
      return bot("Cada negócio pede documentos um pouco diferentes (compra, financiamento ou aluguel com fiador, caução ou seguro-fiança). O corretor passa a lista certa para o seu caso.", [
        { t: "Perguntar no WhatsApp", whats: "Olá, Nova Kasa! Quais documentos preciso? Meu caso é: " }, { t: "Voltar ao início", f: () => menu() }]);
    if (/horario|endereco|onde fica|atende|aberto/.test(t))
      return bot("Pelo WhatsApp " + NK.config.whatsappTexto + " a equipe confirma o horário de atendimento e o endereço do escritório.", [
        { t: "Abrir o WhatsApp", whats: "Olá, Nova Kasa! Qual o horário de atendimento e o endereço?" }, { t: "Voltar ao início", f: () => menu() }]);
    if (/corretor|atendente|humano|pessoa|whats|zap|telefone|ligar/.test(t)) return corretor();
    if (/obrigad|valeu|brigad/.test(t)) return bot("Imagina! Qualquer coisa é só chamar. 😊", [{ t: "Voltar ao início", f: () => menu() }]);

    // Tenta montar uma busca com o que foi escrito
    const achou = entender(texto);
    if (Object.keys(achou).length) {
      Object.keys(pedido).forEach(k => delete pedido[k]);
      Object.assign(pedido, achou);
      if (!pedido.finalidade) pedido.finalidade = "";
      return mostrarResultado();
    }
    if (/^(oi|ola|bom dia|boa tarde|boa noite|eai|e ai|opa)\b/.test(t)) return menu("Olá! Tudo bem? Me conta o que você procura, ou toque numa opção:");

    return bot("Não entendi muito bem. Você pode escrever, por exemplo, \"casa para alugar até 1.500\" ou \"lote até 100 mil\". Ou fale direto com a equipe:", [
      { t: "Falar no WhatsApp", whats: "Olá, Nova Kasa! Vim pelo site. " + texto },
      { t: "Ver opções", f: () => menu() }
    ]);
  }

  // ---------- Abrir e fechar ----------
  function abrir() {
    $("#robo").classList.add("aberto");
    const dica = $("#robo-dica"); if (dica) dica.remove();
    if (!comecou) { comecou = true; menu("Oi! Sou o assistente da Nova Kasa Imobiliária. 🏠\nPosso te mostrar imóveis para comprar ou alugar, ajudar a anunciar o seu, ou chamar um corretor."); }
    setTimeout(() => $("#robo-texto").focus(), 200);
  }
  $("#robo-botao").onclick = () => $("#robo").classList.contains("aberto") ? $("#robo").classList.remove("aberto") : abrir();
  $("#robo-fechar").onclick = () => $("#robo").classList.remove("aberto");
  $("#robo-dica").onclick = abrir;
  $("#robo-form").addEventListener("submit", e => {
    e.preventDefault();
    const txt = $("#robo-texto").value.trim();
    if (!txt) return;
    $("#robo-texto").value = "";
    eu(txt);
    if (!comecou) comecou = true;
    responderTexto(txt);
  });
})();
