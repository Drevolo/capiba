import { useState, type ReactNode } from 'react';
import { CircleHelp, Utensils, ChartNoAxesCombined, Footprints, X, type LucideIcon } from 'lucide-react';
import { Modal } from './Modal';

export function Marca() {
  return <div className="brand"><img alt="" src={import.meta.env.VITE_ANDROID_LOGO || import.meta.env.BASE_URL + 'icon.svg'} />Capiba</div>;
}

const recursos: [LucideIcon, string, string][] = [
  [Utensils, 'Registre suas refeições', 'Busque o alimento e escolha a porção em gramas ou medidas caseiras.'],
  [Footprints, 'Inclua o movimento', 'Anote seus treinos e acompanhe o tempo de atividade da semana.'],
  [ChartNoAxesCombined, 'Veja sua evolução', 'Confira seus registros e metas na aba Insights. No Modo Leve, você pode acompanhar hábitos sem definir uma meta calórica.'],
];

export function BoasVindas({ children }: { children: ReactNode }) {
  const [ajuda, setAjuda] = useState(false);
  return (
    <div className="welcome">
      <header className="welcome-top">
        <Marca />
        <button className="help" onClick={() => setAjuda(true)} type="button">
          <CircleHelp size={19} /> Como funciona
        </button>
      </header>
      <main className="welcome-body">
        <section className="intro" aria-label="Conheça o Capiba">
          <h2>Comer bem,<br /><em>no seu ritmo.</em></h2>
          <p>Registre refeições, acompanhe seus treinos e crie hábitos saudáveis com leveza.</p>
          <img className="hero" src={import.meta.env.VITE_ANDROID_MASCOTE || import.meta.env.BASE_URL + 'capiba.webp'}
            alt="Capiba com uma laranja na cabeça e uma tigela de salada" fetchPriority="high" />
        </section>
        <section className="access">{children}</section>
      </main>
      {ajuda && <Modal label="Como funciona" onFechar={() => setAjuda(false)}>
        <div className="row-between">
          <h2>Como funciona</h2>
          <button className="icon-btn" aria-label="Fechar" onClick={() => setAjuda(false)}><X /></button>
        </div>
        <p>Crie uma conta e responda às perguntas sobre sua rotina para personalizar o diário.</p>
        {recursos.map(([Icone, titulo, texto]) => (
          <div key={titulo} className="benefit">
            <Icone size={23} />
            <div><h3>{titulo}</h3><p className="muted">{texto}</p></div>
          </div>
        ))}
        <p className="muted">As estimativas do Capiba não substituem orientação profissional.</p>
        <button className="btn" type="button" onClick={() => setAjuda(false)}>Entendi</button>
      </Modal>}
    </div>
  );
}
