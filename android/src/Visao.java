package br.app.capiba;

import ai.onnxruntime.*;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import java.io.*;
import java.nio.FloatBuffer;
import java.util.Collections;

final class Visao {
    private static final int LADO = 512;
    private static final int AREA = 128 * 128;

    // Uma sessão por processo. O executor serializa as análises do diário.
    private static OrtSession sessao;
    private static synchronized OrtSession carregar(AssetManager assets) throws Exception {
        if (sessao != null) return sessao;
        try (InputStream in = assets.open("comida.onnx");
             ByteArrayOutputStream out = new ByteArrayOutputStream(18000000);
             OrtSession.SessionOptions opts = new OrtSession.SessionOptions()) {
            byte[] buffer = new byte[65536];
            int n;
            while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
            opts.setIntraOpNumThreads(2);
            opts.setInterOpNumThreads(1);
            sessao = OrtEnvironment.getEnvironment().createSession(out.toByteArray(), opts);
            return sessao;
        }
    }

    static String analisar(AssetManager assets, String jpeg) throws Exception {
        byte[] bytes = Base64.decode(jpeg, Base64.DEFAULT);
        BitmapFactory.Options op = new BitmapFactory.Options();
        op.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, op);
        if (op.outWidth != LADO || op.outHeight != LADO) throw new IOException("Dimensões inválidas");
        Bitmap imagem = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        int[] pixels = new int[LADO * LADO];
        imagem.getPixels(pixels, 0, LADO, 0, 0, LADO, LADO);
        imagem.recycle();
        float[] rgb = new float[3 * pixels.length];
        float[] medias = {0.485f, 0.456f, 0.406f}, desvios = {0.229f, 0.224f, 0.225f};
        for (int c=0; c<3; c++) {
            for (int i=0; i<pixels.length; i++) {
                int canal = (pixels[i] >> (16 - c*8)) & 255;
                rgb[i+c*pixels.length] = (canal/255f - medias[c])/desvios[c];
            }
        }
        OrtSession modelo = carregar(assets);
        try (OnnxTensor entrada = OnnxTensor.createTensor(OrtEnvironment.getEnvironment(),
                 FloatBuffer.wrap(rgb), new long[]{1,3,LADO,LADO});
             OrtSession.Result saida = modelo.run(Collections.singletonMap("foto", entrada))) {
            FloatBuffer logits = ((OnnxTensor)saida.get(0)).getFloatBuffer();
            byte[] mapa = new byte[AREA*2];
            for (int i=0; i<AREA; i++) {
                int classe = 0;
                float max = logits.get(i);
                for (int j=1; j<104; j++) {
                    float valor = logits.get(i+j*AREA);
                    if (valor > max) { max = valor; classe = j; }
                }
                if (classe == 0 || classe == 103) continue;
                double soma = 0;
                for (int j=0; j<104; j++) soma += Math.exp(logits.get(i+j*AREA)-max);
                mapa[i] = (byte)classe;
                mapa[i+AREA] = (byte)Math.round(255/soma);
            }
            return Base64.encodeToString(mapa, Base64.NO_WRAP);
        }
    }
}
