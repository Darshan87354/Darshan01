import { Platform } from "react-native";
import axios from "axios";
import * as SecureStore from "expo-secure-store";

// Android emulator maps localhost to 10.0.2.2; iOS simulator uses 127.0.0.1
const DEFAULT_API_URL =
  Platform.OS === "android" ? "http://10.0.2.2:5000/api" : "http://localhost:5000/api";

const TOKEN_KEY = "nudgeshield_jwt";
const API_URL_KEY = "nudgeshield_api_url";

export async function getApiBaseUrl() {
  try {
    const saved = await SecureStore.getItemAsync(API_URL_KEY);
    return saved || DEFAULT_API_URL;
  } catch {
    return DEFAULT_API_URL;
  }
}

export async function setApiBaseUrl(url) {
  await SecureStore.setItemAsync(API_URL_KEY, url.trim());
}

export async function getAuthToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setAuthToken(token) {
  if (token) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

const apiClient = axios.create({
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(async (config) => {
  config.baseURL = await getApiBaseUrl();
  const token = await getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default apiClient;
