package br.app.capiba;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;

public class Privacidade extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        new AlertDialog.Builder(this).setTitle("Passos no Capiba")
            .setMessage("O Capiba lê apenas o total de passos de hoje no Health Connect enquanto está aberto. "
                + "A contagem fica neste aparelho, sem envio ao servidor. Se você escolher Passos no widget, "
                + "o último total fica salvo e visível na tela inicial. Desconecte em Hoje para remover o total "
                + "e revogue a permissão nas configurações do Health Connect.")
            .setPositiveButton("Fechar", (dialog, id) -> finish()).setOnCancelListener(d -> finish()).show();
    }
}
