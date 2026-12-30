import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  ChevronDown,
  ChevronRight,
  Code,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  RotateCcw,
  Smile,
  Strikethrough,
  Trash2,
  Underline,
} from 'lucide-react';
import { uploadImageToMongo } from '../api/client';
import { buildPageTree, createBlock } from '../utils/blockHelpers';
import BlockItem from './BlockItem';
import SlashMenu from './SlashMenu';
import EmojiCoverPicker from './EmojiCoverPicker';

function SubpageNode({ node, depth, childrenMap, expandedIds, onToggle, onSelectPage }) {
  const kids = childrenMap.get(node.id) || [];
  const isExpanded = expandedIds.has(node.id);

  return (
    <div>
      <div className="subpage-link-row" style={{ paddingLeft: `${4 + depth * 20}px` }}>
        {kids.length > 0 ? (
          <button
            type="button"
            className="subpage-expand-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.id);
            }}
            title={isExpanded ? 'Collapse sub-pages' : 'Expand sub-pages'}
          >
            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        ) : (
          <span className="subpage-expand-spacer" aria-hidden="true" />
        )}
        <button
          type="button"
          className="subpage-link-main"
          onClick={() => onSelectPage?.(node.id)}
        >
          <span className="subpage-link-icon">
            {node.icon || <FileText size={15} style={{ opacity: 0.7 }} />}
          </span>
          <span className="subpage-link-title">{node.title || 'Untitled'}</span>
        </button>
      </div>

      {isExpanded && kids.length > 0 && (
        <div>
          {kids.map((kid) => (
            <SubpageNode
              key={kid.id}
              node={kid}
              depth={depth + 1}
              childrenMap={childrenMap}
              expandedIds={expandedIds}
              onToggle={onToggle}
              onSelectPage={onSelectPage}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PageEditor({
  page,
  allPages = [],
  onSelectPage,
  onCreateSubPage,
  onChangePage,
  onOpenLightbox,
  onRestorePage,
  onPermanentDeletePage,
  notify,
}) {
  const [focusedBlockId, setFocusedBlockId] = useState(null);
  const [slashState, setSlashState] = useState(null); // { blockId, query, position }
  const [pickerState, setPickerState] = useState(null); // { mode, anchorRect }
  const [fileDragOver, setFileDragOver] = useState(false);
  const [inlineBar, setInlineBar] = useState(null); // { top, left }
  const [subpagesOpen, setSubpagesOpen] = useState(true);
  const [expandedSubIds, setExpandedSubIds] = useState(() => new Set());
  const dragDepthRef = useRef(0);
  const draggedBlockIdRef = useRef(null);
  const titleRef = useRef(null);

  const childrenMap = useMemo(() => buildPageTree(allPages), [allPages]);
  const childPages = childrenMap.get(page.id) || [];

  const toggleSubpageNode = useCallback((id) => {
    setExpandedSubIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const blocks = page.blocks || [];

  // Auto-size title textarea
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [page.title, page.id, page.fullWidth, page.font]);

  // Inline formatting floating toolbar on text selection
  useEffect(() => {
    const updateToolbar = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) {
        setInlineBar(null);
        return;
      }
      const node = sel.anchorNode;
      const editable = node?.parentElement?.closest?.('.block-editable');
      if (!editable) {
        setInlineBar(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect.width) {
        setInlineBar(null);
        return;
      }
      setInlineBar({
        top: Math.max(10, rect.top - 46),
        left: Math.min(window.innerWidth - 280, Math.max(12, rect.left + rect.width / 2 - 125)),
      });
    };

    document.addEventListener('selectionchange', updateToolbar);
    return () => document.removeEventListener('selectionchange', updateToolbar);
  }, []);

  const updateBlocks = useCallback(
    (updater) => {
      const nextBlocks = typeof updater === 'function' ? updater(page.blocks || []) : updater;
      onChangePage({ blocks: nextBlocks });
    },
    [page.blocks, onChangePage]
  );

  const updateBlock = useCallback(
    (blockId, patch) => {
      updateBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
    },
    [updateBlocks]
  );

  const insertBlockBelow = useCallback(
    (index, type = 'text', overrides = {}) => {
      const next = createBlock(type, overrides);
      updateBlocks((prev) => {
        const copy = [...prev];
        copy.splice(index + 1, 0, next);
        return copy;
      });
      if (!['divider', 'image', 'database'].includes(next.type)) {
        setFocusedBlockId(next.id);
      }
      return next;
    },
    [updateBlocks]
  );

  const deleteBlock = useCallback(
    (index) => {
      updateBlocks((prev) => {
        if (prev.length <= 1) {
          const reset = createBlock('text');
          setFocusedBlockId(reset.id);
          return [reset];
        }
        const copy = [...prev];
        copy.splice(index, 1);
        const focusTarget = copy[Math.max(0, index - 1)];
        if (focusTarget && !['divider', 'image', 'database'].includes(focusTarget.type)) {
          setFocusedBlockId(focusTarget.id);
        }
        return copy;
      });
    },
    [updateBlocks]
  );

  const duplicateBlock = useCallback(
    (index) => {
      updateBlocks((prev) => {
        const source = prev[index];
        if (!source) return prev;
        const clone = { ...JSON.parse(JSON.stringify(source)), id: createBlock('text').id };
        const copy = [...prev];
        copy.splice(index + 1, 0, clone);
        return copy;
      });
    },
    [updateBlocks]
  );

  const moveBlock = useCallback(
    (index, delta) => {
      const target = index + delta;
      updateBlocks((prev) => {
        if (target < 0 || target >= prev.length) return prev;
        const copy = [...prev];
        const [item] = copy.splice(index, 1);
        copy.splice(target, 0, item);
        return copy;
      });
    },
    [updateBlocks]
  );

  const dropOnBlock = useCallback(
    (draggedId, targetIndex, pos) => {
      updateBlocks((prev) => {
        const fromIdx = prev.findIndex((b) => b.id === draggedId);
        if (fromIdx === -1) return prev;
        const copy = [...prev];
        const [moved] = copy.splice(fromIdx, 1);
        let insertAt = pos === 'above' ? targetIndex : targetIndex + 1;
        if (fromIdx < insertAt) insertAt -= 1;
        copy.splice(Math.max(0, Math.min(copy.length, insertAt)), 0, moved);
        return copy;
      });
    },
    [updateBlocks]
  );

  const uploadAndInsertImage = useCallback(
    async (file, afterIndex = null) => {
      if (!file || !file.type.startsWith('image/')) {
        notify('Only image files can be dropped here.', 'error');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        notify('Image must be 10 MB or smaller.', 'error');
        return;
      }
      const placeholder = createBlock('image', { width: 80, align: 'center' });
      const idx = afterIndex === null ? (page.blocks || []).length - 1 : afterIndex;
      updateBlocks((prev) => {
        const copy = [...prev];
        copy.splice(Math.max(0, idx + 1), 0, placeholder);
        return copy;
      });

      notify('Uploading image to MongoDB…');
      try {
        const uploaded = await uploadImageToMongo(file);
        onChangePage((latestPage) => ({
          blocks: (latestPage.blocks || []).map((b) =>
            b.id === placeholder.id
              ? { ...b, imageId: uploaded.id, imageUrl: uploaded.url }
              : b
          ),
        }));
        notify('Image saved in MongoDB');
      } catch (err) {
        notify(err.message || 'Image upload failed.', 'error');
        onChangePage((latestPage) => ({
          blocks: (latestPage.blocks || []).filter((b) => b.id !== placeholder.id),
        }));
      }
    },
    [notify, onChangePage, page.blocks, updateBlocks]
  );

  const handleSlashSelect = useCallback(
    (typeId) => {
      if (!slashState) return;
      const targetId = slashState.blockId;
      setSlashState(null);

      // Remove trailing "/query" from the block content
      const currentBlock = (page.blocks || []).find((b) => b.id === targetId);
      const cleanedHtml = (currentBlock?.content || '')
        .replace(/(?:^|\s|&nbsp;)\/[^\s/<]*(?:<br\s*\/?>)?$/i, '')
        .trim();

      if (typeId === 'subpage') {
        updateBlock(targetId, { content: cleanedHtml });
        onCreateSubPage?.();
        return;
      }

      if (typeId === 'table' || typeId === 'kanban') {
        const newBlock = createBlock(typeId);
        updateBlocks((prev) =>
          prev.map((b) => (b.id === targetId ? { ...newBlock, id: targetId } : b))
        );
        return;
      }

      if (typeId === 'image') {
        const newBlock = createBlock('image');
        updateBlocks((prev) =>
          prev.map((b) => (b.id === targetId ? { ...newBlock, id: targetId } : b))
        );
        return;
      }

      if (typeId === 'divider') {
        const nextText = createBlock('text');
        updateBlocks((prev) => {
          const idx = prev.findIndex((b) => b.id === targetId);
          if (idx === -1) return prev;
          const copy = [...prev];
          copy[idx] = { ...copy[idx], type: 'divider', content: '' };
          copy.splice(idx + 1, 0, nextText);
          return copy;
        });
        setFocusedBlockId(nextText.id);
        return;
      }

      updateBlock(targetId, { type: typeId, content: cleanedHtml });
      setFocusedBlockId(targetId);
    },
    [page.blocks, slashState, updateBlock, updateBlocks]
  );

  const handleCoverUpload = async (file) => {
    try {
      const image = await uploadImageToMongo(file);
      onChangePage({ cover: image.url });
      notify('Cover image saved in MongoDB');
    } catch (err) {
      notify(err.message || 'Cover upload failed.', 'error');
    }
  };

  const applyFormat = (cmd) => {
    if (cmd === 'createLink') {
      const url = window.prompt('Enter link URL (https://...):');
      if (url && /^https?:\/\//i.test(url.trim())) {
        document.execCommand('createLink', false, url.trim());
      }
      return;
    }
    if (cmd === 'code') {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) {
        document.execCommand('insertHTML', false, `<code>${sel.toString()}</code>`);
      }
      return;
    }
    document.execCommand(cmd, false, null);
  };

  const coverStyle = page.cover
    ? page.cover.startsWith('/api/') || page.cover.startsWith('http')
      ? { backgroundImage: `url("${page.cover}")` }
      : { background: page.cover }
    : null;

  let numberedCounter = 0;

  return (
    <div
      className={`editor-scroll ${fileDragOver ? 'file-drag-over' : ''}`}
      onDragEnter={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          dragDepthRef.current += 1;
          setFileDragOver(true);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDragLeave={() => {
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setFileDragOver(false);
      }}
      onDrop={(e) => {
        dragDepthRef.current = 0;
        setFileDragOver(false);
        if (!e.dataTransfer?.files?.length) return;
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files).filter((f) =>
          f.type.startsWith('image/')
        );
        if (!files.length) {
          notify('Only image files are supported for drag & drop.', 'error');
          return;
        }
        files.forEach((f) => uploadAndInsertImage(f));
      }}
    >
      {page.isArchived && (
        <div className="archived-banner">
          <span>This page is in Trash.</span>
          <button className="btn btn-sm" onClick={() => onRestorePage(page.id)}>
            <RotateCcw size={13} /> Restore page
          </button>
          <button
            className="btn btn-sm btn-danger"
            onClick={() => onPermanentDeletePage(page.id)}
          >
            <Trash2 size={13} /> Delete permanently
          </button>
        </div>
      )}

      {page.cover && (
        <div className="page-cover" style={coverStyle}>
          <div className="page-cover-actions">
            <button
              className="cover-chip"
              onClick={(e) =>
                setPickerState({
                  mode: 'cover',
                  anchorRect: e.currentTarget.getBoundingClientRect(),
                })
              }
            >
              Change cover
            </button>
            <button className="cover-chip" onClick={() => onChangePage({ cover: null })}>
              Remove
            </button>
          </div>
        </div>
      )}

      <div
        className={`page-container ${page.cover ? 'has-cover' : ''} ${
          page.fullWidth ? 'full-width' : ''
        } font-${page.font || 'sans'} ${page.smallText ? 'small-text' : ''}`}
      >
        <div className="page-header">
          {page.icon && (
            <button
              className={`page-icon-btn ${page.cover ? 'with-cover' : ''}`}
              title="Change icon"
              onClick={(e) =>
                setPickerState({
                  mode: 'emoji',
                  anchorRect: e.currentTarget.getBoundingClientRect(),
                })
              }
            >
              {page.icon}
            </button>
          )}

          <div className="page-meta-controls">
            {!page.icon && (
              <button
                className="meta-pill"
                onClick={(e) =>
                  setPickerState({
                    mode: 'emoji',
                    anchorRect: e.currentTarget.getBoundingClientRect(),
                  })
                }
              >
                <Smile size={13} /> Add icon
              </button>
            )}
            {!page.cover && (
              <button
                className="meta-pill"
                onClick={(e) =>
                  setPickerState({
                    mode: 'cover',
                    anchorRect: e.currentTarget.getBoundingClientRect(),
                  })
                }
              >
                <ImageIcon size={13} /> Add cover
              </button>
            )}
            <button
              className="meta-pill"
              onClick={() => onCreateSubPage?.()}
              title="Create a linked sub-page inside this page"
            >
              <FilePlus2 size={13} /> Add sub-page
            </button>
          </div>

          <textarea
            ref={titleRef}
            rows={1}
            className="page-title-input"
            value={page.title || ''}
            placeholder="Untitled"
            onChange={(e) => onChangePage({ title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (blocks.length > 0) setFocusedBlockId(blocks[0].id);
                else insertBlockBelow(-1, 'text');
              }
            }}
          />
        </div>

        {childPages.length > 0 && (
          <div className="subpages-list">
            <button
              type="button"
              className="subpages-toggle-header"
              onClick={() => setSubpagesOpen((v) => !v)}
            >
              {subpagesOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>Sub-pages ({childPages.length})</span>
            </button>
            {subpagesOpen &&
              childPages.map((child) => (
                <SubpageNode
                  key={child.id}
                  node={child}
                  depth={0}
                  childrenMap={childrenMap}
                  expandedIds={expandedSubIds}
                  onToggle={toggleSubpageNode}
                  onSelectPage={onSelectPage}
                />
              ))}
          </div>
        )}

        <div className="blocks-list">
          {blocks.map((block, index) => {
            if (block.type === 'numbered') numberedCounter += 1;
            else numberedCounter = 0;

            return (
              <BlockItem
                key={block.id}
                block={block}
                index={index}
                listNumber={numberedCounter}
                isFocused={focusedBlockId === block.id}
                onClearFocus={() => setFocusedBlockId(null)}
                onUpdate={(patch) => updateBlock(block.id, patch)}
                onInsertBelow={(type, overrides) => insertBlockBelow(index, type, overrides)}
                onDelete={() => deleteBlock(index)}
                onDuplicate={() => duplicateBlock(index)}
                onMoveUp={() => moveBlock(index, -1)}
                onMoveDown={() => moveBlock(index, 1)}
                onFocusBlock={(targetIdx) => {
                  const target = blocks[targetIdx];
                  if (target) setFocusedBlockId(target.id);
                }}
                onOpenSlash={(blockId, query, position) =>
                  setSlashState({ blockId, query, position })
                }
                onCloseSlash={() => setSlashState(null)}
                slashOpenForThis={slashState?.blockId === block.id}
                onPasteImage={uploadAndInsertImage}
                onOpenLightbox={onOpenLightbox}
                onDragStartBlock={(id) => {
                  draggedBlockIdRef.current = id;
                }}
                onDropOnBlock={dropOnBlock}
                notify={notify}
              />
            );
          })}
        </div>

        <div
          className="add-block-footer"
          onClick={() => {
            const last = blocks[blocks.length - 1];
            if (last && last.type === 'text' && !last.content) {
              setFocusedBlockId(last.id);
            } else {
              insertBlockBelow(blocks.length - 1, 'text');
            }
          }}
        />
      </div>

      {slashState && (
        <SlashMenu
          query={slashState.query}
          position={slashState.position}
          onSelect={handleSlashSelect}
          onClose={() => setSlashState(null)}
        />
      )}

      {pickerState && (
        <EmojiCoverPicker
          mode={pickerState.mode}
          anchorRect={pickerState.anchorRect}
          onSelectEmoji={(emoji) => onChangePage({ icon: emoji })}
          onSelectCover={(cover) => onChangePage({ cover })}
          onUploadCover={handleCoverUpload}
          onClose={() => setPickerState(null)}
        />
      )}

      {inlineBar && (
        <div
          className="inline-toolbar"
          style={{ top: inlineBar.top, left: inlineBar.left }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button title="Bold (Cmd+B)" onClick={() => applyFormat('bold')}>
            <Bold size={14} />
          </button>
          <button title="Italic (Cmd+I)" onClick={() => applyFormat('italic')}>
            <Italic size={14} />
          </button>
          <button title="Underline (Cmd+U)" onClick={() => applyFormat('underline')}>
            <Underline size={14} />
          </button>
          <button title="Strikethrough" onClick={() => applyFormat('strikeThrough')}>
            <Strikethrough size={14} />
          </button>
          <button title="Inline code" onClick={() => applyFormat('code')}>
            <Code size={14} />
          </button>
          <div className="sep" />
          <button title="Add link" onClick={() => applyFormat('createLink')}>
            <LinkIcon size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
