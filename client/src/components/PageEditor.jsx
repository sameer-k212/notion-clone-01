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

const SAVE_DEBOUNCE_MS = 5200; // Wait for pause in typing
const SAVE_MAX_WAIT_MS = 10000; // Force save during long continuous edits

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
  // Local draft state for instant UI typing without hitting MongoDB every keystroke
  const [draftPage, setDraftPage] = useState(page);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'dirty' | 'saving'
  const [focusedBlockId, setFocusedBlockId] = useState(null);
  const [slashState, setSlashState] = useState(null);
  const [pickerState, setPickerState] = useState(null);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [inlineBar, setInlineBar] = useState(null);
  const [subpagesOpen, setSubpagesOpen] = useState(true);
  const [expandedSubIds, setExpandedSubIds] = useState(() => new Set());

  const dragDepthRef = useRef(0);
  const draggedBlockIdRef = useRef(null);
  const titleRef = useRef(null);

  // Save scheduling refs
  const draftRef = useRef(draftPage);
  draftRef.current = draftPage;

  const onChangePageRef = useRef(onChangePage);
  onChangePageRef.current = onChangePage;

  const lastSavedSnapshotRef = useRef(JSON.stringify(page?.blocks || []) + '::' + (page?.title || ''));
  const pendingPatchRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const maxWaitTimerRef = useRef(null);
  const isSavingRef = useRef(false);
  const pageIdRef = useRef(page?.id);

  const flushSave = useCallback(
    async ({ force = false } = {}) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (maxWaitTimerRef.current) {
        clearTimeout(maxWaitTimerRef.current);
        maxWaitTimerRef.current = null;
      }

      const current = draftRef.current;
      const patch = pendingPatchRef.current;
      if (!current || (!patch && !force)) return;

      const snapshot =
        JSON.stringify(current.blocks || []) + '::' + (current.title || '');

      if (!force && snapshot === lastSavedSnapshotRef.current && !patch) {
        pendingPatchRef.current = null;
        setSaveStatus('saved');
        return;
      }

      if (isSavingRef.current) {
        // Re-schedule once current write finishes
        debounceTimerRef.current = setTimeout(() => flushSave({ force }), 300);
        return;
      }

      isSavingRef.current = true;
      setSaveStatus('saving');

      const payload = patch
        ? { ...patch }
        : { title: current.title, blocks: current.blocks };

      pendingPatchRef.current = null;

      try {
        await onChangePageRef.current?.(payload);
        lastSavedSnapshotRef.current = snapshot;
        setSaveStatus('saved');
      } catch {
        // Re-queue failed patch so it retries on next flush
        pendingPatchRef.current = { ...payload, ...(pendingPatchRef.current || {}) };
        setSaveStatus('dirty');
      } finally {
        isSavingRef.current = false;
      }
    },
    []
  );

  const scheduleSave = useCallback(
    (patch, { immediate = false } = {}) => {
      pendingPatchRef.current = {
        ...(pendingPatchRef.current || {}),
        ...patch,
      };
      setSaveStatus('dirty');

      if (immediate) {
        flushSave({ force: true });
        return;
      }

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        flushSave();
      }, SAVE_DEBOUNCE_MS);

      if (!maxWaitTimerRef.current) {
        maxWaitTimerRef.current = setTimeout(() => {
          flushSave();
        }, SAVE_MAX_WAIT_MS);
      }
    },
    [flushSave]
  );

  // Sync draft when switching pages (flush unsaved changes for previous page first)
  useEffect(() => {
    if (pageIdRef.current && pageIdRef.current !== page?.id) {
      flushSave();
    }
    pageIdRef.current = page?.id;
    setDraftPage(page);
    pendingPatchRef.current = null;
    lastSavedSnapshotRef.current =
      JSON.stringify(page?.blocks || []) + '::' + (page?.title || '');
    setSaveStatus('saved');
  }, [page?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Merge non-conflicting server updates (e.g., cover/icon/archive) when not dirty
  useEffect(() => {
    if (!page) return;
    setDraftPage((prev) => {
      if (!prev || prev.id !== page.id) return page;
      if (pendingPatchRef.current) return prev; // Keep local unsaved edits
      return page;
    });
  }, [page]);

  // Flush on unmount, tab hide, or browser unload
  useEffect(() => {
    const handleVisibilityOrUnload = () => {
      if (document.visibilityState === 'hidden' || document.visibilityState === undefined) {
        flushSave();
      }
    };
    window.addEventListener('beforeunload', handleVisibilityOrUnload);
    document.addEventListener('visibilitychange', handleVisibilityOrUnload);
    return () => {
      window.removeEventListener('beforeunload', handleVisibilityOrUnload);
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      flushSave();
    };
  }, [flushSave]);

  const applyDraftChange = useCallback(
    (patch, { immediate = false } = {}) => {
      setDraftPage((prev) => {
        const nextPatch = typeof patch === 'function' ? patch(prev) : patch;
        const updated = { ...prev, ...nextPatch };
        draftRef.current = updated;
        scheduleSave(nextPatch, { immediate });
        return updated;
      });
    },
    [scheduleSave]
  );

  const childrenMap = useMemo(() => buildPageTree(allPages), [allPages]);
  const childPages = childrenMap.get(draftPage?.id) || [];

  const toggleSubpageNode = useCallback((id) => {
    setExpandedSubIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const blocks = draftPage?.blocks || [];

  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [draftPage?.title, draftPage?.id, draftPage?.fullWidth, draftPage?.font]);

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
    (updater, { immediate = false } = {}) => {
      applyDraftChange(
        (prev) => {
          const prevBlocks = prev?.blocks || [];
          const nextBlocks = typeof updater === 'function' ? updater(prevBlocks) : updater;
          return { blocks: nextBlocks };
        },
        { immediate }
      );
    },
    [applyDraftChange]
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
      updateBlocks(
        (prev) => {
          const copy = [...prev];
          copy.splice(index + 1, 0, next);
          return copy;
        },
        { immediate: ['divider', 'image', 'database', 'table', 'kanban'].includes(type) }
      );
      if (!['divider', 'image', 'database'].includes(next.type)) {
        setFocusedBlockId(next.id);
      }
      return next;
    },
    [updateBlocks]
  );

  const deleteBlock = useCallback(
    (index) => {
      updateBlocks(
        (prev) => {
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
        },
        { immediate: true }
      );
    },
    [updateBlocks]
  );

  const duplicateBlock = useCallback(
    (index) => {
      updateBlocks(
        (prev) => {
          const source = prev[index];
          if (!source) return prev;
          const clone = { ...structuredClone(source), id: createBlock('text').id };
          const copy = [...prev];
          copy.splice(index + 1, 0, clone);
          return copy;
        },
        { immediate: true }
      );
    },
    [updateBlocks]
  );

  const moveBlock = useCallback(
    (index, delta) => {
      const target = index + delta;
      updateBlocks(
        (prev) => {
          if (target < 0 || target >= prev.length) return prev;
          const copy = [...prev];
          const [item] = copy.splice(index, 1);
          copy.splice(target, 0, item);
          return copy;
        },
        { immediate: true }
      );
    },
    [updateBlocks]
  );

  const dropOnBlock = useCallback(
    (draggedId, targetIndex, pos) => {
      updateBlocks(
        (prev) => {
          const fromIdx = prev.findIndex((b) => b.id === draggedId);
          if (fromIdx === -1) return prev;
          const copy = [...prev];
          const [moved] = copy.splice(fromIdx, 1);
          let insertAt = pos === 'above' ? targetIndex : targetIndex + 1;
          if (fromIdx < insertAt) insertAt -= 1;
          copy.splice(Math.max(0, Math.min(copy.length, insertAt)), 0, moved);
          return copy;
        },
        { immediate: true }
      );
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
      const idx = afterIndex === null ? (draftRef.current?.blocks || []).length - 1 : afterIndex;

      updateBlocks((prev) => {
        const copy = [...prev];
        copy.splice(Math.max(0, idx + 1), 0, placeholder);
        return copy;
      });

      notify('Uploading image to MongoDB…');
      try {
        const uploaded = await uploadImageToMongo(file);
        updateBlocks(
          (prev) =>
            prev.map((b) =>
              b.id === placeholder.id
                ? { ...b, imageId: uploaded.id, imageUrl: uploaded.url }
                : b
            ),
          { immediate: true }
        );
        notify('Image saved in MongoDB');
      } catch (err) {
        notify(err.message || 'Image upload failed.', 'error');
        updateBlocks((prev) => prev.filter((b) => b.id !== placeholder.id));
      }
    },
    [notify, updateBlocks]
  );

  const handleSlashSelect = useCallback(
    (typeId) => {
      if (!slashState) return;
      const targetId = slashState.blockId;
      setSlashState(null);

      const currentBlock = (draftRef.current?.blocks || []).find((b) => b.id === targetId);
      const cleanedHtml = (currentBlock?.content || '')
        .replace(/(?:^|\s| )\/[^\s/<]*(?:<br\s*\/?>)?$/i, '')
        .trim();

      if (typeId === 'subpage') {
        updateBlock(targetId, { content: cleanedHtml });
        flushSave();
        onCreateSubPage?.();
        return;
      }

      if (typeId === 'table' || typeId === 'kanban' || typeId === 'image') {
        const newBlock = createBlock(typeId);
        updateBlocks(
          (prev) => prev.map((b) => (b.id === targetId ? { ...newBlock, id: targetId } : b)),
          { immediate: true }
        );
        return;
      }

      if (typeId === 'divider') {
        const nextText = createBlock('text');
        updateBlocks(
          (prev) => {
            const idx = prev.findIndex((b) => b.id === targetId);
            if (idx === -1) return prev;
            const copy = [...prev];
            copy[idx] = { ...copy[idx], type: 'divider', content: '' };
            copy.splice(idx + 1, 0, nextText);
            return copy;
          },
          { immediate: true }
        );
        setFocusedBlockId(nextText.id);
        return;
      }

      updateBlock(targetId, { type: typeId, content: cleanedHtml });
      setFocusedBlockId(targetId);
    },
    [flushSave, onCreateSubPage, slashState, updateBlock, updateBlocks]
  );

  const handleCoverUpload = async (file) => {
    try {
      const image = await uploadImageToMongo(file);
      applyDraftChange({ cover: image.url }, { immediate: true });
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

  const coverStyle = draftPage?.cover
    ? draftPage.cover.startsWith('/api/') || draftPage.cover.startsWith('http')
      ? { backgroundImage: `url("${draftPage.cover}")` }
      : { background: draftPage.cover }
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
      {draftPage?.isArchived && (
        <div className="archived-banner">
          <span>This page is in Trash.</span>
          <button className="btn btn-sm" onClick={() => onRestorePage(draftPage.id)}>
            <RotateCcw size={13} /> Restore page
          </button>
          <button
            className="btn btn-sm btn-danger"
            onClick={() => onPermanentDeletePage(draftPage.id)}
          >
            <Trash2 size={13} /> Delete permanently
          </button>
        </div>
      )}

      {draftPage?.cover && (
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
            <button
              className="cover-chip"
              onClick={() => applyDraftChange({ cover: null }, { immediate: true })}
            >
              Remove
            </button>
          </div>
        </div>
      )}

      <div
        className={`page-container ${draftPage?.cover ? 'has-cover' : ''} ${
          draftPage?.fullWidth ? 'full-width' : ''
        } font-${draftPage?.font || 'sans'} ${draftPage?.smallText ? 'small-text' : ''}`}
      >
        <div className="page-header">
          {draftPage?.icon && (
            <button
              className={`page-icon-btn ${draftPage.cover ? 'with-cover' : ''}`}
              title="Change icon"
              onClick={(e) =>
                setPickerState({
                  mode: 'emoji',
                  anchorRect: e.currentTarget.getBoundingClientRect(),
                })
              }
            >
              {draftPage.icon}
            </button>
          )}

          <div className="page-meta-controls">
            {!draftPage?.icon && (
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
            {!draftPage?.cover && (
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
              onClick={() => {
                flushSave();
                onCreateSubPage?.();
              }}
              title="Create a linked sub-page inside this page"
            >
              <FilePlus2 size={13} /> Add sub-page
            </button>
            <span className="save-status-pill" aria-live="polite">
              {saveStatus === 'saving'
                ? 'Saving…'
                : saveStatus === 'dirty'
                ? 'Unsaved edits'
                : 'Saved to DB'}
            </span>
          </div>

          <textarea
            ref={titleRef}
            rows={1}
            className="page-title-input"
            value={draftPage?.title || ''}
            placeholder="Untitled"
            onChange={(e) => applyDraftChange({ title: e.target.value })}
            onBlur={() => flushSave()}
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
          onSelectEmoji={(emoji) => applyDraftChange({ icon: emoji }, { immediate: true })}
          onSelectCover={(cover) => applyDraftChange({ cover }, { immediate: true })}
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