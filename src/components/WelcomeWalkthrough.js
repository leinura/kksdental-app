import React, { useEffect, useState } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colors, spacing, radius } from "../theme/colors";

const STORAGE_KEY = "kks_walkthrough_seen_v1";

const STEPS = [
  {
    icon: "🦷",
    title: "Welcome to KKSDENTAL Lab",
    body: "Send your cases to our lab and follow them from your phone. Here is a quick tour.",
  },
  {
    icon: "📝",
    title: "Place an order",
    body: "Open the Register tab. Choose the service, type, sub-type, warranty, shade and tooth numbers, then submit.",
  },
  {
    icon: "📋",
    title: "Track your orders",
    body: "The Your Order tab shows every case you sent and its current status.",
  },
  {
    icon: "💳",
    title: "Check your billing",
    body: "The Billing tab shows your invoices and payment status. Payments are Cash or UPI and are confirmed by the lab.",
  },
  {
    icon: "📅",
    title: "Courses and events",
    body: "The Event tab lists upcoming courses and events from the lab.",
  },
];

export default function WelcomeWalkthrough() {
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (active && !value) setVisible(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function finish() {
    setVisible(false);
    AsyncStorage.setItem(STORAGE_KEY, "1").catch(() => {});
  }

  function handleNext() {
    if (index >= STEPS.length - 1) {
      finish();
    } else {
      setIndex(index + 1);
    }
  }

  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={finish}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.icon}>{step.icon}</Text>
          <Text style={styles.title}>{step.title}</Text>
          <Text style={styles.body}>{step.body}</Text>

          <View style={styles.dots}>
            {STEPS.map((_, i) => (
              <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>

          <View style={styles.actions}>
            {!isLast ? (
              <TouchableOpacity onPress={finish} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}
            <TouchableOpacity style={styles.nextButton} onPress={handleNext} activeOpacity={0.85}>
              <Text style={styles.nextText}>{isLast ? "Get started" : "Next"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: spacing.lg,
    alignItems: "center",
  },
  icon: { fontSize: 44, marginBottom: spacing.md },
  title: { fontSize: 20, fontWeight: "800", color: colors.dark, textAlign: "center" },
  body: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  dots: { flexDirection: "row", marginTop: spacing.lg, marginBottom: spacing.lg },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.offWhite,
    marginHorizontal: 4,
  },
  dotActive: { backgroundColor: colors.dark },
  actions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  skipText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
  nextButton: {
    backgroundColor: colors.dark,
    borderRadius: radius.card,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  nextText: { color: colors.white, fontSize: 14, fontWeight: "700" },
});