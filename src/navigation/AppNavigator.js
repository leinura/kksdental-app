import React from "react";
import { View, ActivityIndicator, Platform } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import "../utils/webAlert"; // makes Alert.alert work in the browser (no effect on phones)
import { useAuth } from "../context/AuthContext";
import PublicStack from "./PublicStack";
import ClientTabNavigator from "./ClientTabNavigator";
import AdminTabNavigator from "./AdminTabNavigator";
import { colors } from "../theme/colors";

// On the website the app is shown as a centered column (like a phone screen)
// instead of stretching across a wide monitor. On phones this does nothing.
const WEB_MAX_WIDTH = 720;

function WebFrame({ children }) {
  if (Platform.OS !== "web") return children;
  return (
    <View style={{ flex: 1, alignItems: "center", backgroundColor: "#ECECF1" }}>
      <View style={{ flex: 1, width: "100%", maxWidth: WEB_MAX_WIDTH, backgroundColor: colors.white }}>
        {children}
      </View>
    </View>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <WebFrame>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.white }}>
          <ActivityIndicator size="large" color={colors.dark} />
        </View>
      </WebFrame>
    );
  }

  return (
    <WebFrame>
      <NavigationContainer>
        {!user ? (
          <PublicStack />
        ) : user.role === "DENTIST" ? (
          <ClientTabNavigator />
        ) : (
          // ADMIN and LAB_STAFF share the same dashboard for now - split later
          // if lab staff end up needing a more restricted view.
          <AdminTabNavigator />
        )}
      </NavigationContainer>
    </WebFrame>
  );
}