import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Modal } from './ui';

const CAMERA = { video: { facingMode: 'environment' } };

// Hem QR hem çizgili barkod okur. Kamera yalnızca HTTPS (veya localhost) üzerinde açılır.
export default function CameraScanner({ onScan, onClose }) {
  const videoRef = useRef(null);
  const onScanRef = useRef(onScan);
  const [error, setError] = useState(null);
  onScanRef.current = onScan;

  useEffect(() => {
    let controls;
    let isClosed = false;
    const stopWhenDone = (result, _error, activeControls) => {
      if (!result || isClosed) return;
      isClosed = true;
      activeControls.stop();
      navigator.vibrate?.(60);
      onScanRef.current(result.getText());
    };
    new BrowserMultiFormatReader()
      .decodeFromConstraints(CAMERA, videoRef.current, stopWhenDone)
      .then((started) => { controls = started; if (isClosed) started.stop(); })
      .catch(() => setError('Kamera açılamadı. Tarayıcıda kamera iznini kontrol edin.'));
    return () => { isClosed = true; controls?.stop(); };
  }, []);

  return (
    <Modal title="Kodu kameraya gösterin" onClose={onClose}>
      {error ? <p className="alert">{error}</p> : (
        <div className="viewfinder"><video ref={videoRef} muted playsInline /></div>
      )}
    </Modal>
  );
}
