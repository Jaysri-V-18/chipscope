import React, { useEffect } from 'react';

export const ENGINEER_NAV_ITEMS = [
  { id: 'roofline', label: 'Roofline and Advisor' },
  { id: 'pareto', label: 'Rejected designs and Pareto' },
  { id: 'cost', label: 'Cost Lab' },
  { id: 'validation', label: 'Validation' },
  { id: 'cache', label: 'Cache' },
  { id: 'gpu', label: 'GPU Warp' },
  { id: 'pipeline', label: 'Pipeline' },
];

function NavButton({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex w-full items-center rounded-lg border px-3 py-2 text-left text-sm transition ${
        active
          ? 'border-si-accent si-tint-accent font-semibold text-si-text'
          : 'border-transparent text-si-muted hover:border-si-border hover:bg-si-surface-muted hover:text-si-text'
      }`}
    >
      {label}
    </button>
  );
}

/**
 * Left navigation sidebar (desktop fixed ~220px column; mobile slide-over drawer < 768px).
 */
export default function Sidebar({
  activeView,
  onSelectView,
  onStartDemo,
  demoActive,
  mobileOpen,
  onCloseMobile,
  theme,
  onToggleTheme,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handlePick = (viewId) => {
    onSelectView(viewId);
    onCloseMobile();
  };

  const handleDemoClick = () => {
    onStartDemo();
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-4">
        {/* App name + Start demo */}
        <div className="space-y-3 border-b border-si-border pb-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-lg font-bold tracking-tight text-si-text">
                ChipScope
              </div>
              <div className="text-[11px] text-si-muted">
                Educational chip explorer
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg border border-si-border px-2 py-1 text-xs text-si-muted hover:text-si-text md:hidden"
            >
              ✕
            </button>
          </div>

          <button
            type="button"
            onClick={handleDemoClick}
            className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
              demoActive
                ? 'border-si-success si-tint-success text-si-text'
                : 'border-si-accent si-tint-accent text-si-text hover:opacity-90'
            }`}
          >
            {demoActive ? 'Restart demo' : 'Start demo'}
          </button>
        </div>

        {/* Top-to-bottom navigation */}
        <nav aria-label="Main navigation" className="space-y-1">
          <NavButton
            label="Home"
            active={activeView === 'home'}
            onClick={() => handlePick('home')}
          />

          <div className="px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-si-muted">
            For engineers
          </div>

          {ENGINEER_NAV_ITEMS.map((item) => (
            <NavButton
              key={item.id}
              label={item.label}
              active={activeView === item.id}
              onClick={() => handlePick(item.id)}
            />
          ))}

          <div className="pt-3">
            <NavButton
              label="Assumptions"
              active={activeView === 'assumptions'}
              onClick={() => handlePick('assumptions')}
            />
          </div>
        </nav>
      </div>

      {/* Theme switch */}
      <div className="border-t border-si-border pt-3">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch theme (current: ${theme === 'light' ? 'Light' : 'Dark'})`}
          className="flex w-full items-center justify-between rounded-lg border border-si-border bg-si-bg px-3 py-2 text-xs font-medium text-si-text transition hover:border-si-accent"
        >
          <span className="flex items-center gap-2">
            {theme === 'light' ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 text-si-winner"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 text-si-accent"
                aria-hidden="true"
              >
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
            <span>Theme</span>
          </span>
          <span className="font-mono text-si-accent">
            {theme === 'light' ? 'Light' : 'Dark'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar (~220px) */}
      <aside className="hidden border-r border-si-border bg-si-surface md:sticky md:top-0 md:block md:h-screen md:w-[220px] md:shrink-0 md:overflow-y-auto">
        {navContent}
      </aside>

      {/* Mobile drawer (< 768px) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[240px] max-w-[80vw] overflow-y-auto border-r border-si-border bg-si-surface shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
