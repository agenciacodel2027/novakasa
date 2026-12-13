// ============================================================
// Nova Kasa Imobiliária — dados do site (AMOSTRA)
// Troque aqui os contatos. Os imóveis abaixo são EXEMPLOS:
// no painel (admin.html) dá para apagar e cadastrar os reais.
// ============================================================
window.NK_CONFIG = {
  nome: "Nova Kasa Imobiliária",
  whatsapp: "5534999605131",          // (34) 99960-5131, do bio.site deles
  whatsappTexto: "(34) 99960-5131",
  email: "imobiliarianokasa@gmail.com",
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
  // Centro do mapa (Coromandel-MG) e posição aproximada dos bairros de EXEMPLO.
  // No painel, cada imóvel pode ser marcado no ponto exato com um toque no mapa.
  mapaCentro: [-18.4733, -47.2003],
  bairrosMapa: {
    "Centro": [-18.4733, -47.2003],
    "Bairro Novo": [-18.4668, -47.1935],
    "Jardim das Flores": [-18.4802, -47.1938],
    "Vila Esperança": [-18.4790, -47.2085],
    "Zona rural": [-18.4950, -47.2250],
    "Jardim Vitória": [-18.4834, -47.2114]       // OpenStreetMap; os outros bairros reais ainda sem ponto (pino perto do centro)
  }
};

window.NK_IMOVEIS_EXEMPLO = [
  // Imóveis REAIS, tirados dos reels do Instagram @novakasaimobiliaria (nov/2026).
  // Preço só aparece quando o post informa; sem preço = "Valor sob consulta".
  {
    id: "nk1", finalidade: "venda", tipo: "casa", criadoEm: "2026-11-28",
    titulo: "Casa 3 quartos com suíte e área gourmet", bairro: "Jardim Vitória",
    preco: 0, quartos: 3, banheiros: 0, vagas: 2, area: 0,
    descricao: "Casa completa, com ambientes bem distribuídos: 3 quartos, sendo 1 suíte com armários; cozinha com armários; sala e copa; garagem coberta para 2 carros; cômodo separado com área de serviço e área gourmet com churrasqueira.",
    destaque: true, fotos: ["fotos/nk-jardimvitoria.webp"], video: "https://www.instagram.com/reel/DgSqpfSJss1/"
  },
  {
    id: "nk2", finalidade: "aluguel", tipo: "comercial", criadoEm: "2026-11-28",
    titulo: "Imóvel comercial amplo para locação", bairro: "Brasil Novo",
    preco: 850, quartos: 0, banheiros: 0, vagas: 0, area: 0,
    descricao: "Espaço amplo e versátil para instalar ou expandir o seu negócio, com banheiros e boa localização no bairro Brasil Novo. Aluguel de R$ 850,00 por mês.",
    destaque: true, fotos: ["fotos/nk-brasilnovo.webp"], video: "https://www.instagram.com/reel/DgSozLwpYKA/"
  },
  {
    id: "nk3", finalidade: "venda", tipo: "casa",
    titulo: "Casa 3 quartos com porcelanato e 2 vagas", bairro: "Boa Esperança",
    preco: 0, quartos: 3, banheiros: 2, vagas: 2, area: 134.85,
    descricao: "Casa bonita e bem conservada: 3 quartos, banheiro, banheiro social, sala e copa, cozinha, área de serviço e 2 vagas de garagem cobertas. São 134,85 m² de área construída em um terreno de 225 m² (7,50 m de frente por 30 m de fundo). Acabamento em porcelanato e excelente estado de conservação.",
    destaque: true, fotos: ["fotos/nk-boaesperanca.webp"], video: "https://www.instagram.com/reel/DgPpSiqJ-9E/"
  },
  {
    id: "nk4", finalidade: "venda", tipo: "casa",
    titulo: "Casa com 4 suítes, piscina e escritório", bairro: "Coromandel",
    preco: 0, quartos: 4, banheiros: 4, vagas: 0, area: 200,
    descricao: "Espaço de verdade para quem pensa grande: lote de 500 m² e 200 m² de área construída, 4 suítes, sala ampla, escritório na parte da frente e área de lazer com piscina e churrasqueira. Construção tradicional, com estrutura generosa e muitas possibilidades.",
    destaque: false, fotos: ["fotos/nk-4suites.webp"], video: "https://www.instagram.com/reel/DgGk2J7JuFp/"
  },
  {
    id: "nk5", finalidade: "venda", tipo: "casa",
    titulo: "Casa com pé-direito duplo e jacuzzi", bairro: "Dona Lucinha",
    preco: 0, quartos: 3, banheiros: 2, vagas: 2, area: 0,
    descricao: "Residência que encanta pela arquitetura: garagem para dois veículos; sala e cozinha integradas com pé-direito duplo; cozinha com portas de vidro de correr e churrasqueira; 3 quartos, sendo uma suíte com área de claridade e espaço para closet; banheiro social; área de serviço e espaço externo com jacuzzi.",
    destaque: false, fotos: ["fotos/nk-donalucinha.webp"], video: "https://www.instagram.com/reel/DfhTRezJsdS/"
  },
  // Negócios fechados (aparecem com carimbo, como prova social)
  {
    id: "ex9", exemplo: true, finalidade: "venda", tipo: "casa", status: "vendido", fechadoEm: "2026-11-20",
    titulo: "Casa 3 quartos com área gourmet", bairro: "Centro",
    preco: 390000, quartos: 3, banheiros: 2, vagas: 2, area: 160,
    descricao: "Vendida com financiamento e FGTS.", destaque: false, fotos: []
  },
  {
    id: "ex10", exemplo: true, finalidade: "aluguel", tipo: "apartamento", status: "alugado", fechadoEm: "2026-11-12",
    titulo: "Apartamento 2 quartos com sacada", bairro: "Bairro Novo",
    preco: 1350, quartos: 2, banheiros: 1, vagas: 1, area: 62,
    descricao: "Alugado em uma semana.", destaque: false, fotos: []
  },
  {
    id: "ex11", exemplo: true, finalidade: "venda", tipo: "terreno", status: "fechado", fechadoEm: "2026-10-28",
    titulo: "Lote de 300 m² em rua asfaltada", bairro: "Jardim das Flores",
    preco: 82000, quartos: 0, banheiros: 0, vagas: 0, area: 300,
    descricao: "Negócio fechado à vista.", destaque: false, fotos: []
  },
  {
    id: "ex12", exemplo: true, finalidade: "venda", tipo: "rural", status: "vendido", fechadoEm: "2026-10-05",
    titulo: "Chácara de 1 hectare com pomar", bairro: "Zona rural",
    preco: 450000, quartos: 2, banheiros: 1, vagas: 3, area: 10000,
    descricao: "Vendida para família de Coromandel.", destaque: false, fotos: []
  }
];
