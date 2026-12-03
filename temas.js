// Botão "Visual" na página: troca a skin do site (Original, Elegante, Premium) na hora.
// Aparece no site de demonstração (NK_CONFIG.amostra) ou com ?temas no link.
(function () {
  const C = window.NK_CONFIG || {};
  if (!C.amostra && !/[?&]temas/.test(location.search)) return;
  const TEMAS = [
    { id: "", nome: "Original", desc: "Azul Nova Kasa, moderno e vibrante", cor: "original" },
    { id: "elegante", nome: "Elegante", desc: "Claro, refinado, Dayana no arco", cor: "elegante" },
    { id: "premium", nome: "Premium", desc: "Escuro com dourado, alto padrão", cor: "premium" }
  ];
  const html = document.documentElement;
  const atual = () => TEMAS.find(t => t.id && html.classList.contains("tema-" + t.id)) || TEMAS[0];
  let fonte = !!document.querySelector('link[href*="Playfair"]');

  const caixa = document.createElement("div");
  caixa.className = "troca-visual";
  caixa.innerHTML = `<button type="button" aria-expanded="false">🎨 <span>Visual: ${atual().nome}</span></button>
    <div class="opcoes-visual" role="menu"><p>Escolha o visual do site</p>${TEMAS.map(t => `
      <button type="button" data-tema="${t.id}"><span class="amostra-cor ${t.cor}"></span><span><b>${t.nome}</b><small>${t.desc}</small></span></button>`).join("")}</div>`;
  document.body.appendChild(caixa);
  const principal = caixa.querySelector(":scope > button");
  const marcar = () => {
    caixa.querySelectorAll("[data-tema]").forEach(b => b.classList.toggle("ativo", b.dataset.tema === atual().id));
    principal.querySelector("span").textContent = "Visual: " + atual().nome;
  };
  marcar();
  principal.onclick = () => { const a = caixa.classList.toggle("aberto"); principal.setAttribute("aria-expanded", a); };
  document.addEventListener("click", e => { if (!caixa.contains(e.target)) caixa.classList.remove("aberto"); });
  caixa.addEventListener("click", e => {
    const b = e.target.closest("[data-tema]"); if (!b) return;
    const id = b.dataset.tema;
    TEMAS.forEach(t => t.id && html.classList.remove("tema-" + t.id));
    if (id) {
      html.classList.add("tema-" + id);
      if (!fonte) {
        const l = document.createElement("link"); l.rel = "stylesheet";
        l.href = "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;1,700&display=swap";
        document.head.appendChild(l); fonte = true;
      }
    }
    localStorage.setItem("novakasa_tema", id);
    const url = new URL(location.href);
    if (id) url.searchParams.set("tema", id); else url.searchParams.delete("tema");
    history.replaceState(null, "", url);
    marcar(); caixa.classList.remove("aberto");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();
