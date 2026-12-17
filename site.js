(function () {
  const C = NK.config;
  const $ = s => document.querySelector(s);
  const todos = NK.lerImoveis();
  let imoveis = todos.filter(NK.ativo);
  const fechados = todos.filter(i => !NK.ativo(i) && !i.exemplo).sort((a, b) => String(b.fechadoEm || "").localeCompare(String(a.fechadoEm || "")));
  let filtro = { finalidade: "", tipo: "", bairro: "", max: 0 };
  let extra = { quartos: 0, ordem: "", codigo: "" };
  const DIA = 864e5;
  const ehNovo = i => i.criadoEm && Date.now() - new Date(i.criadoEm) < 15 * DIA;
  const baixou = i => i.precoAntigo && Number(i.precoAntigo) > Number(i.preco);

  // Contatos e marca
  $("#logo-topo").innerHTML = NK.logo(80);
  $("#logo-rodape").innerHTML = NK.logo(80);
  $("#whats-topo").href = NK.linkWhats("Olá, Nova Kasa! Vim pelo site.");
  // "Falar com um corretor" vai para o mesmo número do financiamento (pedido em 17/12/2026)
  const linkCorretor = t => { const n = String(C.whatsappFinanciamento || "").replace(/\D/g, ""); return n.length >= 10 ? "https://wa.me/" + (n.length <= 11 ? "55" + n : n) + "?text=" + encodeURIComponent(t) : NK.linkWhats(t); };
  if ($("#whats-abertura")) $("#whats-abertura").href = linkCorretor("Olá, Nova Kasa! Vim pelo site e quero falar com um corretor.");
  $("#whats-quem").href = NK.linkWhats("Olá, Nova Kasa! Vim pelo site e quero falar com a equipe.");
  $("#whats-anunciar").href = NK.linkWhats("Olá, Nova Kasa! Quero anunciar o meu imóvel.");
  $("#rodape-whats").href = NK.linkWhats("Olá, Nova Kasa! Vim pelo site.");
  $("#rodape-whats").textContent = "WhatsApp " + C.whatsappTexto;
  $("#rodape-email").href = "mailto:" + C.email;
  $("#rodape-email").textContent = C.email;
  $("#rodape-insta").href = "https://www.instagram.com/" + C.instagram;
  $("#rodape-insta").textContent = "Instagram @" + C.instagram;
  $("#rodape-threads").href = "https://www.threads.net/@" + C.threads;
  $("#rodape-threads").textContent = "Threads @" + C.threads;

  // Ícones das redes
  const ICONES = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>',
    threads: '<path d="M16.5 11.2c-.3-2.4-1.9-3.7-4.3-3.7-2 0-3.4.9-4 2.4M8.2 15c.4 1.5 1.8 2.3 3.6 2.2 2.3-.1 3.4-1.6 3.4-3.4 0-1.6-1.3-2.6-3.3-2.6-1.9 0-3 .8-3 2 0 1 .9 1.7 2.3 1.6 1.7-.1 2.6-1.4 2.6-3.5"/><path d="M19 8.5C17.8 5 15.2 3 12 3 6.9 3 4 6.6 4 12s2.9 9 8 9c3.6 0 6.3-1.9 7-5"/>',
    whatsapp: '<path d="M21 12a9 9 0 0 1-13.2 8L3 21l1.1-4.6A9 9 0 1 1 21 12Z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8c-1-.5-2-1.5-2.5-2.5l.8-1-1-2Z"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V8.5c0-.3.2-.5.5-.5Z"/>'
  };
  const REDES = [
    ["instagram", "Instagram", "https://www.instagram.com/" + C.instagram],
    ...(C.facebook ? [["facebook", "Facebook", C.facebook]] : []),
    ["threads", "Threads", "https://www.threads.net/@" + C.threads],
    ["whatsapp", "WhatsApp", NK.linkWhats("Olá, Nova Kasa! Vim pelo site.")],
    ["email", "E-mail", "mailto:" + C.email]
  ];
  const iconesHTML = REDES.map(([k, nome, url]) =>
    `<a href="${NK.esc(url)}" target="_blank" rel="noopener" aria-label="${nome}" title="${nome}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[k]}</svg></a>`).join("");
  $("#redes-topo").innerHTML = iconesHTML;
  $("#redes-rodape").innerHTML = iconesHTML;

  // Posts do Instagram (o próprio Instagram mostra, sem baixar nada)
  if (C.postsInstagram && C.postsInstagram.length) {
    $("#posts-insta").innerHTML = C.postsInstagram.map(id =>
      `<blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/p/${NK.esc(id)}/" data-instgrm-version="14"><a href="https://www.instagram.com/p/${NK.esc(id)}/" target="_blank" rel="noopener">Ver este post no Instagram</a></blockquote>`).join("");
    // Os posts do Instagram são pesados: só carregam quando a pessoa chega perto da seção
    const carregarInsta = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      carregarInsta.disconnect();
      const s = document.createElement("script");
      s.async = true; s.src = "https://www.instagram.com/embed.js";
      document.body.appendChild(s);
    }, { rootMargin: "400px" });
    carregarInsta.observe($("#redes"));
  } else $("#redes").hidden = true;
  if (C.endereco) { $("#rodape-endereco").textContent = "📍 " + C.endereco; $("#rodape-endereco").href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.endereco.replace(/ · /g, ", ")); }
  if (C.cnpj) $("#empresa").textContent = (C.razaoSocial ? C.razaoSocial + " · " : "") + "CNPJ " + C.cnpj;
  $("#copy").textContent = "© " + new Date().getFullYear() + " " + C.nome + (C.cidade ? " · " + C.cidade : "");
  if (C.frase) $("#texto-rodape").textContent = "Avaliação, venda e aluguel de imóveis" + (C.cidade ? " em " + C.cidade.replace("-", " - ") : "") + ". " + C.frase;
  if (C.cidade) document.querySelector(".abertura p").textContent = "Avaliação, venda e aluguel de imóveis em " + C.cidade.replace("-", " - ") + ". Conte o que você procura e a gente encontra com você.";
  // Carrossel de imóveis na abertura: os imóveis vão passando sozinhos
  const naVitrine = imoveis.slice().sort((a, b) => (b.destaque ? 1 : 0) - (a.destaque ? 1 : 0)).slice(0, 8);
  // Capa com a foto da Dayana (a pedido dela). O carrossel só aparece se a página tiver #abertura-vitrine.
  if ($("#abertura-foto")) {
    $("#abertura-foto").hidden = false; $(".abertura").classList.add("com-foto");
    const camadas = document.querySelectorAll(".abertura-pessoa .camada");
    if (matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) {
      let pedido = 0;
      $(".abertura").addEventListener("mousemove", e => {
        cancelAnimationFrame(pedido);
        pedido = requestAnimationFrame(() => {
          const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
          camadas.forEach(c => { const p = Number(c.dataset.prof); c.style.translate = `${-x * p}px ${-y * p * 0.6}px`; });
        });
      });
      $(".abertura").addEventListener("mouseleave", () => camadas.forEach(c => c.style.translate = "0 0"));
    }
  }
  if (naVitrine.length && $("#abertura-vitrine")) {
    $("#abertura-vitrine").hidden = false; $(".abertura").classList.add("com-vitrine");
    const palco = $("#vitrine-palco"), pontos = $("#vitrine-pontos");
    // Fundo: fotos de casas em alta qualidade (ilustrativas, Unsplash). O cartão mostra o imóvel real da Nova Kasa.
    const FUNDOS = (C.fundosAbertura && C.fundosAbertura.length ? C.fundosAbertura : ["photo-1600596542815-ffad4c1539a9", "photo-1600585154340-be6161a56a0c", "photo-1613490493576-7fde63acd811", "photo-1600607687939-ce8a6c25118c"])
      .map(f => f.startsWith("photo-") ? "https://images.unsplash.com/" + f + "?w=1920&q=75&auto=format&fit=crop" : f);
    // Fotos ilustrativas bonitas no carrossel, pelo tipo do imóvel (as fotos reais ficam na página do imóvel)
    const ILUSTRA = {
      casa: ["photo-1564013799919-ab600027ffc6", "photo-1568605114967-8130f3a36994", "photo-1512917774080-9991f1c4c750", "photo-1570129477492-45c003edd2be", "photo-1580587771525-78b9dba3b914", "photo-1600047509807-ba8f99d2cdde", "photo-1605276374104-dee2a0ed3cd6"],
      apartamento: ["photo-1545324418-cc1a3fa10c00", "photo-1502672260266-1c1ef2d93688", "photo-1600566753190-17f0baa2a6c3"],
      comercial: ["photo-1497366216548-37526070297c", "photo-1497366811353-6870744d04b2"],
      terreno: ["photo-1500382017468-9049fed747ef"], rural: ["photo-1416331108676-a22ccb276e35", "photo-1500382017468-9049fed747ef"]
    };
    const usados = {};
    const fotoBonita = i => { const lista = ILUSTRA[i.tipo] || ILUSTRA.casa, k = usados[i.tipo] = (usados[i.tipo] ?? -1) + 1;
      return `<img src="https://images.unsplash.com/${lista[k % lista.length]}?w=900&q=75&auto=format&fit=crop" alt="Foto ilustrativa" loading="lazy">`; };
    const fotoDe = {}; naVitrine.forEach(i => fotoDe[i.id] = fotoBonita(i));
    palco.innerHTML = naVitrine.map((i, n) => `
      <a class="vitrine-slide${n ? "" : " ativo"}" href="#imovel-${NK.esc(i.id)}" data-id="${NK.esc(i.id)}" aria-label="${NK.esc(i.titulo)}">
        <div class="vitrine-foto"><img src="${NK.esc(FUNDOS[n % FUNDOS.length])}" alt="" ${n ? 'loading="lazy"' : 'fetchpriority="high"'}></div>
        <div class="vitrine-info"><span class="vitrine-mini">${fotoDe[i.id]}</span><span class="vitrine-txt"><span class="vitrine-selo">${NK.selo(i)}</span><b>${NK.esc(i.titulo)}</b><span class="vitrine-local">${NK.esc(i.bairro || "")}</span><span class="vitrine-preco">${NK.preco(i)}</span></span></div>
      </a>`).join("");
    pontos.innerHTML = naVitrine.map((_, n) => `<button type="button" class="${n ? "" : "ativo"}" aria-label="Imóvel ${n + 1}"></button>`).join("");
    const slides = [...palco.children], bolinhas = [...pontos.children];
    let atual = 0, timer = 0;
    const aoTrocar = [];
    const ir = n => {
      atual = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle("ativo", k === atual));
      bolinhas.forEach((b, k) => b.classList.toggle("ativo", k === atual));
      aoTrocar.forEach(f => f(atual));
    };
    // Layouts do carrossel: "vidro" (padrão), "faixa", "janela" e "lateral". Para ver outro: ?vitrine=faixa
    const skin = new URLSearchParams(location.search).get("vitrine") || C.layoutVitrine || "vidro";
    const abert = $(".abertura"); abert.classList.add("skin-" + skin);
    const cartao = (i, n, cls) => `<a class="${cls}${n ? "" : " ativo"}" href="#imovel-${NK.esc(i.id)}" data-id="${NK.esc(i.id)}" data-n="${n}">
        <span class="vc-foto">${fotoDe[i.id]}</span><span class="vc-txt"><span class="vitrine-selo">${NK.selo(i)}</span><b>${NK.esc(i.titulo)}</b><span class="vitrine-local">${NK.esc(i.bairro || "")}</span><span class="vc-preco">${NK.preco(i)}</span></span></a>`;
    if (skin === "faixa" || skin === "lateral") {
      const box = document.createElement("div"); box.className = "vitrine-" + skin;
      box.innerHTML = (skin === "lateral" ? '<span class="vl-titulo">Imóveis em destaque</span>' : "") + naVitrine.map((i, n) => cartao(i, n, "vc")).join("");
      $("#abertura-vitrine").appendChild(box);
      const cs = [...box.querySelectorAll(".vc")];
      aoTrocar.push(k => { cs.forEach((c, j) => c.classList.toggle("ativo", j === k)); if (skin === "faixa") cs[k].scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); });
      box.addEventListener("mouseenter", () => { const c = cs.find(x => x.matches(":hover")); });
      cs.forEach((c, j) => c.addEventListener("mouseenter", () => { ir(j); clearInterval(timer); }));
      box.addEventListener("click", e => { const c = e.target.closest(".vc"); if (c) { e.preventDefault(); abrir(c.dataset.id); } });
    }
    if (skin === "janela") {
      const box = document.createElement("div"); box.className = "vitrine-janela";
      box.innerHTML = naVitrine.map((i, n) => cartao(i, n, "vj")).join("");
      $("#abertura-vitrine").appendChild(box);
      const cs = [...box.querySelectorAll(".vj")];
      aoTrocar.push(k => cs.forEach((c, j) => c.classList.toggle("ativo", j === k)));
      box.addEventListener("click", e => { const c = e.target.closest(".vj"); if (c) { e.preventDefault(); abrir(c.dataset.id); } });
    }
    const girar = () => { clearInterval(timer); if (slides.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(() => ir(atual + 1), 5000); };
    bolinhas.forEach((b, k) => b.onclick = () => { ir(k); girar(); });
    $("#vitrine-ant").onclick = () => { ir(atual - 1); girar(); };
    $("#vitrine-prox").onclick = () => { ir(atual + 1); girar(); };
    palco.addEventListener("click", e => { const a = e.target.closest(".vitrine-slide"); if (a) { e.preventDefault(); abrir(a.dataset.id); } });
    $("#abertura-vitrine").addEventListener("mouseenter", () => clearInterval(timer));
    $("#abertura-vitrine").addEventListener("mouseleave", girar);
    if (slides.length < 2) $(".vitrine-controles").hidden = true;
    girar();
  }
  if (C.premio) { $("#selo-premio").hidden = false; $("#selo-premio span").textContent = C.premio; }
  $("#creci").textContent = C.creci ? "CRECI " + C.creci : "";

  // Equipe (cadastrada no painel, aba "Site e equipe"): cartões com telefone e WhatsApp de cada um
  const soNum = t => String(t || "").replace(/\D/g, "");
  const comDDI = t => { const n = soNum(t); return n.length <= 11 ? "55" + n : n; };
  const equipe = (C.equipe || []).filter(p => p.nome && (p.whatsapp || p.telefone));
  if (equipe.length) {
    const iniciais = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase();
    const zap = p => "https://wa.me/" + comDDI(p.whatsapp) + "?text=" + encodeURIComponent("Olá, " + p.nome.split(" ")[0] + "! Vim pelo site da Nova Kasa.");
    $("#grade-equipe").innerHTML = equipe.map(p => `<div class="pessoa-card">
        ${p.foto ? `<img src="${NK.esc(p.foto)}" alt="${NK.esc(p.nome)}" loading="lazy">` : `<span class="pessoa-ini">${NK.esc(iniciais(p.nome))}</span>`}
        <b>${NK.esc(p.nome)}</b>${p.cargo ? `<small>${NK.esc(p.cargo)}</small>` : ""}${p.creci ? `<small>CRECI ${NK.esc(p.creci)}</small>` : ""}
        ${p.telefone ? `<a class="pessoa-tel" href="tel:+${comDDI(p.telefone)}">📞 ${NK.esc(p.telefone)}</a>` : ""}
        ${p.whatsapp ? `<a class="botao botao-whats" href="${zap(p)}" target="_blank" rel="noopener">WhatsApp ${NK.esc(p.whatsapp)}</a>` : ""}
      </div>`).join("");
    $("#equipe").hidden = false; $("#menu-equipe").hidden = false;
    $("#rodape-equipe").innerHTML = equipe.map(p => p.whatsapp
      ? `<a href="${zap(p)}" target="_blank" rel="noopener">${NK.esc(p.nome.split(" ")[0])}: ${NK.esc(p.whatsapp)}</a>`
      : `<a href="tel:+${comDDI(p.telefone)}">${NK.esc(p.nome.split(" ")[0])}: ${NK.esc(p.telefone)}</a>`).join("");
  }

  // Textos trocados no painel. Na frase principal, o que vier entre *asteriscos* fica em destaque.
  const T = C.textos || {};
  document.querySelectorAll("[data-txt]").forEach(el => {
    const v = T[el.dataset.txt]; if (v == null || !String(v).trim()) return;
    if (el.dataset.txt === "abertura-titulo") el.innerHTML = NK.esc(v).replace(/\*([^*]+)\*/g, "<em>$1</em>");
    else el.textContent = v;
  });

  // Opções da busca
  const form = $("#busca");
  form.tipo.innerHTML += Object.entries(NK.TIPOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  const bairros = [...new Set(imoveis.map(i => i.bairro).filter(Boolean))].sort();
  form.bairro.innerHTML += bairros.map(b => `<option>${NK.esc(b)}</option>`).join("");

  function numero(txt) { return Number(String(txt || "").replace(/\D/g, "")) || 0; }

  function filtrar() {
    return imoveis.filter(i =>
      (filtro.finalidade !== "favoritos" || favs.includes(i.id)) &&
      (!filtro.finalidade || filtro.finalidade === "favoritos" || i.finalidade === filtro.finalidade) &&
      (!filtro.tipo || i.tipo === filtro.tipo) &&
      (!filtro.bairro || i.bairro === filtro.bairro) &&
      (!filtro.max || i.preco <= filtro.max) &&
      (!extra.quartos || (i.quartos || 0) >= extra.quartos) &&
      (!extra.codigo || i.id.toUpperCase().includes(extra.codigo))
    ).sort({
      recentes: (a, b) => String(b.criadoEm || "").localeCompare(String(a.criadoEm || "")),
      menor: (a, b) => (a.preco || Infinity) - (b.preco || Infinity),
      maior: (a, b) => (b.preco || 0) - (a.preco || 0),
      area: (a, b) => (b.area || 0) - (a.area || 0)
    }[extra.ordem] || ((a, b) => (b.destaque ? 1 : 0) - (a.destaque ? 1 : 0)));
  }

  function medidas(i) {
    const m = [];
    if (i.quartos) m.push(`<span>🛏 ${i.quartos} quarto${i.quartos > 1 ? "s" : ""}</span>`);
    if (i.banheiros) m.push(`<span>🚿 ${i.banheiros}</span>`);
    if (i.vagas) m.push(`<span>🚗 ${i.vagas}</span>`);
    if (i.area) m.push(`<span>📐 ${NK.area(i.area)}</span>`);
    return m.join("");
  }

  function desenhar() {
    const lista = filtrar();
    const algumFiltro = filtro.finalidade || filtro.tipo || filtro.bairro || filtro.max || extra.quartos || extra.codigo;
    $("#titulo-lista").textContent = algumFiltro ? "Resultado da busca" : "Imóveis em destaque";
    $("#resumo-lista").textContent = lista.length + (lista.length === 1 ? " imóvel encontrado." : " imóveis encontrados.");
    $("#grade").innerHTML = lista.length ? lista.map((i, n) => `
      <article class="cartao" data-id="${i.id}" style="animation-delay:${n * 60}ms" tabindex="0">
        <div class="foto">${NK.imagem(i)}
          <div class="etiquetas"><span class="etiqueta ${i.finalidade}">${NK.selo(i)}</span>${ehNovo(i) ? '<span class="etiqueta novo">Novo</span>' : ""}${baixou(i) ? '<span class="etiqueta baixou">Baixou o preço</span>' : ""}${i.exemplo ? '<span class="etiqueta exemplo">Exemplo</span>' : ""}</div>
          ${i.video ? '<span class="tem-video" title="Tem vídeo">▶</span>' : ""}
          <button type="button" class="coracao ${favs.includes(i.id) ? "ligado" : ""}" data-id="${i.id}" aria-label="Salvar nos favoritos">${favs.includes(i.id) ? "♥" : "♡"}</button>
        </div>
        <div class="corpo">
          <div class="preco">${baixou(i) ? `<s>${NK.preco({ preco: i.precoAntigo, finalidade: i.finalidade })}</s>` : ""}${NK.preco(i)}</div>
          <h3>${NK.esc(i.titulo)}</h3>
          <div class="local">${NK.esc(NK.TIPOS[i.tipo] || "")} · ${NK.esc(i.bairro)} · ${i.id.toUpperCase()}</div>
          <div class="medidas">${medidas(i)}</div>
        </div>
      </article>`).join("")
      : `<div class="vazio">Nenhum imóvel com esse filtro agora.<br><br><a class="botao botao-whats" target="_blank" rel="noopener" href="${NK.linkWhats("Olá, Nova Kasa! Procuro um imóvel e não achei no site. Podem me ajudar?")}">Pedir pelo WhatsApp</a></div>`;
  }

  function abrir(id) {
    const i = imoveis.find(x => x.id === id);
    if (!i) return;
    const fotos = (i.fotos || []);
    $("#janela-caixa").innerHTML = `
      <div><div class="foto" id="foto-grande">${NK.imagem(i)}</div>
        ${fotos.length > 1 ? `<div class="miniaturas">${fotos.map(f => `<img src="${NK.esc(f)}" alt="">`).join("")}</div>` : ""}</div>
      <div class="info">
        <button class="fechar" aria-label="Fechar">×</button>
        <div class="etiquetas" style="position:static"><span class="etiqueta ${i.finalidade}">${NK.selo(i)}</span>${i.exemplo ? '<span class="etiqueta exemplo">Exemplo</span>' : ""}</div>
        <h3>${NK.esc(i.titulo)}</h3>
        <div class="preco">${NK.preco(i)}</div>
        <div class="local">${NK.esc(NK.TIPOS[i.tipo] || "")} · ${i.rua ? NK.esc(i.rua) + ", " : ""}${NK.esc(i.bairro)} · Código ${i.id.toUpperCase()}</div>
        <div class="medidas">${medidas(i)}</div>
        <p class="descricao">${NK.esc(i.descricao)}</p>
        <a class="botao botao-whats" target="_blank" rel="noopener" href="${NK.linkWhats(NK.textoInteresse(i))}">Tenho interesse</a>
        <a class="botao botao-claro" target="_blank" rel="noopener" href="${NK.linkWhats("Olá! Quero agendar uma visita ao imóvel " + i.titulo + " (código " + i.id.toUpperCase() + ").")}">Agendar visita</a>
      </div>`;
    $("#janela").classList.add("aberta");
    NK.contarVisita(i.id);
    history.replaceState(null, "", "#imovel-" + i.id);
    // Favoritar, compartilhar e registrar o contato
    const caixa = $("#janela-caixa .info");
    caixa.insertAdjacentHTML("beforeend", `
      <div class="extras">
        <button type="button" class="botao-icone ${favs.includes(i.id) ? "ligado" : ""}" id="fav-janela">${favs.includes(i.id) ? "♥ Salvo" : "♡ Salvar"}</button>
        <a class="botao-icone" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Olha esse imóvel da Nova Kasa: " + i.titulo + " — " + NK.preco(i) + "\n" + location.href.split("#")[0] + "#imovel-" + i.id)}">↗ Compartilhar</a>
        <button type="button" class="botao-icone" id="simular-janela" ${i.finalidade === "aluguel" || !i.preco ? "hidden" : ""}>🧮 Simular parcela</button>
      </div>`);
    if (i.video) caixa.querySelector(".extras").insertAdjacentHTML("afterbegin", `<a class="botao-icone video" target="_blank" rel="noopener" href="${NK.esc(i.video)}">▶ Ver vídeo</a>`);
    // Imóveis parecidos: mesmo tipo e finalidade, preço mais próximo
    const parecidos = imoveis.filter(x => x.id !== i.id && x.finalidade === i.finalidade && (x.tipo === i.tipo || Math.abs(x.preco - i.preco) < i.preco * 0.3))
      .sort((a, b) => Math.abs(a.preco - i.preco) - Math.abs(b.preco - i.preco)).slice(0, 3);
    if (parecidos.length) caixa.insertAdjacentHTML("beforeend", `<div class="parecidos"><b>Imóveis parecidos</b>${parecidos.map(p =>
      `<button type="button" data-parecido="${p.id}"><span class="mini-foto">${NK.imagem(p)}</span><span><b>${NK.preco(p)}</b><small>${NK.esc(p.titulo)}</small></span></button>`).join("")}</div>`);
    caixa.querySelectorAll("[data-parecido]").forEach(b => b.onclick = () => abrir(b.dataset.parecido));
    $("#fav-janela").onclick = () => { alternarFav(i.id); abrir(i.id); };
    const sim = $("#simular-janela"); if (sim) sim.onclick = () => { fechar(); $("#sim-valor").value = Number(i.preco).toLocaleString("pt-BR"); simular(); $("#simulador").scrollIntoView({ behavior: "smooth" }); };
    caixa.querySelectorAll(".botao-whats, .botao-claro").forEach(b => b.addEventListener("click", () =>
      NK.registrarLead({ imovel: i.id, titulo: i.titulo, origem: b.classList.contains("botao-whats") ? "Tenho interesse" : "Agendar visita" })));
    $("#janela-caixa").querySelectorAll(".miniaturas img").forEach(img =>
      img.onclick = () => $("#foto-grande").innerHTML = `<img src="${img.src}" alt="">`);
    $("#janela-caixa .fechar").onclick = fechar;
  }
  function fechar() { $("#janela").classList.remove("aberta"); if (location.hash.startsWith("#imovel-")) history.replaceState(null, "", location.pathname); }

  // Favoritos
  let favs = NK.lerLista("favoritos");
  function alternarFav(id) {
    favs = favs.includes(id) ? favs.filter(f => f !== id) : favs.concat(id);
    NK.gravarLista("favoritos", favs); desenhar();
  }
  $("#grade").addEventListener("click", e => {
    const f = e.target.closest(".coracao"); if (!f) return;
    e.stopPropagation(); alternarFav(f.dataset.id);
  }, true);

  // Filtros extras: quartos, ordem e código
  document.querySelectorAll("#chips-quartos button").forEach(b => b.onclick = () => {
    extra.quartos = Number(b.dataset.q);
    document.querySelectorAll("#chips-quartos button").forEach(x => x.classList.toggle("ativo", x === b)); desenhar();
  });
  $("#ordenar").onchange = e => { extra.ordem = e.target.value; desenhar(); };
  $("#busca-codigo").addEventListener("input", e => { extra.codigo = e.target.value.trim().toUpperCase(); desenhar(); });

  // Me avise quando chegar
  $("#form-avise").addEventListener("submit", e => {
    e.preventDefault();
    const pedido = e.target.pedido.value.trim(); if (!pedido) return;
    NK.registrarLead({ imovel: "", titulo: "Me avise: " + pedido, origem: "Me avise" });
    window.open(NK.linkWhats("Olá, Nova Kasa! Quero ser avisado quando chegar: " + pedido), "_blank", "noopener");
    e.target.reset();
  });

  // Simulador de financiamento (tabela Price, valores aproximados)
  // Financiamento: número próprio (whatsappFinanciamento, trocável no painel); sem ele, o WhatsApp principal.
  const foneFin = String(C.whatsappFinanciamento || "").trim(), digFin = soNum(foneFin);
  const linkFin = t => digFin.length >= 10 ? "https://wa.me/" + comDDI(foneFin) + "?text=" + encodeURIComponent(t) : NK.linkWhats(t);
  if (digFin.length >= 10) { const f = $("#sim-fone"); f.hidden = false; f.href = "tel:+" + comDDI(foneFin); f.textContent = "📞 Financiamento: " + foneFin; }
  function simular() {
    const valor = numero($("#sim-valor").value), entrada = numero($("#sim-entrada").value);
    const anos = Number($("#sim-prazo").value), juros = Number($("#sim-juros").value) / 100 / 12;
    const fin = Math.max(0, valor - entrada), n = anos * 12;
    const parcela = juros ? fin * juros / (1 - Math.pow(1 + juros, -n)) : fin / n;
    const R = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
    $("#sim-resultado").innerHTML = fin
      ? `<small>Parcela aproximada</small><b>${R(parcela)}</b><span>${n} parcelas · financiando ${R(fin)}</span><span>Renda sugerida: a partir de ${R(parcela / 0.3)}</span>`
      : `<small>Preencha o valor do imóvel</small>`;
    $("#sim-whats").href = linkFin(`Olá, Nova Kasa! Fiz a simulação no site: imóvel de ${R(valor)}, entrada de ${R(entrada)}, ${anos} anos. Parcela aproximada de ${R(parcela)}. Podem me ajudar com o financiamento?`);
  }
  ["#sim-valor", "#sim-entrada"].forEach(s => $(s).addEventListener("input", e => { const n = numero(e.target.value); e.target.value = n ? n.toLocaleString("pt-BR") : ""; simular(); }));
  ["#sim-prazo", "#sim-juros"].forEach(s => $(s).addEventListener("input", () => { $("#sim-prazo-txt").textContent = $("#sim-prazo").value + " anos"; simular(); }));
  $("#sim-whats").addEventListener("click", () => NK.registrarLead({ imovel: "", titulo: "Simulação de financiamento", origem: "Simulador" }));
  simular();
  $("#janela").addEventListener("click", e => { if (e.target.id === "janela") fechar(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") fechar(); });

  $("#grade").addEventListener("click", e => { const c = e.target.closest(".cartao"); if (c) abrir(c.dataset.id); });
  $("#grade").addEventListener("keydown", e => { const c = e.target.closest(".cartao"); if (c && e.key === "Enter") abrir(c.dataset.id); });

  form.addEventListener("submit", e => {
    e.preventDefault();
    filtro = { finalidade: form.finalidade.value, tipo: form.tipo.value, bairro: form.bairro.value, max: numero(form.max.value) };
    marcarAba(filtro.finalidade);
    desenhar();
    $("#imoveis").scrollIntoView();
  });
  form.max.addEventListener("input", () => {
    const n = numero(form.max.value);
    form.max.value = n ? n.toLocaleString("pt-BR") : "";
  });

  function marcarAba(v) { document.querySelectorAll(".abas button").forEach(b => b.classList.toggle("ativo", b.dataset.aba === v)); }
  document.querySelectorAll(".abas button").forEach(b => b.onclick = () => {
    filtro.finalidade = b.dataset.aba; form.finalidade.value = b.dataset.aba; marcarAba(b.dataset.aba); desenhar();
  });

  // Negócios fechados: prova social com carimbo
  function desenharFechados() {
    if (!fechados.length) { $("#fechados").hidden = true; return; }
    $("#fechados").hidden = false; $("#menu-fechados").hidden = false;
    const vend = fechados.filter(i => i.status !== "alugado").length, alug = fechados.length - vend;
    $("#placar-fechados").innerHTML =
      (vend ? `<div><b data-conta="${vend}">0</b><span>${vend === 1 ? "vendido" : "vendidos"}</span></div>` : "") +
      (alug ? `<div><b data-conta="${alug}">0</b><span>${alug === 1 ? "alugado" : "alugados"}</span></div>` : "") +
      `<div><b data-conta="${fechados.length}">0</b><span>famílias atendidas</span></div>`;
    $("#grade-fechados").innerHTML = fechados.map((i, n) => `
      <a class="cartao fechado st-${i.status}" style="animation-delay:${n * 60}ms" target="_blank" rel="noopener"
         href="${NK.linkWhats("Olá, Nova Kasa! Vi no site o imóvel " + i.titulo + " (" + NK.STATUS[i.status].toLowerCase() + "). Procuro algo parecido.")}">
        <div class="foto">${NK.imagem(i)}
          <span class="carimbo">${NK.carimbo(i)}</span>
          ${i.exemplo ? '<div class="etiquetas"><span class="etiqueta exemplo">Exemplo</span></div>' : ""}
        </div>
        <div class="corpo">
          <h3>${NK.esc(i.titulo)}</h3>
          <div class="local">${NK.esc(NK.TIPOS[i.tipo] || "")} · ${NK.esc(i.bairro)}${i.fechadoEm ? " · " + NK.quando(i.fechadoEm) : ""}</div>
          <div class="parecido">Quero um parecido →</div>
        </div>
      </a>`).join("");
    // Carimbo bate quando a seção aparece na tela
    const obs = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      obs.unobserve(e.target);
      if (e.target.classList.contains("cartao")) e.target.classList.add("batido");
      else e.target.querySelectorAll("[data-conta]").forEach(b => {
        const alvo = Number(b.dataset.conta), t0 = performance.now();
        const passo = t => { const p = Math.min(1, (t - t0) / 900); b.textContent = Math.round(alvo * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(passo); };
        requestAnimationFrame(passo);
      });
    }), { threshold: 0.4 });
    document.querySelectorAll("#grade-fechados .cartao").forEach(c => obs.observe(c));
    obs.observe($("#placar-fechados"));
  }

  // O robô usa as mesmas funções
  window.NK_SITE = { abrir, imoveis: () => imoveis };
  desenhar();
  desenharFechados();
  // Mapa de Coromandel com os pinos dos imóveis disponíveis
  let mapa = null, camada = null, marcadores = {};
  $("#mapa-lista").addEventListener("click", e => {
    const b = e.target.closest("[data-voar]"); if (!b || !mapa) return;
    const m = marcadores[b.dataset.voar]; if (!m) return;
    document.querySelectorAll(".item-mapa").forEach(x => x.classList.toggle("ativo", x === b));
    mapa.flyTo(m.getLatLng(), 16, { duration: 0.8 });
    setTimeout(() => m.openPopup(), 850);
    if (window.innerWidth < 800) $("#mapa").scrollIntoView({ behavior: "smooth", block: "center" });
  });
  function desenharMapa() {
    if (!window.L) { $("#mapa-secao").hidden = true; return; }
    if (!mapa) {
      mapa = L.map("mapa", { scrollWheelZoom: true, touchZoom: true, doubleClickZoom: true, wheelPxPerZoomLevel: 90, zoomControl: false }).setView(C.mapaCentro || [-18.4733, -47.2003], 14);
      L.control.zoom({ position: "bottomright" }).addTo(mapa);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap", className: "mapa-suave" }).addTo(mapa);
      camada = L.layerGroup().addTo(mapa);
    }
    camada.clearLayers(); marcadores = {};
    const lista = filtrar(), pontos = [];
    // Imóvel sem endereço marcado: espalha em volta do bairro/centro para nenhum pino tampar outro
    let semPonto = 0;
    lista.forEach(i => {
      let p = NK.coords(i); const exato = !!(i.lat && i.lng);
      if (!exato) {
        const base = (C.bairrosMapa || {})[i.bairro] || C.mapaCentro;
        const ang = semPonto * 2.4, raio = 0.0045 + 0.0018 * semPonto; semPonto++;
        p = [base[0] + Math.sin(ang) * raio, base[1] + Math.cos(ang) * raio * 1.1];
      }
      pontos.push(p);
      const rotulo = i.preco ? NK.preco(i).replace(/\s/g, " ").replace(/\.000(?=\D|$)/, " mil").replace(",00", "") : "Consulte";
      const icone = L.divIcon({ className: "", iconSize: [0, 0], iconAnchor: [0, 0], popupAnchor: [0, -62],
        html: `<div class="pino-casa ${i.finalidade}"><svg viewBox="0 0 100 100" width="44" height="44" aria-hidden="true"><path d="M50 9 L91 45 V86 Q91 91 86 91 H14 Q9 91 9 86 V45 Z" fill="#fff" stroke="#F15A22" stroke-width="9" stroke-linejoin="round"/><g fill="none" stroke="#F15A22" stroke-width="4.5"><rect x="35" y="50" width="30" height="28"/><path d="M50 50 V78 M35 64 H65"/></g><path d="M50 9 L66 23" stroke="#2E3192" stroke-width="9" stroke-linecap="round"/></svg><span>${NK.esc(rotulo)}</span></div>` });
      marcadores[i.id] = L.marker(p, { icon: icone, title: i.titulo }).addTo(camada).bindPopup(`
        <div class="pop">${NK.imagem(i, "pop-foto")}<b>${NK.preco(i)}</b><span>${NK.esc(i.titulo)}</span>
        <small>📍 ${NK.esc(i.bairro)}${exato ? "" : " · localização aproximada"}</small><button type="button" data-abrir="${i.id}">Ver fotos e detalhes</button></div>`, { maxWidth: 240 });
    });
    if (pontos.length > 1) mapa.fitBounds(pontos, { padding: [50, 50], maxZoom: 15 });
    const v = lista.filter(i => i.finalidade === "venda").length;
    $("#mapa-contagem").innerHTML = `<div class="venda"><b>${v}</b><span>à venda</span></div><div class="aluguel"><b>${lista.length - v}</b><span>para alugar</span></div>`;
    // Lista ao lado do mapa
    $("#mapa-lista").innerHTML = lista.length ? lista.map(i => `
      <button type="button" class="item-mapa" data-voar="${i.id}">
        <span class="mini-foto">${NK.imagem(i)}</span>
        <span class="txt"><b class="${i.finalidade}">${NK.preco(i)}</b><span>${NK.esc(i.titulo)}</span><small>📍 ${NK.esc(i.bairro)} · ${NK.selo(i)}</small></span>
      </button>`).join("") : `<p class="vazio-mapa">Nenhum imóvel com esse filtro.</p>`;
  }
  $("#mapa").addEventListener("click", e => { const b = e.target.closest("[data-abrir]"); if (b) abrir(b.dataset.abrir); });
  const desenharSemMapa = desenhar;
  desenhar = function () { desenharSemMapa(); desenharMapa(); };
  desenharMapa();

  // O painel mudou algo em outra aba? O site se atualiza sozinho.
  window.addEventListener("storage", e => { if (e.key && e.key.startsWith("novakasa_imoveis")) location.reload(); });

  // Link direto de um imóvel (#imovel-ex1), para mandar no WhatsApp
  const alvo = location.hash.match(/^#imovel-(.+)$/);
  if (alvo) setTimeout(() => abrir(alvo[1]), 300);
})();

// Guarda uma cópia do site no aparelho para abrir mesmo sem internet
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
// Aviso de privacidade (LGPD): aparece uma vez por aparelho
try {
  if (!localStorage.getItem("novakasa_aviso_privacidade")) {
    const av = document.getElementById("aviso-privacidade");
    if (av) { av.hidden = false; document.getElementById("aviso-ok").onclick = () => { localStorage.setItem("novakasa_aviso_privacidade", "1"); av.hidden = true; }; }
  }
} catch (e) {}
