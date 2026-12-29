// Lista de imóveis das páginas feitas para o Google (aluguel e venda em Coromandel).
// Usa a mesma lista do site: o que entra ou sai no painel e no catálogo muda aqui também.
(function () {
  const fin = document.body.dataset.finalidade, e = NK.esc;
  document.getElementById("logo-topo").innerHTML = NK.logo(80);
  const recado = "Olá, Nova Kasa! Vim pelo site e procuro um imóvel para " + (fin === "aluguel" ? "alugar" : "comprar ou vender") + " em Coromandel.";
  document.querySelectorAll("[data-whats]").forEach(a => a.href = NK.linkWhats(recado));
  const lista = NK.lerImoveis().filter(i => NK.ativo(i) && i.finalidade === fin);
  document.getElementById("grade").innerHTML = lista.length ? lista.map(i => `
    <a class="cartao" href="./#imovel-${encodeURIComponent(i.id)}">
      <div class="foto">${NK.imagem(i)}</div>
      <div class="corpo"><div class="preco">${e(NK.preco(i))}</div><h3>${e(i.titulo)}</h3>
      <div class="local">${e(i.bairro)} · Coromandel - MG · ${e(i.id.toUpperCase())}</div><p>${e(i.descricao)}</p></div>
    </a>`).join("") : `<div class="vazio">Nenhum imóvel anunciado aqui agora. Diga o que você procura e a gente te avisa.<br><br><a class="botao botao-whats" target="_blank" rel="noopener" href="${NK.linkWhats(recado)}">Pedir pelo WhatsApp</a></div>`;
})();
