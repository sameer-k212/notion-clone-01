import { useCallback, useEffect, useRef, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import PageEditor from './PageEditor';
import SearchModal from './SearchModal';
import TrashModal from './TrashModal';
import ImageLightbox from './ImageLightbox';
import Toast from './Toast';

export default function Workspace() {
  const [pages, setPages] = useState([]);
  const [activePageId, setActivePageId] = useState(() => localStorage.getItem('noted_last_page'));
  const [activePage, setActivePage] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'error'

  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth < 900 : false)
  );
  const [sidebarWidth, setSidebarWidth] = useState(256);
  const [searchOpen, setSearchOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [toasts, setToasts] = useState([]);

  const saveTimerRef = useRef(null);
  const pendingPatchRef = useRef(null);
  const activePageRef = useRef(null);

  useEffect(() => {
    activePageRef.current = activePage;
  }, [activePage]);

  const notify = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const flushSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingPatchRef.current;
    if (!pending) return;
    pendingPatchRef.current = null;

    setSaveStatus('saving');
    try {
      await apiRequest(`/pages/${pending.id}`, {
        method: 'PATCH',
        body: pending.patch,
      });
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('error');
      notify(err.message || 'Failed to save changes', 'error');
    }
  }, [notify]);

  const fetchPages = useCallback(async () => {
    try {
      const data = await apiRequest('/pages');
      const list = data.pages || [];
      setPages(list);
      return list;
    } catch (err) {
      notify(err.message || 'Could not load pages', 'error');
      return [];
    } finally {
      setLoadingList(false);
    }
  }, [notify]);

  const selectPage = useCallback(
    async (pageId) => {
      if (!pageId) return;
      await flushSave();
      setActivePageId(pageId);
      localStorage.setItem('noted_last_page', pageId);
      setLoadingPage(true);
      try {
        const data = await apiRequest(`/pages/${pageId}`);
        setActivePage(data.page);
        setSaveStatus('saved');
      } catch (err) {
        notify(err.message || 'Could not open page', 'error');
        setActivePage(null);
      } finally {
        setLoadingPage(false);
      }
    },
    [flushSave, notify]
  );

  // Initial load
  useEffect(() => {
    (async () => {
      const list = await fetchPages();
      if (list.length > 0) {
        const lastId = localStorage.getItem('noted_last_page');
        const target = list.find((p) => p.id === lastId) || list[0];
        selectPage(target.id);
      }
    })();
  }, []);

  // Global keyboard shortcuts: Cmd/Ctrl+K search, Cmd/Ctrl+S save
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushSave().then(() => notify('Saved to MongoDB'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flushSave, notify]);

  // Apply local edits immediately + debounce MongoDB PATCH
  const handleChangePage = useCallback(
    (patchOrFn) => {
      const current = activePageRef.current;
      if (!current) return;
      const patch = typeof patchOrFn === 'function' ? patchOrFn(current) : patchOrFn;
      const merged = { ...current, ...patch };
      activePageRef.current = merged;
      setActivePage(merged);

      // Keep sidebar summary synced immediately
      if ('title' in patch || 'icon' in patch || 'isFavorite' in patch) {
        setPages((prev) =>
          prev.map((p) =>
            p.id === current.id
              ? {
                  ...p,
                  ...('title' in patch ? { title: patch.title } : {}),
                  ...('icon' in patch ? { icon: patch.icon } : {}),
                  ...('isFavorite' in patch ? { isFavorite: patch.isFavorite } : {}),
                }
              : p
          )
        );
      }

      pendingPatchRef.current = {
        id: current.id,
        patch: {
          ...(pendingPatchRef.current?.id === current.id ? pendingPatchRef.current.patch : {}),
          ...patch,
        },
      };

      setSaveStatus('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(flushSave, 480);
    },
    [flushSave]
  );

  const handleCreatePage = async (parentId = null) => {
    await flushSave();
    try {
      const data = await apiRequest('/pages', {
        method: 'POST',
        body: { title: '', parentId },
      });
      const created = data.page;
      setPages((prev) => [
        ...prev,
        {
          id: created.id,
          title: created.title,
          icon: created.icon,
          parentId: created.parentId,
          order: created.order,
          isFavorite: created.isFavorite,
          isArchived: false,
        },
      ]);
      setActivePageId(created.id);
      localStorage.setItem('noted_last_page', created.id);
      setActivePage(created);
      setSaveStatus('saved');
    } catch (err) {
      notify(err.message || 'Could not create page', 'error');
    }
  };

  const handleDuplicatePage = async (pageId) => {
    await flushSave();
    try {
      const data = await apiRequest(`/pages/${pageId}/duplicate`, { method: 'POST' });
      const list = await fetchPages();
      if (list.some((p) => p.id === data.page.id)) {
        setActivePageId(data.page.id);
        setActivePage(data.page);
      }
      notify('Page duplicated');
    } catch (err) {
      notify(err.message || 'Could not duplicate page', 'error');
    }
  };

  const handleArchivePage = async (pageId) => {
    await flushSave();
    try {
      const data = await apiRequest(`/pages/${pageId}/archive`, { method: 'POST' });
      const archivedSet = new Set(data.archivedIds || [pageId]);
      const remaining = pages.filter((p) => !archivedSet.has(p.id));
      setPages(remaining);
      if (activePageId && archivedSet.has(activePageId)) {
        if (remaining.length > 0) selectPage(remaining[0].id);
        else {
          setActivePageId(null);
          setActivePage(null);
        }
      }
      notify('Moved to Trash');
    } catch (err) {
      notify(err.message || 'Could not delete page', 'error');
    }
  };

  const handleRestorePage = async (pageId) => {
    try {
      await apiRequest(`/pages/${pageId}/restore`, { method: 'POST' });
      await fetchPages();
      if (activePage?.id === pageId) {
        setActivePage((prev) => (prev ? { ...prev, isArchived: false } : prev));
      }
      notify('Page restored');
    } catch (err) {
      notify(err.message || 'Could not restore page', 'error');
    }
  };

  const handlePermanentDeletePage = async (pageId) => {
    try {
      const data = await apiRequest(`/pages/${pageId}`, { method: 'DELETE' });
      const list = await fetchPages();
      if (activePage?.id === pageId) {
        if (list.length > 0) selectPage(list[0].id);
        else {
          setActivePage(null);
          setActivePageId(null);
        }
      }
      notify(
        data.cleanedImages
          ? `Deleted permanently (${data.cleanedImages} image${data.cleanedImages > 1 ? 's' : ''} cleaned)`
          : 'Page deleted permanently'
      );
    } catch (err) {
      notify(err.message || 'Permanent delete failed', 'error');
    }
  };

  // Sidebar drag-and-drop reorder & nest
  const handleDropPage = async (draggedId, targetId, zone) => {
    if (draggedId === targetId) return;

    const currentPages = pages.map((p) => ({ ...p }));
    const dragged = currentPages.find((p) => p.id === draggedId);
    if (!dragged) return;

    // Prevent dropping a page into its own descendant
    if (targetId) {
      let cur = currentPages.find((p) => p.id === targetId);
      while (cur) {
        if (cur.id === draggedId) {
          notify('Cannot move a page inside its own sub-page.', 'error');
          return;
        }
        cur = cur.parentId ? currentPages.find((p) => p.id === cur.parentId) : null;
      }
    }

    let nextParentId = null;
    if (zone === 'root' || !targetId) {
      nextParentId = null;
    } else if (zone === 'inside') {
      nextParentId = targetId;
    } else {
      const target = currentPages.find((p) => p.id === targetId);
      nextParentId = target?.parentId || null;
    }

    // Rebuild sibling order cleanly
    const siblings = currentPages
      .filter((p) => (p.parentId || null) === nextParentId && p.id !== draggedId)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    let insertIdx = siblings.length;
    if (zone === 'before' || zone === 'after') {
      const tIdx = siblings.findIndex((s) => s.id === targetId);
      if (tIdx !== -1) insertIdx = zone === 'before' ? tIdx : tIdx + 1;
    }

    dragged.parentId = nextParentId;
    siblings.splice(insertIdx, 0, dragged);

    const updates = siblings.map((s, idx) => ({
      id: s.id,
      parentId: nextParentId,
      order: idx,
    }));

    const orderLookup = new Map(updates.map((u) => [u.id, u]));
    setPages((prev) =>
      prev.map((p) =>
        orderLookup.has(p.id)
          ? { ...p, parentId: orderLookup.get(p.id).parentId, order: orderLookup.get(p.id).order }
          : p
      )
    );

    try {
      await apiRequest('/pages/reorder', {
        method: 'POST',
        body: { items: updates },
      });
    } catch (err) {
      notify(err.message || 'Could not reorder page', 'error');
      fetchPages();
    }
  };

  return (
    <div
      className="workspace"
      style={{ '--sidebar-width': sidebarCollapsed ? '0px' : `${sidebarWidth}px` }}
    >
      <Sidebar
        pages={pages}
        activePageId={activePageId}
        collapsed={sidebarCollapsed}
        width={sidebarWidth}
        onResize={setSidebarWidth}
        onCollapse={() => setSidebarCollapsed(true)}
        onSelectPage={selectPage}
        onCreatePage={handleCreatePage}
        onDuplicatePage={handleDuplicatePage}
        onArchivePage={handleArchivePage}
        onDropPage={handleDropPage}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenTrash={() => setTrashOpen(true)}
      />

      <main className="main">
        <Topbar
          pages={pages}
          activePage={activePage}
          saveStatus={saveStatus}
          sidebarCollapsed={sidebarCollapsed}
          onExpandSidebar={() => setSidebarCollapsed(false)}
          onSelectPage={selectPage}
          onChangePage={handleChangePage}
          onDuplicatePage={handleDuplicatePage}
          onArchivePage={handleArchivePage}
          notify={notify}
        />

        {loadingList || loadingPage ? (
          <div className="loading-screen">
            <div className="spinner" />
            <span>Loading note…</span>
          </div>
        ) : activePage ? (
          <PageEditor
            key={activePage.id}
            page={activePage}
            allPages={pages}
            onSelectPage={selectPage}
            onCreateSubPage={() => handleCreatePage(activePage.id)}
            onChangePage={handleChangePage}
            onOpenLightbox={(src, caption) => setLightbox({ src, caption })}
            onRestorePage={handleRestorePage}
            onPermanentDeletePage={handlePermanentDeletePage}
            notify={notify}
          />
        ) : (
          <div className="empty-page-state">
            <FilePlus2 size={36} style={{ opacity: 0.45 }} />
            <h2 style={{ margin: 0, fontSize: 19 }}>No pages yet</h2>
            <button className="btn btn-primary" onClick={() => handleCreatePage(null)}>
              Create page
            </button>
          </div>
        )}
      </main>

      {searchOpen && (
        <SearchModal
          onSelect={selectPage}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {trashOpen && (
        <TrashModal
          onRestore={handleRestorePage}
          onPermanentDelete={handlePermanentDeletePage}
          onClose={() => setTrashOpen(false)}
          notify={notify}
        />
      )}

      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          caption={lightbox.caption}
          onClose={() => setLightbox(null)}
        />
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
