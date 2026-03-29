import { useState } from 'react';
import { useFirebaseValue } from '../hooks/useFirebase';
import Modal from '../components/ui/Modal';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function Gallery() {
  const { value: gallery, loading } = useFirebaseValue('gallery');
  const [selected, setSelected] = useState(null);

  if (loading) return <LoadingSpinner />;

  const items = gallery
    ? Object.entries(gallery).sort((a, b) => (a[1].order || 0) - (b[1].order || 0))
    : [];

  return (
    <div className="page-gallery">
      <h2 className="page-title">GALLERY</h2>

      {items.length === 0 ? (
        <p className="empty-state">
          No gallery items yet. Add media entries to Firebase under /beerpong/gallery/ with
          filename, type (photo/video), caption, and order fields.
        </p>
      ) : (
        <div className="gallery-grid">
          {items.map(([id, item]) => (
            <div
              key={id}
              className="gallery-item"
              onClick={() => setSelected(item)}
            >
              {item.type === 'video' ? (
                <video
                  src={item.url || `/media/gallery/${item.filename}`}
                  className="gallery-thumb"
                  muted
                  playsInline
                />
              ) : (
                <img
                  src={item.url || `/media/gallery/${item.filename}`}
                  alt={item.caption || ''}
                  className="gallery-thumb"
                />
              )}
              {item.caption && <p className="gallery-caption">{item.caption}</p>}
            </div>
          ))}
        </div>
      )}

      {selected && (
        <Modal onClose={() => setSelected(null)} title={selected.caption || 'Gallery'}>
          <div className="gallery-lightbox">
            {selected.type === 'video' ? (
              <video
                src={selected.url || `/media/gallery/${selected.filename}`}
                controls
                autoPlay
                className="gallery-full"
              />
            ) : (
              <img
                src={selected.url || `/media/gallery/${selected.filename}`}
                alt={selected.caption || ''}
                className="gallery-full"
              />
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
