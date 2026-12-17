import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Linking } from "react-native";
import { colors, spacing } from "../../theme/colors";

const PLAY_STORE_PACKAGE = "com.kksdental.lab";

const ITEMS = [
  { label: "Invoice", screen: "Invoices" },
  { label: "Account Setting", screen: "AccountSetting" },
  { label: "Rate Our App", action: "rate" },
];

function openRatePage() {
  Linking.openURL(`market://details?id=${PLAY_STORE_PACKAGE}`).catch(() => {
    Linking.openURL(`https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`).catch(() => {});
  });
}

export default function MoreMenuScreen({ navigation }) {
  function handlePress(item) {
    if (item.action === "rate") {
      openRatePage();
    } else {
      navigation.navigate(item.screen);
    }
  }

  return (
    <View style={styles.container}>
      {ITEMS.map((item) => (
        <TouchableOpacity key={item.screen || item.action} style={styles.row} onPress={() => handlePress(item)}>
          <Text style={styles.rowText}>{item.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, paddingTop: spacing.lg },
  row: { paddingVertical: 16, paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { fontSize: 15, color: colors.text, fontWeight: "500" },
});