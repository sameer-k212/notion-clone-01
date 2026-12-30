import { useEffect, useMemo, useState } from 'react';
import { SLASH_ITEMS } from '../utils/blockHelpers';

export default function SlashMenu({ query, position, onSelect, onClose }) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    if (!q) return SLASH_ITEMS;
    return SLASH_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        if (filtered[selectedIndex]) {
          e.preventDefault();
          onSelect(filtered[selectedIndex].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [filtered, selectedIndex, onSelect, onClose]);

  const top = Math.min(window.innerHeight - 380, Math.max(12, position?.top || 120));
  const left = Math.min(window.innerWidth - 300, Math.max(12, position?.left || 120));

  const groups = [];
  const seen = new Map();
  filtered.forEach((item, flatIndex) => {
    if (!seen.has(item.group)) {
      const grp = { label: item.group, items: [] };
      seen.set(item.group, grp);
      groups.push(grp);
    }
    seen.get(item.group).items.push({ ...item, flatIndex });
  });

  return (
    <div
      className="slash-menu"
      style={{ top, left }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {filtered.length === 0 ? (
        <div style={{ padding: '14px 10px', fontSize: 13, color: 'var(--text-muted)' }}>
          No matching block type
        </div>
      ) : (
        groups.map((grp) => (
          <div key={grp.label}>
            <div className="slash-group-label">{grp.label}</div>
            {grp.items.map((item) => (
              <button
                key={item.id}
                className={`slash-item ${item.flatIndex === selectedIndex ? 'selected' : ''}`}
                onMouseEnter={() => setSelectedIndex(item.flatIndex)}
                onClick={() => onSelect(item.id)}
              >
                <span className="slash-item-icon">{item.icon}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="slash-item-title">{item.title}</div>
                  <div className="slash-item-desc">{item.desc}</div>
                </div>
              </button>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
