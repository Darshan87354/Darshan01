import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView
} from "react-native";
import apiClient, { setAuthToken, getApiBaseUrl, setApiBaseUrl } from "../api/client";

export default function LoginScreen({ onLoginSuccess }) {
  const [username, setUsername] = useState("demouser");
  const [password, setPassword] = useState("UserSecurePass123!");
  const [serverUrl, setServerUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  React.useEffect(() => {
    getApiBaseUrl().then(setServerUrl);
  }, []);

  const handleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      if (serverUrl) {
        await setApiBaseUrl(serverUrl);
      }
      const res = await apiClient.post("/auth/login", { username, password });
      await setAuthToken(res.data.access_token);
      onLoginSuccess(res.data.user);
    } catch (err) {
      setError(err.response?.data?.error || "Connection or authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.brandBox}>
          <Text style={styles.shieldIcon}>🛡️</Text>
          <Text style={styles.title}>NudgeShield Mobile</Text>
          <Text style={styles.subtitle}>
            Dark Pattern Detection for Android &amp; iOS
          </Text>
        </View>

        <View style={styles.card}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Text style={styles.label}>Username or Email</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            placeholder="demouser"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Password"
          />

          <Text style={styles.label}>Backend API Endpoint</Text>
          <TextInput
            style={styles.input}
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            placeholder="http://10.0.2.2:5000/api"
          />

          <TouchableOpacity
            style={styles.button}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>Sign In to Inspector</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  scroll: { flexGrow: 1, justifyContent: "center", padding: 24 },
  brandBox: { alignItems: "center", marginBottom: 28 },
  shieldIcon: { fontSize: 48, marginBottom: 8 },
  title: { fontSize: 26, fontWeight: "900", color: "#0f172a" },
  subtitle: { fontSize: 13, color: "#64748b", marginTop: 4 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  label: { fontSize: 11, fontWeight: "700", color: "#475569", textTransform: "uppercase", marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0f172a",
  },
  button: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 22,
  },
  buttonText: { color: "#ffffff", fontWeight: "800", fontSize: 15 },
  errorText: {
    backgroundColor: "#fef2f2",
    color: "#b91c1c",
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 8,
  },
});
