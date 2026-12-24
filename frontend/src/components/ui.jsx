import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ImageOff, Inbox, X } from 'lucide-react';
import { STATUS } from '../lib/labels';

export function Field({ label, hint, wide, children }) {
  return (
    <label className={`field ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function PageHeader({ title, subtitle, back, children }) {
  const navigate = useNavigate();
  return (
    <header className="page-header">
      {back && (
        <button className="btn icon ghost" onClick={() => navigate(-1)} aria-label="Geri">
          <ArrowLeft />
        </button>
      )}
      <div className="grow">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="toolbar">{children}</div>}
    </header>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <Inbox />
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Loading({ error }) {
  if (error) return <Empty title={error} />;
  return <div className="skeleton" role="status" aria-label="Yükleniyor" />;
}

export function ProductImage({ src, alt = '', className = 'thumb' }) {
  return src
    ? <img className={className} src={src} alt={alt} loading="lazy" />
    : <div className={`${className} no-image`}><ImageOff aria-label="Resim yok" /></div>;
}

export function StockBadges({ stocks }) {
  return (
    <div className="badges">
      {stocks.map((stock) => (
        <span key={stock.branchId} className={`badge ${stockTone(stock)}`}>
          {stock.branchName} <strong>{stock.quantity}</strong>
        </span>
      ))}
    </div>
  );
}

export const stockTone = ({ quantity, minStock }) => {
  if (quantity === 0) return 'danger';
  return quantity <= minStock ? 'warning' : 'success';
};

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS[status].tone}`}>{STATUS[status].label}</span>;
}

export function Tile({ label, value, hint, icon: Icon, to, tone }) {
  const content = (
    <>
      <span className="tile-label">{Icon && <Icon />} {label}</span>
      <strong className={tone}>{value}</strong>
      {hint && <small>{hint}</small>}
    </>
  );
  return to ? <Link className="tile" to={to}>{content}</Link> : <div className="tile">{content}</div>;
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {Object.entries(options).map(([key, text]) => (
        <button type="button" key={key} aria-pressed={key === value} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <div className="pagination">
      <button className="btn" disabled={page <= 1} onClick={() => onChange(page - 1)}>Önceki</button>
      <span>{page} / {totalPages}</span>
      <button className="btn" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Sonraki</button>
    </div>
  );
}

// Tarayıcının kendi <dialog> öğesi: odak tuzağı ve Esc ile kapatma hazır gelir.
export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="modal" onClose={onClose} aria-label={title}
      onClick={(event) => event.target === ref.current && onClose()}>
      <div className="modal-body">
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="btn icon ghost" onClick={onClose} aria-label="Kapat"><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// Okuyucunun gönderdiği Enter yarım formu kaydetmesin.
export const blockEnter = (event) => {
  if (event.key === 'Enter' && event.target.tagName === 'INPUT') event.preventDefault();
};
