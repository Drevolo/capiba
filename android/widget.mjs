// Compila todos os formatos em XML. O launcher recebe uma única árvore estática por widget.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pasta = process.argv[2];
for (const escuro of [false, true]) {
  const tema = escuro ? 'escuro' : 'claro';
  const fundo = escuro ? 'fundo_escuro' : 'fundo';
  const detalhe = escuro ? '#C2DECD' : '#43675D';
  const destaque = escuro ? '#FFC383' : '#216947';

  function campo(id, tamanho, altura, forte = false) {
    return `<TextView android:id="@+id/${id}" android:layout_width="match_parent"
      android:layout_height="${altura}dp" android:layout_weight="1" android:gravity="center"
      android:textColor="${forte ? destaque : detalhe}" android:textStyle="${forte ? 'bold' : 'normal'}"
      android:includeFontPadding="false" android:maxLines="1" android:autoSizeTextType="uniform"
      android:autoSizeMinTextSize="8sp" android:autoSizeMaxTextSize="${tamanho}sp" android:autoSizeStepGranularity="1sp"/>`;
  }

  for (let colunas = 1; colunas <= 4; colunas++) {
    let xml = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
      android:id="@+id/hoje" android:orientation="horizontal" android:gravity="center"
      android:paddingHorizontal="8dp" android:background="@drawable/${fundo}"
      android:layout_width="match_parent" android:layout_height="match_parent">
      <LinearLayout android:id="@+id/logo" android:layout_width="36dp" android:layout_height="wrap_content"
          android:gravity="center" android:orientation="vertical">
        <ImageView android:layout_width="28dp" android:layout_height="26dp" android:layout_weight="1" android:src="@drawable/capiba" android:contentDescription="Capiba"/>
        <TextView android:id="@+id/data" android:layout_width="match_parent" android:layout_height="12dp"
            android:gravity="center" android:includeFontPadding="false" android:autoSizeTextType="uniform"
            android:autoSizeMinTextSize="7sp" android:autoSizeMaxTextSize="10sp" android:maxLines="1" android:textColor="${detalhe}"/>
        <TextView android:id="@+id/sequencia" android:layout_width="match_parent" android:layout_height="14dp"
            android:gravity="center" android:includeFontPadding="false" android:autoSizeTextType="uniform"
            android:autoSizeMinTextSize="7sp" android:autoSizeMaxTextSize="12sp" android:maxLines="1"
            android:textStyle="bold" android:textColor="${destaque}"/>
      </LinearLayout>
      <LinearLayout android:id="@+id/indicadores" android:layout_width="0dp" android:layout_weight="1" android:layout_height="match_parent" android:orientation="vertical">`;
    for (let i = 0; i < 10; i++) {
      if (i % colunas === 0) xml += `<LinearLayout android:id="@+id/linha${Math.floor(i/colunas)}"
        android:layout_width="match_parent" android:layout_height="0dp" android:layout_weight="1" android:orientation="horizontal">`;
      xml += `<LinearLayout android:id="@+id/item${i}" android:layout_width="0dp" android:layout_height="match_parent"
        android:layout_weight="1" android:gravity="center" android:orientation="vertical">
        <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical">
          ${campo('nome'+i,12,15)}
          <ImageView android:id="@+id/anel${i}" android:layout_width="match_parent" android:layout_height="62dp"
              android:layout_weight="5" android:visibility="gone" android:scaleType="fitCenter"/>
          ${campo('valor'+i,18,22,true)}${campo('unidade'+i,11,14)}
        </LinearLayout>
        </LinearLayout>`;
      if ((i+1) % colunas === 0 || i === 9) xml += '</LinearLayout>';
    }
    writeFileSync(join(pasta, `resumo_${tema}_${colunas}.xml`), xml + '</LinearLayout></LinearLayout>');
  }
}
