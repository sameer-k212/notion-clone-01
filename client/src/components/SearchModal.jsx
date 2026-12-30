import { useEffect, useRef, useState } from 'react';
import { FileText, Search, X } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function SearchModal({ onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiRequest(`/pages/search?q=${encodeURIComponent(query)}`);
        if (active) {
          setResults(data.results || []);
          setSelectedIndex(0);
        }
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      onSelect(results[selectedIndex].id);
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="modal-header">
          <Search size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            className="modal-search-input"
            placeholder="Search pages and content…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="icon-btn" onClick={onClose} title="Close (Esc)">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {loading && results.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              Searching…
            </div>
          ) : results.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
              No matching notes found.
            </div>
          ) : (
            results.map((r, idx) => (
              <button
                key={r.id}
                className={`search-result ${idx === selectedIndex ? 'selected' : ''}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => {
                  onSelect(r.id);
                  onClose();
                }}
              >
                <span className="tree-icon" style={{ marginTop: 1 }}>
                  {r.icon || <FileText size={15} />}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="search-result-title">{r.title || 'Untitled'}</div>
                  {r.snippet && <div className="search-result-snippet">{r.snippet}</div>}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
