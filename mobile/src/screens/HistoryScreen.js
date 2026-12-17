import React, { useState, useCallback } from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import apiClient from "../api/client";

export default function HistoryScreen({ navigation }) {
  const [scans, setScans] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await apiClient.get("/scans?per_page=30");
      setScans(res.data.scans || []);
    } catch (e) {
      // ignore error
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={scans}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={<Text style={styles.empty}>No scan history recorded yet.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => navigation.navigate("ScanDetail", { scanId: item.id })}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.page_title || item.target_url}
              </Text>
              <Text style={styles.url} numberOfLines={1}>{item.target_url}</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.score}>{Math.round(item.risk_score || 0)}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc", padding: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 10,
  },
  title: { fontSize: 13, fontWeight: "700", color: "#0f172a" },
  url: { fontSize: 11, color: "#64748b", marginTop: 2 },
  badge: { backgroundColor: "#eff6ff", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  score: { fontSize: 13, fontWeight: "900", color: "#1d4ed8" },
  empty: { textAlign: "center", color: "#64748b", marginTop: 40, fontSize: 13 },
});
