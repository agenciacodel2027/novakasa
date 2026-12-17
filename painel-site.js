// Aba "Site e equipe" do painel: equipe (cartões no site e acesso ao painel), contatos e textos do site.
// Publica dois arquivos no GitHub: site-publicado.js (o que o site mostra) e acesso.js (só a conferência
// embaralhada das senhas; a senha mesmo nunca sai deste aparelho).
(function () {
  const P = window.NKP, C = NK.config;
  const $ = s => document.querySelector(s);
  const esc = NK.esc;
  const RASCUNHO = "novakasa_site_rascunho";
  const VOLTAS = 600000;

  const CONTATOS = [
    ["whatsappTexto", "WhatsApp principal", "(34) 99960-5131"],
    ["whatsappFinanciamento", "Telefone do financiamento", "(34) 9178-8556"],
    ["email", "E-mail", "contato@..."],
    ["endereco", "Endereço", "Rua, número · bairro · cidade"],
    ["cidade", "Cidade", "Coromandel-MG"],
    ["creci", "CRECI da imobiliária", ""],
    ["instagram", "Instagram (sem @)", "novakasaimobiliaria"],
    ["threads", "Threads (sem @)", ""],
    ["facebook", "Link da página do Facebook", "https://www.facebook.com/..."],
    ["razaoSocial", "Razão social", ""],
    ["cnpj", "CNPJ", ""],
    ["frase", "Frase da imobiliária (rodapé)", ""],
    ["premio", "Selo de prêmio no topo (vazio = sem selo)", ""],
    ["postsInstagram", "Posts do Instagram mostrados no site (um link por linha)", "https://www.instagram.com/p/..."]
  ];
  const TEXTOS = {
    "abertura-titulo": ["Topo do site", "Frase principal"], "abertura-texto": ["Topo do site", "Texto abaixo da frase"],
    "abertura-botao1": ["Topo do site", "Botão 1"], "abertura-botao2": ["Topo do site", "Botão 2"],
    "selo1-titulo": ["Topo do site", "Selo 1 sobre a foto"], "selo1-sub": ["Topo do site", "Selo 1 (linha de baixo)"],
    "selo2-titulo": ["Topo do site", "Selo 2 sobre a foto"], "selo2-sub": ["Topo do site", "Selo 2 (linha de baixo)"],
    "assinatura-nome": ["Topo do site", "Nome na foto"], "assinatura-sub": ["Topo do site", "Linha abaixo do nome"],
    "mapa-titulo": ["Mapa", "Título do mapa"],
    "quem-pequeno": ["Quem somos", "Chamada pequena"], "quem-titulo": ["Quem somos", "Título"], "quem-texto": ["Quem somos", "Texto"],
    "quem-legenda": ["Quem somos", "Legenda da foto"],
    "premio1-titulo": ["Quem somos", "Prêmio 1"], "premio1-sub": ["Quem somos", "Prêmio 1 (linha de baixo)"],
    "premio2-titulo": ["Quem somos", "Prêmio 2"], "premio2-sub": ["Quem somos", "Prêmio 2 (linha de baixo)"],
    "equipe-titulo": ["Equipe", "Título"], "equipe-sub": ["Equipe", "Texto"],
    "sim-titulo": ["Financiamento", "Título"], "sim-texto": ["Financiamento", "Texto"],
    "servicos-titulo": ["Como a Nova Kasa ajuda", "Título"], "servicos-sub": ["Como a Nova Kasa ajuda", "Texto"],
    "serv1-titulo": ["Como a Nova Kasa ajuda", "Serviço 1"], "serv1-texto": ["Como a Nova Kasa ajuda", "Serviço 1 (texto)"],
    "serv2-titulo": ["Como a Nova Kasa ajuda", "Serviço 2"], "serv2-texto": ["Como a Nova Kasa ajuda", "Serviço 2 (texto)"],
    "serv3-titulo": ["Como a Nova Kasa ajuda", "Serviço 3"], "serv3-texto": ["Como a Nova Kasa ajuda", "Serviço 3 (texto)"],
    "redes-titulo": ["Redes", "Título"], "redes-sub": ["Redes", "Texto"],
    "anunciar-titulo": ["Anunciar imóvel", "Título"], "anunciar-texto": ["Anunciar imóvel", "Texto"], "anunciar-botao": ["Anunciar imóvel", "Botão"],
    "rodape-texto": ["Rodapé", "Texto do rodapé"]
  };

  // ---------- Estado: rascunho deste aparelho ou o que está publicado ----------
  const norm = t => String(t || "").trim().toLowerCase();
  const novoId = () => "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  function doPublicado() {
    const S = window.NK_SITE || {}, A = window.NK_ACESSO;
    const config = {};
    CONTATOS.forEach(([k]) => config[k] = k === "postsInstagram" ? (C.postsInstagram || []).map(c => "https://www.instagram.com/p/" + c + "/").join("\n") : (C[k] || ""));
    const equipe = (S.equipe || []).map(p => Object.assign({}, p, { noSite: true }));
    const acessos = !A ? [] : Array.isArray(A.pessoas) ? A.pessoas : A.prova ? [Object.assign({ id: "admin", login: "", nome: "Administrador", papel: "admin" }, A)] : [];
    for (const a of acessos) {
      let p = equipe.find(x => x.id === a.id);
      if (!p) { p = { id: a.id, nome: a.nome, noSite: false }; equipe.push(p); }
      Object.assign(p, { acesso: true, login: a.login || "", papel: a.papel || "equipe", sal: a.sal, voltas: a.voltas, prova: a.prova });
    }
    return { base: Number(S.em || 0), config, textos: Object.assign({}, S.textos || {}), equipe };
  }
  let st;
  try { st = JSON.parse(localStorage.getItem(RASCUNHO) || "null"); } catch (e) { st = null; }
  if (!st || Number(st.base || 0) < Number((window.NK_SITE || {}).em || 0)) st = doPublicado();
  let mexeu = !!localStorage.getItem(RASCUNHO);
  function guardar() {
    mexeu = true;
    const copia = JSON.parse(JSON.stringify(st));
    copia.equipe.forEach(p => delete p.senhaNova); // senha digitada nunca fica guardada
    try { localStorage.setItem(RASCUNHO, JSON.stringify(copia)); } catch (e) { status("Não coube no aparelho: use fotos menores.", "erro"); }
    status("Mudanças guardadas neste aparelho. Clique em \"Publicar no site\" para valer.");
  }
  function status(t, tipo) { const p = $("#st-status"); p.textContent = t; p.className = "sub " + (tipo || ""); }

  // ---------- Equipe ----------
  const fone = t => { const n = String(t || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""); if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`; if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`; return String(t || "").trim(); };
  const iniciais = n => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase() || "?";
  function desenharEquipe() {
    const box = $("#eq-lista");
    if (!st.equipe.length) { box.innerHTML = `<p class="sub">Ninguém cadastrado ainda. Clique em "Nova pessoa".</p>`; return; }
    box.innerHTML = st.equipe.map((p, i) => `
      <div class="eq-pessoa${p.acesso ? " com-acesso" : ""}" data-i="${i}">
        <div><div class="eq-foto" data-foto="${i}" title="Trocar foto">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : esc(iniciais(p.nome))}<small>foto</small></div>
          ${p.foto ? `<button type="button" class="eq-nota" data-semfoto="${i}" style="background:none;border:0;cursor:pointer;padding:0;margin-top:6px">tirar foto</button>` : ""}</div>
        <div>
          <div class="eq-campos">
            <label>Nome<input data-k="nome" value="${esc(p.nome || "")}" placeholder="Nome e sobrenome"></label>
            <label>Função<input data-k="cargo" value="${esc(p.cargo || "")}" placeholder="Corretora, vendedor…"></label>
            <label>Telefone<input data-k="telefone" data-fone value="${esc(p.telefone || "")}" inputmode="tel" placeholder="(34) 9 9999-9999"></label>
            <label>WhatsApp<input data-k="whatsapp" data-fone value="${esc(p.whatsapp || "")}" inputmode="tel" placeholder="(34) 9 9999-9999"></label>
            <label>CRECI (se tiver)<input data-k="creci" value="${esc(p.creci || "")}"></label>
          </div>
          <div class="eq-marcas">
            <label><input type="checkbox" data-k="noSite" ${p.noSite ? "checked" : ""}> Aparece no site</label>
            <label><input type="checkbox" data-k="acesso" ${p.acesso ? "checked" : ""}> Entra no painel</label>
          </div>
          <div class="eq-acesso eq-campos">
            <label>Usuário<input data-k="login" value="${esc(p.login || "")}" autocapitalize="none" autocomplete="off" placeholder="ex.: dayana"></label>
            <label>Pode<select data-k="papel"><option value="equipe"${p.papel !== "admin" ? " selected" : ""}>Equipe (usa o painel)</option><option value="admin"${p.papel === "admin" ? " selected" : ""}>Administrador (mexe em tudo)</option></select></label>
            <label>${p.prova ? "Trocar a senha" : "Senha"}<input data-k="senhaNova" type="password" autocomplete="new-password" placeholder="${p.prova ? "em branco = continua a mesma" : "8 letras ou mais"}" value="${esc(p.senhaNova || "")}"></label>
          </div>
          ${p.acesso && !p.prova && !p.senhaNova ? `<p class="eq-nota">⚠️ Falta criar a senha desta pessoa.</p>` : ""}
          ${!p.noSite && !p.acesso ? `<p class="eq-nota">⚠️ Marque "Aparece no site" ou "Entra no painel"; sem nenhum dos dois, esta pessoa não é publicada.</p>` : ""}
          <div class="eq-acoes">
            <button type="button" data-sobe="${i}" ${i ? "" : "disabled"}>↑ Subir</button>
            <button type="button" data-desce="${i}" ${i < st.equipe.length - 1 ? "" : "disabled"}>↓ Descer</button>
            <button type="button" class="apagar" data-apaga="${i}">Apagar</button>
          </div>
        </div>
      </div>`).join("");
  }
  $("#eq-lista").addEventListener("input", e => {
    const el = e.target, card = el.closest(".eq-pessoa"); if (!card || !el.dataset.k) return;
    const p = st.equipe[card.dataset.i];
    p[el.dataset.k] = el.type === "checkbox" ? el.checked : el.value;
    if (el.dataset.k === "acesso" && el.checked && !p.login && p.nome) p.login = norm(p.nome.split(" ")[0]).normalize("NFD").replace(/[^\w]/g, "");
    if (el.type === "checkbox" || el.tagName === "SELECT") desenharEquipe();
    guardar();
  });
  $("#eq-lista").addEventListener("change", e => {
    const el = e.target; if (el.dataset.fone === undefined) return;
    el.value = fone(el.value); st.equipe[el.closest(".eq-pessoa").dataset.i][el.dataset.k] = el.value; guardar();
  });
  $("#eq-lista").addEventListener("click", e => {
    const b = e.target.closest("[data-foto],[data-semfoto],[data-sobe],[data-desce],[data-apaga]"); if (!b) return;
    const d = b.dataset;
    if (d.foto !== undefined) return escolherFoto(Number(d.foto));
    if (d.semfoto !== undefined) delete st.equipe[d.semfoto].foto;
    if (d.sobe !== undefined) { const i = Number(d.sobe); [st.equipe[i - 1], st.equipe[i]] = [st.equipe[i], st.equipe[i - 1]]; }
    if (d.desce !== undefined) { const i = Number(d.desce); [st.equipe[i + 1], st.equipe[i]] = [st.equipe[i], st.equipe[i + 1]]; }
    if (d.apaga !== undefined) { const p = st.equipe[d.apaga]; if (!confirm("Apagar " + (p.nome || "esta pessoa") + "? Ela sai do site e perde o acesso ao painel quando você publicar.")) return; st.equipe.splice(Number(d.apaga), 1); }
    guardar(); desenharEquipe();
  });
  $("#eq-nova").onclick = () => {
    st.equipe.push({ id: novoId(), nome: "", cargo: "Corretor(a)", noSite: true, acesso: false, papel: "equipe" });
    guardar(); desenharEquipe();
    const ult = [...document.querySelectorAll(".eq-pessoa")].pop(); ult.scrollIntoView({ block: "center" }); ult.querySelector("input").focus();
  };
  function escolherFoto(i) {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => {
        const lado = 400, c = document.createElement("canvas"); c.width = c.height = lado;
        const m = Math.min(img.width, img.height);
        c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
        st.equipe[i].foto = c.toDataURL("image/jpeg", 0.85); URL.revokeObjectURL(url);
        guardar(); desenharEquipe();
      };
      img.src = url;
    };
    inp.click();
  }

  // ---------- Contatos ----------
  function desenharContatos() {
    $("#st-contatos").innerHTML = CONTATOS.map(([k, rot, ph]) => k === "postsInstagram"
      ? `<label style="grid-column:1/-1">${rot}<textarea data-c="${k}" rows="3" placeholder="${esc(ph)}" style="border:1px solid #DDE0E8;border-radius:8px;padding:10px 12px;font:inherit">${esc(st.config[k] || "")}</textarea></label>`
      : `<label>${rot}<input data-c="${k}" value="${esc(st.config[k] || "")}" placeholder="${esc(ph)}"></label>`).join("");
  }
  $("#st-contatos").addEventListener("input", e => { const k = e.target.dataset.c; if (k) { st.config[k] = e.target.value; guardar(); } });
  $("#st-contatos").addEventListener("change", e => { const k = e.target.dataset.c; if (k === "whatsappTexto" || k === "whatsappFinanciamento") { e.target.value = st.config[k] = fone(e.target.value); guardar(); } });

  // ---------- Textos: o original vem do próprio index.html ----------
  let originais = null;
  async function carregarOriginais() {
    if (originais) return originais;
    try {
      const html = await (await fetch("index.html?t=" + Date.now(), { cache: "no-store" })).text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      originais = {};
      doc.querySelectorAll("[data-txt]").forEach(el => {
        const k = el.dataset.txt;
        originais[k] = k === "abertura-titulo" ? el.innerHTML.replace(/<em>(.*?)<\/em>/g, "*$1*").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : el.textContent.replace(/\s+/g, " ").trim();
      });
    } catch (e) { originais = null; }
    return originais;
  }
  function original(k) {
    const cid = (st.config.cidade || "").replace("-", " - ");
    if (k === "abertura-texto" && st.config.cidade) return "Avaliação, venda e aluguel de imóveis em " + cid + ". Conte o que você procura e a gente encontra com você.";
    if (k === "rodape-texto" && st.config.frase) return "Avaliação, venda e aluguel de imóveis" + (cid ? " em " + cid : "") + ". " + st.config.frase;
    return originais[k] || "";
  }
  async function desenharTextos() {
    const box = $("#st-textos");
    if (!await carregarOriginais()) { box.innerHTML = `<p class="sub">Para mexer nos textos, abra o painel pelo endereço do site (novakasaimobiliaria.com.br/admin.html).</p>`; return; }
    let grupo = "", out = "";
    for (const k of Object.keys(originais)) {
      const [g, rot] = TEXTOS[k] || ["Outros", k];
      if (g !== grupo) { out += (grupo ? "</div>" : "") + `<h4 class="st-grupo">${esc(g)}</h4><div class="st-txt">`; grupo = g; }
      const v = st.textos[k] != null ? st.textos[k] : original(k), mudou = st.textos[k] != null;
      out += original(k).length > 70
        ? `<label>${esc(rot)}<textarea data-t="${k}" class="${mudou ? "mudou" : ""}">${esc(v)}</textarea></label>`
        : `<label>${esc(rot)}<input data-t="${k}" class="${mudou ? "mudou" : ""}" value="${esc(v)}"></label>`;
    }
    box.innerHTML = out + "</div>";
  }
  $("#st-textos").addEventListener("input", e => {
    const k = e.target.dataset.t; if (!k) return;
    const v = e.target.value.trim();
    if (!v || v === original(k)) delete st.textos[k]; else st.textos[k] = e.target.value;
    e.target.classList.toggle("mudou", st.textos[k] != null);
    guardar();
  });
  $("#st-textos").addEventListener("change", e => { const k = e.target.dataset.t; if (k && !e.target.value.trim()) e.target.value = original(k); });

  // ---------- Publicar ----------
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
  async function embaralhar(senha) {
    const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
    const k = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(sal), iterations: VOLTAS }, base, 256);
    return { sal, voltas: VOLTAS, prova: hex(await crypto.subtle.digest("SHA-256", k)) };
  }
  const base64 = t => { const b = new TextEncoder().encode(t); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const codigoPost = l => { const m = String(l).match(/\/(?:p|reel|tv)\/([\w-]+)/); return m ? m[1] : /^[\w-]{6,}$/.test(l.trim()) ? l.trim() : ""; };

  function conferir() {
    const erros = [], logins = new Set();
    st.equipe.forEach((p, i) => {
      const quem = p.nome || "Pessoa " + (i + 1);
      if (!p.nome || !p.nome.trim()) erros.push(quem + ": falta o nome.");
      if (p.noSite && !p.whatsapp && !p.telefone) erros.push(quem + ": para aparecer no site, coloque telefone ou WhatsApp.");
      if (p.acesso) {
        const l = norm(p.login);
        if (!l) erros.push(quem + ": falta o usuário para entrar no painel.");
        else if (logins.has(l)) erros.push(quem + ": o usuário \"" + l + "\" já é de outra pessoa.");
        logins.add(l);
        if (p.senhaNova && p.senhaNova.length < 8) erros.push(quem + ": a senha precisa de 8 letras ou mais.");
        if (!p.senhaNova && !p.prova) erros.push(quem + ": falta criar a senha.");
      }
    });
    const comAcesso = st.equipe.filter(p => p.acesso);
    if (comAcesso.length && !comAcesso.some(p => p.papel === "admin")) erros.push("Pelo menos uma pessoa que entra no painel precisa ser Administrador.");
    return erros;
  }
  async function publicar() {
    const conf = P.ghConf();
    if (!conf) { status("O site ainda não está ligado neste aparelho. Vá em \"Salvar e publicar\" › \"Site no ar\" e ligue uma vez.", "erro"); return; }
    const erros = conferir();
    if (erros.length) { status("Falta arrumar: " + erros.join(" "), "erro"); alert("Antes de publicar:\n\n• " + erros.join("\n• ")); return; }
    const comAcesso = st.equipe.filter(p => p.acesso);
    const tinha = window.NK_ACESSO && ((window.NK_ACESSO.pessoas || []).length || window.NK_ACESSO.prova);
    if (!comAcesso.length && tinha && !confirm("Ninguém vai ter senha: o painel fica ABERTO para qualquer pessoa com o link. Publicar mesmo assim?")) return;
    if (comAcesso.length && !tinha && !confirm("A partir de agora o painel pede usuário e senha. Anote os usuários e as senhas que você criou antes de continuar. Publicar?")) return;
    const eu = window.NK_QUEM;
    if (eu && eu.id && !comAcesso.some(p => p.id === eu.id && p.papel === "admin") && !confirm("Você está tirando o seu próprio acesso de administrador. Continuar?")) return;

    const botao = $("#st-publicar"); botao.disabled = true;
    try {
      status("Preparando as senhas…");
      for (const p of comAcesso) if (p.senhaNova) { Object.assign(p, await embaralhar(p.senhaNova)); delete p.senhaNova; }
      for (const p of st.equipe) if (p.foto && p.foto.startsWith("data:image")) {
        status("Enviando a foto de " + (p.nome || "…") + "…");
        const nome = "fotos/equipe-" + p.id + "-" + Date.now().toString(36) + ".jpg";
        await P.ghGravar(conf, nome, p.foto.split(",")[1], "Foto da equipe: " + p.nome);
        p.foto = nome;
      }
      status("Publicando…");
      const em = Date.now();
      const config = {};
      CONTATOS.forEach(([k]) => { if (k !== "postsInstagram") config[k] = String(st.config[k] || "").trim(); });
      config.postsInstagram = String(st.config.postsInstagram || "").split(/\s+/).map(codigoPost).filter(Boolean);
      const zap = config.whatsappTexto.replace(/\D/g, ""); if (zap.length >= 10) config.whatsapp = zap.length <= 11 ? "55" + zap : zap;
      const site = {
        em, config, textos: st.textos,
        equipe: st.equipe.filter(p => p.noSite).map(p => ({ id: p.id, nome: p.nome.trim(), cargo: p.cargo || "", telefone: p.telefone || "", whatsapp: p.whatsapp || "", creci: p.creci || "", foto: p.foto || "" }))
      };
      const acesso = comAcesso.length ? { pessoas: comAcesso.map(p => ({ id: p.id, login: norm(p.login), nome: p.nome.trim(), papel: p.papel === "admin" ? "admin" : "equipe", sal: p.sal, voltas: p.voltas, prova: p.prova })) } : null;
      const quando = new Date(em).toLocaleString("pt-BR");
      await P.ghGravar(conf, "site-publicado.js", base64("// Escrito pelo painel da Nova Kasa (aba \"Site e equipe\") em " + quando + ". Não edite à mão.\nwindow.NK_SITE = " + JSON.stringify(site) + ";\n"), "Site e equipe atualizados pelo painel");
      await P.ghGravar(conf, "acesso.js", base64("// Quem entra no painel (só a conferência embaralhada das senhas, nunca a senha). Escrito pelo painel em " + quando + ".\nwindow.NK_ACESSO = " + JSON.stringify(acesso) + ";\n"), "Acesso ao painel atualizado");
      window.NK_SITE = site; window.NK_ACESSO = acesso;
      st.base = em; guardar(); localStorage.removeItem(RASCUNHO); mexeu = false;
      st.equipe.forEach(p => { if (!p.acesso) { delete p.sal; delete p.voltas; delete p.prova; } });
      desenharEquipe();
      status("✔ No ar! O site mostra a mudança em até 1 minuto (" + new Date().toLocaleTimeString("pt-BR").slice(0, 5) + ").", "ok");
      P.avisar("Site e equipe publicados.");
    } catch (e) {
      status("Não publicou: " + e.message + ". O que você fez continua guardado neste aparelho; tente de novo.", "erro");
    } finally { botao.disabled = false; }
  }
  $("#st-publicar").onclick = publicar;
  $("#st-descartar").onclick = () => {
    if (!confirm("Voltar para o que está publicado no site? O que você mudou e não publicou se perde.")) return;
    localStorage.removeItem(RASCUNHO); mexeu = false; st = doPublicado(); desenhar();
    status("Voltou para o que está no site.");
  };

  function desenhar() { desenharEquipe(); desenharContatos(); desenharTextos(); if (mexeu) status("Há mudanças guardadas neste aparelho que ainda não foram publicadas."); }
  document.querySelector('.lado button[data-aba="site"]').addEventListener("click", desenhar);

  // Quem é da equipe (não administrador) não vê esta aba.
  function aplicarPapel() {
    const q = window.NK_QUEM, admin = !q || q.papel === "admin";
    document.querySelector('.lado button[data-aba="site"]').hidden = !admin;
    if (!admin && $("#aba-site").classList.contains("ativa")) P.irPara("hoje");
  }
  aplicarPapel(); addEventListener("nk-entrou", aplicarPapel);
})();
