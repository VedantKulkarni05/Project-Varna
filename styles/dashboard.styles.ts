import { COLORS, FONTS } from "@/styles/theme";
import { StyleSheet } from "react-native";

export const dashboardStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingHorizontal: 20, paddingTop: 14 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22,
  },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  logoIcon: { width: 28, height: 28 },
  logoLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 20,
    color: "#00687b",
    letterSpacing: 0.2,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },

  // Greeting
  greeting: {
    fontFamily: FONTS.boldItalic,
    fontSize: 30,
    lineHeight: 38,
    color: COLORS.textPrimary,
    marginBottom: 18,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderColor: "#FBD5D5",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  errorBannerText: {
    flex: 1,
    color: "#C62828",
    fontFamily: FONTS.regular,
    fontSize: 13,
  },

  // Stats
  statsLoading: {
    height: 80,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: "row",
    marginBottom: 30,
    gap: 12,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.textPrimary,
    minHeight: 74,
  },
  statValue: {
    fontFamily: FONTS.semiBold,
    fontSize: 20,
    color: COLORS.textPrimary,
    marginBottom: 2,
    textAlign: "center",
  },
  statLabel: {
    fontFamily: FONTS.regular,
    fontSize: 9,
    lineHeight: 12,
    color: "rgba(61,73,77,0.6)",
    letterSpacing: 0.7,
    textAlign: "center",
  },
  statDivider: { width: 0 },

  // CTA card
  ctaCard: {
    backgroundColor: COLORS.darkBackground,
    borderRadius: 28,
    minHeight: 208,
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 22,
    marginBottom: 32,
    overflow: "hidden",
    position: "relative",
  },
  ctaGlow: {
    position: "absolute",
    top: -20,
    right: -55,
    width: 210,
    height: 250,
    borderRadius: 110,
    backgroundColor: "#12343A",
    opacity: 0.9,
  },
  ctaTitle: {
    fontFamily: FONTS.boldItalic,
    fontSize: 27,
    color: COLORS.textWhite,
    marginBottom: 6,
  },
  ctaSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: "rgba(255,255,255,0.6)",
    lineHeight: 20,
    marginBottom: 20,
  },
  ctaButtonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.cyan,
    borderRadius: 50,
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  ctaButtonText: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  ctaSecondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  ctaSecondaryButtonText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.textWhite,
  },

  // Section
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 17,
    color: COLORS.textPrimary,
  },
  seeAll: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.cyan,
  },

  // Empty
  emptyState: { alignItems: "center", paddingVertical: 32, gap: 8 },
  emptyText: {
    fontFamily: FONTS.semiBold,
    fontSize: 16,
    color: "#3d494d",
  },
  emptySubtext: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: "rgba(61,73,77,0.65)",
    textAlign: "center",
  },
});
