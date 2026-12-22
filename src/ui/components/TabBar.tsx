import { Chart, Person, Target } from './Icons';

export type Tab = 'start' | 'stats' | 'profile';

const TABS: { id: Tab; label: string; Icon: typeof Target }[] = [
  { id: 'start', label: 'Spelen', Icon: Target },
  { id: 'stats', label: 'Statistieken', Icon: Chart },
  { id: 'profile', label: 'Profiel', Icon: Person },
];

export function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Hoofdmenu">
      <div className="tabbar__inner">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`tab press${tab === id ? ' tab--on' : ''}`}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => onTab(id)}
          >
            <Icon size={24} />
            <span className="tab__label">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
