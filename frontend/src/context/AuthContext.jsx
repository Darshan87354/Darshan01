import React, { createContext, useContext, useState, useEffect } from "react";
import api from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("nudgeshield_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("nudgeshield_access_token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Verify token validity on load
    if (token) {
      api.get("/auth/profile")
        .then((res) => {
          setUser(res.data.user);
          localStorage.setItem("nudgeshield_user", JSON.stringify(res.data.user));
        })
        .catch(() => {
          logout();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (username, password) => {
    const res = await api.post("/auth/login", { username, password });
    const { user: userData, access_token, refresh_token } = res.data;
    setUser(userData);
    setToken(access_token);
    localStorage.setItem("nudgeshield_user", JSON.stringify(userData));
    localStorage.setItem("nudgeshield_access_token", access_token);
    localStorage.setItem("nudgeshield_refresh_token", refresh_token);
    return userData;
  };

  const register = async (username, email, password) => {
    const res = await api.post("/auth/register", { username, email, password });
    const { user: userData, access_token, refresh_token } = res.data;
    setUser(userData);
    setToken(access_token);
    localStorage.setItem("nudgeshield_user", JSON.stringify(userData));
    localStorage.setItem("nudgeshield_access_token", access_token);
    localStorage.setItem("nudgeshield_refresh_token", refresh_token);
    return userData;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("nudgeshield_user");
    localStorage.removeItem("nudgeshield_access_token");
    localStorage.removeItem("nudgeshield_refresh_token");
  };

  const refreshProfile = async () => {
    try {
      const res = await api.get("/auth/profile");
      setUser(res.data.user);
      localStorage.setItem("nudgeshield_user", JSON.stringify(res.data.user));
      return res.data.user;
    } catch (e) {
      return null;
    }
  };

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    refreshProfile,
    isAuthenticated: !!user,
    isAdmin: user?.role === "admin",
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

