import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import apiClient from "../api/client";

export default function ScanDetailScreen({ route }) {
  const { scanId, initialScan } = route.params;
  const [scan, setScan] = useState(initialScan || null);
  const [loading, setLoading] = useState(!initialScan);

  useEffect(() => {
    if (!initialScan && scanId) {
      apiClient.get(`/scans/${scanId}`).then((res) => {
        setScan(res.data);
        setLoading(false);
      }).catch(() => setLoading(false));
    }
  }, [scanId, initialScan]);

  if (loading || !scan) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  const detections = scan.detections || [];
  const warnings = scan.real_time_warnings || scan.risk_profile?.real_time_warnings || [];
  const priceComp = scan.price_comparison || scan.risk_profile?.price_comparison;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.heroCard}>
        <Text style={styles.pageTitle}>{scan.page_title || scan.target_url}</Text>
        <View style={styles.scoreRow}>
          <Text style={styles.scoreVal}>{Math.round(scan.risk_score || 0)}</Text>
          <Text style={styles.scoreMax}>/100</Text>
          <View style={styles.levelBadge}>
            <Text style={styles.levelText}>{(scan.risk_level || "safe").toUpperCase()}</Text>
          </View>
        </View>
      </View>

      {warnings.length > 0 && (
        <View style={styles.warningCard}>
          <Text style={styles.warningHeader}>⚠️ Real-Time Alerts ({warnings.length})</Text>
          {warnings.slice(0, 3).map((w, idx) => (
            <View key={idx} style={styles.warningItem}>
              <Text style={styles.warningTitle}>{w.title}</Text>
              <Text style={styles.warningAction}>🛡️ {w.action}</Text>
            </View>
          ))}
        </View>
      )}

      {priceComp && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Price Fairness Benchmark</Text>
          <Text style={styles.priceVerdict}>{priceComp.verdict} (Avg: ₹{priceComp.market_average})</Text>
          <Text style={styles.adviceText}>{priceComp.advice}</Text>
        </View>
      )}

      <Text style={styles.sectionHeader}>Identified Patterns ({detections.length})</Text>
      {detections.map((d, i) => (
        <View key={d.id || i} style={styles.detCard}>
          <View style={styles.detTop}>
            <Text style={styles.detCat}>{d.pattern_category}</Text>
            <Text style={styles.detLoc}>📍 {d.page_location || "Webpage"}</Text>
          </View>
          <Text style={styles.detText}>"{d.suspicious_text}"</Text>
          <Text style={styles.detExp}>{d.explanation}</Text>
          {d.mitigation_advice ? (
            <Text style={styles.detMit}>🛡️ {d.mitigation_advice}</Text>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc", padding: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  heroCard: { backgroundColor: "#0f172a", borderRadius: 16, padding: 20, marginBottom: 14 },
  pageTitle: { color: "#e2e8f0", fontSize: 15, fontWeight: "700", marginBottom: 10 },
  scoreRow: { flexDirection: "row", alignItems: "baseline" },
  scoreVal: { color: "#ffffff", fontSize: 38, fontWeight: "900" },
  scoreMax: { color: "#94a3b8", fontSize: 16, marginLeft: 4 },
  levelBadge: { marginLeft: "auto", backgroundColor: "#2563eb", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  levelText: { color: "#ffffff", fontWeight: "800", fontSize: 12 },
  warningCard: { backgroundColor: "#fff1f2", borderWidth: 1, borderColor: "#fecdd3", borderRadius: 14, padding: 14, marginBottom: 14 },
  warningHeader: { fontWeight: "800", color: "#9f1239", fontSize: 13, marginBottom: 8 },
  warningItem: { marginBottom: 6 },
  warningTitle: { fontWeight: "700", color: "#be123c", fontSize: 12 },
  warningAction: { fontSize: 11, color: "#047857", marginTop: 2 },
  card: { backgroundColor: "#ffffff", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "#e2e8f0", marginBottom: 14 },
  cardTitle: { fontSize: 14, fontWeight: "800", color: "#0f172a" },
  priceVerdict: { fontSize: 13, fontWeight: "700", color: "#2563eb", marginTop: 4 },
  adviceText: { fontSize: 12, color: "#475569", marginTop: 4 },
  sectionHeader: { fontSize: 15, fontWeight: "800", color: "#0f172a", marginBottom: 10 },
  detCard: { backgroundColor: "#ffffff", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#e2e8f0", marginBottom: 10 },
  detTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  detCat: { fontSize: 13, fontWeight: "800", color: "#0f172a" },
  detLoc: { fontSize: 11, color: "#4338ca", fontWeight: "600" },
  detText: { fontSize: 12, fontStyle: "italic", color: "#be123c", marginBottom: 4 },
  detExp: { fontSize: 12, color: "#334155" },
  detMit: { fontSize: 11, color: "#047857", fontWeight: "600", marginTop: 6 },
});
