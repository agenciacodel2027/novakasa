// ============================================================
// Nova Kasa Imobiliária — dados do site
// Contatos reais. Os imóveis vêm do catálogo do WhatsApp (catalogo-whatsapp.js)
// e do painel (admin.html).
// ============================================================
window.NK_CONFIG = {
  nome: "Nova Kasa Imobiliária",
  whatsapp: "5534999605131",          // (34) 99960-5131, do bio.site deles
  whatsappTexto: "(34) 99960-5131",
  whatsappFinanciamento: "(34) 99178-8556",   // botão "Quero ajuda com o financiamento" (pedido em 16/12/2026)
  email: "imobiliarianovakasa@gmail.com",
  instagram: "novakasaimobiliaria",
  threads: "novakasaimobiliaria",
  facebook: "",                       // PENDENTE: link da página do Facebook (ex.: https://www.facebook.com/novakasaimobiliaria)
  // Posts do Instagram deles mostrados no site (o código do link instagram.com/p/CODIGO)
  postsInstagram: ["DgXiAH8nOEz", "DgaV2pDpvf7", "DgaVqwspRbG"],
  razaoSocial: "NovaKasa Administração e Empreendimentos Imobiliários Ltda",   // Receita Federal, 07/12/2026
  cnpj: "55.729.406/0001-00",
  endereco: "Rua Juvêncio Machado, 95 · São Domingos · Coromandel - MG · CEP 38552-008",
  cidade: "Coromandel-MG",             // da bio do Instagram deles
  frase: "A confiança que você precisa para realizar seu sonho de conforto e tranquilidade.",
  premio: "Mérito Empresarial 2026 · Excelência em Imobiliária",  // post do Instagram de 30/09/2026
  fotoEquipe: true,                    // fotos/dayana-recorte.webp e fotos/equipe-topo.webp, do Instagram deles
  creci: "",                           // PENDENTE: CRECI da imobiliária
  amostra: false,                      // true = preenche o painel com clientes de exemplo
  // Centro do mapa (Coromandel-MG) e posição aproximada dos bairros.
  // No painel, cada imóvel pode ser marcado no ponto exato com um toque no mapa.
  mapaCentro: [-18.4733, -47.2003],
  bairrosMapa: {
    "Centro": [-18.4733, -47.2003],
    "Jardim Vitória": [-18.4834, -47.2114]       // OpenStreetMap; os outros bairros reais ainda sem ponto (pino perto do centro)
  }
};

window.NK_IMOVEIS_EXEMPLO = [
  // Vazio de propósito: o site mostra só o que está no catálogo do WhatsApp da Nova Kasa
  // (catalogo-whatsapp.js, atualizado pelo robô) e o que for cadastrado no painel.
];
