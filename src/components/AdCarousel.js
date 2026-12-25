import React, { useEffect, useRef, useState } from "react";
import { View, Image, FlatList, TouchableOpacity, Linking, StyleSheet, useWindowDimensions } from "react-native";
import { colors, spacing } from "../theme/colors";

// Slide height is a fixed fraction of the slide width, so the banner has the
// same proportions on a phone and on a tablet (about 200 high on a 400 wide
// phone, exactly as before).
const AD_ASPECT_RATIO = 0.5;
const AUTO_SLIDE_INTERVAL = 3500;

// Auto-advancing ad carousel - unlike the gallery carousel above it (manual
// swipe only), this one moves on its own on a timer, still swipeable too.
//
// Pass `width` (the width of the area it sits in). Without it, the carousel
// falls back to the live window width.
export default function AdCarousel({ ads, width }) {
  const { width: windowWidth } = useWindowDimensions();
  const slideWidth = width || windowWidth;
  const slideHeight = Math.round(slideWidth * AD_ASPECT_RATIO);

  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);
  const indexRef = useRef(0);

  useEffect(() => {
    if (ads.length <= 1) return;
    const interval = setInterval(() => {
      indexRef.current = (indexRef.current + 1) % ads.length;
      flatListRef.current?.scrollToIndex({ index: indexRef.current, animated: true });
      setActiveIndex(indexRef.current);
    }, AUTO_SLIDE_INTERVAL);
    return () => clearInterval(interval);
  }, [ads.length]);

  // The list is rebuilt when the width changes (rotation, split-screen), so
  // start again from the first slide instead of a stale scroll position.
  useEffect(() => {
    indexRef.current = 0;
    setActiveIndex(0);
  }, [slideWidth]);

  function handleScroll(event) {
    const index = Math.round(event.nativeEvent.contentOffset.x / slideWidth);
    indexRef.current = index;
    setActiveIndex(index);
  }

  function handlePress(ad) {
    if (ad.link) {
      Linking.openURL(ad.link).catch(() => {});
    }
  }

  if (ads.length === 0) return null;

  return (
    <View style={{ width: slideWidth }}>
      <FlatList
        key={slideWidth}
        ref={flatListRef}
        data={ads}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        getItemLayout={(_, index) => ({ length: slideWidth, offset: slideWidth * index, index })}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={item.link ? 0.85 : 1}
            onPress={() => handlePress(item)}
            style={{ width: slideWidth }}
          >
            <Image
              source={{ uri: item.imageData }}
              style={[styles.slide, { height: slideHeight }]}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )}
      />
      {ads.length > 1 && (
        <View style={styles.dots}>
          {ads.map((ad, index) => (
            <View key={ad.id} style={[styles.dot, index === activeIndex && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { width: "100%", backgroundColor: colors.offWhite },
  dots: { flexDirection: "row", justifyContent: "center", marginTop: spacing.sm, gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.dark, width: 18 },
});