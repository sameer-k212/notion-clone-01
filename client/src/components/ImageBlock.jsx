import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Download,
  ImagePlus,
  Maximize2,
  Replace,
  Trash2,
} from 'lucide-react';
import { uploadImageToMongo } from '../api/client';

export default function ImageBlock({
  block,
  onChange,
  onOpenLightbox,
  onDeleteBlock,
  notify,
}) {
  const [draggingFile, setDraggingFile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resizingWidth, setResizingWidth] = useState(null);
  const fileInputRef = useRef(null);
  const containerRef = useRef(null);

  const handleUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please drop an image file (PNG, JPG, GIF, WebP, etc.).', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notify('Image must be 10 MB or smaller.', 'error');
      return;
    }
    setUploading(true);
    try {
      const image = await uploadImageToMongo(file);
      onChange({
        imageId: image.id,
        imageUrl: image.url,
        width: block.width || 80,
      });
      notify('Image saved to MongoDB');
    } catch (err) {
      notify(err.message || 'Failed to upload image.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    e.stopPropagation();
    setDraggingFile(false);
    const file = e.dataTransfer.files[0];
    handleUpload(file);
  };

  const startResize = (e, side) => {
    e.preventDefault();
    e.stopPropagation();
    const parentWidth = containerRef.current?.clientWidth || 680;
    const startX = e.clientX;
    const startPct = block.width || 80;

    const onMove = (moveEvt) => {
      const deltaX = moveEvt.clientX - startX;
      const signed = side === 'right' ? deltaX : -deltaX;
      const pctDelta = ((signed * (block.align === 'center' ? 2 : 1)) / parentWidth) * 100;
      const next = Math.round(Math.min(100, Math.max(20, startPct + pctDelta)));
      setResizingWidth(next);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      setResizingWidth((finalPct) => {
        if (finalPct != null) onChange({ width: finalPct });
        return null;
      });
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const displayWidth = resizingWidth ?? block.width ?? 80;
  const align = block.align || 'center';

  return (
    <div
      ref={containerRef}
      className={`block-image-wrap align-${align}`}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          e.stopPropagation();
          setDraggingFile(true);
        }
      }}
      onDragLeave={() => setDraggingFile(false)}
      onDrop={onDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUpload(file);
          e.target.value = '';
        }}
      />

      {!block.imageUrl ? (
        <div
          className={`image-dropzone notion-simple ${draggingFile ? 'dragging' : ''}`}
          onClick={() => !uploading && fileInputRef.current?.click()}
        >
          {uploading ? (
            <>
              <div className="spinner" style={{ width: 16, height: 16 }} />
              <span>Uploading image…</span>
            </>
          ) : (
            <>
              <ImagePlus size={18} />
              <span>Add an image — drag &amp; drop, paste, or click</span>
            </>
          )}
        </div>
      ) : (
        <div
          className={`image-frame ${resizingWidth != null ? 'resizing' : ''}`}
          style={{ width: `${displayWidth}%` }}
        >
          <div className="image-toolbar">
            <button
              title="Align left"
              className={align === 'left' ? 'active' : ''}
              onClick={() => onChange({ align: 'left' })}
            >
              <AlignLeft size={13} />
            </button>
            <button
              title="Align center"
              className={align === 'center' ? 'active' : ''}
              onClick={() => onChange({ align: 'center' })}
            >
              <AlignCenter size={13} />
            </button>
            <button
              title="Align right"
              className={align === 'right' ? 'active' : ''}
              onClick={() => onChange({ align: 'right' })}
            >
              <AlignRight size={13} />
            </button>
            <button
              title="Full width"
              onClick={() => onChange({ width: displayWidth >= 98 ? 65 : 100 })}
            >
              <Maximize2 size={13} />
            </button>
            <button
              title="Replace image"
              onClick={() => fileInputRef.current?.click()}
            >
              <Replace size={13} />
            </button>
            <a
              href={block.imageUrl}
              download
              style={{
                width: 26,
                height: 24,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                borderRadius: 4,
              }}
              title="Download image"
            >
              <Download size={13} />
            </a>
            <button
              title="Remove image block"
              onClick={onDeleteBlock}
            >
              <Trash2 size={13} />
            </button>
          </div>

          <div
            className="image-resize-handle left"
            onMouseDown={(e) => startResize(e, 'left')}
            title="Drag to resize"
          />
          <img
            src={block.imageUrl}
            alt={block.caption || 'Uploaded note image'}
            onClick={() => onOpenLightbox(block.imageUrl, block.caption)}
            draggable={false}
          />
          <div
            className="image-resize-handle right"
            onMouseDown={(e) => startResize(e, 'right')}
            title="Drag to resize"
          />

          {resizingWidth != null && (
            <div className="image-width-badge">{displayWidth}%</div>
          )}

          {uploading && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.45)',
                borderRadius: 6,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                gap: 8,
                fontSize: 13,
              }}
            >
              <div className="spinner" style={{ borderTopColor: '#fff' }} /> Replacing…
            </div>
          )}

          <input
            className="image-caption-input"
            placeholder="Write a caption…"
            value={block.caption || ''}
            onChange={(e) => onChange({ caption: e.target.value })}
          />
        </div>
      )}
    </div>
  );
}
