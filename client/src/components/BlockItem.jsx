import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Copy,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CODE_LANGUAGES,
  TURN_INTO_TYPES,
  detectMarkdownShortcut,
  sanitizeInlineHtml,
} from '../utils/blockHelpers';
import ImageBlock from './ImageBlock';
import DatabaseBlock from './DatabaseBlock';

const CALLOUT_COLORS = ['default', 'blue', 'amber', 'green', 'red'];
const CALLOUT_ICONS = ['💡', '✨', '📌', '⚠️', '✅', '🔥', '🚀'];

function getPlaceholder(type) {
  switch (type) {
    case 'h1':
      return 'Heading 1';
    case 'h2':
      return 'Heading 2';
    case 'h3':
      return 'Heading 3';
    case 'bullet':
    case 'numbered':
      return 'List item';
    case 'todo':
      return 'To-do';
    case 'toggle':
      return 'Toggle heading';
    case 'quote':
      return 'Write a quote…';
    case 'callout':
      return 'Type a callout note…';
    default:
      return "Type '/' for commands…";
  }
}

export default function BlockItem({
  block,
  index,
  listNumber,
  isFocused,
  onClearFocus,
  onUpdate,
  onInsertBelow,
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onFocusBlock,
  onOpenSlash,
  onCloseSlash,
  slashOpenForThis,
  onPasteImage,
  onOpenLightbox,
  onDragStartBlock,
  onDropOnBlock,
  notify,
}) {
  const editableRef = useRef(null);
  const toggleBodyRef = useRef(null);
  const codeRef = useRef(null);
  const menuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropPos, setDropPos] = useState(null); // 'above' | 'below'

  const prevTypeRef = useRef(block.type);

  // Sync contentEditable HTML when external change differs or block type changes (Slash/Turn Into)
  useEffect(() => {
    const el = editableRef.current;
    if (!el) return;
    const typeChanged = prevTypeRef.current !== block.type;
    prevTypeRef.current = block.type;
    if (!typeChanged && document.activeElement === el && block.content !== '') return;
    if (el.innerHTML !== (block.content || '')) {
      el.innerHTML = block.content || '';
      if (typeChanged && document.activeElement === el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  }, [block.content, block.type]);

  useEffect(() => {
    const el = toggleBodyRef.current;
    if (!el || document.activeElement === el) return;
    if (el.innerHTML !== (block.toggleBody || '')) {
      el.innerHTML = block.toggleBody || '';
    }
  }, [block.toggleBody, block.isOpen]);

  // Auto-resize code textarea
  useEffect(() => {
    const el = codeRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(78, el.scrollHeight)}px`;
  }, [block.content, block.type]);

  // Focus management
  useEffect(() => {
    if (!isFocused) return;
    const el = editableRef.current || codeRef.current;
    if (el) {
      el.focus();
      if (el.isContentEditable) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    onClearFocus();
  }, [isFocused, onClearFocus]);

  // Close block context menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  const handleInput = (e) => {
    const html = sanitizeInlineHtml(e.currentTarget.innerHTML);
    const plain = e.currentTarget.innerText.replace(/\u00a0/g, ' ');

    // Detect Markdown shortcut at start of text block
    if (block.type === 'text') {
      const shortcutType = detectMarkdownShortcut(plain);
      if (shortcutType) {
        e.currentTarget.innerHTML = '';
        onCloseSlash();
        if (shortcutType === 'divider') {
          onUpdate({ type: 'divider', content: '' });
          onInsertBelow('text');
        } else {
          onUpdate({ type: shortcutType, content: '' });
        }
        return;
      }
    }

    onUpdate({ content: html });

    // Slash command menu detection
    const slashMatch = plain.match(/(?:^|\s)\/([^\s/]*)$/);
    if (slashMatch) {
      const rect = e.currentTarget.getBoundingClientRect();
      onOpenSlash(block.id, slashMatch[1], {
        top: rect.bottom + 6,
        left: rect.left,
      });
    } else if (slashOpenForThis) {
      onCloseSlash();
    }
  };

  const handlePaste = (e) => {
    // Handle pasted image straight into MongoDB!
    const items = e.clipboardData?.items;
    if (items) {
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            onPasteImage(file, index);
            return;
          }
        }
      }
    }
    // Otherwise paste clean plain text so Notion formatting stays tidy
    const text = e.clipboardData?.getData('text/plain');
    if (text !== undefined) {
      e.preventDefault();
      document.execCommand('insertText', false, text);
    }
  };

  const handleKeyDown = (e) => {
    if (slashOpenForThis && ['ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'Tab'].includes(e.key)) {
      return; // handled by SlashMenu
    }

    if (e.key === 'Tab' && ['bullet', 'numbered', 'todo'].includes(block.type)) {
      e.preventDefault();
      const next = e.shiftKey
        ? Math.max(0, (block.indent || 0) - 1)
        : Math.min(4, (block.indent || 0) + 1);
      onUpdate({ indent: next });
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const plain = e.currentTarget.innerText.trim();
      // Empty list/todo/quote -> revert to plain text
      if (!plain && ['bullet', 'numbered', 'todo', 'quote'].includes(block.type)) {
        onUpdate({ type: 'text' });
        return;
      }
      const nextType = ['bullet', 'numbered', 'todo'].includes(block.type) ? block.type : 'text';
      onInsertBelow(nextType, nextType === block.type ? { indent: block.indent || 0 } : {});
      return;
    }

    if (e.key === 'Backspace') {
      const plain = e.currentTarget.innerText;
      if (plain === '') {
        e.preventDefault();
        if (block.type !== 'text') {
          onUpdate({ type: 'text' });
        } else {
          onDelete();
        }
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && sel.getRangeAt(0).startOffset === 0) {
        onFocusBlock(index - 1);
      }
    } else if (e.key === 'ArrowDown') {
      const sel = window.getSelection();
      const len = e.currentTarget.innerText.length;
      if (sel && sel.rangeCount && sel.getRangeAt(0).endOffset >= len) {
        onFocusBlock(index + 1);
      }
    }
  };

  const handleDragOverRow = (e) => {
    const isBlockDrag = e.dataTransfer?.types?.includes('text/block-id');
    const isFileDrag = e.dataTransfer?.types?.includes('Files');
    if (!isBlockDrag && !isFileDrag) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    setDropPos(e.clientY < rect.top + rect.height / 2 ? 'above' : 'below');
  };

  const handleDropRow = (e) => {
    const pos = dropPos || 'below';
    setDropPos(null);
    if (e.dataTransfer?.files?.length) {
      e.preventDefault();
      e.stopPropagation();
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        onPasteImage(file, pos === 'above' ? index - 1 : index);
      }
      return;
    }
    const draggedId = e.dataTransfer?.getData('text/block-id');
    if (draggedId && draggedId !== block.id) {
      e.preventDefault();
      onDropOnBlock(draggedId, index, pos);
    }
  };

  const editableClass = `block-editable ${
    ['h1', 'h2', 'h3'].includes(block.type) ? `block-${block.type}` : ''
  } ${block.type === 'todo' && block.checked ? 'todo-done' : ''}`;

  const editableEl = (
    <div
      ref={editableRef}
      className={editableClass}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={getPlaceholder(block.type)}
      onInput={handleInput}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
    />
  );

  const renderBody = () => {
    if (block.type === 'divider') {
      return (
        <div className="block-divider" onClick={() => onInsertBelow('text')}>
          <hr />
        </div>
      );
    }

    if (block.type === 'image') {
      return (
        <ImageBlock
          block={block}
          onChange={onUpdate}
          onOpenLightbox={onOpenLightbox}
          onDeleteBlock={onDelete}
          notify={notify}
        />
      );
    }

    if (block.type === 'database') {
      return <DatabaseBlock block={block} onChange={onUpdate} />;
    }

    if (block.type === 'code') {
      return (
        <div className="block-code-wrap">
          <div className="code-toolbar">
            <select
              className="code-lang-select"
              value={block.language || 'javascript'}
              onChange={(e) => onUpdate({ language: e.target.value })}
            >
              {CODE_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
            <button
              className="btn btn-sm"
              style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}
              onClick={() => {
                navigator.clipboard.writeText(block.content || '');
                notify('Code copied');
              }}
            >
              Copy
            </button>
          </div>
          <textarea
            ref={codeRef}
            className="code-textarea"
            value={block.content || ''}
            placeholder="// Write code…"
            onChange={(e) => onUpdate({ content: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                const start = e.target.selectionStart;
                const end = e.target.selectionEnd;
                const next = `${e.target.value.slice(0, start)}  ${e.target.value.slice(end)}`;
                onUpdate({ content: next });
                requestAnimationFrame(() => {
                  e.target.selectionStart = e.target.selectionEnd = start + 2;
                });
              }
            }}
          />
        </div>
      );
    }

    if (block.type === 'bullet') {
      return (
        <div className="block-list-wrap" style={{ paddingLeft: `${(block.indent || 0) * 24}px` }}>
          <span className="block-bullet-dot">•</span>
          {editableEl}
        </div>
      );
    }

    if (block.type === 'numbered') {
      return (
        <div className="block-list-wrap" style={{ paddingLeft: `${(block.indent || 0) * 24}px` }}>
          <span className="block-number-label">{listNumber}.</span>
          {editableEl}
        </div>
      );
    }

    if (block.type === 'todo') {
      return (
        <div className="block-todo-wrap" style={{ paddingLeft: `${(block.indent || 0) * 24}px` }}>
          <button
            type="button"
            className={`todo-checkbox ${block.checked ? 'checked' : ''}`}
            onClick={() => onUpdate({ checked: !block.checked })}
            aria-label="Toggle task"
          >
            {block.checked && <Check size={11} strokeWidth={3} />}
          </button>
          {editableEl}
        </div>
      );
    }

    if (block.type === 'toggle') {
      return (
        <div>
          <div className="block-toggle-header">
            <button
              type="button"
              className={`toggle-arrow ${block.isOpen !== false ? 'open' : ''}`}
              onClick={() => onUpdate({ isOpen: block.isOpen === false })}
            >
              <ChevronRight size={14} />
            </button>
            {editableEl}
          </div>
          {block.isOpen !== false && (
            <div
              ref={toggleBodyRef}
              className="block-editable toggle-body"
              contentEditable
              suppressContentEditableWarning
              data-placeholder="Add collapsible details…"
              onInput={(e) => onUpdate({ toggleBody: sanitizeInlineHtml(e.currentTarget.innerHTML) })}
            />
          )}
        </div>
      );
    }

    if (block.type === 'quote') {
      return <div className="block-quote">{editableEl}</div>;
    }

    if (block.type === 'callout') {
      return (
        <div className={`block-callout color-${block.calloutColor || 'default'}`}>
          <button
            type="button"
            className="callout-icon-btn"
            title="Change icon"
            onClick={() => {
              const idx = CALLOUT_ICONS.indexOf(block.calloutIcon || '💡');
              onUpdate({ calloutIcon: CALLOUT_ICONS[(idx + 1) % CALLOUT_ICONS.length] });
            }}
          >
            {block.calloutIcon || '💡'}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>{editableEl}</div>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 22, height: 22, fontSize: 10 }}
            title="Cycle callout color"
            onClick={() => {
              const idx = CALLOUT_COLORS.indexOf(block.calloutColor || 'default');
              onUpdate({ calloutColor: CALLOUT_COLORS[(idx + 1) % CALLOUT_COLORS.length] });
            }}
          >
            ●
          </button>
        </div>
      );
    }

    return editableEl;
  };

  return (
    <div
      className={`block-row ${dropPos ? `drop-${dropPos}` : ''} ${menuOpen ? 'menu-open' : ''}`}
      onDragOver={handleDragOverRow}
      onDragLeave={() => setDropPos(null)}
      onDrop={handleDropRow}
    >
      <div className="block-gutter" contentEditable={false}>
        <button
          type="button"
          className="gutter-btn"
          title="Add block below"
          onClick={() => onInsertBelow('text')}
        >
          <Plus size={14} />
        </button>
        <button
          type="button"
          className="gutter-btn drag-handle"
          title="Drag to reorder • Click for options"
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('text/block-id', block.id);
            e.dataTransfer.effectAllowed = 'move';
            onDragStartBlock(block.id);
          }}
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
        >
          <GripVertical size={14} />
        </button>

        {menuOpen && (
          <div ref={menuRef} className="block-menu">
            <button
              className="popover-btn"
              onClick={() => {
                onDuplicate();
                setMenuOpen(false);
              }}
            >
              <Copy size={13} /> Duplicate
            </button>
            <button
              className="popover-btn"
              onClick={() => {
                onMoveUp();
                setMenuOpen(false);
              }}
            >
              <ArrowUp size={13} /> Move up
            </button>
            <button
              className="popover-btn"
              onClick={() => {
                onMoveDown();
                setMenuOpen(false);
              }}
            >
              <ArrowDown size={13} /> Move down
            </button>
            <button
              className="popover-btn danger"
              onClick={() => {
                onDelete();
                setMenuOpen(false);
              }}
            >
              <Trash2 size={13} /> Delete
            </button>

            {!['image', 'database', 'divider'].includes(block.type) && (
              <>
                <div className="popover-divider" />
                <div className="popover-label">Turn into</div>
                <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                  {TURN_INTO_TYPES.map((t) => (
                    <button
                      key={t.id}
                      className="popover-btn"
                      style={{
                        fontWeight: block.type === t.id ? 600 : 400,
                        color: block.type === t.id ? 'var(--accent)' : undefined,
                      }}
                      onClick={() => {
                        onUpdate({ type: t.id });
                        setMenuOpen(false);
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="block-content-wrap">{renderBody()}</div>
    </div>
  );
}
