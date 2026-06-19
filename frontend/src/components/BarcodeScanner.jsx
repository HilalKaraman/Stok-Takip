import { useState, useRef, useEffect, useCallback } from 'react';
import { HiOutlineQrcode } from 'react-icons/hi';

/**
 * USB Barkod Okuyucu Bileşeni
 * 
 * USB barkod okuyucu cihazlar klavye emülasyonu ile çalışır.
 * Karakterler çok hızlı gelir (< 50ms aralıklarla) ve sonunda Enter tuşu basılır.
 * Bu bileşen bu davranışı algılar ve barkodu yakalar.
 */
export default function BarcodeScanner({ onScan, placeholder, autoFocus = true, disabled = false }) {
  const [barcode, setBarcode] = useState('');
  const inputRef = useRef(null);
  const lastKeyTime = useRef(Date.now());
  const bufferRef = useRef('');

  // Input'a otomatik odaklan
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  // Sayfa tıklamasında input'a geri odaklan
  useEffect(() => {
    const handleClick = (e) => {
      // Eğer tıklanan element bir form girdisi ise odağı çalma
      const tagName = e.target.tagName.toLowerCase();
      if (['input', 'textarea', 'select', 'button'].includes(tagName)) {
        return;
      }

      if (inputRef.current && !disabled) {
        inputRef.current.focus();
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [disabled]);

  const handleKeyDown = useCallback((e) => {
    if (disabled) return;

    const now = Date.now();
    const timeDiff = now - lastKeyTime.current;

    if (e.key === 'Enter') {
      e.preventDefault();
      const scannedValue = barcode.trim();
      if (scannedValue.length > 0) {
        onScan?.(scannedValue);
        setBarcode('');
        bufferRef.current = '';
      }
      return;
    }

    // Eğer uzun süre aralık varsa (> 200ms), eski buffer'ı temizle
    // (kullanıcı elle yazıyor olabilir, o da sorun değil)
    if (timeDiff > 200) {
      bufferRef.current = '';
    }

    lastKeyTime.current = now;
  }, [barcode, onScan, disabled]);

  const handleChange = (e) => {
    if (!disabled) {
      setBarcode(e.target.value);
    }
  };

  return (
    <div className="barcode-scanner">
      <div className="barcode-input-wrapper">
        <HiOutlineQrcode className="barcode-input-icon" />
        <input
          ref={inputRef}
          type="text"
          className="barcode-input"
          value={barcode}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || 'Barkod okutun veya yazın...'}
          autoComplete="off"
          autoFocus={autoFocus}
          disabled={disabled}
          id="barcode-scanner-input"
        />
      </div>
      <div className="barcode-status">
        <span className="barcode-status-dot" />
        <span>USB barkod okuyucu hazır — barkodu okutun veya elle girin</span>
      </div>
    </div>
  );
}
