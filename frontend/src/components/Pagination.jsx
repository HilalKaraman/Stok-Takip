import React from 'react';
import { HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi';

export default function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="pagination" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', padding: '20px 0', marginTop: '16px' }}>
      <button 
        onClick={() => onPageChange(currentPage - 1)} 
        disabled={currentPage === 1}
        className="btn"
        style={{ 
          padding: '8px 16px', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '4px',
          opacity: currentPage === 1 ? 0.5 : 1,
          cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
        }}
      >
        <HiOutlineChevronLeft /> Önceki
      </button>

      <div className="pagination-info" style={{ padding: '8px 16px', background: 'var(--bg-input)', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)', fontWeight: '600' }}>
        Sayfa {currentPage} / {totalPages}
      </div>

      <button 
        onClick={() => onPageChange(currentPage + 1)} 
        disabled={currentPage === totalPages}
        className="btn"
        style={{ 
          padding: '8px 16px', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '4px',
          opacity: currentPage === totalPages ? 0.5 : 1,
          cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
        }}
      >
        Sonraki <HiOutlineChevronRight />
      </button>
    </div>
  );
}
