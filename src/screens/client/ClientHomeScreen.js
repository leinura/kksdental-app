import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Linking,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useVideoPlayer, VideoView } from "expo-video";
import apiClient from "../../api/client";
import AdCarousel from "../../components/AdCarousel";
import EventCarousel from "../../components/EventCarousel";
import * as ExitConfirmModule from "../../hooks/useExitConfirm";
import * as WalkthroughModule from "../../components/WelcomeWalkthrough";
import { colors, spacing, radius } from "../../theme/colors";
import { useRefreshOnForeground } from "../../hooks/useRefreshOnForeground";
import { useContentWidth } from "../../hooks/useContentWidth";

// Works whether those two files use a default or a named export.
const useExitConfirm = ExitConfirmModule.default || ExitConfirmModule.useExitConfirm;
const WelcomeWalkthrough = WalkthroughModule.default || WalkthroughModule.WelcomeWalkthrough;

const SHOP_GAP = 10;

export default function ClientHomeScreen() {
  useExitConfirm();

  const [heroAds, setHeroAds] = useState([]);
  const [shopAds, setShopAds] = useState([]);
  const [events, setEvents] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Phones: full width. Tablets: a centered column (max 720), so the banner,
  // video, category tiles and events keep the same look as on a phone.
  const { width: contentWidth, isTablet } = useContentWidth();
  const shopColumns = isTablet ? 3 : 2;
  const shopTileWidth = Math.floor(
    (contentWidth - spacing.lg * 2 - SHOP_GAP * (shopColumns - 1)) / shopColumns
  );
  const eventsWidth = contentWidth - spacing.lg * 2;

  // expo-video's API: a player object (created once, configured here) is
  // handed to <VideoView> to render - replaces expo-av's <Video> component,
  // which is deprecated and being removed in SDK 54.
  const player = useVideoPlayer(require("../../../assets/videos/client-home.mp4"), (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  const loadData = useCallback(async () => {
    try {
      const [heroRes, shopRes, eventsRes] = await Promise.all([
        apiClient.get("/ads", { params: { placement: "HERO" } }),
        apiClient.get("/ads", { params: { placement: "SHOP" } }),
        apiClient.get("/events"),
      ]);
      setHeroAds(heroRes.data);
      setShopAds(shopRes.data);
      setEvents(eventsRes.data);
    } catch (err) {
      // keep whatever was already loaded on a transient failure
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );
  useRefreshOnForeground(loadData);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  function handleShopAdPress(ad) {
    if (ad.link) {
      Linking.openURL(ad.link).catch(() => {});
    }
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <View style={[styles.mainContent, { width: contentWidth }]}>
          {heroAds.length > 0 && (
            <View style={styles.heroWrap}>
              <AdCarousel ads={heroAds} width={contentWidth} />
            </View>
          )}

          <View style={styles.banner}>
            <View style={styles.bannerBadge}>
              <Text style={styles.bannerBadgeText}>🦷</Text>
            </View>
            <View style={styles.bannerTextWrap}>
              <Text style={styles.bannerTitle}>Welcome to</Text>
              <Text style={styles.bannerBrand}>KKSDENTAL Lab</Text>
            </View>
          </View>

          <View style={styles.videoSection}>
            <Text style={styles.sectionLabel}>Lab Introduction</Text>
            <VideoView player={player} style={styles.video} contentFit="cover" nativeControls />
          </View>

          {shopAds.length > 0 && (
            <View style={styles.shopSection}>
              <Text style={styles.sectionLabel}>Featured Categories</Text>
              <View style={styles.shopGrid}>
                {shopAds.map((ad) => (
                  <TouchableOpacity
                    key={ad.id}
                    style={[styles.shopTile, { width: shopTileWidth, height: Math.round(shopTileWidth * 1.25) }]}
                    activeOpacity={ad.link ? 0.85 : 1}
                    onPress={() => handleShopAdPress(ad)}
                  >
                    <Image source={{ uri: ad.imageData }} style={styles.shopTileImage} resizeMode="contain" />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {events.length > 0 && (
            <View style={styles.eventsSection}>
              <Text style={styles.sectionLabel}>Courses & Events</Text>
              <EventCarousel events={events} width={eventsWidth} />
            </View>
          )}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>KKSDENTAL LAB</Text>
          <Text style={styles.footerCopyright}>© 2026</Text>
        </View>
      </ScrollView>

      <WelcomeWalkthrough />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  scrollContent: { flexGrow: 1 },
  // Centered column - on phones contentWidth equals the screen width, so this
  // changes nothing there.
  mainContent: { flex: 1, alignSelf: "center" },
  heroWrap: { paddingTop: spacing.lg },
  videoSection: { padding: spacing.lg },
  sectionLabel: { fontSize: 13, fontWeight: "700", color: colors.textMuted, marginBottom: spacing.sm },
  video: { width: "100%", aspectRatio: 1.8, borderRadius: radius.card, backgroundColor: colors.dark },
  shopSection: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  shopGrid: { flexDirection: "row", flexWrap: "wrap", gap: SHOP_GAP },
  shopTile: {
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.offWhite,
  },
  shopTileImage: { width: "100%", height: "100%" },
  eventsSection: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.dark,
    borderRadius: radius.card,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  bannerBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  bannerBadgeText: { fontSize: 20 },
  bannerTextWrap: { flex: 1 },
  bannerTitle: { color: colors.white, fontSize: 12, opacity: 0.7, fontWeight: "600" },
  bannerBrand: { color: colors.white, fontSize: 18, fontWeight: "800", marginTop: 2 },
  footer: { backgroundColor: colors.dark, padding: spacing.lg, paddingBottom: spacing.xl },
  footerText: { color: colors.white, fontSize: 18, fontWeight: "800" },
  footerCopyright: { color: colors.white, fontSize: 12, opacity: 0.7, marginTop: 4 },
});