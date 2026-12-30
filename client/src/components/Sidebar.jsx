import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronsLeft,
  FileText,
  LogOut,
  Moon,
  Plus,
  Search,
  SquarePen,
  Sun,
  Trash2,
} from 'lucide-react';
import { buildPageTree } from '../utils/blockHelpers';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import PageTreeItem from './PageTreeItem';

export default function Sidebar({
  pages,
  activePageId,
  collapsed,
  width,
  onResize,
  onCollapse,
  onSelectPage,
  onCreatePage,
  onDuplicatePage,
  onArchivePage,
  onDropPage,
  onOpenSearch,
  onOpenTrash,
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [rootDropActive, setRootDropActive] = useState(false);
  const [resizing, setResizing] = useState(false);
  const seenParentsWithKidsRef = useRef(new Set());

  const childrenMap = useMemo(() => buildPageTree(pages), [pages]);
  const rootPages = childrenMap.get('root') || [];
  const favorites = useMemo(() => pages.filter((p) => p.isFavorite), [pages]);

  // Auto-expand parents when they first appear with children (e.g. initial load or new sub-page)
  useEffect(() => {
    const newlyWithKids = [];
    for (const p of pages) {
      if ((childrenMap.get(p.id) || []).length > 0 && !seenParentsWithKidsRef.current.has(p.id)) {
        seenParentsWithKidsRef.current.add(p.id);
        newlyWithKids.push(p.id);
      }
    }
    if (newlyWithKids.length > 0) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyWithKids) next.add(id);
        return next;
      });
    }
  }, [pages, childrenMap]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreateChild = (parentId) => {
    setExpandedIds((prev) => new Set(prev).add(parentId));
    onCreatePage(parentId);
  };

  const startResize = (e) => {
    e.preventDefault();
    setResizing(true);
    const onMove = (evt) => {
      const nextW = Math.max(210, Math.min(420, evt.clientX));
      onResize(nextW);
    };
    const onUp = () => {
      setResizing(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <aside
      className={`sidebar ${collapsed ? 'collapsed' : ''}`}
      style={{ width: collapsed ? 0 : `${width}px` }}
    >
      <div className="sidebar-header">
        <button className="workspace-switcher" title={user?.email}>
          <span
            className="avatar"
            style={{ background: user?.avatarColor || '#2563eb' }}
          >
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </span>
          <span className="workspace-name">{user?.name}&apos;s Notes</span>
        </button>

        <button
          className="icon-btn"
          title="Collapse sidebar"
          onClick={onCollapse}
        >
          <ChevronsLeft size={16} />
        </button>
      </div>

      <div className="sidebar-actions">
        <button className="sidebar-action-btn" onClick={onOpenSearch}>
          <Search size={15} />
          <span>Search</span>
          <span className="sidebar-kbd">⌘K</span>
        </button>
        <button className="sidebar-action-btn" onClick={() => onCreatePage(null)}>
          <SquarePen size={15} />
          <span>New page</span>
        </button>
        <button className="sidebar-action-btn" onClick={onOpenTrash}>
          <Trash2 size={15} />
          <span>Trash</span>
        </button>
      </div>

      <div className="sidebar-scroll">
        {favorites.length > 0 && (
          <div className="sidebar-section">
            <div className="sidebar-section-header">
              <span>Favorites</span>
            </div>
            {favorites.map((p) => (
              <div
                key={`fav-${p.id}`}
                className={`tree-item ${activePageId === p.id ? 'active' : ''}`}
                style={{ paddingLeft: 10 }}
                onClick={() => onSelectPage(p.id)}
              >
                <span className="tree-icon">
                  {p.icon || <FileText size={14} style={{ opacity: 0.72 }} />}
                </span>
                <span className="tree-title">{p.title || 'Untitled'}</span>
              </div>
            ))}
          </div>
        )}

        <div className="sidebar-section">
          <div className="sidebar-section-header">
            <span>Pages</span>
            <button
              className="icon-btn"
              title="Create page"
              onClick={() => onCreatePage(null)}
            >
              <Plus size={14} />
            </button>
          </div>

          {rootPages.length === 0 && (
            <div className="tree-empty-hint" style={{ paddingLeft: 10 }}>
              No pages yet
            </div>
          )}

          {rootPages.map((page) => (
            <PageTreeItem
              key={page.id}
              page={page}
              depth={0}
              childrenMap={childrenMap}
              activePageId={activePageId}
              expandedIds={expandedIds}
              onToggleExpand={toggleExpand}
              onSelect={onSelectPage}
              onCreateChild={handleCreateChild}
              onDuplicate={onDuplicatePage}
              onArchive={onArchivePage}
              onDropPage={(draggedId, targetId, zone) => {
                if (zone === 'inside') {
                  setExpandedIds((prev) => new Set(prev).add(targetId));
                }
                onDropPage(draggedId, targetId, zone);
              }}
            />
          ))}

          <div
            className={`sidebar-root-drop ${rootDropActive ? 'active' : ''}`}
            onDragOver={(e) => {
              if (!e.dataTransfer?.types?.includes('text/page-id')) return;
              e.preventDefault();
              setRootDropActive(true);
            }}
            onDragLeave={() => setRootDropActive(false)}
            onDrop={(e) => {
              setRootDropActive(false);
              const draggedId = e.dataTransfer?.getData('text/page-id');
              if (!draggedId) return;
              e.preventDefault();
              onDropPage(draggedId, null, 'root');
            }}
          >
            {rootDropActive ? 'Drop to move to top level' : ''}
          </div>
        </div>
      </div>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <span
            className="avatar"
            style={{ background: user?.avatarColor || '#2563eb' }}
          >
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </span>
          <div className="sidebar-user-meta">
            <div className="sidebar-user-name">{user?.name}</div>
            <div className="sidebar-user-email">{user?.email}</div>
          </div>
        </div>
        <button
          className="icon-btn"
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          onClick={toggleTheme}
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
        <button className="icon-btn" title="Sign out" onClick={logout}>
          <LogOut size={15} />
        </button>
      </div>

      {!collapsed && (
        <div
          className={`sidebar-resizer ${resizing ? 'resizing' : ''}`}
          onMouseDown={startResize}
        />
      )}
    </aside>
  );
}
