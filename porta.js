// Porta do painel: cada pessoa da equipe entra com o seu usuário e a sua senha.
// As senhas não ficam no site: acesso.js guarda só a conferência embaralhada (PBKDF2) de cada uma.
// acesso.js é escrito pelo painel (aba "Site e equipe"). O formato antigo (uma senha só) vale como administrador.
(function () {
  const A = window.NK_ACESSO, CH = "novakasa_porta", html = document.documentElement;
  const PESSOAS = !A ? [] : Array.isArray(A.pessoas) ? A.pessoas.filter(p => p && p.prova)
    : A.prova ? [Object.assign({ id: "admin", login: "", nome: "Administrador", papel: "admin" }, A)] : [];
  // Sem ninguém cadastrado com senha, o painel fica aberto e quem entra é tratado como administrador.
  window.NK_QUEM = PESSOAS.length ? null : { nome: "", papel: "admin", aberto: true };
  if (!PESSOAS.length) return;
  html.classList.add("trancado");
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
  const prova = async k => hex(await crypto.subtle.digest("SHA-256", bytes(k)));
  const norm = t => String(t || "").trim().toLowerCase();
  const soUmaSenha = PESSOAS.length === 1 && !PESSOAS[0].login;
  const achar = login => soUmaSenha ? PESSOAS[0] : PESSOAS.find(p => norm(p.login) === norm(login));
  async function chave(senha, p) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
    return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(p.sal), iterations: p.voltas }, base, 256));
  }
  function entrar(p) {
    window.NK_QUEM = { id: p.id, nome: p.nome, login: p.login, papel: p.papel === "admin" ? "admin" : "equipe" };
    html.classList.remove("trancado"); const d = document.getElementById("porta"); if (d) d.remove();
    botaoSair(); dispatchEvent(new Event("resize")); dispatchEvent(new Event("nk-entrou"));
  }
  function guardada() {
    const v = sessionStorage.getItem(CH) || localStorage.getItem(CH); if (!v) return null;
    if (/^[0-9a-f]{64}$/.test(v)) return { login: "", k: v };
    try { return JSON.parse(v); } catch (e) { return null; }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const g = guardada(), pg = g && achar(g.login);
    if (pg && /^[0-9a-f]{64}$/.test(g.k || "") && await prova(g.k) === pg.prova) { entrar(pg); return; }
    const d = document.createElement("div"); d.id = "porta";
    d.innerHTML = `<form><div class="porta-logo">${window.NK && NK.logo ? NK.logo(70) : ""}</div><h1>Painel da imobiliária</h1><p>Área da equipe. Entre com o seu usuário e a sua senha.</p>
      <input type="text" autocomplete="username" placeholder="Usuário" aria-label="Usuário" autocapitalize="none" ${soUmaSenha ? "hidden" : "required"}>
      <input type="password" autocomplete="current-password" placeholder="Senha" aria-label="Senha" required>
      <label><input type="checkbox"> Continuar conectado neste aparelho</label>
      <button class="botao">Entrar</button><small role="alert"></small><a href="index.html">← Voltar ao site</a></form>`;
    document.body.appendChild(d);
    const f = d.querySelector("form"), u = f.querySelector("[type=text]"), s = f.querySelector("[type=password]"), aviso = f.querySelector("small"), b = f.querySelector("button");
    let erros = 0; (soUmaSenha ? s : u).focus();
    f.onsubmit = async e => {
      e.preventDefault(); b.disabled = true; aviso.textContent = "Conferindo…";
      const p = achar(u.value);
      if (p) {
        const k = await chave(s.value, p);
        if (await prova(k) === p.prova) {
          (f.querySelector("[type=checkbox]").checked ? localStorage : sessionStorage).setItem(CH, JSON.stringify({ login: p.login, k }));
          entrar(p); return;
        }
      }
      erros++; s.value = ""; aviso.textContent = soUmaSenha ? "Senha errada. Tente de novo." : "Usuário ou senha errados. Tente de novo.";
      setTimeout(() => { b.disabled = false; s.focus(); }, Math.min(30000, 800 * 2 ** (erros - 1)));
    };
  });
  function botaoSair() {
    const lado = document.querySelector(".lado"); if (!lado || lado.querySelector(".porta-sair")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "porta-sair";
    b.textContent = "Sair" + (window.NK_QUEM && window.NK_QUEM.nome ? " (" + window.NK_QUEM.nome.split(" ")[0] + ")" : "");
    b.onclick = () => { sessionStorage.removeItem(CH); localStorage.removeItem(CH); location.reload(); };
    lado.appendChild(b);
  }
})();
