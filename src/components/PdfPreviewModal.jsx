import { useState } from 'react';
import { IconDownload } from './Icons';

function PdfPreviewModal({ isOpen, onClose, fileUrl, title, onDownload }) {
  const [zoom, setZoom] = useState(100);

  if (!isOpen || !fileUrl) return null;

  const isPdf = fileUrl.toLowerCase().includes('.pdf') || fileUrl.includes('cloudinary');
  const isImage = /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(fileUrl);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="preview-modal-title">
      <div className="modal-card modal-card-wide">
        <div className="modal-header">
          <div>
            <h3 id="preview-modal-title">Document Preview — {title}</h3>
            <p className="modal-subtitle">Built-in reader (zoom, inspect, or download)</p>
          </div>
          <div className="preview-toolbar">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.max(70, z - 15))}>−</button>
            <span className="zoom-readout">{zoom}%</span>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.min(180, z + 15))}>+</button>
            {onDownload && (
              <button type="button" className="btn-primary btn-sm" onClick={onDownload}>
                <IconDownload size={14} /> Download
              </button>
            )}
            <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>

        <div className="preview-viewport">
          {isImage ? (
            <img
              src={fileUrl}
              alt={title}
              style={{ width: `${zoom}%`, maxWidth: 'none', borderRadius: '10px' }}
            />
          ) : isPdf ? (
            <iframe
              title={title}
              src={fileUrl}
              className="preview-iframe"
              style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
            />
          ) : (
            <div className="preview-fallback">
              <p>Inline preview is available for PDFs and images. Click below to open this resource externally.</p>
              <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
                Open External Resource ↗
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PdfPreviewModal;
