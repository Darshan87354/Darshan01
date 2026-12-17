import React, { useState, useEffect } from "react";
import { TouchableOpacity, Text } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import * as Linking from "expo-linking";
import { StatusBar } from "expo-status-bar";

import { getAuthToken, setAuthToken } from "./src/api/client";
import LoginScreen from "./src/screens/LoginScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import HistoryScreen from "./src/screens/HistoryScreen";
import ScanDetailScreen from "./src/screens/ScanDetailScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs({ deepLinkUrl, onLogout }) {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: "#2563eb",
        headerRight: () => (
          <TouchableOpacity onPress={onLogout} style={{ marginRight: 16 }}>
            <Text style={{ color: "#ef4444", fontWeight: "700", fontSize: 13 }}>Sign Out</Text>
          </TouchableOpacity>
        ),
      }}
    >
      <Tab.Screen name="Inspector">
        {(props) => <DashboardScreen {...props} initialUrl={deepLinkUrl} />}
      </Tab.Screen>
      <Tab.Screen name="History" component={HistoryScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [deepLinkUrl, setDeepLinkUrl] = useState("");

  useEffect(() => {
    getAuthToken().then((token) => {
      setAuthenticated(Boolean(token));
      setCheckingAuth(false);
    });

    // Support nudgeshield://scan?url=... deep linking from Android/iOS browsers
    const handleDeepLink = ({ url }) => {
      if (!url) return;
      const parsed = Linking.parse(url);
      if (parsed?.queryParams?.url) {
        setDeepLinkUrl(String(parsed.queryParams.url));
      }
    };

    Linking.getInitialURL().then((url) => handleDeepLink({ url }));
    const sub = Linking.addEventListener("url", handleDeepLink);
    return () => sub.remove();
  }, []);

  if (checkingAuth) {
    return null;
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator>
        {!authenticated ? (
          <Stack.Screen name="Login" options={{ headerShown: false }}>
            {() => <LoginScreen onLoginSuccess={() => setAuthenticated(true)} />}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="Home" options={{ headerShown: false }}>
              {() => (
                <MainTabs
                  deepLinkUrl={deepLinkUrl}
                  onLogout={async () => {
                    await setAuthToken(null);
                    setAuthenticated(false);
                  }}
                />
              )}
            </Stack.Screen>
            <Stack.Screen
              name="ScanDetail"
              component={ScanDetailScreen}
              options={{ title: "Audit Report" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
