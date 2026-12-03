import { useState, type ReactNode } from 'react';
import { IconClose, IconLogOut, IconMenu } from './Icons';

export interface DashboardNavItem<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
  badge?: string | number;
}

interface DashboardShellProps<T extends string> {
  title: string;
  subtitle: string;
  roleBadge: string;
  items: DashboardNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  onLogout: () => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

export default function DashboardShell<T extends string>({
  title,
  subtitle,
  roleBadge,
  items,
  activeId,
  onSelect,
  onLogout,
  headerActions,
  children,
}: DashboardShellProps<T>) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeItem = items.find((i) => i.id === activeId) ?? items[0];

  const handlePick = (id: T) => {
    onSelect(id);
    setDrawerOpen(false);
  };

  return (
    <div className="bb-dash-wrap bb-fade-in">
      {/* Mobile top bar */}
      <div className="bb-dash-mobile-bar">
        <button
          type="button"
          className="bb-btn bb-btn-outline bb-btn-sm"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open dashboard menu"
        >
          <IconMenu size={18} />
          <span>Menu</span>
        </button>
        <div className="bb-dash-mobile-title">
          <span className="bb-source-badge">{roleBadge}</span>
          <strong>{activeItem?.label}</strong>
        </div>
        <button
          type="button"
          className="bb-btn-ghost"
          onClick={onLogout}
          aria-label="Sign out"
        >
          <IconLogOut size={18} />
        </button>
      </div>

      {/* Mobile horizontal quick switcher */}
      <div className="bb-dash-mobile-pills" role="tablist" aria-label="Dashboard sections">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={activeId === item.id}
            onClick={() => handlePick(item.id)}
            className={`bb-dash-pill ${activeId === item.id ? 'is-active' : ''}`}
          >
            {item.label}
            {item.badge !== undefined && Number(item.badge) > 0 ? ` (${item.badge})` : ''}
          </button>
        ))}
      </div>

      <div className="bb-dash-grid">
        {drawerOpen && (
          <div
            className="bb-drawer-backdrop"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
        )}

        <aside
          className={`bb-dash-sidebar ${drawerOpen ? 'is-open' : ''}`}
          aria-label={`${title} navigation`}
        >
          <div className="bb-dash-sidebar-head">
            <div>
              <span className="bb-source-badge">{roleBadge}</span>
              <h2 className="bb-dash-sidebar-title">{title}</h2>
              <p className="bb-dash-sidebar-sub">{subtitle}</p>
            </div>
            <button
              type="button"
              className="bb-dash-close-btn"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close sidebar"
            >
              <IconClose size={20} />
            </button>
          </div>

          <nav className="bb-dash-nav">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(item.id)}
                className={`bb-dash-nav-btn ${activeId === item.id ? 'is-active' : ''}`}
              >
                <span className="bb-dash-nav-icon">{item.icon}</span>
                <span className="bb-dash-nav-label">{item.label}</span>
                {item.badge !== undefined && Number(item.badge) > 0 && (
                  <span className="bb-dash-badge">{item.badge}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="bb-dash-sidebar-foot">
            <button type="button" className="bb-btn bb-btn-outline bb-btn-full" onClick={onLogout}>
              <IconLogOut size={16} />
              <span>Sign out</span>
            </button>
          </div>
        </aside>

        <section className="bb-dash-main">
          <div className="bb-dash-main-head">
            <div>
              <h1>{activeItem?.label}</h1>
            </div>
            {headerActions && <div className="bb-action-bar">{headerActions}</div>}
          </div>
          <div className="bb-dash-content">{children}</div>
        </section>
      </div>
    </div>
  );
}
