import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';

export default function PageTreeItem({
  page,
  depth = 0,
  childrenMap,
  activePageId,
  expandedIds,
  onToggleExpand,
  onSelect,
  onCreateChild,
  onDuplicate,
  onArchive,
  onDropPage,
}) {
  const [dropZone, setDropZone] = useState(null); // 'before' | 'inside' | 'after'
  const kids = childrenMap.get(page.id) || [];
  const isExpanded = expandedIds.has(page.id);
  const isActive = activePageId === page.id;

  const handleDragOver = (e) => {
    if (!e.dataTransfer?.types?.includes('text/page-id')) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = (e.clientY - rect.top) / rect.height;
    if (relY < 0.25) setDropZone('before');
    else if (relY > 0.75) setDropZone('after');
    else setDropZone('inside');
  };

  const handleDrop = (e) => {
    const draggedId = e.dataTransfer?.getData('text/page-id');
    const zone = dropZone;
    setDropZone(null);
    if (!draggedId || draggedId === page.id) return;
    e.preventDefault();
    e.stopPropagation();
    onDropPage(draggedId, page.id, zone || 'inside');
  };

  return (
    <div className="tree-item-wrapper">
      <div
        className={`tree-item ${isActive ? 'active' : ''} ${
          dropZone ? `drop-${dropZone}` : ''
        }`}
        style={{ paddingLeft: `${8 + depth * 15}px` }}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/page-id', page.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={handleDragOver}
        onDragLeave={() => setDropZone(null)}
        onDrop={handleDrop}
        onClick={() => {
          if (kids.length > 0) {
            onToggleExpand(page.id);
          }
          onSelect(page.id);
        }}
      >
        {kids.length > 0 ? (
          <button
            type="button"
            className="tree-chevron"
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(page.id);
            }}
            title={isExpanded ? 'Collapse' : 'Expand'}
          >
            {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        ) : (
          <span className="tree-chevron" aria-hidden="true" style={{ pointerEvents: 'none' }} />
        )}

        <span className="tree-icon">
          {page.icon || <FileText size={14} style={{ opacity: 0.72 }} />}
        </span>

        <span className="tree-title">{page.title || 'Untitled'}</span>

        <div className="tree-hover-actions" onClick={(e) => e.stopPropagation()}>
          <button
            title="Duplicate page"
            onClick={() => onDuplicate(page.id)}
          >
            <Copy size={12} />
          </button>
          <button
            title="Move to Trash"
            onClick={() => onArchive(page.id)}
          >
            <Trash2 size={12} />
          </button>
          <button
            title="Add sub-page"
            onClick={() => onCreateChild(page.id)}
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {isExpanded && kids.length > 0 && (
        <div>
          {kids.map((child) => (
            <PageTreeItem
              key={child.id}
              page={child}
              depth={depth + 1}
              childrenMap={childrenMap}
              activePageId={activePageId}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
              onCreateChild={onCreateChild}
              onDuplicate={onDuplicate}
              onArchive={onArchive}
              onDropPage={onDropPage}
            />
          ))}
        </div>
      )}
    </div>
  );
}
