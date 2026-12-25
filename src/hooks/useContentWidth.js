import { useWindowDimensions } from "react-native";

// Phones use the full screen width. On tablets the content is kept to a
// comfortable column and centered, so every screen looks like the phone
// layout (same proportions) instead of stretching across a huge display.
// Uses the LIVE window size, so rotation and split-screen work too.
export const MAX_CONTENT_WIDTH = 720;
export const TABLET_BREAKPOINT = 600;

export function useContentWidth() {
  const { width: windowWidth } = useWindowDimensions();
  return {
    windowWidth,
    width: Math.min(windowWidth, MAX_CONTENT_WIDTH),
    isTablet: windowWidth >= TABLET_BREAKPOINT,
  };
}