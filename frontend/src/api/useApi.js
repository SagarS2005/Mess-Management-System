import { useCallback, useEffect, useRef, useState } from "react";
import api, { errorMessage } from "./client";

export function useApi(url) {
  const [state, setState] = useState({ url: null, data: undefined, error: null });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    try {
      const res = await api.get(url);
      if (id === latest.current) setState({ url, data: res.data.data, error: null });
    } catch (err) {
      if (id === latest.current) setState({ url, data: undefined, error: errorMessage(err) });
    }
  }, [url]);

  useEffect(() => {
    reload();
  }, [reload]);

  const fresh = state.url === url;
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : null, loading: !fresh, reload };
}
