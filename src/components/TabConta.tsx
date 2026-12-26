import { Mail, LockKeyhole, Eye, EyeOff, ArrowRight, ShieldCheck, CircleUserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { AuthActions, StatusSync } from '../state/useAuth';
import { avisoRetornoEmail, sincronizacaoConfigurada } from '../services/supabase';
import { cofre } from '../services/sessaoAndroid';

const STATUS: Record<StatusSync, { texto: string; estilo: string }> = {
  desligada: { texto: 'Verificando acesso', estilo: 'pill' },
  sincronizado: { texto: 'Sincronizado com sua conta', estilo: 'pill' },
  sincronizando: { texto: 'Sincronizando…', estilo: 'pill' },
  pendente: { texto: 'Alterações pendentes', estilo: 'pill accent' },
  erro: { texto: 'Não foi possível sincronizar', estilo: 'pill accent' },
};

const campos: Record<string, string> = {
  nome: 'Nome', idade: 'Idade', objetivo: 'Objetivo', peso_kg: 'Peso (kg)',
  altura_cm: 'Altura (cm)', peso_atual_kg: 'Peso atual (kg)', peso_desejado_kg: 'Peso desejado (kg)',
  ml: 'Água (ml)', metaAguaMl: 'Meta de água (ml)', date: 'Data', quantidade: 'Quantidade',
  unidade: 'Unidade', duracaoMin: 'Duração (min)', distanciaKm: 'Distância (km)',
  intensidade: 'Intensidade', observacoes: 'Observações', metaMinutosSemana: 'Minutos por semana',
  mostrarContador: 'Mostrar contador', mostrarAgua: 'Mostrar água', riscoFlags: 'Triagem',
  metaOverride: 'Metas personalizadas', somarTreinoNaMeta: 'Incluir treino na meta',
  jejuns: 'Jejum', habitos: 'Hábitos', inicio: 'Início', horas: 'Horas', encerradoEm: 'Fim',
  revisaoEm: 'Data de revisão', dados: 'Dados pessoais', proteina_g: 'Proteína (g)',
  atividade: 'Atividade', sexo: 'Sexo', kcal: 'Calorias', nutrients: 'Nutrientes',
};

function resumo(valor: unknown): string {
  if (valor == null) return 'Removido';
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (Array.isArray(valor)) return valor.map(resumo).join(', ') || 'Nenhum';
  if (typeof valor === 'object') {
    return Object.entries(valor)
      .filter(([k, v]) => v != null && k !== 'fotoUri' && k !== 'id')
      .map(([k, v]) => (campos[k] ?? k) + ' · ' + resumo(v)).join('\n');
  }
  return String(valor);
}

interface Props {
  auth: AuthActions;
  onVoltar?: () => void;
}

export function TabConta({
  auth,
  onVoltar,
}: Props) {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [visivel, setVisivel] = useState(false);
  const [senha, setSenha] = useState('');
  const conflito = auth.conflito;
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState(auth.user ? '' : avisoRetornoEmail);
  const [enviando, setEnviando] = useState(false);

  const [pausaCadastro, setPausaCadastro] = useState(false);
  useEffect(() => {
    if (!pausaCadastro) return;
    // Pausa local contra reenvios seguidos. A cota real é controlada pelo servidor.
    const timer = window.setTimeout(() => setPausaCadastro(false), 60_000);
    return () => window.clearTimeout(timer);
  }, [pausaCadastro]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando || (modo === 'criar' && pausaCadastro)) return;
    setErro('');
    setMensagem('');
    const em = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setErro('Informe um email válido.');
      return;
    }
    if (senha.length < 6) {
      setErro('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    setEnviando(true);
    try {
      const resultado = modo === 'entrar' ? await auth.entrar(em, senha) : await auth.cadastrar(em, senha);
      if (!resultado.ok) {
        if (resultado.limiteEmail) {
          setPausaCadastro(true);
          setModo('entrar');
          setSenha('');
        }
        setErro(resultado.mensagem ?? 'Não foi possível entrar.');
      } else {
        setSenha('');
        if (resultado.mensagem) {
          setMensagem(resultado.mensagem);
          setModo('entrar');
        }
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <div className="header">
        <div>
          {auth.user && <p className="muted small">SEU ESPAÇO</p>}
          <h1>{auth.user ? 'Sua conta' : modo === 'entrar' ? 'Entrar no Capiba' : 'Crie sua conta'}</h1>
          {!auth.user && <p className="access-sub">{modo === 'entrar'
            ? 'Que bom ter você por aqui!'
            : 'Comece seu diário com um perfil feito para você.'}</p>}
        </div>
        {auth.user && <CircleUserRound size={32} />}
      </div>

      {onVoltar && (
        <button className="btn btn-ghost btn-sm" type="button" onClick={onVoltar} style={{ marginBottom: 12 }}>
          ← Voltar
        </button>
      )}

      {!sincronizacaoConfigurada ? (
        <div className="card stack">
          <h3>Login indisponível</h3>
          <p role="alert">A autenticação ainda não foi configurada. O acesso ao diário está bloqueado.</p>
        </div>
      ) : auth.user ? (
        <div className="stack">
          <div className="card stack">
            <div className="row-between">
              <h3>Conectado</h3>
              <span role="status" className={STATUS[auth.status].estilo}>{STATUS[auth.status].texto}</span>
            </div>
            <div className="row-between">
              <span className="muted small">Email</span>
              <span className="bold small">{auth.user.email}</span>
            </div>
            {auth.erroSync && <div role="alert" className="notice">{auth.erroSync}</div>}
            {conflito && (
              <section className="stack conflito">
                <h3>{conflito.grupo} · {Object.hasOwn(campos, conflito.chave) ? campos[conflito.chave] : conflito.chave}</h3>
                {(['local', 'remoto'] as const).map(lado => (
                  <div key={lado}>
                    <pre tabIndex={0}>{resumo(conflito[lado])}</pre>
                    <button className="btn btn-secondary" type="button"
                      onClick={() => auth.resolverConflito(lado)}>
                      {lado === 'local' ? 'Usar versão deste aparelho' : 'Usar versão da conta'}
                    </button>
                  </div>
                ))}
              </section>
            )}
            <div className="row" style={{ marginTop: 6 }}>
              <button
                className="btn btn-secondary grow"
                type="button"
                disabled={auth.sincronizando}
                onClick={() => void auth.sincronizarAgora()}
              >
                {auth.sincronizando ? 'Sincronizando…' : 'Sincronizar agora'}
              </button>
              <button className="btn btn-danger" type="button" onClick={() => void auth.sair()}>
                Sair
              </button>
            </div>
          </div>

          <div className="card">
            <h3>Como seus dados ficam</h3>
            <p className="muted small" style={{ marginTop: 8, lineHeight: 1.55 }}>
              O diário abre após a primeira sincronização. Durante uma sessão válida, você pode
              registrar alterações sem internet. Elas serão enviadas quando a conexão voltar.
              Sair bloqueia o acesso e mantém o diário salvo neste dispositivo.
            </p>
            <p className="muted small" style={{ lineHeight: 1.55 }}>
              {cofre
                ? 'Sua sessão fica protegida neste celular. Para exigir a senha na próxima abertura, toque em Sair.'
                : 'Seu login fica apenas na memória da aba. Ao fechar ou recarregar a página, você precisará entrar novamente.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="access-form">
          <div className="switcher">
            <button
              type="button"
              disabled={enviando}
              aria-pressed={modo === 'entrar'}
              className={`chip ${modo === 'entrar' ? 'active' : ''}`}
              onClick={() => { setModo('entrar'); setVisivel(false); setErro(''); setMensagem(''); }}
            >
              Já tenho conta
            </button>
            <button
              type="button"
              disabled={enviando || pausaCadastro}
              aria-pressed={modo === 'criar'}
              className={`chip ${modo === 'criar' ? 'active' : ''}`}
              onClick={() => { setModo('criar'); setVisivel(false); setErro(''); setMensagem(''); }}
            >
              Criar conta
            </button>
          </div>

          <form onSubmit={(e) => void enviar(e)} className="stack" noValidate>
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <div className="control"><Mail size={20} />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                required
              /></div>
            </div>
            <div className="field">
              <label htmlFor="auth-senha">Senha</label>
              <div className="control"><LockKeyhole size={19} />
              <input
                id="auth-senha"
                type={visivel ? 'text' : 'password'}
                autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder={modo === 'criar' ? 'Mínimo de 6 caracteres' : 'Digite sua senha'}
                required
                minLength={6}
              />
              <button type="button" className="reveal" onClick={() => setVisivel(!visivel)}
                aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}>
                {visivel ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
              </div>
            </div>
            {erro && <div role="alert" className="notice">{erro}</div>}
            {mensagem && <div role="status" className="notice info">{mensagem}</div>}
            <button className="btn btn-block" type="submit" disabled={enviando}>
              {enviando
                ? 'Aguarde…'
                : modo === 'entrar'
                  ? 'Entrar e sincronizar'
                  : 'Criar conta e sincronizar'}
              {!enviando && <ArrowRight size={20} />}
            </button>
          </form>

          <p className="access-note">
            <ShieldCheck size={18} />
            {modo === 'criar' ? 'Confirme seu email para configurar seu perfil.'
              : cofre ? 'Você continuará conectado neste celular.' : 'Sua sessão termina ao recarregar a página.'}
          </p>
        </div>
      )}
    </div>
  );
}
