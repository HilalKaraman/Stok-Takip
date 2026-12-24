import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, withQuery } from '../lib/api';
import { useDebounced, useLoad } from '../lib/hooks';
import { ScanContext } from '../lib/scan';
import { ProductImage, StockBadges } from './ui';

const CameraScanner = lazy(() => import('./CameraScanner'));
const TYPING_ELEMENTS = ['INPUT', 'TEXTAREA', 'SELECT'];
const MIN_SUGGESTION_LENGTH = 2;
const MAX_SUGGESTIONS = 6;

// USB okuyucu klavye gibi yazar: odak boştaysa tuşlar arama kutusuna yönlendirilir.
function useScannerFocus(inputRef) {
  useEffect(() => {
    const redirect = (event) => {
      const isShortcut = event.ctrlKey || event.metaKey || event.altKey;
      if (isShortcut || event.key.length !== 1) return;
      if (TYPING_ELEMENTS.includes(document.activeElement?.tagName)) return;
      if (document.querySelector('dialog[open]')) return;
      inputRef.current.focus();
    };
    window.addEventListener('keydown', redirect);
    return () => window.removeEventListener('keydown', redirect);
  }, [inputRef]);
}

function Suggestions({ products, active, onPick }) {
  return (
    <ul className="suggestions" role="listbox">
      {products.map((product, index) => (
        <li key={product.id} role="option" aria-selected={index === active}>
          {/* onMouseDown: kutu odağı kaybedip liste kapanmadan seçim yapılır. */}
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => onPick(product)}>
            <ProductImage src={product.imageUrl} />
            <span className="grow">
              <strong>{product.name}</strong>
              <StockBadges stocks={product.stocks} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function useSuggestions(text) {
  const term = useDebounced(text.trim());
  const isSearching = term.length >= MIN_SUGGESTION_LENGTH;
  const { data } = useLoad(isSearching ? '/products' : null, { search: term });
  return isSearching && text ? (data?.items.slice(0, MAX_SUGGESTIONS) ?? []) : [];
}

export default function ScanBar() {
  const [text, setText] = useState('');
  const [active, setActive] = useState(-1);
  const [isCameraOpen, setCameraOpen] = useState(false);
  const inputRef = useRef(null);
  const scanTarget = useContext(ScanContext);
  const navigate = useNavigate();
  const suggestions = useSuggestions(text);
  useScannerFocus(inputRef);

  // Kutu sorgudan önce boşaltılır: yanıt beklenirken okutulan sonraki kod silinmez.
  const reset = () => { setText(''); setActive(-1); inputRef.current.blur(); };

  // Sayfa ürünü kendisi alıyorsa (sepet) ona verilir, yoksa ürün sayfası açılır.
  const pick = (product) => {
    if (scanTarget.current) scanTarget.current(product);
    else navigate(`/products/${product.id}`);
  };

  const showResults = (code, count) => {
    if (scanTarget.current && !count) return toast.error(`"${code}" bulunamadı`);
    return navigate(withQuery('/products', { q: code }));
  };

  const search = async (value) => {
    const code = value.trim();
    setCameraOpen(false);
    if (!code) return;
    reset();
    try {
      const matches = await api.get('/products/lookup', { code });
      if (matches.length === 1) pick(matches[0]);
      else showResults(code, matches.length);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const choose = (product) => { reset(); pick(product); };

  const moveActive = (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !suggestions.length) return;
    event.preventDefault();
    setActive((current) => (current + step + suggestions.length) % suggestions.length);
  };

  const submit = (event) => {
    event.preventDefault();
    if (suggestions[active]) choose(suggestions[active]);
    else search(text);
  };

  return (
    <form className="scanbar" onSubmit={submit} role="search">
      <Search className="scanbar-icon" />
      <input ref={inputRef} value={text} onKeyDown={moveActive}
        onChange={(event) => { setText(event.target.value); setActive(-1); }}
        onBlur={() => setActive(-1)}
        placeholder="Okutun veya parça arayın" autoComplete="off" enterKeyHint="search"
        aria-label="Ürün ara" />
      <button type="button" className="btn primary icon" aria-label="Kamera ile okut"
        onClick={() => setCameraOpen(true)}>
        <Camera />
      </button>
      {suggestions.length > 0 && <Suggestions products={suggestions} active={active} onPick={choose} />}
      {isCameraOpen && (
        <Suspense fallback={null}>
          <CameraScanner onScan={search} onClose={() => setCameraOpen(false)} />
        </Suspense>
      )}
    </form>
  );
}
