import { useCallback, useEffect, useState } from 'react';

/**
 * Runs one API call and tracks loading, the data and the error.
 * Give `request` a stable identity with useCallback, then change its
 * dependencies when a filter changes and the call runs again.
 */
export default function useApi(request) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => {
    setState({ data: null, loading: true, error: null });
    setNonce((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;

    request()
      .then((data) => {
        if (active) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (active) setState({ data: null, loading: false, error: error.message });
      });

    return () => {
      active = false;
    };
  }, [request, nonce]);

  return { ...state, reload };
}
