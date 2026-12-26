// Worker dedicado. A única entrada variável são os pixels da foto local.
importScripts('./ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./', self.location.href).href;
let sessao;

self.onmessage = async ({ data: rgba }) => {
  try {
    const tamanho = 512 * 512;
    const entrada = new Float32Array(3*tamanho);
    const medias = [0.485, 0.456, 0.406], desvios = [0.229, 0.224, 0.225];
    for (let c=0; c<3; c++) {
      for (let i=0; i<tamanho; i++) {
        entrada[i+c*tamanho] = (rgba[4*i+c] / 255 - medias[c]) / desvios[c];
      }
    }
    sessao ??= await ort.InferenceSession.create('./comida.onnx', { executionProviders: ['wasm'] });
    const saidas = await sessao.run({ foto: new ort.Tensor('float32', entrada, [1,3,512,512]) });
    const mapa = saidas[sessao.outputNames[0]].data;
    const n = 128*128;
    const classe = new Uint8Array(n);
    const peso = new Float32Array(n);
    for (let i=0; i<n; i++) {
      let melhor = mapa[i];
      for (let j=1; j<104; j++) {
        if (mapa[i+j*n] > melhor) { melhor = mapa[i+j*n]; classe[i] = j; }
      }
      if (!classe[i] || classe[i] === 103) continue;
      let soma = 0;
      for (let j=0; j<104; j++) soma += Math.exp(mapa[i+j*n]-melhor);
      peso[i] = 1/soma;
    }
    self.postMessage({ classe, peso }, [classe.buffer, peso.buffer]);
  } catch (erro) {
    console.warn('Capiba Visão', erro.message);
    self.postMessage({ falha: true });
  }
};
