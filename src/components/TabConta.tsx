import { useState, type FormEvent } from 'react';
import type { AuthActions, StatusSync } from '../state/useAuth';
import { sincronizacaoConfigurada } from '../services/supabase';

const STATUS: Record<StatusSync, { texto: string; estilo: string }> = {
  desligada: { texto: 'Convidado · dados só neste dispositivo', estilo: 'pill' },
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
  /** No onboarding, permite seguir como convidado sem criar conta. */
  onPular?: () => void;
  rotuloPular?: string;
  etiqueta?: string;
  titulo?: string;
}

export function TabConta({
  auth,
  onVoltar,
  onPular,
  rotuloPular = 'Continuar sem conta (offline)',
  etiqueta = 'SEU ESPAÇO',
  titulo,
}: Props) {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const conflito = auth.conflito;
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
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
      if (!resultado.ok) setErro(resultado.mensagem ?? 'Não foi possível entrar.');
      else {
        setSenha('');
        if (resultado.mensagem) setMensagem(resultado.mensagem);
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <div className="header">
        <div>
          <p className="muted small">{etiqueta}</p>
          <h1>{titulo ?? (auth.user ? 'Sua conta' : 'Entrar no Capiba')}</h1>
        </div>
        <span style={{ fontSize: 32 }} aria-hidden="true">🔐</span>
      </div>

      {onVoltar && (
        <button className="btn btn-ghost btn-sm" type="button" onClick={onVoltar} style={{ marginBottom: 12 }}>
          ← Voltar
        </button>
      )}

      {!sincronizacaoConfigurada ? (
        <div className="card stack">
          <h3>Conta não configurada neste build</h3>
          <p className="muted" style={{ lineHeight: 1.5 }}>
            Esta instalação do Capiba roda somente como convidado, 100% offline. Para ativar contas e
            sincronização entre dispositivos, configure <code>VITE_SUPABASE_URL</code> e{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> e execute <code>supabase/schema.sql</code> no seu
            projeto Supabase.
          </p>
          <div className="notice info">
            Seus registros continuam salvos neste dispositivo e você pode exportar um backup JSON na
            aba Capiba.
          </div>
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
              Confira acima se a sincronização foi concluída. Cada alteração é sincronizada automaticamente; sem internet, o app continua
              funcionando e envia as mudanças quando a conexão voltar. Sair não apaga os dados locais.
              No banco, cada pessoa acessa somente os próprios registros.
            </p>
            <p className="muted small" style={{ lineHeight: 1.55 }}>
              <strong>Segurança:</strong> seu login fica apenas na memória, sem token salvo no
              computador ou celular. Ao fechar ou recarregar o app, a sessão é encerrada e você
              precisará entrar novamente.
            </p>
          </div>
        </div>
      ) : (
        <div className="card stack">
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              aria-pressed={modo === 'entrar'}
              className={`chip ${modo === 'entrar' ? 'active' : ''}`}
              onClick={() => { setModo('entrar'); setErro(''); setMensagem(''); }}
            >
              Já tenho conta
            </button>
            <button
              type="button"
              aria-pressed={modo === 'criar'}
              className={`chip ${modo === 'criar' ? 'active' : ''}`}
              onClick={() => { setModo('criar'); setErro(''); setMensagem(''); }}
            >
              Criar conta
            </button>
          </div>

          <form onSubmit={(e) => void enviar(e)} className="stack" noValidate>
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="auth-senha">Senha (mínimo 6 caracteres)</label>
              <input
                id="auth-senha"
                type="password"
                autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
              />
            </div>
            {erro && <div role="alert" className="notice">{erro}</div>}
            {mensagem && <div role="status" className="notice info">{mensagem}</div>}
            <button className="btn btn-block" type="submit" disabled={enviando}>
              {enviando
                ? 'Aguarde…'
                : modo === 'entrar'
                  ? 'Entrar e sincronizar'
                  : 'Criar conta e sincronizar'}
            </button>
          </form>

          <p className="muted small" style={{ lineHeight: 1.5 }}>
            A conta é <strong>opcional</strong>: você pode continuar usando o Capiba como convidado,
            sem email, senha ou conexão. Seus dados locais são mesclados com a conta ao entrar.
          </p>
        </div>
      )}

      {onPular && (
        <button
          className="btn btn-secondary btn-block"
          type="button"
          disabled={auth.sincronizando || !!conflito}
          onClick={onPular}
          style={{ marginTop: 12 }}
        >
          {rotuloPular}
        </button>
      )}
    </div>
  );
}
