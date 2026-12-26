# Capiba para Android

O APK de teste fica em [build/Capiba-1.1.17.apk](build/Capiba-1.1.17.apk) depois da compilação local. Requer Android 8 ou superior, WebView atualizado e conexão para entrar na conta. O diário do navegador e o do APK usam armazenamentos locais separados. Antes de mudar de aparelho ou instalação, confirme a sincronização na aba de conta e exporte um backup.

## Atualização 1.1.17

Ao salvar um alimento, o app mantém a foto aberta se houver outras sugestões disponíveis no catálogo. A tela de reconhecimento não exibe mais os controles de aprendizado local.

## Atualização 1.1.16

A análise abrange a foto inteira. Revise diretamente as sugestões, sem selecionar áreas. O aprendizado pessoal continua local com os itens confirmados.

## Atualização 1.1.15

Em Registrar → Identificar por foto, escolha a câmera ou uma imagem do prato. A rede neural faz a primeira identificação sem exemplos do usuário. Confira as referências do catálogo e as porções antes de salvar. A compilação baixa o ONNX Runtime Android 1.22.0 do Maven Central e verifica o SHA-256. O modelo fica em assets/comida.onnx na raiz dos assets para evitar separadores de caminho incompatíveis no Windows.

## Atualização 1.1.14

Em Registrar → Identificar por foto, escolha Câmera ou Galeria. A permissão de câmera só é solicitada quando você inicia a captura. O classificador aprende neste aparelho com os exemplos confirmados. A primeira foto precisa de um nome escolhido no catálogo.

## Atualização 1.1.13

Em Capiba → Widget do Capiba, escolha Valor e meta ou Progresso circular e salve o resumo. O anel mostra o progresso até a meta diária, limitado a uma volta. O centro exibe a quantidade real, inclusive acima da meta. Em alturas pequenas, o anel tem prioridade sobre a legenda da meta. Indicadores sem meta diária permanecem em texto.

Em Hoje → Passos, toque em Conectar Health Connect e autorize a leitura no Android 14 ou superior. A meta de passos é opcional. Escolha Passos no widget para mostrar a última leitura do dia. O Capiba consulta o total agregado desde a meia-noite local ao conectar, ao voltar ao app e a cada minuto com o diário aberto. Não solicita leitura em segundo plano. Se não houver dados, verifique a origem dos passos no Health Connect. Desconectar interrompe a leitura e remove o total do widget. A permissão do sistema pode ser revogada no Health Connect.

## Atualização 1.1.12

Abra o diário após a atualização e permita notificações. O lembrete de peso começa ativo. Para desativar, desmarque Peso em Capiba → Lembretes diários e salve. O aviso das 12h é diário. O das 20h só aparece se não houver pesagem de hoje no diário deste aparelho, incluindo dados já sincronizados. Toque no aviso para abrir Insights. A agenda guarda apenas a data da pesagem, funciona com o app fechado e usa o horário local. O Android pode atrasar os avisos para economizar bateria.

## Atualização 1.1.11

Após instalar a atualização, abra o Capiba uma vez. A sequência aparece automaticamente abaixo da logo e da data, mesmo sem indicadores selecionados. Abaixo de 100 dp de largura, só essa coluna aparece. Os demais indicadores mantêm a ordem salva. Ao sair da conta, o resumo é apagado.

## Atualização 1.1.10

O widget exibe valores e unidades sem metas ou porcentagens. O primeiro indicador selecionado tem prioridade ao diminuir o widget. Em Hoje, toque na chama para conferir os últimos sete dias. Um registro de refeição, água ou treino já conta o dia. Um dia inteiro sem registro interrompe a sequência. O histórico é recalculado após edições.

## Atualização 1.1.9

O script widget.mjs gera oito layouts na compilação. A tela inicial recebe um layout pronto por widget, com as dimensões informadas pelo Android. Se o widget anterior mostrar uma falha, abra Capiba → Widget do Capiba e salve o resumo. Se a tela inicial continuar mantendo a versão anterior, remova apenas o widget e adicione-o novamente. Confira com um e com nove indicadores, nos dois temas, antes e depois de redimensionar.

## Atualização 1.1.8

O widget começa em 4 × 1. Pressione o widget na tela inicial e arraste as bordas para mudar a largura e a altura. Se o launcher mantiver os limites antigos, remova apenas o widget e adicione-o novamente.

Em Capiba → Widget do Capiba, selecione os indicadores em ordem de prioridade e salve. Para alterar a ordem, desmarque e marque outra vez. A seleção é compartilhada entre as cópias, mas cada uma calcula a quantidade de itens visíveis conforme o espaço disponível. Os botões de prévia simulam diferentes capacidades e não fixam o tamanho do widget. A quantidade pode variar com a grade do celular. Apenas os indicadores selecionados são exibidos.

## Atualização 1.1.7

O resumo ocupa 4 × 1 na grade padrão. Se o celular mantiver o tamanho antigo, pressione o widget e reduza a altura para uma linha. Se necessário, remova apenas o widget e adicione-o novamente. A seleção de indicadores permanece salva.

## Atualização 1.1.6

Em Capiba → Widget do Capiba, selecione de um a três indicadores na ordem desejada, confira a prévia e salve. Para ocultar os dados, desmarque todos e confirme. A escolha é por conta neste aparelho e vale para todas as cópias do widget. O tema escuro é opcional. Sair da conta remove os valores da tela inicial.

O resumo mostra os últimos dados locais de hoje. Ao editar o diário ou sincronizar, o app envia somente os campos selecionados ao Android. Depois da virada do dia, o widget confere a data na próxima atualização do sistema e pede para abrir o app se ainda não houver novo resumo. O Android pode adiar atualizações em segundo plano.

## Atualização 1.1.5

Em Capiba → Lembretes diários, ative Água, Refeição ou Treino e toque em Adicionar horário. Edite as sugestões, use o × para remover um horário e confirme em Salvar lembretes. Cada atividade aceita até 12 horários distintos por dia. Atividades diferentes podem compartilhar o mesmo horário. Desmarcar a atividade e salvar remove todos os horários dela.

O agendador preserva o horário único das versões anteriores. Na atualização, confira se os horários antigos continuam visíveis. Teste um horário por vez, inclusive após reiniciar o aparelho e depois de editar ou excluir os avisos.

## Atualização 1.1.4

Entre uma vez após atualizar da versão anterior. Ao reabrir, a sessão protegida pelo Android Keystore será restaurada e o Supabase tentará renová-la automaticamente. O diário só abre após sincronizar. Quem puder usar o telefone desbloqueado também poderá abrir o app. Para remover a sessão, abra Capiba → Gerenciar conta → Sair. Uma sessão revogada ou inválida exige novo login.

## Atualização 1.1.3

Instale sobre a versão anterior. Confira o cabeçalho e as cinco abas com navegação por gestos e por três botões. Gire a tela e abra e feche o teclado na busca de alimentos. A área do aplicativo deve acompanhar as barras do sistema sem encobrir os controles.

## Atualização 1.1.2

Instale por cima da 1.1.1 com a mesma assinatura. Não limpe os dados do aplicativo. A tela de entrada, as fontes e as imagens agora ficam em um único HTML local. O WebView mantém a origem HTTPS da versão anterior. O monitor de abertura independe da confirmação do login.

Se aparecer um código, anote-o antes de tentar novamente. A01 indica falha na leitura do APK, A02 indica que a interface não respondeu, A03 indica erro na abertura da página e A04 indica que o Android encerrou o processo de renderização. C01 indica demora ao iniciar o React, C02 indica erro de sintaxe, C03 indica falha de execução e C04 indica que a tela ficou sem conteúdo. Não envie senhas ou links de confirmação.

## Como testar

1. Copie o APK para o telefone e abra-o no gerenciador de arquivos. Se necessário, permita a instalação dessa fonte apenas para o teste e revogue depois.
2. Entre na mesma conta do Capiba. A confirmação de um novo cadastro volta ao site público. Após confirmar no navegador, entre no app com sua senha.
3. Em Capiba, toque em Adicionar widget. Se o launcher não oferecer esse recurso, pressione uma área livre da tela inicial, abra Widgets e arraste Capiba para a tela. Toque no resumo para abrir Hoje.
4. Na aba Capiba, ative os lembretes desejados, escolha os horários locais, toque em Salvar lembretes e autorize notificações. Use Enviar teste para conferir o canal. Se os avisos forem bloqueados, toque em Ajustes do Android, libere e salve outra vez.
5. Para desativar os lembretes, desmarque as opções e salve. Sair explicitamente também cancela os avisos. O app guarda horários no aparelho sem nomes, refeições ou dados da conta. O encerramento da sessão por tempo ou o fechamento do app preservam os horários.
6. Confira o comportamento em segundo plano, depois de reiniciar o celular e após trocar o fuso. O sistema pode atrasar os disparos para economizar bateria. Forçar parada nas configurações do Android pode interromper os avisos. Abra e salve novamente se necessário.

## Compilar no Windows

Use PowerShell 7.4+, Node, JDK 17, SDK Android 36 e Build Tools 35. Configure JAVA_HOME e ANDROID_HOME ou passe as pastas diretamente. Use as variáveis públicas VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY do projeto. Não use chave de serviço no frontend.

Na raiz do repositório, com dependências instaladas, execute

```powershell
./android/build.ps1 -VersionCode 17
```

Aumente o número a cada atualização e preserve a pasta privada android/.local em backup seguro, fora do Git. Ela contém a chave e senha do piloto. Sem a mesma assinatura o Android não instala atualizações sobre o APK anterior. A versão de distribuição pública deve usar uma estratégia de assinatura e guarda de chaves própria.

O script compila o site para a raiz do APK, empacota recursos, classes e widget, alinha o pacote e verifica a assinatura. O workflow da página web não atualiza APKs já instalados. Não há SDK ou provedor de notificações pago.
