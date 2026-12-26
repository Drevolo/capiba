import { useEffect, useState } from 'react';
import { Bell, Droplets, Utensils, Dumbbell, Scale, Flame, Volume2, Plus, X } from 'lucide-react';

declare global {
  interface Window {
    CapibaAndroid?: {
      pronto(): void;
      identificar?(jpeg: string, id: number): void;
      passos?(solicitar: boolean, pedido: number): void;
      ajustesPassos?(): void;
      hora(tipo: number): string;
      salvar(agua: string, refeicao: string, treino: string, peso: boolean, sequencia: string, gotas: boolean): void;
      gotas?(): boolean;
      diario?(conta: string, nome: string, dia: string, ml: number, meta: number, agua: boolean, dias: number, ativo: boolean): void;
      aguaPendente?(conta: string): string;
      confirmarAgua?(conta: string, ids: string): void;
      peso?(dia: string): void;
      desligarLembretes?(): void;
      testar(): void;
      ajustes(): void;
      widget(): void;
      resumo?(json: string): void;
      exportar(json: string): void;
    };
  }
}

const opcoes = [
  { nome: 'Água', padrao: ['10:00', '12:00', '14:00', '16:00', '18:00', '20:00'], icone: Droplets },
  { nome: 'Refeição', padrao: ['12:00', '19:00', '08:00', '16:00'], icone: Utensils },
  { nome: 'Treino', padrao: ['18:00', '07:00'], icone: Dumbbell },
];
const limite = 12;
function sugestao(atuais: string[], padrao: string[]) {
  const livres = padrao.filter(h => !atuais.includes(h));
  if (livres.length) return livres[0];
  return Array.from({ length: 24 }, (_, i) => String((i + 8) % 24).padStart(2, '0') + ':00')
    .find(h => !atuais.includes(h))!;
}

const mensagens = {
  salvo: 'Preferências salvas neste celular.',
  teste: 'Notificação enviada. Confira a barra de notificações.',
  bloqueado: 'Permita as notificações do Capiba nos ajustes do Android e tente novamente.',
  manual: 'Pressione uma área livre da tela inicial, escolha Widgets e procure Capiba.',
};

export function Celular() {
  const app = window.CapibaAndroid;
  const [horas, definir] = useState(() => opcoes.map((_, i) => (app?.hora(i) || '').split(',').filter(Boolean)));
  const [peso, definirPeso] = useState(() => !!app?.hora(3));
  const [sequencia, atualizarHora] = useState(() => app?.hora(4) || '');
  const [fogo, ativarFogo] = useState(!!sequencia);
  const [gotas, alterarSom] = useState(() => app?.gotas?.() ?? false);
  const [aviso, informar] = useState('');
  useEffect(() => {
    function receber(evento: Event) {
      const codigo = (evento as CustomEvent<keyof typeof mensagens>).detail;
      informar(mensagens[codigo] ?? '');
    }
    window.addEventListener('capiba:aviso', receber);
    return () => window.removeEventListener('capiba:aviso', receber);
  }, []);
  if (!app) return null;
  function mudar(i: number, hora: string[]) {
    informar('');
    definir(anterior => anterior.map((h, j) => j === i ? hora : h));
  }
  return (
    <section className="card stack celular" aria-label="Neste celular">
      <h3><Bell size={20} /> Lembretes diários</h3>
      <p className="small muted">Escolha até {limite} horários por atividade. Os avisos se repetem todos os dias.</p>
      {opcoes.map(({ nome, padrao, icone: Icone }, i) => {
        const lista = horas[i];
        const ativo = lista.length > 0;
        const repetido = new Set(lista).size !== lista.length;
        const adicionar = () => mudar(i, [...lista, sugestao(lista, padrao)]);
        return (
          <div className="agenda" key={nome}>
            <div className="row-between">
              <label><input type="checkbox" checked={ativo}
                onChange={e => mudar(i, e.target.checked ? [padrao[0]] : [])} /><Icone size={17} />{nome}</label>
              {ativo && <span className="small muted">{lista.length} de {limite}</span>}
            </div>
            {ativo && <>
              <div className="horas">
                {lista.map((hora, j) => (
                  <div className="hora" key={j}>
                    <input type="time" required aria-label={nome + ' • horário ' + (j + 1)}
                      value={hora} onChange={e => mudar(i, lista.map((h, k) => k === j ? e.target.value : h))} />
                    <button type="button" aria-label={'Remover horário ' + (j + 1) + ' de ' + nome.toLowerCase()}
                      onClick={() => mudar(i, lista.filter((_, k) => k !== j))}><X size={17} /></button>
                  </div>
                ))}
              </div>
              {lista.includes('') ? <p role="alert">Preencha ou remova o horário vazio.</p>
                : repetido && <p role="alert">Escolha horários diferentes para {nome.toLowerCase()}.</p>}
              {lista.length < limite && <button type="button" className="chip mais-hora"
                aria-label={'Adicionar horário de ' + nome.toLowerCase()} onClick={adicionar}>
                <Plus size={16} /> Adicionar horário
              </button>}
            </>}
          </div>
        );
      })}
      <div className="agenda">
        <label><input type="checkbox" checked={peso} onChange={e => {
          definirPeso(e.target.checked);
          informar('');
        }} /><Scale size={17} />Peso</label>
        <p className="small muted">Todos os dias às 12h. Às 20h, só se o peso de hoje ainda não estiver registrado.</p>
      </div>
      <div className="agenda">
        <div className="row-between">
          <label><input type="checkbox" checked={fogo} onChange={e => {
            ativarFogo(e.target.checked);
            if (!sequencia) atualizarHora('19:30');
            informar('');
          }} /><Flame size={17} />Sequência</label>
          {fogo && <input type="time" required aria-label="Horário da sequência" value={sequencia}
            onChange={e => { atualizarHora(e.target.value); informar(''); }} />}
        </div>
        <p className="small muted">Só avisa se houver uma sequência e faltar o registro de hoje.</p>
      </div>
      <div className="agenda">
        <label><input type="checkbox" checked={gotas} onChange={e => {
          alterarSom(e.target.checked); informar('');
        }} /><Volume2 size={17} />Som de gotas do Capiba</label>
        <p className="small muted">Salve e toque em Enviar teste para ouvir. O volume e o modo silencioso seguem os ajustes do Android.</p>
      </div>
      <button className="btn" type="button"
        disabled={(fogo && !sequencia) || horas.some(lista => lista.includes('') || new Set(lista).size !== lista.length)}
        onClick={() => {
          const listas = horas.map(lista => [...lista].sort());
          definir(listas);
          app.salvar(listas[0].join(','), listas[1].join(','), listas[2].join(','), peso, fogo ? sequencia : '', gotas);
        }}>Salvar lembretes</button>
      {aviso && <p className="notice info" role="status">{aviso}</p>}
      <div className="row wrap">
        <button type="button" className="chip" onClick={() => app.testar()}>Enviar teste</button>
        <button type="button" className="chip" onClick={() => app.ajustes()}>Ajustes do Android</button>
      </div>
      <p className="small muted">O Android pode atrasar avisos para economizar bateria. Sair da conta desativa os horários neste aparelho.</p>
    </section>
  );
}
