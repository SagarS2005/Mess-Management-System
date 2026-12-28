/* oxlint-disable react/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";
import api, { SESSION_EXPIRED, TOKEN_KEY } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED, expire);
    api
      .get("/auth/me")
      .then((res) => setUser(res.data.data))
      .catch(expire)
      .finally(() => setLoading(false));
    return () => window.removeEventListener(SESSION_EXPIRED, expire);
  }, []);

  const authenticate = async (path, body) => {
    const { data } = await api.post(path, body);
    if (data.data.token) localStorage.setItem(TOKEN_KEY, data.data.token);
    window.location.hash = "";
    setUser(data.data.user);
  };

  const value = {
    user,
    loading,
    login: (body) => authenticate("/auth/login", body),
    register: (body) => authenticate("/auth/register", body),
    logout: async () => {
      try {
        await api.post("/auth/logout");
      } finally {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
      }
    }
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
