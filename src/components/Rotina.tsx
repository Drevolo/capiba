import { useEffect, useState } from 'react';
import { ChevronRight, MoonStar, Sprout, X } from 'lucide-react';
import type { JanelaJejum, UserProfile } from '../types';
import { hojeISO } from '../domain/dates';
import { DURACOES, emCurso, fim, HABITOS, HORA, LIMITE_JANELAS, permiteJejum, relogio } from '../domain/jejum';
import { Modal } from './Modal';

const horario = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

interface Props {
  perfil: UserProfile;
  salvar: (patch: Partial<UserProfile>) => void;
}

export function Rotina({ perfil, salvar }: Props) {
  const [aberto, abrir] = useState(false);
  const [agora, atualizar] = useState(Date.now);
  const lista = perfil.jejuns ?? [];
  const ultimo = lista[0];
  const [horas, escolher] = useState<JanelaJejum['horas']>(ultimo?.horas ?? 12);
  const ativo = emCurso(ultimo, agora);
  const permitido = permiteJejum(perfil);
  const hoje = hojeISO(new Date(agora));
  const feitos = perfil.habitos?.dia === hoje ? perfil.habitos.feitos : [];
  const previsto = agora + horas * HORA;
  const historico = ativo ? lista.slice(1) : lista;
  const futuro = ultimo && ultimo.inicio > agora;

  useEffect(() => {
    const atualizarHora = () => atualizar(Date.now());
    const id = window.setInterval(atualizarHora, ativo ? 1000 : 30000);
    document.addEventListener('visibilitychange', atualizarHora);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', atualizarHora);
    };
  }, [ativo]);

  function iniciar() {
    const inicio = Date.now();
    if (!permitido || (ultimo && fim(ultimo) > inicio)) return;
    atualizar(inicio);
    salvar({ jejuns: [{ inicio, horas }, ...lista].slice(0, LIMITE_JANELAS) });
    abrir(false);
  }

  function encerrar() {
    const instante = Date.now();
    atualizar(instante);
    if (emCurso(ultimo, instante)) {
      salvar({ jejuns: [{ ...ultimo, encerradoEm: instante }, ...lista.slice(1)] });
    }
    abrir(false);
  }

  function marcar(id: string) {
    const dia = hojeISO();
    const atuais = perfil.habitos?.dia === dia ? perfil.habitos.feitos : [];
    salvar({ habitos: { dia, feitos: atuais.includes(id) ? atuais.filter(h => h !== id) : [...atuais, id] } });
  }

  return (
    <section className="card rotina" aria-label="Minha rotina">
      <details>
        <summary><Sprout size={20} /> Hábitos de hoje <span>{feitos.length} de {Object.keys(HABITOS).length}</span><ChevronRight size={18} /></summary>
        {Object.entries(HABITOS).map(([id, texto]) => (
          <label key={id}><input type="checkbox" checked={feitos.includes(id)} onChange={() => marcar(id)} />{texto}</label>
        ))}
      </details>
      {(permitido || ativo) && (
        <div className="janela">
          <button type="button" className="ver-jejum" onClick={() => { atualizar(Date.now()); abrir(true); }}>
            <MoonStar size={21} />
            <span><strong>Jejum intermitente</strong>
              <small>{ativo ? 'Término às ' + horario.format(fim(ultimo)) : ultimo ? 'Ver histórico e opções' : 'Opcional · Conheça as janelas'}</small>
            </span>
            <ChevronRight size={18} />
          </button>
          {ativo && <>
            <progress aria-label="Tempo decorrido" max={ultimo.horas * HORA} value={agora - ultimo.inicio} />
            <div className="row-between">
              <strong role="timer">{relogio(fim(ultimo) - agora)} restantes</strong>
              <button type="button" className="chip" onClick={encerrar}>Encerrar jejum</button>
            </div>
          </>}
        </div>
      )}
      {aberto && (
        <Modal label="Jejum intermitente" onFechar={() => abrir(false)}>
          <div className="row-between">
            <h2>Jejum intermitente</h2>
            <button className="chip" type="button" aria-label="Fechar" onClick={() => abrir(false)}><X size={18} /></button>
          </div>
          {ativo ? <>
            <p>Início às {horario.format(ultimo.inicio)} · Término às {horario.format(fim(ultimo))}</p>
            <p>Se sentir mal-estar, interrompa o jejum. Encerre o contador quando voltar a comer.</p>
            <button className="btn" type="button" onClick={encerrar}>Encerrar agora</button>
          </> : permitido && !futuro ? <>
            <p>O jejum é opcional. Para perder peso, ele pode ter resultados semelhantes aos de outras estratégias alimentares.</p>
            <div className="duracoes" role="group" aria-label="Duração do jejum">
              {DURACOES.map(h => (
                <button key={h} type="button" aria-pressed={h === horas}
                  className={h === horas ? 'chip active' : 'chip'} onClick={() => escolher(h)}>{h} h</button>
              ))}
            </div>
            <div className="previsao" aria-live="polite">
              <strong>{horas} h de jejum · {24 - horas} h para refeições</strong>
              <p>Se começar agora, termina {hojeISO(new Date(previsto)) === hoje ? 'hoje' : 'amanhã'} às {horario.format(previsto)}.</p>
            </div>
            <p className="small">Consulte um profissional antes de começar, especialmente se usa medicamentos. Evite o jejum na gravidez, na amamentação, com diabetes, doença renal, baixo peso ou histórico de transtorno alimentar. Pare se sentir mal.</p>
            <p className="small muted">O contador termina sozinho. Se comer antes, encerre manualmente. Suas metas de alimentação continuam iguais.</p>
            <button className="btn" type="button" onClick={iniciar}>Iniciar jejum de {horas} h</button>
          </> : <p>Confira seu perfil e a data do dispositivo antes de iniciar outra janela.</p>}
          {historico.length > 0 && <div>
            <h3>Janelas recentes</h3>
            {historico.map(j => <div key={j.inicio} className="registro-janela">
              <span>{diaMes.format(j.inicio)} · {horario.format(j.inicio)} – {horario.format(fim(j))}</span>
              <small>{j.encerradoEm == null ? 'Fim automático' : 'Fim manual'}</small>
            </div>)}
          </div>}
        </Modal>
      )}
    </section>
  );
}
