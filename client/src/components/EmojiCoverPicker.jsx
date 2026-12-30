import { useEffect, useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { COVER_PRESETS, EMOJI_PRESETS } from '../utils/blockHelpers';

export default function EmojiCoverPicker({
  mode = 'emoji',
  anchorRect,
  onSelectEmoji,
  onSelectCover,
  onUploadCover,
  onClose,
}) {
  const [tab, setTab] = useState(mode);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const ref = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const top = Math.min(window.innerHeight - 310, (anchorRect?.bottom || 120) + 8);
  const left = Math.min(window.innerWidth - 336, Math.max(12, anchorRect?.left || 100));

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await onUploadCover(file);
      onClose();
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div ref={ref} className="picker-popover" style={{ top, left }}>
      <div className="picker-tabs">
        {onSelectEmoji && (
          <button
            className={`picker-tab ${tab === 'emoji' ? 'active' : ''}`}
            onClick={() => setTab('emoji')}
          >
            Emoji
          </button>
        )}
        {onSelectCover && (
          <button
            className={`picker-tab ${tab === 'cover' ? 'active' : ''}`}
            onClick={() => setTab('cover')}
          >
            Cover
          </button>
        )}
        <div style={{ flex: 1 }} />
        <button
          className="picker-tab"
          style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          onClick={() => {
            if (tab === 'emoji' && onSelectEmoji) onSelectEmoji(null);
            if (tab === 'cover' && onSelectCover) onSelectCover(null);
            onClose();
          }}
        >
          <Trash2 size={12} /> Remove
        </button>
      </div>

      {tab === 'emoji' && onSelectEmoji && (
        <div className="emoji-grid">
          {EMOJI_PRESETS.map((emoji) => (
            <button
              key={emoji}
              className="emoji-btn"
              onClick={() => {
                onSelectEmoji(emoji);
                onClose();
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {tab === 'cover' && onSelectCover && (
        <div>
          <div className="cover-grid">
            {COVER_PRESETS.map((grad) => (
              <div
                key={grad}
                className="cover-swatch"
                style={{ background: grad }}
                onClick={() => {
                  onSelectCover(grad);
                  onClose();
                }}
              />
            ))}
          </div>
          {onUploadCover && (
            <div style={{ marginTop: 10 }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleFile}
              />
              <button
                className="btn btn-sm"
                style={{ width: '100%' }}
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={13} />
                {uploading ? 'Uploading to MongoDB…' : 'Upload cover image to MongoDB'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
