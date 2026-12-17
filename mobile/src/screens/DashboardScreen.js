import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, RefreshControl
} from "react-native";
import apiClient from "../api/client";

export default function DashboardScreen({ navigation, initialUrl = "" }) {
  const [url, setUrl] = useState(initialUrl);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiClient.get("/analytics/overview");
      setAnalytics(res.data);
    } catch (e) {
      // ignore initial offline error
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (initialUrl) setUrl(initialUrl);
  }, [initialUrl]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOverview();
    setRefreshing(false);
  };

  const handleScanUrl = async () => {
    if (!url.trim()) return;
    setError("");
    setScanning(true);
    try {
      const res = await apiClient.post("/scans", { target_url: url.trim() });
      setUrl("");
      loadOverview();
      navigation.navigate("ScanDetail", { scanId: res.data.id, initialScan: res.data });
    } catch (err) {
      setError(err.response?.data?.reason || err.response?.data?.error || "Failed to scan URL.");
    } finally {
      setScanning(false);
    }
  };

  const summary = analytics?.summary || {};
  const fourCats = analytics?.four_category_counts || {};

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Live URL Scanner</Text>
        <Text style={styles.helperText}>
          Paste any shopping or booking link to detect dark patterns &amp; compare Indian retail prices.
        </Text>

        {error ? <Text style={styles.errorBox}>{error}</Text> : null}

        <TextInput
          style={styles.input}
          placeholder="https://example-store.in/product..."
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          keyboardType="url"
        />

        <TouchableOpacity
          style={styles.scanBtn}
          onPress={handleScanUrl}
          disabled={scanning}
        >
          {scanning ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.scanBtnText}>Analyze Webpage Safety</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>Total Audits</Text>
          <Text style={styles.metricVal}>{summary.total_scans || 0}</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>Mean Risk</Text>
          <Text style={[styles.metricVal, { color: "#2563eb" }]}>
            {summary.avg_risk_score || 0}/100
          </Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>Detections</Text>
          <Text style={[styles.metricVal, { color: "#dc2626" }]}>
            {summary.total_detections || 0}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>4-Category Threat Telemetry</Text>
        {Object.entries(fourCats).map(([cat, count]) => (
          <View key={cat} style={styles.catRow}>
            <Text style={styles.catName}>{cat}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{count}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc", padding: 16 },
  section: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#0f172a" },
  helperText: { fontSize: 12, color: "#64748b", marginTop: 4, marginBottom: 12 },
  input: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
  },
  scanBtn: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 12,
  },
  scanBtnText: { color: "#ffffff", fontWeight: "800", fontSize: 14 },
  errorBox: { backgroundColor: "#fef2f2", color: "#b91c1c", padding: 10, borderRadius: 8, fontSize: 12, marginBottom: 10 },
  metricsRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  metricCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
  },
  metricLabel: { fontSize: 10, fontWeight: "700", color: "#64748b", textTransform: "uppercase" },
  metricVal: { fontSize: 20, fontWeight: "900", color: "#0f172a", marginTop: 4 },
  catRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  catName: { fontSize: 13, fontWeight: "600", color: "#334155" },
  badge: { backgroundColor: "#eff6ff", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 12, fontWeight: "800", color: "#1d4ed8" },
});
