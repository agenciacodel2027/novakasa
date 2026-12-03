# Nova Kasa Imobiliária — site de amostra

Amostra para apresentar e vender para a Nova Kasa. Os 8 imóveis são **exemplos** (com etiqueta "Exemplo").

## O que tem
- `index.html` — o site: busca, lista de imóveis, detalhes, botões de WhatsApp e o **assistente** (robô de atendimento) no canto da tela.
- `admin.html` — o painel: cadastrar, editar e apagar imóveis (com fotos), e o **robô de postagem** (arte 1080×1350 + legenda com gancho e hashtags, com fila do que já foi postado).
- `dados.js` — contatos da imobiliária e os imóveis de exemplo.

## Como abrir
Pelo Claude: servidor `imobiliaria-novakasa` (porta 8780). Ou dois cliques no `index.html`.

## Falta (PENDENTE)
- CRECI da imobiliária (em `dados.js`; não aparece no bio.site nem no Instagram). A cidade (Coromandel-MG) veio da bio do Instagram.
- Logo: redesenhada no código, seguindo a do bio.site (N saindo do telhado laranja, janela 2×2, IMOBILIÁRIA espaçado). Quando fecharem, trocar pelo arquivo original deles.
- Para ir ao ar: hospedar (GitHub Pages, sem custo) e fazer o site ler o arquivo `imoveis-novakasa.json` baixado no painel. Hoje o painel guarda os imóveis só no navegador de quem cadastra.
- Robô no próprio WhatsApp: depende de um número ligado a um serviço (pago) ou a um computador sempre ligado.
