# Capiba • Reconhecimento de refeições e estimativa de consumo

## Caminho gratuito

O piloto roda no computador e no navegador com os equipamentos já disponíveis. Não exige GPU dedicada, conta de IA, chave de API ou serviço de inferência. Pressupõe acesso a uma balança de cozinha e régua para produzir rótulos confiáveis. Sem balança, testar a ferramenta com os dados de exemplo e manter a quantidade manual.

- [Pesquisa, licenças, custos, arquitetura e etapas](PLANO-GRATUITO.md)
- [Ferramenta de anotação](anotar.html) para abrir diretamente no navegador a partir do disco. No GitHub, baixar o arquivo antes de abrir.
- [Treinador local de porções](treinar.py) e [dados fictícios](exemplo_sintetico.csv)

**Disponível agora.** Anotação manual, exportação de dados, ajuste de peso pela área, validação do contrato e cálculo após revisão. O reconhecimento automático por foto está planejado. Não há fotos de usuários coletadas por esse fluxo nem integração ativa no diário.

## Coleta em cinco passos

1. Separe uma pasta privada fora do repositório. Salve cada foto de cima com um nome único, como p001.jpg. Use o mesmo ID no formulário. Não inclua pessoas ou dados pessoais na foto.
2. Abra anotar.html no computador, escolha a imagem e marque as pontas do diâmetro do prato. Verifique se o círculo se ajusta à borda. Se parecer uma elipse, repita a foto de cima.
3. Marque o contorno de um alimento, em ordem e sem cruzar as linhas. Informe o grupo anônimo, divisão, prato, diâmetro em centímetros, classe e peso na balança. Para cada alimento da mesma foto, desenhe outro contorno. O piloto aceita os três alimentos abaixo.
4. Antes de fechar, baixe o CSV e o JSON. O CSV contém medidas. O JSON também guarda polígonos no sistema de coordenadas da tela de anotação. Os arquivos não contêm a imagem. Para reconstruir máscaras, redimensione a foto com orientação corrigida para largura e altura do JSON. Guarde os originais separadamente.
5. Para juntar sessões, use IDs únicos entre sessões e concatene as linhas dos CSVs com apenas um cabeçalho. Preserve o grupo na mesma divisão. Treine com o comando abaixo substituindo o caminho de exemplo pelo CSV real. O script exige grupos de treino e de avaliação. Não use os exemplos fictícios para completar um conjunto real.

## Decisão de produto

Na aba Registrar, oferecer “Fotografar prato” ao lado do catálogo. A pessoa tira uma foto superior com o prato inteiro, informa o diâmetro medido uma vez e pode enviar uma segunda foto inclinada para mostrar altura. Se a foto estiver cortada, borrada, sem referência ou com itens encobertos, pedir nova captura ou medida caseira. Manter o catálogo disponível offline. A foto inicial mostra o que foi servido. Perguntar quanto foi consumido antes de salvar.

Exemplo fictício de revisão de um item

> Arroz branco cozido · cerca de 120 g (90 a 150 g)  
> Quanto sobrou? [Nada] [Informar quantidade] [Fotografar sobras]  
> Com 20 g de sobra, registrar 100 g após confirmação.

Permitir corrigir nomes, preparo e quantidade, adicionar itens esquecidos e excluir falsos positivos. Perguntar sobre óleo, molhos e ingredientes ocultos. Para repetição, adicionar nova porção. A segunda captura das sobras exige confirmar o pareamento de cada item. Não presumir consumo integral se algo desapareceu da foto. Não misturar gramas com mililitros.

## Arquitetura proposta

1. **Celular.** Após login, abrir uma foto local e validar enquadramento e tamanho. Trabalhar em memória, reduzir a imagem e descartar os metadados. Nenhum upload no fluxo de análise.
2. **Processamento no navegador.** Carregar arquivos do modelo da própria distribuição. Executar em um Web Worker com ONNX Runtime Web e WebAssembly. Oferecer WebGPU somente após teste de compatibilidade. Se não houver modelo disponível, usar o catálogo. Sem serviços externos de IA.
3. **Reconhecimento.** Primeiro validar as máscaras manuais. Depois treinar uma rede leve de segmentação com pesos próprios para identificar prato e alimentos por pixel. Associar regiões aos IDs do catálogo. Pedir confirmação ao confundir ingredientes. Aceitar itens desconhecidos.
4. **Quantidade.** No piloto, usar fotos superiores de pratos circulares planos com diâmetro conhecido. Comparar a mediana de peso por classe com a estimativa por área descrita abaixo. Registrar falhas com tigelas, pratos fundos e comida empilhada. Em seguida testar um modelo de regressão que recebe características visuais da região, classe, área física e segunda vista opcional. Treinar com perda absoluta robusta e comparar com o método simples. Para líquidos pedir volume ou capacidade do recipiente.
5. **Incerteza.** Validar o escore de identificação por classe. Calibrar faixas de peso em dados separados, por exemplo pelo quantil de 90% do erro absoluto em gramas, e medir cobertura e largura em teste. Essa cobertura é uma meta experimental. Sem evidência suficiente devolver porcao nula. O escore de reconhecimento não mede a precisão do peso.
6. **Revisão.** Usar o contrato em src/vision/porcoes.ts e validar a resposta antes de exibir. O campo regiao identifica a máscara no dispositivo. O worker devolve uma lista de sugestões. Depois da revisão, calcularConsumoRevisado usa calcularNutrientes do catálogo. Ignorar retorno nulo, pedir tipo da refeição e salvar somente por ação explícita. Preservar a preferência de ocultar calorias.

Resposta fictícia do processamento local

```json
{
  "versaoModelo": "piloto-01",
  "itens": [{
    "regiao": "r1",
    "nome": "Arroz branco cozido",
    "foodId": "arroz_branco_cozido",
    "confiancaIdentificacao": 0.87,
    "porcao": {"unidade": "g", "inferior": 90, "estimativa": 120, "superior": 150}
  }]
}
```

O contrato novo é paralelo ao FoodVisionAnalyzer existente, que exige uma quantidade mesmo quando desconhecida. A fábrica atual permanece no catálogo. Ainda faltam captura no aplicativo, worker, modelos visuais, tela de revisão e ligação ao diário.

## Como construir a base brasileira

Começar com um piloto de 30 pratos por classe para verificar o método de coleta. Sugestão de classes iniciais no catálogo

- arroz_branco_cozido
- feijao_carioca_cozido
- frango_peito_grelhado

Variar tamanhos, alturas, iluminação, aparelhos e cozinhas. Incluir porções com área parecida e pesos diferentes, pratos mistos e imagens sem alimento. O piloto serve para descobrir erros e dimensionar a coleta seguinte.

1. Pesar o prato vazio e zerar a balança. Adicionar um alimento preparado de cada vez, registrar a diferença em gramas e repetir. Registrar caldo e parte comestível de forma consistente. Conferir a soma com o peso líquido total.
2. Fotografar o conjunto de cima e a aproximadamente 45 graus. Usar um ID aleatório para o prato e compartilhar esse ID entre vistas. Guardar imagens, diâmetro medido, tipo de preparo e máscaras revisadas em armazenamento privado separado.
3. Para medir consumo real, pesar separadamente as sobras de cada alimento. Registrar servido e sobra em campos diferentes. Caso não seja possível separar uma receita, rotular a receita inteira ou marcar como desconhecida.
4. Agrupar fotos da mesma pessoa, sessão e preparo para impedir que exemplos relacionados apareçam em divisões diferentes. Separar grupos em treino, validação e teste antes de gerar variações. Reservar parte da validação para calibrar faixas. Nunca usar o teste para ajustar o modelo.
5. Coletar correções com autorização específica. Diferenciar rótulos de balança, medida caseira e palpite. Usar apenas os pesados para validar gramagem. O registro CorrectionRecord existente não distingue essas fontes. Antes de coletar, criar manifestos separados com a origem, ID da região, previsão, revisão, versão do modelo, consentimento, retenção e remoção. Não incluir fotos nos backups comuns. Excluir arquivos temporários após a análise por padrão.

## Experimento reproduzível

Python 3.10+ sem dependências. Rodar a partir da raiz do projeto.

```sh
python tools/porcoes/treinar.py tools/porcoes/exemplo_sintetico.csv validacao
python tools/porcoes/treinar.py tools/porcoes/exemplo_sintetico.csv teste
```

O CSV incluído é inteiramente fictício. Para dados próprios, cada linha representa uma região na foto superior. Usar grupo anônimo, parte (treino, validacao ou teste), prato, regiao, food_id, diametro_cm, fracao_area e peso_g. A fração é a contagem de pixels da máscara do alimento dividida pela contagem de pixels do disco inteiro do prato, incluindo as áreas cobertas pela comida. Medir o diâmetro desse mesmo disco. Usar ponto decimal. Manter dados reais fora do Git.

O script usa máscaras já anotadas indiretamente pela fração. Calcula a área em cm² multiplicando a fração por π × (diâmetro / 2)². Aprende a mediana de gramas por cm² por alimento e compara o erro absoluto médio com o da mediana fixa de peso. Não estima altura nem processa imagens. Não aplicar os coeficientes fictícios em produção.

## Critérios para decidir o lançamento

- Comparar identificação por F1 por classe, segmentação por interseção sobre união e porções por erro absoluto médio e viés em gramas. Medir por classe e tamanho.
- Avaliar o sistema completo com máscaras previstas, incluindo alimentos omitidos ou inventados. Medir erro em gramas consumidas e kcal por refeição contra registros pesados, frequência de correções e de pedidos de ajuda.
- Comparar uma foto com duas no mesmo conjunto de pratos. Adotar a segunda apenas se o ganho justificar o esforço. Medir tempo e custo por análise.
- Liberar estimativas só nas classes que superem a mediana fixa em dados novos, com erro e cobertura aceitáveis definidos antes do teste. Manter revisão manual nas demais.

## Referências

- [Nutrition5k](https://github.com/google-research-datasets/Nutrition5k) oferece exemplos de pesos por ingrediente, múltiplas vistas e profundidade. Avaliar licenças e diferenças entre ambiente controlado e celulares brasileiros antes de reutilizar dados.
- [Revisão de métodos de estimativa de porções por imagem](https://pmc.ncbi.nlm.nih.gov/articles/PMC6920913/) discute desafios de escala, forma e reconstrução.
