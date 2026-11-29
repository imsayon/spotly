import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useFocusEffect } from "expo-router";
import QRCode from "qrcode";
import api from "../../lib/api";
import { Button, Card, colors, errorMessage, Notice } from "../ui";
import { Eyebrow, palette } from "../experience";

type Verification = { token: string; entryId: string; expiresAt: string };
type Segment = { filled: boolean; count: number };

/** Compress QR modules into horizontal runs: far fewer native views than a cell-by-cell grid. */
function makeSegments(token: string): { size: number; rows: Segment[][] } {
  const modules = QRCode.create(token, { errorCorrectionLevel: "M" }).modules;
  const rows: Segment[][] = [];
  for (let y = 0; y < modules.size; y++) {
    const runs: Segment[] = [];
    let filled = !!modules.get(y, 0);
    let count = 1;
    for (let x = 1; x < modules.size; x++) {
      const next = !!modules.get(y, x);
      if (next === filled) count++;
      else {
        runs.push({ filled, count });
        filled = next;
        count = 1;
      }
    }
    runs.push({ filled, count });
    rows.push(runs);
  }
  return { size: modules.size, rows };
}

export function VerificationQr({ entryId }: { entryId: string }) {
  const [verification, setVerification] = useState<Verification | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const request = useRef<AbortController | null>(null);
  const { width } = useWindowDimensions();

  useFocusEffect(useCallback(() => {
    const clear = () => {
      request.current?.abort(); setVerification(null); setLoading(false); request.current = null;
    };
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") clear(); });
    return () => { clear(); subscription.remove(); };
  }, [entryId]));

  useEffect(() => {
    if (!verification) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [verification]);

  const issue = async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    setVerification(null);
    try {
      const response = await api.post("/queue/verification/issue", undefined, { signal: controller.signal });
      const value = response.data.data as Verification;
      if (!value || value.entryId !== entryId || !/^[A-Za-z0-9_-]{43}$/.test(value.token) || !(Date.parse(value.expiresAt) > Date.now())) {
        throw new Error("Your ticket changed. Refresh it before showing a verification code.");
      }
      if (!controller.signal.aborted) {
        setNow(Date.now());
        setVerification(value);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorMessage(cause, "Your verification code could not be loaded."));
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const secondsLeft = verification ? Math.max(0, Math.ceil((Date.parse(verification.expiresAt) - now) / 1000)) : 0;
  const expired = !!verification && secondsLeft === 0;
  const matrix = useMemo(() => verification && !expired ? makeSegments(verification.token) : null, [verification?.token, expired]);
  const pixel = matrix ? Math.max(2, Math.floor(Math.min(width - 108, 275) / (matrix.size + 8))) : 1;
  const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  return (
    <Card style={styles.verificationCard}>
      <View style={styles.header}>
        <View style={styles.heading}><Eyebrow>ONE-TIME ENTRY CODE</Eyebrow><Text style={styles.title}>Ready for the counter.</Text></View>
        <View style={styles.qrMonogram}><Text style={styles.qrMonogramText}>QR</Text></View>
      </View>
      <Text style={styles.body}>Show this code only when the outlet asks to verify your called ticket. It is issued by Spotly and expires automatically.</Text>
      {matrix ? (
        <View style={styles.qrStage}>
          <View style={styles.qrFrame} accessible accessibilityLabel={`One-time verification QR. ${countdown} remaining. Show to outlet staff.`} >
            <View style={[styles.qrGrid, { padding: pixel * 4 }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {matrix.rows.map((row, y) => (
                <View key={y} style={styles.qrRow}>
                  {row.map((segment, x) => (
                    <View key={x} style={{ width: pixel * segment.count, height: pixel, backgroundColor: segment.filled ? "#000000" : "#FFFFFF" }} />
                  ))}
                </View>
              ))}
            </View>
          </View>
          <View style={styles.qrTimer}><Text style={styles.timerLabel}>CODE EXPIRES IN</Text><Text style={styles.timerText}>{countdown}</Text></View>
        </View>
      ) : (
        <View style={styles.qrPlaceholder}>
          <Text style={styles.placeholderMark}>S.</Text>
          <Text style={styles.placeholderHeading}>{expired ? "Your code has expired." : "A private code for your visit."}</Text>
          <Text style={styles.placeholderCopy}>{expired ? "Generate a fresh code before verification." : "Generate it at the counter. Never post the code publicly."}</Text>
        </View>
      )}
      {expired ? <Notice>Your code has expired. Generate a new one when you are ready.</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button label={verification ? "Generate a fresh code" : "Generate verification code"} onPress={() => void issue()} loading={loading} />
      <Text style={styles.footer}>ONE CUSTOMER · ONE ACTIVE CODE · VERIFIED BY THE OUTLET</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  verificationCard: { padding: 19, gap: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  heading: { gap: 6, flex: 1 },
  title: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 22, fontWeight: "600", letterSpacing: -0.5, lineHeight: 28 },
  qrMonogram: { backgroundColor: colors.brandSoft, width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  qrMonogramText: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 14, fontWeight: "700", letterSpacing: -0.3 },
  body: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12.5, lineHeight: 20 },
  qrStage: { alignItems: "center", gap: 14, backgroundColor: "#F5F0EB", borderRadius: 15, padding: 15, borderWidth: 1, borderColor: colors.border },
  qrFrame: { padding: 10, backgroundColor: "#FFFFFF", borderRadius: 13, borderWidth: 1, borderColor: "#D6CBD0" },
  qrGrid: { alignSelf: "center", backgroundColor: "#FFFFFF" },
  qrRow: { flexDirection: "row" },
  qrTimer: { flexDirection: "row", alignItems: "center", gap: 9 },
  timerLabel: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 10, fontWeight: "700", letterSpacing: 0.85 },
  timerText: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 20, lineHeight: 27, fontVariant: ["tabular-nums"], fontWeight: "600" },
  qrPlaceholder: { minHeight: 172, borderRadius: 15, padding: 21, alignItems: "center", justifyContent: "center", gap: 9, backgroundColor: colors.brandSoft },
  placeholderMark: { fontFamily: "DM Sans",  color: palette.pine, fontWeight: "600", fontSize: 37, lineHeight: 44 },
  placeholderHeading: { fontFamily: "DM Sans",  color: colors.ink, textAlign: "center", fontSize: 16, fontWeight: "600" },
  placeholderCopy: { fontFamily: "Manrope",  color: colors.secondary, textAlign: "center", fontSize: 12, lineHeight: 18 },
  footer: { fontFamily: "Manrope",  color: colors.subtle, fontSize: 9, lineHeight: 14, letterSpacing: 0.65, textAlign: "center", fontWeight: "700" },
});
