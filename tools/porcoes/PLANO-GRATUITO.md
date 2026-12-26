# Capiba Vision • Plano sem cobrança por análise

Pesquisa revisada em 25/12/2026. Escopo de custo zero adicional para desenvolvimento, coleta e análise com equipamento existente. Não contratar servidor, GPU na nuvem, API de IA ou plano com excedente faturado. Internet, energia, trabalho e equipamentos continuam sendo recursos necessários. A expansão do aplicativo depende das cotas vigentes.

## Escolhas para o piloto

| Etapa | Escolha | O que já funciona |
|---|---|---|
| Captura e rótulos | Celular, régua, balança e [anotador local](anotar.html) | Marcação manual de círculo e polígonos no navegador, exportação CSV e JSON |
| Peso | Python, biblioteca padrão | Comparação de gramas por área com peso mediano por classe |
| Identificação | Segmentação leve em PyTorch com imagens autorizadas | Planejada. Hoje o anotador recebe a classe da pessoa |
| Análise no celular | ONNX Runtime Web com WebAssembly | Planejada. A interface e as regras de validação estão em [porcoes.ts](../../src/vision/porcoes.ts) |
| Nutrientes | [Catálogo do Capiba](../../src/data/foods.json) | Cálculo proporcional existente e desconto de sobras após revisão |
| Dados de treino | Disco local, sem sincronização automática | Exportações manuais. Guardar fora do Git e fora da pasta pública |
| Conta e diário | Supabase Free existente | Login obrigatório preservado. Não usar o banco como acervo de imagens |

A tarefa exige reconhecer regiões e estimar quantidades. Não é necessário gerar texto livre. Evitar uma LLM no caminho crítico reduz a memória exigida e elimina a cobrança por tokens. Rótulos, mensagens e perguntas de confirmação vêm de regras locais.

## Como sair das primeiras fotos e chegar ao celular

### 1. Definir uma referência mensurável

Seguir o [roteiro de coleta](README.md). Começar com arroz branco, feijão carioca e peito de frango grelhado. Variar a altura mantendo a área parecida para expor erros do estimador. Comparar a mesma porção em fotos de aparelhos diferentes. Manter todas as vistas relacionadas na mesma divisão.

O treinador atual calcula peso estimado = área visível em cm² × mediana de gramas por cm² da classe. Esse fator depende de preparo e altura. Não é densidade volumétrica. Se o peso mediano fixo vencer no conjunto de validação, a foto ainda não demonstrou valor para aquela classe. Não promover o modelo fictício.

### 2. Treinar a visão no computador

Plano para o próximo módulo, sem dependências adicionais no app atual.

1. Ler a foto local correspondente a cada prato. Reconstruir no tamanho do JSON o círculo do prato e os polígonos de cada região. Verificar contornos cruzados, sobreposições e itens omitidos. Separar pixels não anotados como ignorados para evitar ensinar que outros alimentos são fundo.
2. Criar um mapa binário do prato e um mapa por pixel com fundo confirmado, três classes e áreas ignoradas. Fotografar pratos vazios e itens fora do piloto como controles. Quando a borda não estiver identificável, pedir marcação manual.
3. Testar uma rede compacta com extrator [MobileNetV3 Small](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.mobilenet_v3_small.html), inicializado com `weights=None`, e duas saídas de segmentação para prato e alimentos. A arquitetura de classificação sozinha não produz máscaras. Usar CPU, lotes pequenos, resolução inicial de 256 × 256 com preenchimento proporcional e parada antecipada pela validação. Aplicar as mesmas transformações geométricas à imagem e às máscaras apenas no treino. Uma amostra pequena pode ser insuficiente para aprender do zero.
4. Treinar com perda binária para o prato e entropia cruzada com índice ignorado para as classes. Medir a interseção sobre união por classe, falsos positivos em alimentos desconhecidos, erro em gramas e taxa de revisão. Comparar a área anotada com a prevista para localizar a origem do erro.
5. Selecionar parâmetros na validação. Reservar grupos exclusivos para calibração e teste final. Salvar versão, classes, unidades, tamanho de entrada, normalização, coeficientes, métricas e permissões dos dados. Sem desempenho suficiente, continuar com seleção manual.
6. [Exportar de PyTorch para ONNX](https://docs.pytorch.org/tutorials/beginner/onnx/export_simple_model_to_onnx_tutorial.html). Comparar máscaras e pesos do Python e do navegador nas mesmas imagens. Só reduzir a precisão numérica se os testes continuarem aceitáveis.

### 3. Integrar ao Capiba

- Distribuir modelo, manifesto e runtime na mesma origem do app. Resolver caminhos com `import.meta.env.BASE_URL`. Carregar sob demanda e versionar os artefatos em conjunto. Não incluir fotos nem credenciais. O modelo entregue ao dispositivo poderá ser copiado.
- Executar o módulo [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/deploy.html) em worker. Começar com WebAssembly e uma thread. [WebGPU](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html) é um acelerador opcional. Testar em Android e iOS reais antes de liberar. O primeiro download precisa de rede. Para reutilização offline, implementar armazenamento local versionado e testar limpeza de cache e falta de espaço.
- Recusar fotos cortadas, máscaras incoerentes e pratos sem escala para a estimativa automática. Permitir registrar por medida caseira. Dividir os pixels de cada região pelos do prato, aplicar o diâmetro e calcular a faixa calibrada. Evitar multiplicar porções sobrepostas. Se o preparo ou a altura forem ambíguos, pedir confirmação.
- Chamar `validarAnalise`, mostrar os itens no editor e pedir a sobra ou confirmação de consumo integral. Só então chamar `calcularConsumoRevisado`. Preservar o modo leve. O modelo não altera metas ou janelas de jejum.
- Encerrar o worker, liberar imagens da memória e limpar a visualização ao cancelar ou sair da conta. Testar que nenhuma requisição contém bytes da foto. Sincronizar apenas os registros confirmados. A análise local não elimina o login obrigatório.
- Com falha de modelo, rede ou memória, manter o catálogo. Não acionar API paga como alternativa.

### 4. Decidir se vale lançar

Usar o mesmo teste com três versões, porção mediana, máscara humana e máscara automática. Medir erro absoluto médio e viés por alimento, cobertura das faixas, alimentos omitidos, tempo e memória no celular. Documentar também a proporção em que o app precisou pedir ajuda. Um resultado bom só nas fotos fáceis não representa todo o uso. Se a identificação funcionar mas o peso falhar, sugerir apenas o nome. O artigo [Counting Bites With Bits](https://pmc.ncbi.nlm.nih.gov/articles/PMC6920913/) discute as limitações de porções em uma única vista.

## Dados, licenças e distribuição

| Recurso | Resultado da pesquisa e decisão |
|---|---|
| [Nutrition5k](https://github.com/google-research-datasets/Nutrition5k#license--contact) | Cerca de 5 mil pratos, massas por ingrediente e diferentes vistas. O repositório foi arquivado. O conjunto é opcional e não é baixado pelo projeto. Não presumir máscaras individuais nem equivalência com pratos brasileiros. |
| [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | O conjunto permite adaptação e uso comercial com atribuição. Se usado, registrar autores, fonte, licença e modificações. Exemplo de crédito a completar com as transformações reais — Nutrition5k, Thames et al., 2021, Google Research, CC BY 4.0, link acima. |
| [TorchVision](https://github.com/pytorch/vision#pre-trained-models) | Código BSD-3-Clause. As permissões de pesos e dados precisam ser verificadas separadamente. Começar com pesos próprios. |
| [ONNX Runtime](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) | MIT. Incluir aviso de direitos autorais e licença na distribuição e conferir dependências de terceiros. |
| [Ultralytics YOLO](https://docs.ultralytics.com/tasks/) | A distribuição padrão tem condições AGPL e o fornecedor oferece licença empresarial. Fora do plano para evitar depender dessa escolha em um produto fechado. |
| Imagens próprias e catálogo | Guardar origem, permissão de uso, versão e procedimento de exclusão. Antes da venda, conferir a procedência e as condições de redistribuição de cada fonte nutricional. Acesso gratuito não garante direito de republicação. |

## Hospedagem, autenticação e orçamento

- **Hoje.** O [workflow](../../.github/workflows/pages.yml) publica no GitHub Pages. As [regras do GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) restringem o uso como hospedagem gratuita de negócio online ou SaaS comercial. Manter para demonstração compatível com os termos e planejar migração antes da venda.
- **Alternativa a avaliar.** [Cloudflare Pages Free](https://developers.cloudflare.com/pages/platform/limits/) tem limite de 25 MiB por arquivo. Verificar tanto o modelo quanto o WASM. Usar build Vite sem GITHUB_PAGES, saída dist e subdomínio incluído. Conferir condições comerciais vigentes, configurar o novo endereço no Supabase e validar os links de confirmação antes de trocar. Não houve migração.
- **Banco.** A [tabela do Supabase Free](https://supabase.com/pricing) indica 500 MB de banco, 5 GB de saída e 50 mil usuários ativos mensais. Monitorar cotas no painel e revisar a frequência das sincronizações. A cota de usuários não garante capacidade para igual número de diários completos. Se faltar capacidade, limitar a entrada no piloto em vez de contratar um plano automaticamente.
- **E-mail.** O [SMTP padrão](https://supabase.com/docs/guides/auth/auth-smtp) restringe destinatários à equipe autorizada e informa dois envios por hora. Não depender dele para cadastro público. Avaliar [login com Google via Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) para novos usuários, mantendo acesso às contas existentes. Para continuar com confirmação e recuperação por e-mail públicas, validar SMTP próprio dentro de uma cota gratuita e os requisitos de domínio. Não desabilitar confirmação para contornar limites.
- **Controle.** Não cadastrar cobrança para a IA. Revisar as cotas e os termos antes de cada lançamento. Se o uso exceder a camada gratuita, manter o acesso manual conforme a disponibilidade do login e adiar a ampliação do público. Não há garantia de hospedagem gratuita ilimitada.
