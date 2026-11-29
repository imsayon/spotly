import { useCallback, useRef, useState } from "react";
import { Alert, AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { QueueEntry, QueueStatus } from "@spotly/types";
import api from "../../lib/api";
import { VerificationQr } from "./VerificationQr";
import { useAuth } from "../../providers/AuthProvider";
import {
  Button,
  Card,
  colors,
  errorMessage,
  LoadingState,
  Notice,
  PageFrame,
} from "../ui";
import { Eyebrow, SectionHeading, VisitProgress, palette } from "../experience";

const activeStatuses = new Set<QueueStatus>(["PENDING_ACCEPTANCE", "WAITING", "CALLED"]);
type QueueSnapshotEntry = Pick<QueueEntry, "id" | "outletId" | "status" | "tokenNumber" | "createdAt">;
type Ticket = QueueEntry & {
  outlet?: { name?: string; address?: string | null; merchant?: { name?: string } };
};

function statusMessage(status: QueueStatus, ahead: number | null) {
  if (status === "PENDING_ACCEPTANCE") return ["Request sent", "The outlet must accept your request before your place is confirmed."];
  if (status === "WAITING") {
    const headline = ahead === null ? "Your place is confirmed" : ahead === 0 ? "You’re next" : `${ahead} ${ahead === 1 ? "person" : "people"} ahead`;
    return [headline, "The outlet will call your token when it is your turn."];
  }
  if (status === "CALLED") return ["Your turn", "Please go to the counter now."];
  if (status === "SERVED") return ["Visit complete", "Thanks for using Spotly."];
  if (status === "MISSED") return ["Request ended", "This request expired or was ended by the outlet."];
  if (status === "CANCELLED") return ["You left the queue", "This request cannot be restored."];
  return ["Request ended", "This queue ticket is no longer active."];
}

function statusStyle(status: QueueStatus) {
  if (status === "CALLED" || status === "SERVED") return styles.statusPositive;
  if (status === "MISSED" || status === "CANCELLED") return styles.statusTerminal;
  if (status === "PENDING_ACCEPTANCE") return styles.statusPending;
  return styles.statusWaiting;
}

export default function QueueScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ entryId?: string | string[] }>();
  const entryId = Array.isArray(params.entryId) ? params.entryId[0] : params.entryId;
  const { user, loading: authLoading } = useAuth();
  const [entry, setEntry] = useState<Ticket | null>(null);
  const [snapshot, setSnapshot] = useState<QueueSnapshotEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const requestGeneration = useRef(0);
  const inFlight = useRef<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (authLoading || (silent && inFlight.current !== null)) return;
    const generation = ++requestGeneration.current;
    inFlight.current = generation;
    setSnapshot([]);
    if (!user) {
      inFlight.current = null;
      setEntry(null);
      setSnapshot([]);
      setError("");
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = entryId
        ? await api.get(`/queue/entry/${encodeURIComponent(entryId)}`)
        : await api.get("/queue/active");
      if (generation !== requestGeneration.current) return;
      const current = (response.data.data || null) as Ticket | null;
      setEntry(current);
      setStale(false);
      if (current && activeStatuses.has(current.status)) {
        try {
          const queueResponse = await api.get(`/queue/outlet/${encodeURIComponent(current.outletId)}`);
          if (generation !== requestGeneration.current) return;
          setSnapshot((queueResponse.data.data || []) as QueueSnapshotEntry[]);
        } catch {
          if (generation !== requestGeneration.current) return;
          setSnapshot([]);
          setStale(true);
        }
      } else {
        setSnapshot([]);
      }
      setLastUpdated(Date.now());
    } catch (cause) {
      if (generation === requestGeneration.current) {
        setStale(true);
        setError(errorMessage(cause, "Your ticket could not be loaded. Check your connection and try again."));
      }
    } finally {
      if (inFlight.current === generation) inFlight.current = null;
      if (generation === requestGeneration.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [authLoading, entryId, user]);

  useFocusEffect(useCallback(() => {
    setEntry(null);
    setLastUpdated(null);
    void load();
    const interval = setInterval(() => {
      if (AppState.currentState === "active") void load(true);
    }, 20_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void load(true);
    });
    return () => {
      requestGeneration.current += 1;
      inFlight.current = null;
      clearInterval(interval);
      subscription.remove();
    };
  }, [load]));

  const waitingEntries = snapshot.filter((item) => item.status === "WAITING");
  const aheadIndex = entry ? waitingEntries.findIndex((item) => item.id === entry.id && item.outletId === entry.outletId) : -1;
  const ahead = aheadIndex < 0 ? null : aheadIndex;
  const isActive = !!entry && activeStatuses.has(entry.status);
  const [headline, explanation] = entry ? statusMessage(entry.status, ahead) : ["", ""];

  const cancelRequest = () => {
    if (!entry || !isActive || canceling) return;
    Alert.alert("Cancel this request?", "Your place will be removed and cannot be restored.", [
      { text: "Keep request", style: "cancel" },
      {
        text: "Cancel request",
        style: "destructive",
        onPress: () => {
          setCanceling(true);
          void api.patch(`/queue/entry/${encodeURIComponent(entry.id)}/leave`)
            .then(() => {
              requestGeneration.current += 1;
              inFlight.current = null;
              setEntry((current) => current?.id === entry.id ? { ...current, status: "CANCELLED" } : current);
              setSnapshot([]);
              setStale(false);
              setLastUpdated(Date.now());
            })
            .catch((cause) => {
              Alert.alert("Could not cancel request", errorMessage(cause, "Check your connection and try again."));
              requestGeneration.current += 1;
              inFlight.current = null;
              void load(true);
            })
            .finally(() => setCanceling(false));
        },
      },
    ]);
  };

  return (
    <PageFrame activeTab="queue" onRefresh={() => void load(true)} refreshing={refreshing}>
      <SectionHeading eyebrow="YOUR SPOTLY PASS" title="Your place in line." />
      {authLoading || loading ? <LoadingState label="Loading your ticket…" /> : null}
      {!authLoading && !user ? (
        <Card>
          <Text style={styles.cardTitle}>Sign in to see your turn.</Text>
          <Text style={styles.bodyText}>Your queue ticket is private to your Spotly account. Sign in to continue.</Text>
          <Button label="Sign in" onPress={() => router.push({ pathname: "/sign-in", params: { returnTo: entryId ? `/queue?entryId=${encodeURIComponent(entryId)}` : "/queue" } })} />
        </Card>
      ) : null}
      {error && user ? (
        <Card>
          <Notice tone="error">{error}</Notice>
          <Button label="Try again" onPress={() => void load()} />
        </Card>
      ) : null}
      {!authLoading && user && !loading && !error && !entry ? (
        <Card>
          <Text style={styles.cardTitle}>No active request.</Text>
          <Text style={styles.bodyText}>Choose an outlet and request a spot to see your ticket here.</Text>
          <Button label="Discover places" onPress={() => router.replace("/discover")} />
        </Card>
      ) : null}
      {!loading && entry ? (
        <>
          <View style={styles.ticketCard} accessibilityLabel="Your active Spotly ticket">
            <View style={styles.ticketHead}>
              <Eyebrow inverse>SPOTLY / DIGITAL PASS</Eyebrow>
              <Text style={styles.ticketSerial}>#{String(entry.tokenNumber).padStart(3, "0")}</Text>
            </View>
            <View style={styles.ticketVenue}>
              <Text style={styles.venueMerchant}>{entry.outlet?.merchant?.name || "SPOTLY QUEUE"}</Text>
              <Text style={styles.venueName}>{entry.outlet?.name || "Selected outlet"}</Text>
              {entry.outlet?.address ? <Text style={styles.venueAddress}>{entry.outlet.address}</Text> : null}
            </View>
            <View style={styles.tokenPanel}>
              <Text style={styles.tokenEyebrow}>{entry.status === "PENDING_ACCEPTANCE" ? "WAITING FOR ACCEPTANCE" : "YOUR CONFIRMED TICKET"}</Text>
              <Text style={styles.tokenBig} adjustsFontSizeToFit numberOfLines={1}>{entry.status === "PENDING_ACCEPTANCE" ? "—" : String(entry.tokenNumber).padStart(3, "0")}</Text>
              <View style={styles.ticketPerforation} />
            </View>
            <View style={styles.ticketStatus}>
              <Text style={styles.statusCaption}>CURRENT STATE / {entry.status.replace("_", " ")}</Text>
              <Text style={styles.ticketHeadline}>{headline}</Text>
              <Text style={styles.ticketExplanation}>{explanation}</Text>
            </View>
            <VisitProgress status={entry.status} />
            <View style={styles.ticketFinePrint}>
              <Text style={styles.finePrintText}>{entry.status === "PENDING_ACCEPTANCE" ? "A request is not a confirmed place until the business accepts it." : "Follow the confirmed state here. No exact wait time is promised."}</Text>
              {lastUpdated ? <Text style={styles.finePrintTime}>Checked {new Date(lastUpdated).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</Text> : null}
            </View>
          </View>
          {entry.status === "WAITING" && ahead !== null ? (
            <Card style={styles.positivePanel}>
              <Text style={styles.queueInsightLabel}>YOUR POSITION</Text>
              <Text style={styles.queueInsightValue}>{ahead === 0 ? "You're next." : `${ahead} ${ahead === 1 ? "person" : "people"} ahead.`}</Text>
              <Text style={styles.queueInsightBody}>This count reflects the latest confirmed order returned by the outlet.</Text>
            </Card>
          ) : null}
          {stale && isActive ? (
            <Notice>We could not refresh the outlet’s waiting line. This ticket may not reflect the latest status. Pull down to retry.</Notice>
          ) : null}
          {isActive ? (
            <View style={styles.cancelRow}>
              <Text style={styles.cancelHint}>Plans changed? You can leave this request.</Text>
              <Button label="Leave queue" tone="danger" onPress={cancelRequest} loading={canceling} />
            </View>
          ) : null}
          {entry.status === "CALLED" && !error ? <VerificationQr key={entry.id} entryId={entry.id} /> : null}
          <Button label="Discover more places" tone="secondary" onPress={() => router.replace("/discover")} />
        </>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.ink, fontSize: 20, lineHeight: 27, fontWeight: "700" },
  bodyText: { color: colors.secondary, fontSize: 12.5, lineHeight: 20 },
  ticketCard: { gap: 18, borderRadius: 23, paddingHorizontal: 22, paddingVertical: 23, overflow: "hidden", backgroundColor: palette.night, borderColor: palette.nightLine, borderWidth: 1 },
  ticketHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  ticketSerial: { color: palette.faded, fontWeight: "700", fontSize: 10, letterSpacing: 1.1 },
  ticketVenue: { gap: 5, marginTop: 5 },
  venueMerchant: { color: palette.faded, fontSize: 10, letterSpacing: 1.15, fontWeight: "700" },
  venueName: { color: palette.pearl, fontSize: 20, fontWeight: "700", lineHeight: 26, letterSpacing: -0.4 },
  venueAddress: { color: palette.faded, fontSize: 12.5, lineHeight: 19 },
  tokenPanel: { marginTop: 6, paddingVertical: 24, backgroundColor: "#46313F", borderRadius: 17, gap: 11, alignItems: "center", position: "relative" },
  tokenEyebrow: { color: "#EDC9D6", fontSize: 10, letterSpacing: 1.3, fontWeight: "700" },
  tokenBig: { color: palette.pearl, fontSize: 83, fontWeight: "700", lineHeight: 91, letterSpacing: -4.1, fontVariant: ["tabular-nums"] },
  ticketPerforation: { position: "absolute", left: 20, right: 20, bottom: 15, borderBottomWidth: 1, borderBottomColor: "#886D81", borderStyle: "dashed" },
  ticketStatus: { borderTopWidth: 1, borderTopColor: palette.nightLine, paddingTop: 22, gap: 9 },
  statusCaption: { color: palette.coral, fontSize: 9.5, letterSpacing: 1.1, fontWeight: "700" },
  ticketHeadline: { color: palette.pearl, fontSize: 25, lineHeight: 32, fontWeight: "600", letterSpacing: -0.45 },
  ticketExplanation: { color: palette.faded, fontSize: 13, lineHeight: 21 },
  ticketFinePrint: { borderTopWidth: 1, borderTopColor: palette.nightLine, paddingTop: 16, gap: 5 },
  finePrintText: { color: palette.faded, fontSize: 11, lineHeight: 17 },
  finePrintTime: { color: "#A992A0", fontSize: 10, marginTop: 3 },
  positivePanel: { padding: 19, backgroundColor: colors.successSoft, borderColor: "#C7DECF", gap: 6 },
  queueInsightLabel: { color: colors.success, fontSize: 10, fontWeight: "700", letterSpacing: 1.1 },
  queueInsightValue: { color: "#224B3C", fontSize: 25, fontWeight: "600", letterSpacing: -0.5, lineHeight: 31 },
  queueInsightBody: { color: "#527460", fontSize: 12, lineHeight: 18 },
  cancelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", paddingHorizontal: 1 },
  cancelHint: { color: colors.secondary, fontSize: 11, lineHeight: 16, flexShrink: 1 },
});
