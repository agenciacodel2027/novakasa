// Porta do painel: só entra quem sabe a senha do administrador.
// A senha não fica no site: acesso.js guarda só a conferência embaralhada (PBKDF2).
(function () {
  const A = window.NK_ACESSO, CH = "novakasa_porta", html = document.documentElement;
  if (!A) return;
  html.classList.add("trancado");
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
  const prova = async k => hex(await crypto.subtle.digest("SHA-256", bytes(k)));
  async function chave(senha) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
    return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(A.sal), iterations: A.voltas }, base, 256));
  }
  const abrir = () => { html.classList.remove("trancado"); const p = document.getElementById("porta"); if (p) p.remove(); dispatchEvent(new Event("resize")); };
  const guardada = () => sessionStorage.getItem(CH) || localStorage.getItem(CH);

  document.addEventListener("DOMContentLoaded", async () => {
    const k = guardada();
    if (k && /^[0-9a-f]{64}$/.test(k) && await prova(k) === A.prova) { abrir(); botaoSair(); return; }
    const d = document.createElement("div"); d.id = "porta";
    d.innerHTML = `<form><div class="porta-logo">${window.NK && NK.logo ? NK.logo(70) : ""}</div><h1>Painel da imobiliária</h1><p>Área só do administrador.</p>
      <input type="password" autocomplete="current-password" placeholder="Senha" aria-label="Senha" required>
      <label><input type="checkbox"> Continuar conectado neste aparelho</label>
      <button class="botao">Entrar</button><small role="alert"></small><a href="index.html">← Voltar ao site</a></form>`;
    document.body.appendChild(d);
    const f = d.querySelector("form"), s = f.querySelector("[type=password]"), aviso = f.querySelector("small"), b = f.querySelector("button");
    let erros = 0; s.focus();
    f.onsubmit = async e => {
      e.preventDefault(); b.disabled = true; aviso.textContent = "Conferindo…";
      const k = await chave(s.value);
      if (await prova(k) === A.prova) {
        (f.querySelector("[type=checkbox]").checked ? localStorage : sessionStorage).setItem(CH, k);
        abrir(); botaoSair(); return;
      }
      erros++; s.value = ""; aviso.textContent = "Senha errada. Tente de novo.";
      setTimeout(() => { b.disabled = false; s.focus(); }, Math.min(30000, 800 * 2 ** (erros - 1)));
    };
  });
  function botaoSair() {
    const lado = document.querySelector(".lado"); if (!lado) return;
    const b = document.createElement("button"); b.type = "button"; b.textContent = "Sair"; b.className = "porta-sair";
    b.onclick = () => { sessionStorage.removeItem(CH); localStorage.removeItem(CH); location.reload(); };
    lado.appendChild(b);
  }
})();
