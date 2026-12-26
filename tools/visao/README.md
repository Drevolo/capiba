# Reconhecimento automático de alimentos

O Capiba usa os pesos [mawiie/food-segmentation-mobilenet](https://huggingface.co/mawiie/food-segmentation-mobilenet/tree/93d8c84b121ecce76ed752be538e01d72df15825), declarados MIT pelo autor. A ficha informa 23,33% de mIoU em validação. Essa métrica mede a sobreposição média das máscaras por classe. Não equivale à taxa de acerto de pratos. O modelo foi treinado por terceiros em FoodSeg103. Não há validação específica para a culinária brasileira.

## Reprodução

Baixe best_model.pth da revisão indicada. O conversor confere o SHA-256 do arquivo e só aceita esse checkpoint. Na raiz do projeto, com Python 3.12 e NumPy, execute:

```sh
python tools/visao/converter.py best_model.pth public/visao/comida.onnx
```

A conversão preserva a saída de 128 × 128 da cabeça de segmentação e omite a interpolação final para 512 × 512. Na comparação com segmentation-models-pytorch 0.5.0, torch 2.8.0 e ONNX Runtime 1.22.1, em um tensor aleatório, as classes vencedoras foram iguais em todas as posições antes da interpolação. Isso verifica a conversão, não a acurácia.

O site usa os arquivos de distribuição de onnxruntime-web 1.22.0 em public/visao e um worker com uma thread. O APK usa onnxruntime-android 1.22.0, com duas threads de cálculo. Os dois caminhos recebem RGB de 512 × 512 normalizado conforme a ficha do modelo. O Android usa JPEG intermediário e quantiza a pontuação em 8 bits para enviá-la à interface. Isso pode causar pequenas diferenças em relação ao navegador.

## Revisão

O aplicativo ignora fundo e a classe genérica de outros ingredientes. Agrupa pixels da mesma categoria e sugere até seis categorias com área a partir de 2,5% do quadro e média softmax de pelo menos 0,60. Estes cortes experimentais reduzem falsos positivos e podem omitir porções pequenas. A pontuação não é uma probabilidade calibrada. Os exemplos pessoais ficam separados da rede. Somente a confirmação de um alimento altera o diário.

## Teste de integração

Use a imagem 5 da divisão de validação de [EduardoPacheco/FoodSeg103](https://huggingface.co/datasets/EduardoPacheco/FoodSeg103). Em Registrar → Identificar por foto → Galeria, sem exemplos prévios, devem aparecer Arroz e Frango ou pato. O catálogo sugere preparos que precisam de revisão. O cenário foi testado no Android 15 emulado e em Chromium. Oito fotos de validação foram usadas para explorar os cortes. Não formam um conjunto independente de avaliação.

Antes de publicar, monte uma avaliação separada com fotos autorizadas, incluindo arroz com feijão, preparos regionais, iluminação variada e cenas sem comida. Separe por pessoa e refeição antes de treinar, reporte precisão e cobertura por classe e verifique os direitos dos dados de treinamento e dos pesos para a distribuição pretendida.
