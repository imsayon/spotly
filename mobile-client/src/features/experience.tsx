import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "./ui";

export const palette = {
  night: "#251A23",
  nightElevated: "#382934",
  nightLine: "#68505F",
  pearl: "#FFF8F4",
  coral: "#F3AFA7",
  faded: "#D6C0CA",
  pine: "#315E52",
  pineSoft: "#E3EEE6",
  fog: "#EFE7E4",
} as const;

/** Shared editorial grammar for the native Spotly experience. */
export function Eyebrow({ children, inverse = false }: { children: ReactNode; inverse?: boolean }) {
  return <Text style={[styles.eyebrow, inverse && styles.inverseEyebrow]}>{children}</Text>;
}

export function HeroPanel({
  eyebrow,
  title,
  accent,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.hero}>
      <View style={styles.heroOrbit} accessible={false} />
      <View style={styles.heroLine} accessible={false} />
      <View style={styles.heroContent}>
        <Eyebrow inverse>{eyebrow}</Eyebrow>
        <Text style={styles.heroTitle}>{title}</Text>
        {accent ? <Text style={styles.heroAccent}>{accent}</Text> : null}
        <Text style={styles.heroDescription}>{description}</Text>
        {children}
      </View>
    </View>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionCopy}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

export function StatusPill({
  label,
  tone = "brand",
}: {
  label: string;
  tone?: "brand" | "success" | "muted" | "warning";
}) {
  const background = tone === "success" ? colors.successSoft : tone === "muted" ? colors.raised : tone === "warning" ? colors.warningSoft : colors.brandSoft;
  const foreground = tone === "success" ? colors.success : tone === "muted" ? colors.secondary : tone === "warning" ? colors.warning : colors.brandStrong;
  return (
    <View style={[styles.statusPill, { backgroundColor: background }]} accessible accessibilityLabel={label}>
      <View style={[styles.statusDot, { backgroundColor: foreground }]} />
      <Text style={[styles.statusText, { color: foreground }]}>{label}</Text>
    </View>
  );
}

export function Metric({
  label,
  value,
  detail,
  style,
}: {
  label: string;
  value: string | number;
  detail?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.metric, style]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      {detail ? <Text style={styles.metricDetail}>{detail}</Text> : null}
    </View>
  );
}

export function QuietLink({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.quietLink, pressed && styles.pressed]}>
      <Text style={styles.quietLinkText}>{label}</Text>
      <Text style={styles.quietLinkArrow}>↗</Text>
    </Pressable>
  );
}

export function VisitProgress({ status }: { status: "PENDING_ACCEPTANCE" | "WAITING" | "CALLED" | "SERVED" | "MISSED" | "CANCELLED" }) {
  const stages = ["Requested", "Accepted", "Called", "Completed"];
  const index = status === "PENDING_ACCEPTANCE" ? 0 : status === "WAITING" ? 1 : status === "CALLED" ? 2 : status === "SERVED" ? 3 : -1;
  return (
    <View style={styles.progress} accessible accessibilityLabel={index >= 0 ? `Visit stage ${index + 1} of four: ${stages[index]}` : "Visit ended"}>
      <View style={styles.progressLine}>
        {stages.map((stage, i) => (
          <View key={stage} style={[styles.progressSegment, i <= index && styles.progressSegmentActive]} />
        ))}
      </View>
      <View style={styles.progressLabels}>
        <Text style={styles.progressLabel}>REQUESTED</Text>
        <Text style={styles.progressLabel}>CONFIRMED</Text>
        <Text style={styles.progressLabel}>CALLED</Text>
        <Text style={styles.progressLabel}>DONE</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 10, fontWeight: "700", lineHeight: 15, letterSpacing: 1.35 },
  inverseEyebrow: { color: palette.coral },
  hero: { position: "relative", borderRadius: 23, backgroundColor: palette.night, minHeight: 236, overflow: "hidden" },
  heroOrbit: { position: "absolute", width: 258, height: 258, right: -122, top: -122, borderRadius: 129, borderColor: "#49313F", borderWidth: 42 },
  heroLine: { position: "absolute", width: 170, height: 2, right: -20, bottom: 54, backgroundColor: palette.nightLine, transform: [{ rotate: "-22deg" }] },
  heroContent: { zIndex: 1, paddingHorizontal: 23, paddingTop: 30, paddingBottom: 29, gap: 4 },
  heroTitle: { fontFamily: "DM Sans",  color: palette.pearl, fontSize: 35, lineHeight: 42, letterSpacing: -1.2, fontWeight: "600", marginTop: 11 },
  heroAccent: { fontFamily: "DM Sans",  color: palette.coral, fontSize: 34, lineHeight: 39, letterSpacing: -1.1, fontWeight: "600" },
  heroDescription: { fontFamily: "Manrope",  color: palette.faded, fontSize: 13.5, lineHeight: 21, maxWidth: 330, marginTop: 12 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 16, marginTop: 13, marginBottom: 0 },
  sectionCopy: { flex: 1, gap: 5 },
  sectionTitle: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 23, lineHeight: 29, letterSpacing: -0.55, fontWeight: "600" },
  statusPill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, minHeight: 29, paddingHorizontal: 11, borderRadius: 99 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontFamily: "Manrope",  fontSize: 11, fontWeight: "700", lineHeight: 16 },
  metric: { flex: 1, minWidth: 0, paddingHorizontal: 14, paddingVertical: 16, borderRadius: 15, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, gap: 6 },
  metricLabel: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 10.5, fontWeight: "700", lineHeight: 16 },
  metricValue: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 30, lineHeight: 35, letterSpacing: -0.9, fontWeight: "600", fontVariant: ["tabular-nums"] },
  metricDetail: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 11, lineHeight: 16 },
  quietLink: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 42, paddingHorizontal: 7 },
  quietLinkText: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 12, fontWeight: "700" },
  quietLinkArrow: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 17 },
  pressed: { opacity: 0.65 },
  progress: { gap: 12 },
  progressLine: { flexDirection: "row", gap: 5 },
  progressSegment: { flex: 1, height: 5, borderRadius: 4, backgroundColor: "#705565" },
  progressSegmentActive: { backgroundColor: palette.coral },
  progressLabels: { flexDirection: "row", gap: 3 },
  progressLabel: { fontFamily: "Manrope",  flex: 1, color: palette.faded, fontSize: 8.5, fontWeight: "700", letterSpacing: 0.5, textAlign: "center" },
});
