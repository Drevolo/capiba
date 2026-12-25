# Changelog

## 1.0.0

Primeira versão estável do Capiba, promovida do protótipo de validação.

### Incluído
- Onboarding em 3 passos com objetivos (emagrecer, ganhar peso/massa, manter, Modo Leve), triagem
  de risco, metas por Mifflin-St Jeor, piso calórico de segurança e ajuste manual.
- Catálogo local de 50 alimentos por 100 g / 100 ml com equivalências caseiras e motor de cálculo
  proporcional exato (edição ilimitada de quantidade/unidade).
- Registro de refeições em 4 períodos e qualquer data, com edição e exclusão.
- Monitoramento de exercícios: 20 atividades com METs por intensidade, cálculo de gasto, ritmo,
  ajuste manual de kcal, resumo semanal e convite opcional "Comer de volta" sem alterar a meta.
- Insights: média móvel de 7 dias do peso, consistência semanal sem streak punitivo, detecção de
  plateau e gráfico semanal de movimento.
- Companheiro Capiba com níveis, conquistas e humor sem culpa; preferências de contador, água e
  metas; exportação/importação de backup JSON.
- Persistência offline versionada (migração automática v1 → v2) com validação estrita na
  importação e aviso antes de substituir ou apagar dados.
- Acessibilidade: foco visível, alvos de toque ampliados e respeito a `prefers-reduced-motion`.
- PWA instalável publicada no GitHub Pages via GitHub Actions.

### Não incluído nesta versão
- Identificação de alimentos por foto / LLM própria (fronteira `FoodVisionAnalyzer` reservada).
- Catálogo editável pelo usuário e sincronização entre dispositivos.
