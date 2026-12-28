import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/+$/, "")}/api/v1`
  : "/api/v1";

// No default Content-Type: axios picks JSON or multipart from the body it is given.
const api = axios.create({ baseURL, withCredentials: true });

export const TOKEN_KEY = "mess_token";
export const SESSION_EXPIRED = "mess:session-expired";

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    return Promise.reject(error);
  }
);

export const errorMessage = (error) => {
  const body = error.response?.data;
  if (body?.errors?.length) return body.errors.map((e) => e.message).join(". ");
  return body?.message || "Cannot reach the server. Check your connection and try again.";
};

export default api;
