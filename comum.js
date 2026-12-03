// Partes usadas pelo site, pelo robô e pelo painel.
(function () {
  const CHAVE = "novakasa_imoveis_v3";
  const C = window.NK_CONFIG;

  const NK = {
    config: C,

    // Ordem: o que o painel publicou no site (imoveis-publicados.js) > rascunho mais novo deste navegador > exemplos.
    lerImoveis() {
      const pub = window.NK_PUBLICADO;
      let salvo = null;
      try { salvo = localStorage.getItem(CHAVE); } catch (e) {}
      const em = Number(localStorage.getItem(CHAVE + "_em") || 0);
      if (pub && Array.isArray(pub.imoveis) && (!salvo || Number(pub.em) >= em)) return JSON.parse(JSON.stringify(pub.imoveis));
      if (salvo) { try { return JSON.parse(salvo); } catch (e) {} }
      return JSON.parse(JSON.stringify(window.NK_IMOVEIS_EXEMPLO));
    },
    salvarImoveis(lista, em) {
      localStorage.setItem(CHAVE, JSON.stringify(lista));
      localStorage.setItem(CHAVE + "_em", String(em || Date.now()));
    },
    voltarExemplos() { localStorage.removeItem(CHAVE); localStorage.removeItem(CHAVE + "_em"); },

    // Contatos (leads), visualizações e favoritos — guardados no navegador nesta amostra.
    lerLista(nome) { try { return JSON.parse(localStorage.getItem("novakasa_" + nome) || "[]"); } catch (e) { return []; } },
    gravarLista(nome, v) { localStorage.setItem("novakasa_" + nome, JSON.stringify(v)); },
    registrarLead(lead) {
      const l = NK.lerLista("leads");
      l.unshift(Object.assign({ id: Date.now().toString(36), quando: new Date().toISOString(), etapa: "novo" }, lead));
      NK.gravarLista("leads", l.slice(0, 300));
    },
    contarVisita(id) {
      let v = {}; try { v = JSON.parse(localStorage.getItem("novakasa_visitas") || "{}"); } catch (e) {}
      v[id] = (v[id] || 0) + 1; localStorage.setItem("novakasa_visitas", JSON.stringify(v));
    },
    // Posição do imóvel no mapa: a marcada no painel ou, sem ela, perto do centro do bairro.
    coords(im) {
      if (im.lat && im.lng) return [Number(im.lat), Number(im.lng)];
      const base = (C.bairrosMapa || {})[im.bairro] || C.mapaCentro || [-18.4733, -47.2003];
      let h = 0; for (const ch of String(im.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      return [base[0] + ((h % 100) - 50) / 12000, base[1] + (((h >> 8) % 100) - 50) / 12000];
    },
    visitas() { try { return JSON.parse(localStorage.getItem("novakasa_visitas") || "{}"); } catch (e) { return {}; } },

    TIPOS: { casa: "Casa", apartamento: "Apartamento", terreno: "Terreno / lote", rural: "Chácara / sítio", comercial: "Comercial" },

    preco(im) {
      if (!Number(im.preco)) return "Valor sob consulta";
      const v = Number(im.preco || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
      return im.finalidade === "aluguel" ? v + "/mês" : v;
    },
    area(m2) {
      m2 = Number(m2 || 0);
      if (m2 >= 10000) return (m2 / 10000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " ha";
      return m2.toLocaleString("pt-BR") + " m²";
    },
    selo(im) { return im.finalidade === "aluguel" ? "Aluguel" : "Venda"; },

    // Situação do imóvel: disponível fica na vitrine; o resto vira prova social.
    STATUS: { disponivel: "Disponível", vendido: "Vendido", alugado: "Alugado", fechado: "Negócio fechado" },
    ativo(im) { return !im.status || im.status === "disponivel"; },
    carimbo(im) { return { vendido: "VENDIDO", alugado: "ALUGADO", fechado: "NEGÓCIO FECHADO" }[im.status] || ""; },
    quando(data) {
      if (!data) return "";
      const d = new Date(data + "T12:00:00");
      return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    },

    linkWhats(texto) {
      return "https://wa.me/" + C.whatsapp + "?text=" + encodeURIComponent(texto);
    },
    textoInteresse(im) {
      return "Olá, Nova Kasa! Vi no site e tenho interesse no imóvel: " + im.titulo +
        " (" + NK.selo(im) + ", " + NK.preco(im) + ", " + im.bairro + "). Código " + im.id.toUpperCase() + ".";
    },

    esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    },

    // Ilustração no lugar da foto, enquanto não há foto real.
    cena(im) {
      const paletas = {
        casa: ["#FFE7C7", "#F7941D", "#2B3A9A"],
        apartamento: ["#DCE3FF", "#2B3A9A", "#F7941D"],
        terreno: ["#E3F3D8", "#5E9B3C", "#2B3A9A"],
        rural: ["#E8F1DA", "#3F7D3A", "#F7941D"],
        comercial: ["#F1E6FF", "#5B3FA0", "#F7941D"]
      };
      const [ceu, principal, detalhe] = paletas[im.tipo] || paletas.casa;
      const corpo = {
        casa: `<path d="M120 170 L200 105 L280 170 Z" fill="${principal}"/><rect x="135" y="168" width="130" height="82" fill="#fff"/><rect x="185" y="200" width="30" height="50" fill="${detalhe}"/><rect x="148" y="185" width="26" height="26" fill="${detalhe}" opacity=".35"/><rect x="226" y="185" width="26" height="26" fill="${detalhe}" opacity=".35"/>`,
        apartamento: `<rect x="140" y="70" width="120" height="180" fill="${principal}"/>${[0,1,2,3,4].map(r=>[0,1,2].map(c=>`<rect x="${155+c*35}" y="${85+r*32}" width="22" height="20" fill="#fff" opacity="${(r+c)%3?0.9:0.5}"/>`).join("")).join("")}<rect x="185" y="225" width="30" height="25" fill="${detalhe}"/>`,
        terreno: `<path d="M40 250 L360 250 L330 200 L70 200 Z" fill="${principal}" opacity=".55"/><g stroke="${detalhe}" stroke-width="3" stroke-dasharray="8 6" fill="none"><path d="M90 205 L310 205 L335 245 L65 245 Z"/></g><rect x="265" y="150" width="6" height="55" fill="#6b4b2a"/><rect x="235" y="140" width="66" height="30" fill="#fff" stroke="${detalhe}" stroke-width="2"/><text x="268" y="160" font-size="12" text-anchor="middle" fill="${detalhe}" font-family="sans-serif" font-weight="700">VENDE</text>`,
        rural: `<path d="M0 230 Q100 180 200 215 T400 205 L400 300 L0 300Z" fill="${principal}"/><path d="M150 190 L205 150 L260 190 Z" fill="${detalhe}"/><rect x="162" y="188" width="86" height="45" fill="#fff"/><circle cx="90" cy="175" r="26" fill="${principal}"/><rect x="87" y="190" width="6" height="35" fill="#6b4b2a"/><circle cx="320" cy="168" r="30" fill="${principal}"/><rect x="317" y="185" width="6" height="40" fill="#6b4b2a"/>`,
        comercial: `<rect x="110" y="115" width="180" height="135" fill="#fff"/><rect x="110" y="100" width="180" height="28" fill="${principal}"/>${[0,1,2,3,4,5].map(i=>`<rect x="${110+i*30}" y="128" width="30" height="16" fill="${i%2?detalhe:"#fff"}"/>`).join("")}<rect x="125" y="160" width="100" height="70" fill="${principal}" opacity=".25"/><rect x="240" y="170" width="35" height="80" fill="${principal}"/>`
      }[im.tipo] || "";
      return `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustração: ${NK.esc(NK.TIPOS[im.tipo] || "imóvel")}">
        <rect width="400" height="300" fill="${ceu}"/><circle cx="330" cy="70" r="30" fill="#fff" opacity=".7"/>
        <rect y="250" width="400" height="50" fill="${principal}" opacity=".18"/>${corpo}</svg>`;
    },

    imagem(im, classe) {
      if (im.fotos && im.fotos.length) return `<img class="${classe || ""}" src="${NK.esc(im.fotos[0])}" alt="${NK.esc(im.titulo)}" loading="lazy">`;
      return `<div class="${classe || ""} cena">${NK.cena(im)}</div>`;
    },

    logo(altura) {
      // Redesenho da logo da Nova Kasa: o telhado laranja vira a primeira perna do N.
      return `<svg class="logo" height="${altura || 44}" viewBox="0 0 530 240" xmlns="http://www.w3.org/2000/svg" aria-label="Nova Kasa Imobiliária">
        <path d="M282 222 H34 Q12 222 12 200 V122 Q12 112 19 104 L96 16" fill="none" stroke="#F7941D" stroke-width="17" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M90 8 H118 L200 112 V128 Z" fill="#2B3A9A"/>
        <rect x="195" y="10" width="6" height="118" fill="#2B3A9A"/>
        <g fill="none" stroke="#F7941D" stroke-width="7"><rect x="66" y="92" width="76" height="72"/><path d="M104 92 V164 M66 128 H142"/></g>
        <text x="206" y="122" textLength="300" lengthAdjust="spacingAndGlyphs" font-family="Poppins, Arial, sans-serif" font-weight="600" font-size="150" fill="#2B3A9A">ova</text>
        <path d="M184 128 H191 V208 H184 Z M191 168 L236 128 H250 L204 168 L252 208 H236 Z" fill="#2B3A9A"/>
        <text x="248" y="206" textLength="270" lengthAdjust="spacingAndGlyphs" font-family="Poppins, Arial, sans-serif" font-weight="600" font-size="118" fill="#2B3A9A">asa</text>
        <text x="296" y="232" textLength="226" lengthAdjust="spacing" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="19" fill="#2B3A9A">IMOBILIÁRIA</text></svg>`;
    }
  };

  window.NK = NK;
})();
