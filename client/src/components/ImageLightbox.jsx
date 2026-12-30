import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function ImageLightbox({ src, caption, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!src) return null;

  return (
    <div className="modal-backdrop center" onClick={onClose}>
      <button className="lightbox-close" onClick={onClose} title="Close (Esc)">
        <X size={20} />
      </button>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}
      >
        <img src={src} alt={caption || 'Preview'} className="lightbox-img" />
        {caption && (
          <div style={{ color: '#fff', fontSize: 13.5, opacity: 0.9 }}>{caption}</div>
        )}
      </div>
    </div>
  );
}
