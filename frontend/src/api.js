import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("nudgeshield_access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to catch 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem("nudgeshield_refresh_token");

      if (refreshToken) {
        try {
          const res = await axios.post("/api/auth/refresh", {}, {
            headers: { Authorization: `Bearer ${refreshToken}` },
          });
          const newToken = res.data.access_token;
          localStorage.setItem("nudgeshield_access_token", newToken);
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        } catch (refreshErr) {
          localStorage.removeItem("nudgeshield_access_token");
          localStorage.removeItem("nudgeshield_refresh_token");
          localStorage.removeItem("nudgeshield_user");
          window.location.href = "/login";
        }
      } else {
        localStorage.removeItem("nudgeshield_access_token");
        localStorage.removeItem("nudgeshield_user");
      }
    }
    return Promise.reject(error);
  }
);

export default api;

