(function () {
  const C = NK.config;
  const $ = s => document.querySelector(s);
  let imoveis = NK.lerImoveis();
  let editando = null;
  let fotosForm = [];
  let ganchoN = 0;

  $("#marca").innerHTML = NK.logo(42);

  function avisar(t) {
    const d = document.createElement("div");
    d.className = "toast"; d.textContent = t;
    document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
  }
  function salvar() {
    try { NK.salvarImoveis(imoveis); agendarPublicacao(); return true; }
    catch (e) { alert("Não coube no navegador: são muitas fotos. Baixe o arquivo dos imóveis e use fotos menores."); return false; }
  }

  // ---------- Abas ----------
  function irPara(aba) {
    document.querySelectorAll(".lado button").forEach(b => b.classList.toggle("ativo", b.dataset.aba === aba));
    document.querySelectorAll(".conteudo > section").forEach(s => s.classList.toggle("ativa", s.id === "aba-" + aba));
    if (aba === "lista") desenharLista();
    if (aba === "leads") desenharLeads();
    if (aba === "post") prepararPost();
    if (aba === "form" && !editando) limparForm();
    if (window.NKG && typeof NKG[aba] === "function") NKG[aba]();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll(".lado button").forEach(b => b.onclick = () => { if (b.dataset.aba === "form") editando = null; irPara(b.dataset.aba); });

  // ---------- Lista ----------
  let filtroLista = "ativos";
  function desenharLista() {
    const ativos = imoveis.filter(NK.ativo);
    const vistos = NK.visitas();
    const fechados = imoveis.length - ativos.length;
    const venda = ativos.filter(i => i.finalidade === "venda").length;
    const fila = ativos.filter(i => !i.postado).length;
    $("#numeros").innerHTML = `
      <div><b>${ativos.length}</b><span>disponíveis no site</span></div>
      <div><b>${venda}</b><span>à venda</span></div>
      <div><b>${ativos.length - venda}</b><span>para alugar</span></div>
      <div class="destaque-fechados"><b>${fechados}</b><span>negócios fechados</span></div>
      <div><b>${fila}</b><span>na fila do Instagram</span></div>`;
    $("#aviso-exemplo").hidden = !imoveis.some(i => i.exemplo);
    document.querySelectorAll("#filtro-lista button").forEach(b => b.classList.toggle("ativo", b.dataset.f === filtroLista));
    const lista = imoveis.filter(i => filtroLista === "todos" || (filtroLista === "ativos" ? NK.ativo(i) : !NK.ativo(i)));
    const opcoes = st => Object.entries(NK.STATUS).map(([v, t]) => `<option value="${v}" ${(st || "disponivel") === v ? "selected" : ""}>${t}</option>`).join("");
    $("#tabela").innerHTML = lista.length ? lista.map(i => `
      <tr class="${NK.ativo(i) ? "" : "linha-fechada st-" + i.status}">
        <td><div class="mini">${NK.imagem(i)}${NK.ativo(i) ? "" : `<span class="carimbo-mini">${NK.carimbo(i)}</span>`}</div></td>
        <td><b>${NK.esc(i.titulo)}</b><br><small style="color:var(--suave)">${NK.TIPOS[i.tipo]} · ${NK.selo(i)} · ${i.id.toUpperCase()}${i.exemplo ? " · exemplo" : ""} · 👁 ${vistos[i.id] || 0}</small></td>
        <td>${NK.preco(i)}</td>
        <td>${NK.esc(i.bairro)}</td>
        <td><select class="situacao st-${i.status || "disponivel"}" data-id="${i.id}" aria-label="Situação">${opcoes(i.status)}</select></td>
        <td><span class="estado ${i.postado ? "" : "nao"}">${i.postado ? "postado" : "na fila"}</span></td>
        <td><div class="acoes">
          <button data-acao="editar" data-id="${i.id}">Editar</button>
          <button data-acao="post" data-id="${i.id}">Post</button>
          <button data-acao="apagar" data-id="${i.id}" class="perigo">Apagar</button>
        </div></td>
      </tr>`).join("") : `<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--suave)">${filtroLista === "fechados" ? "Nenhum negócio fechado ainda." : 'Nenhum imóvel aqui. Use "Cadastrar imóvel".'}</td></tr>`;
  }
  document.querySelectorAll("#filtro-lista button").forEach(b => b.onclick = () => { filtroLista = b.dataset.f; desenharLista(); });

  // Um toque muda a situação: vendido/alugado sai da vitrine e vira prova social.
  $("#tabela").addEventListener("change", e => {
    const s = e.target.closest("select.situacao"); if (!s) return;
    mudarSituacao(s.dataset.id, s.value);
  });
  function mudarSituacao(id, status) {
    const im = imoveis.find(i => i.id === id); if (!im) return;
    im.status = status;
    im.fechadoEm = NK.ativo(im) ? "" : new Date().toISOString().slice(0, 10);
    im.postado = false;
    salvar(); desenharLista();
    if (NK.ativo(im)) avisar("Voltou para a vitrine do site.");
    else postAutomatico(im.id, "Carimbado como " + NK.STATUS[im.status].toLowerCase() + ". Saiu da vitrine e o robô já montou o post de prova social.");
  }
  $("#tabela").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const im = imoveis.find(i => i.id === b.dataset.id);
    if (b.dataset.acao === "editar") { editando = im; preencherForm(im); irPara("form"); }
    if (b.dataset.acao === "post") { irPara("post"); $("#post-imovel").value = im.id; desenharPost(); }
    if (b.dataset.acao === "apagar" && confirm("Apagar \"" + im.titulo + "\" do site?")) {
      imoveis = imoveis.filter(i => i !== im); salvar(); desenharLista(); avisar("Imóvel apagado.");
    }
  });

  // ---------- Contatos (leads) ----------
  const ETAPAS = { novo: "Novo", atendendo: "Em atendimento", visita: "Visita marcada", fechou: "Fechou negócio", perdido: "Não fechou" };
  function desenharLeads() {
    const leads = NK.lerLista("leads");
    const conta = e => leads.filter(l => l.etapa === e).length;
    $("#numeros-leads").innerHTML = `
      <div><b>${leads.length}</b><span>contatos no total</span></div>
      <div><b>${conta("novo")}</b><span>novos, sem resposta</span></div>
      <div><b>${conta("atendendo") + conta("visita")}</b><span>em andamento</span></div>
      <div class="destaque-fechados"><b>${conta("fechou")}</b><span>viraram negócio</span></div>
      <div><b>${leads.filter(l => Date.now() - new Date(l.quando) < 7 * 864e5).length}</b><span>nos últimos 7 dias</span></div>`;
    $("#tabela-leads").innerHTML = leads.length ? leads.map(l => `
      <tr>
        <td>${new Date(l.quando).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
        <td><b>${NK.esc(l.titulo)}</b>${l.imovel ? `<br><small style="color:var(--suave)">${NK.esc(l.imovel.toUpperCase())}</small>` : ""}</td>
        <td>${NK.esc(l.origem)}</td>
        <td><select class="situacao etapa-${l.etapa}" data-lead="${l.id}">${Object.entries(ETAPAS).map(([v, t]) => `<option value="${v}" ${l.etapa === v ? "selected" : ""}>${t}</option>`).join("")}</select></td>
        <td><div class="acoes"><button data-apagar-lead="${l.id}" class="perigo">Apagar</button></div></td>
      </tr>`).join("") : `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--suave)">Nenhum contato ainda. Abra o site, entre num imóvel e clique em "Tenho interesse" para ver como chega aqui.</td></tr>`;
  }
  $("#tabela-leads").addEventListener("change", e => {
    const s = e.target.closest("select[data-lead]"); if (!s) return;
    const leads = NK.lerLista("leads"), l = leads.find(x => x.id === s.dataset.lead); if (!l) return;
    l.etapa = s.value; NK.gravarLista("leads", leads); desenharLeads(); avisar("Etapa atualizada.");
  });
  $("#tabela-leads").addEventListener("click", e => {
    const b = e.target.closest("[data-apagar-lead]"); if (!b) return;
    NK.gravarLista("leads", NK.lerLista("leads").filter(l => l.id !== b.dataset.apagarLead)); desenharLeads();
  });

  // ---------- Formulário ----------
  const form = $("#form");
  form.tipo.innerHTML = Object.entries(NK.TIPOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  const num = t => Number(String(t || "").replace(/\D/g, "")) || 0;
  form.preco.addEventListener("input", () => { const n = num(form.preco.value); form.preco.value = n ? n.toLocaleString("pt-BR") : ""; });

  // Mapa do formulário: um toque marca o ponto do imóvel
  let mapaForm = null, pinoForm = null;
  function prepararMapaForm(im) {
    if (!window.L) { document.querySelector(".campo-mapa").hidden = true; return; }
    if (!mapaForm) {
      mapaForm = L.map("mapa-form").setView(C.mapaCentro, 14);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(mapaForm);
      mapaForm.on("click", e => marcar(e.latlng.lat, e.latlng.lng));
    }
    setTimeout(() => mapaForm.invalidateSize(), 50);
    if (pinoForm) { pinoForm.remove(); pinoForm = null; }
    if (im && im.lat && im.lng) { marcar(im.lat, im.lng); mapaForm.setView([im.lat, im.lng], 16); }
    else mapaForm.setView(C.mapaCentro, 14);
  }
  function marcar(lat, lng) {
    form.lat.value = Number(lat).toFixed(6); form.lng.value = Number(lng).toFixed(6);
    if (pinoForm) pinoForm.setLatLng([lat, lng]);
    else {
      pinoForm = L.marker([lat, lng], { draggable: true }).addTo(mapaForm);
      pinoForm.on("dragend", () => { const p = pinoForm.getLatLng(); marcar(p.lat, p.lng); $("#mapa-status").textContent = "📍 Ponto ajustado à mão."; });
    }
  }

  // Endereço -> ponto no mapa (OpenStreetMap / Nominatim, sem custo)
  const cidade = (C.cidade || "Coromandel-MG").split("-")[0].trim();
  let ultimaBusca = "", esperaBusca = null;
  async function buscarEndereco(q) {
    const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&accept-language=pt-BR&q=" + encodeURIComponent(q);
    const r = await fetch(url); return r.ok ? r.json() : [];
  }
  async function acharEndereco() {
    const rua = form.rua.value.trim(), num = form.numero.value.trim(), bairro = form.bairro.value.trim();
    if (!rua || !window.L) return;
    const chave = [rua, num, bairro].join("|"); if (chave === ultimaBusca) return; ultimaBusca = chave;
    const st = $("#mapa-status"); st.textContent = "Procurando o endereço no mapa...";
    try {
      // 1) rua + número   2) só a rua   3) rua + bairro
      let res = await buscarEndereco(`${num ? num + " " : ""}${rua}, ${cidade}, Minas Gerais`), exato = !!num;
      if (!res.length && num) { res = await buscarEndereco(`${rua}, ${cidade}, Minas Gerais`); exato = false; }
      if (!res.length && bairro) { res = await buscarEndereco(`${rua}, ${bairro}, ${cidade}, Minas Gerais`); exato = false; }
      if (!res.length) { st.textContent = "⚠️ Não achei essa rua no mapa. Confira o nome ou toque no mapa para marcar."; return; }
      const lat = Number(res[0].lat), lng = Number(res[0].lon);
      marcar(lat, lng); mapaForm.setView([lat, lng], 17);
      const tipo = res[0].addresstype || res[0].type;
      st.textContent = exato && (tipo === "house" || tipo === "building" || res[0].class === "building")
        ? "✅ Endereço encontrado. Pino no número exato."
        : "✅ Rua encontrada. O número não está no mapa: o pino ficou na rua. Arraste até a casa, se quiser o ponto exato.";
    } catch (e) { st.textContent = "⚠️ Sem conexão para buscar o endereço. Toque no mapa para marcar."; }
  }
  ["rua", "numero", "bairro"].forEach(n => form[n].addEventListener("input", () => { clearTimeout(esperaBusca); esperaBusca = setTimeout(acharEndereco, 1200); }));
  $("#achar-endereco").onclick = () => { ultimaBusca = ""; acharEndereco(); };

  function limparForm() {
    form.reset(); fotosForm = []; desenharFotos();
    form.lat.value = ""; form.lng.value = ""; prepararMapaForm(null);
    ultimaBusca = ""; $("#lista-ruas").innerHTML = [...new Set(imoveis.map(i => i.rua).filter(Boolean))].map(r => `<option value="${NK.esc(r)}">`).join("");
    $("#form-titulo").textContent = "Cadastrar imóvel";
    $("#lista-bairros").innerHTML = [...new Set(imoveis.map(i => i.bairro))].map(b => `<option value="${NK.esc(b)}">`).join("");
    if (window.NKG) NKG.preencherDono(null);
    $("#dica-preco").textContent = "";
  }
  function preencherForm(i) {
    limparForm();
    $("#form-titulo").textContent = "Editar imóvel";
    ["titulo", "finalidade", "tipo", "bairro", "rua", "numero", "video", "area", "quartos", "banheiros", "vagas", "descricao"].forEach(k => form[k].value = i[k] ?? "");
    ultimaBusca = [i.rua || "", i.numero || "", i.bairro || ""].join("|");
    form.preco.value = Number(i.preco) ? Number(i.preco).toLocaleString("pt-BR") : "";
    form.destaque.checked = !!i.destaque;
    form.status.value = i.status || "disponivel";
    prepararMapaForm(i);
    fotosForm = [...(i.fotos || [])]; desenharFotos();
    if (window.NKG) NKG.preencherDono(i.id);
  }
  function desenharFotos() {
    $("#fotos-lista").innerHTML = fotosForm.map((f, n) => `<div><img src="${f}" alt=""><button type="button" data-n="${n}" aria-label="Tirar foto">×</button></div>`).join("");
  }
  $("#fotos-lista").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { fotosForm.splice(Number(b.dataset.n), 1); desenharFotos(); } });

  // Reduz a foto para 1080 px de largura, para caber no navegador
  function reduzir(arquivo) {
    return new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const esc = Math.min(1, 1080 / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL("image/jpeg", 0.78));
      };
      img.src = URL.createObjectURL(arquivo);
    });
  }
  $("#fotos").addEventListener("change", async e => {
    for (const f of e.target.files) fotosForm.push(await reduzir(f));
    e.target.value = ""; desenharFotos();
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    const dados = {
      titulo: form.titulo.value.trim(), finalidade: form.finalidade.value, tipo: form.tipo.value,
      preco: num(form.preco.value), bairro: form.bairro.value.trim(), area: Number(form.area.value || 0),
      quartos: Number(form.quartos.value || 0), banheiros: Number(form.banheiros.value || 0), vagas: Number(form.vagas.value || 0),
      descricao: form.descricao.value.trim(), destaque: form.destaque.checked, fotos: fotosForm,
      status: form.status.value, rua: form.rua.value.trim(), numero: form.numero.value.trim(), video: form.video.value.trim(),
      lat: form.lat.value ? Number(form.lat.value) : null, lng: form.lng.value ? Number(form.lng.value) : null
    };
    const antes = editando ? editando.status || "disponivel" : "disponivel";
    dados.fechadoEm = dados.status === "disponivel" ? "" : (antes === dados.status && editando ? editando.fechadoEm : new Date().toISOString().slice(0, 10));
    if (editando) Object.assign(editando, dados, { exemplo: false });
    else {
      const proximo = imoveis.reduce((m, i) => Math.max(m, Number(String(i.id).replace(/\D/g, "")) || 0), 0) + 1;
      imoveis.unshift(Object.assign({ id: "nk" + proximo, postado: false }, dados));
    }
    // Baixou o preço? O site mostra o selo e o preço antigo riscado.
    if (editando && dados.preco < Number(editando.preco)) dados.precoAntigo = editando.preco;
    else if (editando && dados.preco > Number(editando.precoAntigo || 0)) dados.precoAntigo = null;
    if (!editando) dados.criadoEm = new Date().toISOString().slice(0, 10);
    const novo = !editando, mudouSituacao = editando && antes !== dados.status;
    if (novo) imoveis[0].postado = false;
    if (mudouSituacao) editando.postado = false;
    if (!salvar()) return;
    const id = novo ? imoveis[0].id : editando.id;
    editando = null;
    if (window.NKG) NKG.salvarDono(id);
    // Robô: imóvel novo ou que mudou de situação já sai com o post pronto
    if (novo || mudouSituacao) postAutomatico(id, novo ? "Imóvel no site e no mapa." : "Situação atualizada.");
    else { avisar("Imóvel atualizado."); irPara("lista"); }
  });
  $("#cancelar").onclick = () => { editando = null; irPara("lista"); };

  // ---------- Robô de postagem ----------
  const tela = $("#arte"), ctx = tela.getContext("2d");

  function prepararPost() {
    const sel = $("#post-imovel"), atual = sel.value;
    const fila = [...imoveis].sort((a, b) => (a.postado ? 1 : 0) - (b.postado ? 1 : 0));
    sel.innerHTML = fila.map(i => `<option value="${i.id}">${i.postado ? "✓ " : ""}${NK.ativo(i) ? "" : "[" + NK.STATUS[i.status].toUpperCase() + "] "}${NK.esc(i.titulo)} — ${NK.preco(i)}</option>`).join("");
    if (atual && imoveis.some(i => i.id === atual)) sel.value = atual;
    desenharPost();
  }
  $("#post-imovel").onchange = () => { ganchoN = 0; desenharPost(); };

  function carregarImagem(src) {
    return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = src; });
  }
  function svgParaSrc(svg) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); }

  function cobrir(img, x, y, w, h) {
    const r = Math.max(w / img.width, h / img.height);
    const iw = img.width * r, ih = img.height * r;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  function pilula(x, y, w, h, r, cor) {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  }
  function quebrar(texto, largura) {
    const palavras = texto.split(" "), linhas = []; let l = "";
    palavras.forEach(p => { const t = l ? l + " " + p : p; if (ctx.measureText(t).width > largura && l) { linhas.push(l); l = p; } else l = t; });
    if (l) linhas.push(l);
    return linhas;
  }

  async function desenharPost() {
    const im = imoveis.find(i => i.id === $("#post-imovel").value);
    if (!im) { ctx.clearRect(0, 0, 1080, 1350); $("#legenda").value = ""; return; }
    await document.fonts.load("800 80px Poppins").catch(() => {});
    await document.fonts.load("600 40px Poppins").catch(() => {});
    const W = 1080, H = 1350, fotoH = 860;

    ctx.fillStyle = "#1B2468"; ctx.fillRect(0, 0, W, H);
    // Foto
    try {
      const src = im.fotos && im.fotos.length ? im.fotos[0] : svgParaSrc(NK.cena(im).replace("<svg ", '<svg width="1600" height="1200" '));
      cobrir(await carregarImagem(src), 0, 0, W, fotoH);
    } catch (e) {}
    const g = ctx.createLinearGradient(0, fotoH - 260, 0, fotoH);
    g.addColorStop(0, "rgba(27,36,104,0)"); g.addColorStop(1, "rgba(27,36,104,1)");
    ctx.fillStyle = g; ctx.fillRect(0, fotoH - 260, W, 262);

    // Logo
    pilula(48, 48, 330, 164, 24, "#fff");
    try { cobrir(await carregarImagem(svgParaSrc(NK.logo(70).replace('height="70"', 'width="636" height="299"'))), 64, 60, 298, 140); } catch (e) {}

    // Selo venda/aluguel
    ctx.font = "800 34px Poppins, Arial";
    const selo = im.finalidade === "aluguel" ? "PARA ALUGAR" : "À VENDA";
    const sw = ctx.measureText(selo).width + 64;
    if (NK.ativo(im)) pilula(W - 48 - sw, 62, sw, 76, 38, im.finalidade === "aluguel" ? "#F7941D" : "#2B3A9A");
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; if (NK.ativo(im)) ctx.fillText(selo, W - 48 - sw / 2, 113);
    if (im.exemplo) {
      ctx.font = "700 24px Poppins, Arial"; pilula(W - 230, 156, 182, 46, 23, "rgba(0,0,0,.55)");
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText("EXEMPLO", W - 139, 188);
    }
    ctx.textAlign = "left";

    // Carimbo de negócio fechado (prova social)
    if (!NK.ativo(im)) {
      ctx.fillStyle = "rgba(27,36,104,.35)"; ctx.fillRect(0, 0, W, fotoH);
      const txt = NK.carimbo(im), cor = { vendido: "#D32F2F", alugado: "#F7941D", fechado: "#1F8A4C" }[im.status];
      ctx.save(); ctx.translate(W / 2, fotoH / 2 + 30); ctx.rotate(-0.2);
      ctx.font = `900 ${txt.length > 8 ? 92 : 150}px Poppins, Arial`;
      const tw = ctx.measureText(txt).width + 100, th = txt.length > 8 ? 150 : 210;
      ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath(); ctx.roundRect(-tw / 2, -th / 2, tw, th, 24); ctx.fill();
      ctx.strokeStyle = cor; ctx.lineWidth = 12; ctx.beginPath(); ctx.roundRect(-tw / 2 + 14, -th / 2 + 14, tw - 28, th - 28, 16); ctx.stroke();
      ctx.fillStyle = cor; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, 0, 8);
      ctx.restore(); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    }

    // Preço
    let y = fotoH + 10;
    ctx.fillStyle = "#F7941D"; ctx.font = "800 96px Poppins, Arial";
    ctx.fillText(NK.ativo(im) ? NK.preco(im) : "Mais um sonho realizado!", 60, y + 40, W - 120);
    // Título
    ctx.fillStyle = "#fff"; ctx.font = "600 46px Poppins, Arial";
    quebrar(im.titulo, W - 120).slice(0, 2).forEach((l, n) => ctx.fillText(l, 60, y + 120 + n * 58));
    // Medidas
    const partes = [];
    if (im.quartos) partes.push(im.quartos + (im.quartos > 1 ? " quartos" : " quarto"));
    if (im.banheiros) partes.push(im.banheiros + (im.banheiros > 1 ? " banheiros" : " banheiro"));
    if (im.vagas) partes.push(im.vagas + (im.vagas > 1 ? " vagas" : " vaga"));
    if (im.area) partes.push(NK.area(im.area));
    ctx.fillStyle = "rgba(255,255,255,.78)"; ctx.font = "500 34px Poppins, Arial";
    ctx.fillText([partes.join("  •  "), im.bairro].filter(Boolean).join("   |   "), 60, y + 250);

    // Rodapé
    pilula(48, H - 150, W - 96, 104, 52, "#1FAF54");
    ctx.fillStyle = "#fff"; ctx.font = "700 40px Poppins, Arial"; ctx.textAlign = "center";
    ctx.fillText("Chame no WhatsApp  " + C.whatsappTexto, W / 2, H - 84);
    ctx.textAlign = "left";

    $("#legenda").value = legenda(im);
  }

  // ---------- Legenda ----------
  const GANCHOS = {
    venda: [
      "Procurando {tipo} {local}? Olha essa oportunidade 👇",
      "Sair do aluguel pode estar mais perto do que você imagina 🔑",
      "{tipo_cap} {local} por {preco}. Vale cada centavo 👀",
      "Esse aqui não vai durar muito no mercado ⏳"
    ],
    aluguel: [
      "Precisando de um lugar para morar {local}? Esse está liberado 🔑",
      "{tipo_cap} para alugar por {preco}. Pronto para você entrar 📦",
      "Mudança à vista? Dá uma olhada nesse 👇",
      "Aluguel justo e lugar bom: existe sim 😉"
    ]
  };
  const NOMES = { casa: "casa", apartamento: "apartamento", terreno: "lote", rural: "chácara", comercial: "ponto comercial" };

  const GANCHOS_FECHADO = [
    "{carimbo}! 🎉 Mais uma família com a chave na mão.",
    "Esse já tem dono 🔑 {carimbo} pela Nova Kasa.",
    "Negócio fechado é assim: rápido, seguro e sem dor de cabeça ✅",
    "Obrigado pela confiança! 🧡 {carimbo} {local}."
  ];
  function legendaFechado(im) {
    const tipo = NOMES[im.tipo] || "imóvel";
    const local = im.bairro ? (/^zona/i.test(im.bairro) ? "na " : "no ") + im.bairro : "";
    const gancho = GANCHOS_FECHADO[ganchoN % GANCHOS_FECHADO.length]
      .replace("{carimbo}", NK.STATUS[im.status]).replace("{local}", local).replace(/\s+/g, " ");
    return [
      gancho, "",
      tipo[0].toUpperCase() + tipo.slice(1) + " " + local + " " + (im.status === "alugado" ? "alugado" : "negociado") + " pela Nova Kasa Imobiliária.",
      "Quer ser o próximo? Conte o que você procura que a gente encontra com você.", "",
      "📲 WhatsApp " + C.whatsappTexto, "",
      "#negociofechado #" + (im.status === "alugado" ? "alugado" : "vendido") + " #sonhorealizado #casapropria #imobiliaria" +
      (C.cidade ? " #" + C.cidade.split(/[-–]/)[0].normalize("NFD").replace(/[̀-ͯ\s]/g, "").toLowerCase() : "") + " #novakasaimobiliaria"
    ].join("\n");
  }

  function legenda(im) {
    if (!NK.ativo(im)) return legendaFechado(im);
    const lista = GANCHOS[im.finalidade] || GANCHOS.venda;
    const tipo = NOMES[im.tipo] || "imóvel";
    const local = im.bairro ? (/^zona/i.test(im.bairro) ? "na " : "no ") + im.bairro : "";
    const gancho = lista[ganchoN % lista.length]
      .replace("{tipo_cap}", tipo[0].toUpperCase() + tipo.slice(1))
      .replace("{tipo}", tipo).replace("{local}", local).replace("{preco}", NK.preco(im)).replace(/\s+/g, " ");
    const itens = [];
    if (im.quartos) itens.push("🛏 " + im.quartos + (im.quartos > 1 ? " quartos" : " quarto"));
    if (im.banheiros) itens.push("🚿 " + im.banheiros + (im.banheiros > 1 ? " banheiros" : " banheiro"));
    if (im.vagas) itens.push("🚗 " + im.vagas + (im.vagas > 1 ? " vagas" : " vaga"));
    if (im.area) itens.push("📐 " + NK.area(im.area));
    itens.push("📍 " + im.bairro);
    itens.push("💰 " + NK.preco(im));
    const cidadeTag = C.cidade ? " #" + C.cidade.split(/[-–]/)[0].normalize("NFD").replace(/[̀-ͯ\s]/g, "").toLowerCase() : "";
    const tags = {
      venda: "#imoveis #imovelavenda #casapropria #imobiliaria #corretordeimoveis",
      aluguel: "#aluguel #casaparaalugar #imoveisparaalugar #imobiliaria #mudanca"
    }[im.finalidade] + " #" + (tipo.replace(/\s/g, "")) + cidadeTag + " #novakasaimobiliaria";
    return [
      gancho, "",
      im.titulo + ".", im.descricao, "",
      itens.join("\n"), "",
      "📲 Chama no WhatsApp " + C.whatsappTexto + " e fale com a gente. Código " + im.id.toUpperCase() + ".",
      "Comente EU QUERO que a gente te chama! 👇", "",
      tags
    ].join("\n");
  }

  // Abre o robô com o post do imóvel já pronto
  async function postAutomatico(id, msg) {
    irPara("post"); ganchoN = 0;
    $("#post-imovel").value = id; await desenharPost();
    const im = imoveis.find(i => i.id === id);
    const aviso = $("#aviso-robo"); aviso.hidden = false;
    const clientes = im && NK.ativo(im) && window.NKG ? NKG.clientesDoImovel(id) : [];
    const meta = metaConf();
    let texto = "🤖 " + msg + (meta && meta.auto && ghConf() ? " Postando sozinho no Instagram e no Facebook…" : " O robô já montou o post: confira e toque em \"Publicar no Instagram\".");
    aviso.innerHTML = NK.esc(texto) + (clientes.length ? ` <button class="botao botao-whats" id="ver-combina" style="margin-left:8px">🎯 ${clientes.length} cliente(s) combinam: avisar</button>` : "");
    if (clientes.length) $("#ver-combina").onclick = () => NKG.mostrarCombinaImovel(id);
    avisar(msg + (clientes.length ? " " + clientes.length + " cliente(s) combinam." : ""));
    if (meta && meta.auto && ghConf() && im) {
      try { await postarNasRedes(im); aviso.firstChild.textContent = "🤖 " + msg + " ✔ Postado no Instagram" + (meta.fb ? " e no Facebook" : "") + ". "; }
      catch (e) { aviso.firstChild.textContent = "🤖 " + msg + " ⚠️ Não postou sozinho (" + e.message + "). Toque em \"Publicar no Instagram\". "; }
    }
  }

  // ---------- Redes (Meta: Instagram e Facebook) ----------
  const META_CHAVE = "novakasa_meta", GRAPH = "https://graph.facebook.com/v21.0/";
  function metaConf() { try { return JSON.parse(localStorage.getItem(META_CHAVE) || "null"); } catch (e) { return null; } }
  function metaStatus(t, tipo) { const p = $("#meta-status"); p.textContent = t; p.className = "sub " + (tipo || ""); }
  async function graph(caminho, params, metodo) {
    const conf = metaConf();
    const corpo = new URLSearchParams(Object.assign({ access_token: conf.chave }, params));
    const r = await fetch(GRAPH + caminho + (metodo === "GET" ? "?" + corpo : ""), metodo === "GET" ? {} : { method: "POST", body: corpo });
    const j = await r.json();
    if (j.error) { const e = new Error(j.error.error_user_msg || j.error.message); e.code = j.error.code; throw e; }
    return j;
  }
  async function postarNasRedes(im) {
    const meta = metaConf(), gh = ghConf();
    if (!meta) throw new Error("redes não ligadas");
    if (!gh) throw new Error("o site precisa estar ligado ao GitHub para guardar a arte");
    const arte = tela.toDataURL("image/jpeg", 0.9).split(",")[1];
    const nome = "posts/" + im.id + "-" + Date.now().toString(36) + ".jpg";
    await ghGravar(gh, nome, arte, "Arte do post " + im.id);
    const url = "https://raw.githubusercontent.com/" + gh.dono + "/" + gh.repo + "/" + (gh.ramo || "main") + "/" + nome;
    const texto = $("#legenda").value;
    if (meta.ig) {
      const criado = await graph(meta.ig + "/media", { image_url: url, caption: texto });
      for (let n = 0; ; n++) {
        try { await graph(meta.ig + "/media_publish", { creation_id: criado.id }); break; }
        catch (e) { if (n >= 5) throw e; await new Promise(r => setTimeout(r, 3000)); }
      }
    }
    if (meta.fb) await graph(meta.fb + "/photos", { url, message: texto });
    im.postado = true; im.postadoEm = new Date().toISOString().slice(0, 10); salvar();
  }
  (function prepararMeta() {
    const c = metaConf();
    if (c) { $("#meta-ig").value = c.ig || ""; $("#meta-fb").value = c.fb || ""; $("#meta-chave").value = "••••••••"; $("#meta-auto").checked = !!c.auto; metaStatus("✔ Redes ligadas" + (c.nome ? ": " + c.nome : "") + ".", "ok"); }
    $("#meta-auto").onchange = () => { const k = metaConf(); if (k) { k.auto = $("#meta-auto").checked; localStorage.setItem(META_CHAVE, JSON.stringify(k)); } };
    $("#meta-ligar").onclick = async () => {
      const antigo = metaConf();
      let chave = $("#meta-chave").value.trim(); if (chave === "••••••••" && antigo) chave = antigo.chave;
      const conf = { ig: $("#meta-ig").value.trim(), fb: $("#meta-fb").value.trim(), chave, auto: $("#meta-auto").checked };
      if (!(conf.ig || conf.fb) || !conf.chave) { metaStatus("Preencha o ID do Instagram (ou da página) e a chave.", "erro"); return; }
      metaStatus("Conferindo…");
      localStorage.setItem(META_CHAVE, JSON.stringify(conf));
      try {
        const info = conf.ig ? await graph(conf.ig, { fields: "username" }, "GET") : await graph(conf.fb, { fields: "name" }, "GET");
        conf.nome = info.username ? "@" + info.username : info.name; localStorage.setItem(META_CHAVE, JSON.stringify(conf));
        $("#meta-chave").value = "••••••••";
        metaStatus("✔ Redes ligadas: " + conf.nome + "." + (ghConf() ? "" : " Falta ligar o site (acima) para postar sozinho."), "ok");
      } catch (e) { localStorage.setItem(META_CHAVE, JSON.stringify(antigo)); if (!antigo) localStorage.removeItem(META_CHAVE); metaStatus("Não ligou: " + e.message, "erro"); }
    };
    $("#meta-desligar").onclick = () => { if (confirm("Tirar a chave da Meta deste aparelho?")) { localStorage.removeItem(META_CHAVE); $("#meta-chave").value = ""; metaStatus("Desligado neste aparelho."); } };
  })();

  // Publicar: com as redes ligadas, posta direto; senão, no celular abre o Instagram com a arte e no computador baixa a arte e copia a legenda.
  $("#publicar").onclick = async () => {
    const im = imoveis.find(i => i.id === $("#post-imovel").value); if (!im) return;
    if (metaConf() && ghConf()) {
      avisar("Postando nas redes…");
      try { await postarNasRedes(im); $("#aviso-robo").hidden = true; avisar("✔ Postado nas redes."); prepararPost(); return; }
      catch (e) { if (!confirm("Não postou sozinho (" + e.message + "). Quer publicar do jeito manual?")) return; }
    }
    const texto = $("#legenda").value;
    try { await navigator.clipboard.writeText(texto); } catch (e) {}
    const blob = await new Promise(r => tela.toBlob(r, "image/jpeg", 0.92));
    const arquivo = new File([blob], "novakasa-" + im.id + ".jpg", { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], text: texto }); } catch (e) { return; }
    } else {
      const a = document.createElement("a"); a.download = arquivo.name; a.href = URL.createObjectURL(blob); a.click();
      window.open("https://www.instagram.com/", "_blank", "noopener");
    }
    im.postado = true; salvar();
    $("#aviso-robo").hidden = true;
    avisar("Legenda copiada. Cole no Instagram e publique. Marcado como postado.");
  };

  $("#outra").onclick = () => { ganchoN++; const im = imoveis.find(i => i.id === $("#post-imovel").value); if (im) $("#legenda").value = legenda(im); };
  $("#copiar").onclick = async () => { await navigator.clipboard.writeText($("#legenda").value); avisar("Legenda copiada."); };
  $("#baixar").onclick = () => {
    const a = document.createElement("a");
    a.download = "post-novakasa-" + $("#post-imovel").value + ".png";
    a.href = tela.toDataURL("image/png"); a.click();
  };
  $("#marcar").onclick = () => {
    const im = imoveis.find(i => i.id === $("#post-imovel").value); if (!im) return;
    im.postado = true; salvar(); avisar("Marcado como postado."); proximoDaFila();
  };
  function proximoDaFila() {
    const prox = imoveis.find(i => !i.postado);
    if (!prox) { avisar("Todos os imóveis já foram postados. 🎉"); prepararPost(); return; }
    ganchoN = 0; prepararPost(); $("#post-imovel").value = prox.id; desenharPost();
  }
  $("#proximo").onclick = proximoDaFila;

  // ---------- Salvar e publicar ----------
  $("#exportar").onclick = () => {
    const a = document.createElement("a");
    a.download = "novakasa-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    const tudo = { versao: 2, imoveis, gestao: window.NKG ? NKG.exportar() : null };
    a.href = URL.createObjectURL(new Blob([JSON.stringify(tudo, null, 2)], { type: "application/json" }));
    a.click();
  };
  $("#importar").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const dados = JSON.parse(await f.text());
      const lista = Array.isArray(dados) ? dados : dados.imoveis; if (!Array.isArray(lista)) throw 0;
      imoveis = lista; salvar();
      if (dados.gestao && window.NKG) NKG.importar(dados.gestao);
      avisar("Backup carregado."); irPara("hoje");
    }
    catch (err) { alert("Esse arquivo não é um arquivo de imóveis do painel."); }
    e.target.value = "";
  };
  $("#zerar").onclick = () => { if (confirm("Apagar todos os imóveis deste navegador?")) { imoveis = []; salvar(); irPara("lista"); } };
  $("#exemplos").onclick = () => { if (confirm("Trocar tudo pelos imóveis de exemplo?")) { NK.voltarExemplos(); imoveis = NK.lerImoveis(); irPara("lista"); } };

  // ---------- Site no ar: o painel grava direto no GitHub ----------
  // Guarda usuário, repositório e chave só neste aparelho. A cada mudança, envia as fotos novas
  // e o arquivo imoveis-publicados.js; o GitHub Pages atualiza o site em até 1 minuto.
  const GH_CHAVE = "novakasa_github";
  function ghConf() { try { return JSON.parse(localStorage.getItem(GH_CHAVE) || "null"); } catch (e) { return null; } }
  function ghStatus(t, tipo) { const p = $("#gh-status"); p.textContent = t; p.className = "sub " + (tipo || ""); }
  async function ghApi(conf, caminho, opcoes) {
    const r = await fetch("https://api.github.com/repos/" + conf.dono + "/" + conf.repo + caminho, Object.assign({}, opcoes, {
      headers: { Authorization: "Bearer " + conf.chave, Accept: "application/vnd.github+json", "Content-Type": "application/json" }
    }));
    if (r.status === 404 && (!opcoes || !opcoes.method)) return null;
    if (!r.ok) throw new Error(r.status === 401 ? "chave recusada" : r.status === 403 ? "a chave não tem permissão de escrever" : r.status === 404 ? "site (repositório) não encontrado" : "GitHub respondeu " + r.status);
    return r.json();
  }
  function paraBase64(texto) {
    const bytes = new TextEncoder().encode(texto); let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // Um envio de cada vez: dois envios juntos no GitHub brigam entre si.
  let filaGh = Promise.resolve();
  function ghGravar(conf, arquivo, base64, mensagem) {
    const vez = filaGh.then(async () => {
      const atual = await ghApi(conf, "/contents/" + arquivo);
      return ghApi(conf, "/contents/" + arquivo, { method: "PUT", body: JSON.stringify({ message: mensagem, content: base64, sha: atual ? atual.sha : undefined }) });
    });
    filaGh = vez.catch(() => {});
    return vez;
  }

  let publicando = false, deNovo = false, timerPub = null;
  function agendarPublicacao() {
    if (!ghConf()) return;
    clearTimeout(timerPub); timerPub = setTimeout(publicarNoSite, 800);
  }
  async function publicarNoSite() {
    const conf = ghConf(); if (!conf) { ghStatus("Ligue o site primeiro (preencha os 3 campos).", "erro"); return; }
    if (publicando) { deNovo = true; return; }
    publicando = true; ghStatus("Publicando no site…");
    try {
      // 1) Fotos novas (as que ainda estão só no navegador) viram arquivos no site
      for (const im of imoveis) {
        for (let n = 0; n < (im.fotos || []).length; n++) {
          const f = im.fotos[n];
          if (!String(f).startsWith("data:image")) continue;
          const nome = "fotos/p-" + im.id + "-" + Date.now().toString(36) + n + ".jpg";
          await ghGravar(conf, nome, f.split(",")[1], "Foto do imóvel " + im.id);
          im.fotos[n] = nome;
        }
      }
      // 2) A lista de imóveis
      const em = Date.now();
      const js = "// Escrito pelo painel da Nova Kasa em " + new Date(em).toLocaleString("pt-BR") + ". Não edite à mão.\nwindow.NK_PUBLICADO = " + JSON.stringify({ em, imoveis }) + ";\n";
      await ghGravar(conf, "imoveis-publicados.js", paraBase64(js), "Imóveis atualizados pelo painel");
      NK.salvarImoveis(imoveis, em);
      ghStatus("✔ No ar! O site mostra a mudança em até 1 minuto (" + new Date().toLocaleTimeString("pt-BR").slice(0, 5) + ").", "ok");
      avisar("Publicado no site.");
    } catch (e) {
      ghStatus("Não publicou: " + e.message + ". O que você fez está guardado neste aparelho; tente \"Publicar agora\".", "erro");
    } finally {
      publicando = false;
      if (deNovo) { deNovo = false; publicarNoSite(); }
    }
  }
  (function prepararGithub() {
    const c = ghConf();
    if (c) { $("#gh-dono").value = c.dono; $("#gh-repo").value = c.repo; $("#gh-chave").value = "••••••••"; if (c.senha) $("#gh-senha").value = "••••••••"; ghStatus("✔ Site ligado: " + c.dono + "/" + c.repo + ". Cada mudança vai para o site sozinha.", "ok"); }
    $("#gh-ligar").onclick = async () => {
      const antigo = ghConf();
      let chave = $("#gh-chave").value.trim();
      if (chave === "••••••••" && antigo) chave = antigo.chave;
      let senha = $("#gh-senha").value; if (senha === "••••••••" && antigo) senha = antigo.senha;
      const conf = { dono: $("#gh-dono").value.trim(), repo: $("#gh-repo").value.trim(), chave, senha };
      if (!conf.dono || !conf.repo || !conf.chave) { ghStatus("Preencha usuário, nome do site e chave.", "erro"); return; }
      ghStatus("Conferindo…");
      try {
        const info = await ghApi(conf, "");
        if (!info) throw new Error("site (repositório) não encontrado");
        if (info.permissions && !info.permissions.push) throw new Error("a chave não tem permissão de escrever");
        conf.ramo = info.default_branch || "main";
        localStorage.setItem(GH_CHAVE, JSON.stringify(conf));
        $("#gh-chave").value = "••••••••"; if (conf.senha) $("#gh-senha").value = "••••••••";
        ghStatus("✔ Site ligado. Publicando os imóveis…", "ok");
        publicarNoSite();
        if (window.NKG) NKG.sincronizar();
      } catch (e) { ghStatus("Não ligou: " + e.message + ".", "erro"); }
    };
    $("#gh-publicar").onclick = publicarNoSite;
    $("#gh-desligar").onclick = () => { if (confirm("Tirar a chave deste aparelho? O site continua no ar.")) { localStorage.removeItem(GH_CHAVE); $("#gh-chave").value = ""; ghStatus("Desligado neste aparelho. O site continua no ar."); } };
  })();

  // ---------- Vídeo para os Reels ----------
  // O vídeo vai para o site (GitHub) e de lá o Instagram e o Facebook buscam pelo endereço público.
  let reelsArq = null;
  function reelsStatus(t, tipo) { const p = $("#reels-status"); p.textContent = t; p.className = "sub " + (tipo || ""); }
  function limparReels() {
    reelsArq = null; $("#reels-arquivo").value = "";
    const v = $("#reels-previa"); v.hidden = true; v.removeAttribute("src"); v.load();
    $("#reels-vazio").hidden = false; $("#reels-trocar").hidden = true; $("#reels-postar").disabled = true;
    $("#reels-info").textContent = "Nenhum vídeo escolhido.";
  }
  $("#reels-trocar").onclick = () => $("#reels-arquivo").click();
  $("#reels-arquivo").addEventListener("change", e => {
    const f = e.target.files[0]; if (!f) return;
    const mb = f.size / 1048576;
    if (mb > 95) { reelsStatus("Esse vídeo tem " + mb.toFixed(0) + " MB. O limite é 95 MB: grave mais curto ou exporte em qualidade menor.", "erro"); e.target.value = ""; return; }
    reelsArq = f;
    const v = $("#reels-previa"); v.src = URL.createObjectURL(f); v.hidden = false; $("#reels-vazio").hidden = true;
    $("#reels-trocar").hidden = false; $("#reels-postar").disabled = false; reelsStatus("");
    v.onloadedmetadata = () => {
      const seg = Math.round(v.duration), deitado = v.videoWidth > v.videoHeight;
      $("#reels-info").textContent = f.name + " · " + mb.toFixed(1) + " MB · " + Math.floor(seg / 60) + ":" + String(seg % 60).padStart(2, "0") + (deitado ? " · ⚠️ vídeo deitado: nos Reels fica melhor em pé" : "");
      if (seg < 3 || seg > 900) { reelsStatus("Os Reels aceitam vídeos de 3 segundos a 15 minutos.", "erro"); $("#reels-postar").disabled = true; }
    };
  });
  function arquivoBase64(f) {
    return new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => falha(new Error("não consegui ler o vídeo")); r.readAsDataURL(f); });
  }
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  async function esperarNoAr(url) {
    for (let n = 0; n < 40; n++) {
      try { const r = await fetch(url, { method: "HEAD", cache: "no-store" }); if (r.ok) return; } catch (e) {}
      await esperar(6000);
    }
    throw new Error("o vídeo demorou para aparecer no site");
  }
  async function reelsInstagram(meta, url, texto) {
    const criado = await graph(meta.ig + "/media", { media_type: "REELS", video_url: url, caption: texto, share_to_feed: "true" });
    for (let n = 0; n < 60; n++) {
      await esperar(5000);
      const st = await graph(criado.id, { fields: "status_code" }, "GET");
      if (st.status_code === "FINISHED") break;
      if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new Error("o Instagram recusou o vídeo (formato ou tamanho)");
      if (n === 59) throw new Error("o Instagram demorou demais para preparar o vídeo");
    }
    await graph(meta.ig + "/media_publish", { creation_id: criado.id });
  }
  async function reelsFacebook(meta, url, texto) {
    try {
      const ini = await graph(meta.fb + "/video_reels", { upload_phase: "start" });
      const r = await fetch("https://rupload.facebook.com/video-upload/v21.0/" + ini.video_id, { method: "POST", headers: { Authorization: "OAuth " + meta.chave, file_url: url } });
      if (!r.ok) throw new Error("envio recusado");
      await graph(meta.fb + "/video_reels", { upload_phase: "finish", video_id: ini.video_id, video_state: "PUBLISHED", description: texto });
    } catch (e) {
      // Plano B: vídeo comum na página (vídeo em pé o Facebook também mostra como Reel)
      await graph(meta.fb + "/videos", { file_url: url, description: texto });
    }
  }
  $("#reels-postar").onclick = async () => {
    const im = imoveis.find(i => i.id === $("#post-imovel").value);
    if (!im || !reelsArq) return;
    const texto = $("#legenda").value, meta = metaConf(), gh = ghConf(), botao = $("#reels-postar");
    if (!gh || !meta) {
      // Sem as redes ligadas: entrega o vídeo e a legenda para postar à mão
      try { await navigator.clipboard.writeText(texto); } catch (e) {}
      if (navigator.canShare && navigator.canShare({ files: [reelsArq] })) { try { await navigator.share({ files: [reelsArq], text: texto }); } catch (e) { return; } }
      else { window.open("https://www.instagram.com/", "_blank", "noopener"); }
      reelsStatus("Legenda copiada. Para postar sozinho, ligue o site e as redes em \"Salvar e publicar\".", "");
      return;
    }
    botao.disabled = true;
    try {
      const ext = (reelsArq.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
      const nome = "videos/" + im.id + "-" + Date.now().toString(36) + "." + ext;
      reelsStatus("1/3 · Enviando o vídeo para o site… (pode levar alguns minutos)");
      await ghGravar(gh, nome, await arquivoBase64(reelsArq), "Vídeo do imóvel " + im.id);
      const url = "https://" + gh.dono.toLowerCase() + ".github.io/" + gh.repo + "/" + nome;
      reelsStatus("2/3 · Esperando o vídeo aparecer no site…");
      await esperarNoAr(url);
      if ($("#reels-site").checked) { im.video = nome; salvar(); }
      const feitos = [], falhas = [];
      if (meta.ig) { reelsStatus("3/3 · Postando nos Reels do Instagram… (o Instagram prepara o vídeo, aguarde)"); try { await reelsInstagram(meta, url, texto); feitos.push("Instagram"); } catch (e) { falhas.push("Instagram: " + e.message); } }
      if (meta.fb) { reelsStatus("3/3 · Postando no Facebook…"); try { await reelsFacebook(meta, url, texto); feitos.push("Facebook"); } catch (e) { falhas.push("Facebook: " + e.message); } }
      if (!feitos.length) throw new Error(falhas.join(" · ") || "nenhuma rede ligada");
      im.postado = true; im.postadoEm = new Date().toISOString().slice(0, 10); salvar();
      reelsStatus("✔ Postado nos Reels do " + feitos.join(" e do ") + "." + (falhas.length ? " ⚠️ " + falhas.join(" · ") : ""), falhas.length ? "" : "ok");
      avisar("✔ Vídeo postado."); limparReels();
    } catch (e) {
      reelsStatus("Não postou: " + e.message + ".", "erro");
    } finally { botao.disabled = !reelsArq; }
  };

  // Ponte para o gestao.js
  window.NKP = {
    get imoveis() { return imoveis; },
    salvar, irPara, avisar, ghConf, ghApi, ghGravar, mudarSituacao,
    editar(id) { const im = imoveis.find(i => i.id === id); if (!im) return; editando = im; preencherForm(im); irPara("form"); }
  };
  desenharLista();
})();
