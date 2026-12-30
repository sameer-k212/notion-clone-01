import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileText,
  Menu,
  Moon,
  MoreHorizontal,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { exportPageToMarkdown, getBreadcrumbs } from '../utils/blockHelpers';
import { useTheme } from '../context/ThemeContext';

export default function Topbar({
  pages,
  activePage,
  saveStatus,
  sidebarCollapsed,
  onExpandSidebar,
  onSelectPage,
  onChangePage,
  onDuplicatePage,
  onArchivePage,
  notify,
}) {
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  const crumbs = activePage ? getBreadcrumbs(activePage.id, pages) : [];

  const handleExportMd = () => {
    if (!activePage) return;
    const md = exportPageToMarkdown(activePage);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activePage.title || 'note').replace(/[^a-z0-9-_]+/gi, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported as Markdown');
    setMenuOpen(false);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        {sidebarCollapsed && (
          <button
            className="icon-btn"
            onClick={onExpandSidebar}
            title="Show sidebar"
          >
            <Menu size={17} />
          </button>
        )}

        <nav className="breadcrumbs" aria-label="Breadcrumb">
          {crumbs.map((c, idx) => (
            <span
              key={c.id}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 3, minWidth: 0 }}
            >
              {idx > 0 && <span className="crumb-sep">/</span>}
              <button
                className={`crumb-btn ${idx === crumbs.length - 1 ? 'current' : ''}`}
                onClick={() => onSelectPage(c.id)}
              >
                <span style={{ fontSize: 14 }}>
                  {c.icon || <FileText size={13} style={{ opacity: 0.7 }} />}
                </span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.title || 'Untitled'}
                </span>
              </button>
            </span>
          ))}
        </nav>
      </div>

      {activePage && (
        <div className="topbar-right">
          {saveStatus !== 'saved' && (
            <span className="save-indicator">
              <span
                className={`save-dot ${saveStatus === 'saving' ? 'saving' : 'error'}`}
              />
              {saveStatus === 'saving' ? 'Saving…' : 'Save failed'}
            </span>
          )}

          <button
            className="icon-btn"
            title={activePage.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
            onClick={() => onChangePage({ isFavorite: !activePage.isFavorite })}
          >
            <Star
              size={16}
              fill={activePage.isFavorite ? 'var(--star)' : 'none'}
              color={activePage.isFavorite ? 'var(--star)' : 'currentColor'}
            />
          </button>

          <button
            className="icon-btn"
            title="Toggle light/dark mode"
            onClick={toggleTheme}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <div className="popover-anchor" ref={menuRef}>
            <button
              className="icon-btn"
              title="Page style & actions"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreHorizontal size={17} />
            </button>

            {menuOpen && (
              <div className="popover">
                <div className="popover-label">Font</div>
                <div className="font-grid">
                  {[
                    { id: 'sans', label: 'Sans', sample: 'Ag', fam: 'var(--font-sans)' },
                    { id: 'serif', label: 'Serif', sample: 'Ag', fam: 'var(--font-serif)' },
                    { id: 'mono', label: 'Mono', sample: 'Ag', fam: 'var(--font-mono)' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      className={`font-option ${(activePage.font || 'sans') === f.id ? 'active' : ''}`}
                      onClick={() => onChangePage({ font: f.id })}
                    >
                      <strong style={{ fontFamily: f.fam }}>{f.sample}</strong>
                      <span>{f.label}</span>
                    </button>
                  ))}
                </div>

                <div
                  className="popover-row"
                  onClick={() => onChangePage({ smallText: !activePage.smallText })}
                >
                  <span>Small text</span>
                  <span className={`switch ${activePage.smallText ? 'on' : ''}`} />
                </div>
                <div
                  className="popover-row"
                  onClick={() => onChangePage({ fullWidth: !activePage.fullWidth })}
                >
                  <span>Full width</span>
                  <span className={`switch ${activePage.fullWidth ? 'on' : ''}`} />
                </div>

                <div className="popover-divider" />

                <button
                  className="popover-btn"
                  onClick={() => {
                    onDuplicatePage(activePage.id);
                    setMenuOpen(false);
                  }}
                >
                  <Copy size={14} /> Duplicate page
                </button>
                <button className="popover-btn" onClick={handleExportMd}>
                  <Download size={14} /> Export Markdown
                </button>
                <button
                  className="popover-btn danger"
                  onClick={() => {
                    onArchivePage(activePage.id);
                    setMenuOpen(false);
                  }}
                >
                  <Trash2 size={14} /> Move to Trash
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
