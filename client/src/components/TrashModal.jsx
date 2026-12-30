import { useEffect, useState } from 'react';
import { FileText, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function TrashModal({ onRestore, onPermanentDelete, onClose, notify }) {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/pages?archived=true');
      setItems(data.pages || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrash();
  }, []);

  const visible = items.filter((p) =>
    (p.title || 'Untitled').toLowerCase().includes(filter.trim().toLowerCase())
  );

  const handleRestore = async (id) => {
    await onRestore(id);
    setItems((prev) => prev.filter((p) => p.id !== id));
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Permanently delete this page and any unused images inside it?')) return;
    await onPermanentDelete(id);
    setItems((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <Search size={17} style={{ color: 'var(--text-muted)' }} />
          <input
            className="modal-search-input"
            placeholder="Filter pages in Trash…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            autoFocus
          />
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              Loading Trash…
            </div>
          ) : visible.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
              Trash is empty.
            </div>
          ) : (
            visible.map((p) => (
              <div key={p.id} className="trash-row">
                <div className="trash-row-info">
                  <span className="tree-icon">{p.icon || <FileText size={15} />}</span>
                  <span className="trash-row-title">{p.title || 'Untitled'}</span>
                </div>
                <div className="trash-row-actions">
                  <button
                    className="btn btn-sm"
                    onClick={() => handleRestore(p.id)}
                    title="Restore page"
                  >
                    <RotateCcw size={13} /> Restore
                  </button>
                  <button
                    className="icon-btn"
                    style={{ color: 'var(--danger)' }}
                    onClick={() => handleDelete(p.id)}
                    title="Delete permanently"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
