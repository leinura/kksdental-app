import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert, Modal, Platform } from "react-native";
import { useAuth } from "../../context/AuthContext";
import { colors, spacing } from "../../theme/colors";

const MENU_ITEMS = ["Edit Profile", "Authentication", "Security"];

const ROUTES = {
  "Edit Profile": "EditProfile",
  Authentication: "ChangePassword",
  Security: "Security",
};

export default function AdminAccountSettingScreen({ navigation }) {
  const { logout, user } = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  async function doLogout() {
    setShowLogoutConfirm(false);
    try {
      await logout();
    } catch (err) {
      console.log("Logout failed:", err?.message);
    }
  }

  function confirmLogout() {
    if (Platform.OS === "web") {
      // Browsers don't show React Native's Alert, so use an in-app box instead.
      setShowLogoutConfirm(true);
      return;
    }
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log Out", style: "destructive", onPress: doLogout },
    ]);
  }

  function handleMenuPress(item) {
    const route = ROUTES[item];
    if (route) navigation.navigate(route);
  }

  return (
    <View style={styles.container}>
      {user?.name && <Text style={styles.name}>{user.name}</Text>}

      {MENU_ITEMS.map((item) => (
        <TouchableOpacity key={item} style={styles.row} onPress={() => handleMenuPress(item)}>
          <Text style={styles.rowText}>{item}</Text>
        </TouchableOpacity>
      ))}

      <TouchableOpacity style={styles.row} onPress={confirmLogout}>
        <Text style={[styles.rowText, styles.logoutText]}>Log Out</Text>
      </TouchableOpacity>

      <Modal
        visible={showLogoutConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutConfirm(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Log Out</Text>
            <Text style={styles.dialogMessage}>Are you sure you want to log out?</Text>
            <View style={styles.dialogButtons}>
              <TouchableOpacity style={styles.dialogButton} onPress={() => setShowLogoutConfirm(false)}>
                <Text style={styles.dialogCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dialogButton} onPress={doLogout}>
                <Text style={styles.dialogConfirm}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, paddingTop: spacing.lg },
  name: { fontSize: 13, color: colors.textMuted, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  row: { paddingVertical: 16, paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { fontSize: 15, color: colors.text, fontWeight: "600" },
  logoutText: { color: colors.danger },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  dialog: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: spacing.lg,
  },
  dialogTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: 8 },
  dialogMessage: { fontSize: 14, color: colors.textMuted, marginBottom: spacing.lg },
  dialogButtons: { flexDirection: "row", justifyContent: "flex-end" },
  dialogButton: { paddingVertical: 8, paddingHorizontal: 16 },
  dialogCancel: { fontSize: 15, fontWeight: "600", color: colors.text },
  dialogConfirm: { fontSize: 15, fontWeight: "700", color: colors.danger },
});