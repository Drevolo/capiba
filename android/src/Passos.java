package br.app.capiba;

import android.health.connect.*;
import android.health.connect.datatypes.StepsRecord;
import android.os.OutcomeReceiver;
import java.time.ZonedDateTime;
import java.util.function.Consumer;

// Isola as classes do Android 14 para manter o APK compatível com versões anteriores.
final class Passos {
    static void ler(MainActivity app, Consumer<String> resposta) {
        try {
            HealthConnectManager servico = app.getSystemService(HealthConnectManager.class);
            if (servico == null) { resposta.accept("indisponivel"); return; }
            ZonedDateTime agora = ZonedDateTime.now();
            TimeRangeFilter periodo = new TimeInstantRangeFilter.Builder()
                .setStartTime(agora.toLocalDate().atStartOfDay(agora.getZone()).toInstant())
                .setEndTime(agora.toInstant()).build();
            AggregateRecordsRequest<Long> pedido = new AggregateRecordsRequest.Builder<Long>(periodo)
                .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
            servico.aggregate(pedido, app.getMainExecutor(),
                new OutcomeReceiver<AggregateRecordsResponse<Long>, HealthConnectException>() {
                    public void onResult(AggregateRecordsResponse<Long> dados) {
                        Long total = dados.get(StepsRecord.STEPS_COUNT_TOTAL);
                        resposta.accept(total == null ? "vazio" : total.toString());
                    }
                    public void onError(HealthConnectException erro) { resposta.accept("erro"); }
                });
        } catch (RuntimeException erro) { resposta.accept("erro"); }
    }
}
