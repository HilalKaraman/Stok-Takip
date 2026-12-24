import { createContext, useContext, useEffect, useRef } from 'react';

export const ScanContext = createContext(null);

// Sayfa okutulan ürünü kendisi işlemek isterse (sepet, mal kabul) bunu kullanır.
export function useScanTarget(onProduct) {
  const target = useContext(ScanContext);
  const handlerRef = useRef(onProduct);
  handlerRef.current = onProduct;

  useEffect(() => {
    target.current = (product) => handlerRef.current(product);
    return () => { target.current = null; };
  }, [target]);
}
