package br.app.capiba;

/** Dimensões em dp, calculadas separadamente para cada widget e orientação. */
final class Grade {
    static float progresso(String valor, int meta) {
        if (meta <= 0) return 0;
        try { return Math.max(0, Math.min(1, Integer.parseInt(valor) / (float) meta)); }
        catch (NumberFormatException e) { return 0; }
    }

    final int colunas, linhas, visiveis;

    Grade(int largura, int altura, int quantidade) {
        this(largura, altura, quantidade, false);
    }

    Grade(int largura, int altura, int quantidade, boolean circular) {
        int util = largura - 16 - 36;
        colunas = Math.max(1, Math.min(4, util / 65));
        int capacidadeVertical = Math.max(1, Math.min(10, altura / (circular ? 76 : 54)));
        visiveis = largura < 100 ? 0 : Math.min(quantidade, colunas * capacidadeVertical);
        linhas = Math.max(1, (visiveis + colunas - 1) / colunas);
    }
}
