import { useCallback, useMemo, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { MenuCategory, QueueEntry } from "@spotly/types";
import type { Outlet } from "@spotly/types";
import api from "../../lib/api";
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
import { Eyebrow, SectionHeading, StatusPill, palette } from "../experience";

type OutletDetails = Outlet & {
  timezone?: string;
  merchant: { name: string; category: string; description?: string | null; phone?: string | null };
  menuCategories: MenuCategory[];
};
type OutletQueueEntry = Pick<QueueEntry, "id" | "outletId" | "tokenNumber" | "status" | "createdAt">;

export default function OutletScreen() {
  const router = useRouter();
  const { outletId: routeOutletId } = useLocalSearchParams<{ outletId: string }>();
  const outletId = Array.isArray(routeOutletId) ? routeOutletId[0] : routeOutletId;
  const { user, loading: authLoading, identityError } = useAuth();
  const [outlet, setOutlet] = useState<OutletDetails | null>(null);
  const [queueEntries, setQueueEntries] = useState<OutletQueueEntry[]>([]);
  const [activeEntry, setActiveEntry] = useState<QueueEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeLoading, setActiveLoading] = useState(false);
  const [activeError, setActiveError] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [queueError, setQueueError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [favorite, setFavorite] = useState(false), [savingPlace, setSavingPlace] = useState(false);
  const [reviews, setReviews] = useState<{ id: string; rating: number; comment?: string; user?: { name?: string } }[]>([]);
  const [extraError, setExtraError] = useState("");
  useFocusEffect(useCallback(() => {
    let current = true;
    setFavorite(false); setReviews([]); setExtraError("");
    void Promise.allSettled([api.get(`/review/outlet/${encodeURIComponent(outletId ?? "")}`), user ? api.get("/favorite") : Promise.resolve(null)]).then(([reviewResult, savedResult]) => {
      if (!current) return;
      if (reviewResult.status === "fulfilled") setReviews(reviewResult.value.data.data ?? []);
      else setExtraError("Reviews could not be loaded. Refresh to try again.");
      if (savedResult.status === "fulfilled" && savedResult.value) setFavorite((savedResult.value.data.data ?? []).some((place: { outletId: string }) => place.outletId === outletId));
      else if (savedResult.status === "rejected") setExtraError("Saved places could not be refreshed. Refresh before changing them.");
    });
    return () => { current = false; };
  }, [user, outletId, revision]));
  async function savePlace() {
    if (!outlet || savingPlace) return;
    if (!user) { router.push({ pathname: "/sign-in", params: { returnTo: `/outlet/${outlet.id}` } }); return; }
    setSavingPlace(true);
    try { if (favorite) await api.delete(`/favorite/${outlet.id}`); else await api.post("/favorite", { outletId: outlet.id }); }
    catch (cause) { Alert.alert("Could not confirm saved place", errorMessage(cause, "Refresh and try again.")); }
    finally { setSavingPlace(false); setRevision(value => value + 1); }
  }


  useFocusEffect(useCallback(() => {
    if (!outletId) {
      setError("This outlet link is incomplete.");
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    setError("");
    setQueueError(false);
    Promise.allSettled([
      api.get(`/outlet/${encodeURIComponent(outletId)}`),
      api.get(`/queue/outlet/${encodeURIComponent(outletId)}`),
    ])
      .then(([outletResult, queueResult]) => {
        if (!mounted) return;
        if (outletResult.status === "fulfilled") {
          setOutlet(outletResult.value.data.data as OutletDetails);
        } else {
          setError(errorMessage(outletResult.reason, "Outlet details could not be loaded."));
        }
        if (queueResult.status === "fulfilled") {
          setQueueEntries((queueResult.value.data.data || []) as OutletQueueEntry[]);
        } else {
          setQueueError(true);
          setQueueEntries([]);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [outletId, revision]));

  useFocusEffect(useCallback(() => {
    if (authLoading) return;
    if (!user) {
      setActiveEntry(null);
      setActiveLoading(false);
      setActiveError(false);
      return;
    }
    let mounted = true;
    setActiveEntry(null);
    setActiveLoading(true);
    setActiveError(false);
    api.get("/queue/active")
      .then((response) => {
        if (mounted) setActiveEntry((response.data.data || null) as QueueEntry | null);
      })
      .catch(() => {
        if (mounted) setActiveError(true);
      })
      .finally(() => {
        if (mounted) setActiveLoading(false);
      });
    return () => { mounted = false; };
  }, [authLoading, revision, user]));

  const services = useMemo(() =>
    (outlet?.menuCategories || []).flatMap((category) =>
      (category.items || []).map((item) => ({ ...item, categoryName: category.name })),
    ), [outlet?.menuCategories]);

  const waitingCount = queueEntries.filter((entry) => entry.status === "WAITING").length;
  const calledCount = queueEntries.filter((entry) => entry.status === "CALLED").length;

  const joinQueue = async () => {
    if (!outlet || joining || !outlet.isActive || authLoading || activeLoading || activeError || identityError) return;
    if (!user) {
      router.push({ pathname: "/sign-in", params: { returnTo: `/outlet/${outlet.id}` } });
      return;
    }
    if (activeEntry) {
      router.push({ pathname: "/queue", params: { entryId: activeEntry.id } });
      return;
    }
    setJoining(true);
    try {
      const response = await api.post("/queue/join", { outletId: outlet.id });
      const entry = response.data.data as QueueEntry;
      setActiveEntry(entry);
      router.push({ pathname: "/queue", params: { entryId: entry.id } });
    } catch (cause) {
      const message = errorMessage(cause, "Your request could not be sent.");
      const current = await api.get("/queue/active").catch(() => null);
      const entry = current?.data.data as QueueEntry | null | undefined;
      if (entry) {
        setActiveEntry(entry);
        router.push({ pathname: "/queue", params: { entryId: entry.id } });
        return;
      }
      if (!current) setActiveError(true);
      Alert.alert("Request not sent", message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <PageFrame onRefresh={() => setRevision((value) => value + 1)} refreshing={loading}>
      <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/discover")} accessibilityRole="button" hitSlop={8}>
        <Text style={styles.backLink}>‹  Back to places</Text>
      </Pressable>
      {loading ? <LoadingState label="Loading outlet details…" /> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!loading && error ? <Button label="Try again" onPress={() => setRevision((value) => value + 1)} /> : null}
      {!loading && !error && outlet ? (
        <>
          <SectionHeading eyebrow="YOUR NEXT LOCAL STOP" title={outlet.merchant.name} />
          {outlet.merchant.description ? <Text style={styles.outletDescription}>{outlet.merchant.description}</Text> : null}
          <Card style={styles.heroCard}>
            <View style={styles.heroTop}>
              <Eyebrow inverse>SPOTLY / OUTLET</Eyebrow>
              <StatusPill label={outlet.isActive ? "Accepting requests" : "Requests paused"} tone={outlet.isActive ? "success" : "muted"} />
            </View>
            <View style={styles.heroIdentity}>
              <View style={styles.outletMark}><Text style={styles.outletInitial}>{outlet.merchant.name.slice(0, 1).toUpperCase()}</Text></View>
              <View style={styles.outletIdentityText}>
                <Text style={styles.heroCategory}>{outlet.merchant.category || "LOCAL SERVICE"}</Text>
                <Text style={styles.outletName}>{outlet.name}</Text>
                <Text style={styles.heroAddress}>{outlet.address || "Address unavailable"}</Text>
              </View>
            </View>
            <View style={styles.queueSummary}>
              <Text style={styles.queueSummaryTitle}>QUEUE / THIS OUTLET</Text>
              {queueError ? (
                <Text style={styles.queueSummaryText}>Live queue status is temporarily unavailable.</Text>
              ) : (
                <View style={styles.countsRow}>
                  <View style={styles.countItem}><Text style={styles.countValue}>{waitingCount}</Text><Text style={styles.countLabel}>WAITING</Text></View>
                  <View style={styles.countDivider} />
                  <View style={styles.countItem}><Text style={styles.countValue}>{calledCount}</Text><Text style={styles.countLabel}>CALLED</Text></View>
                  <View style={styles.countDivider} />
                  <View style={styles.countItem}><Text style={styles.countValue}>{queueEntries.length}</Text><Text style={styles.countLabel}>ACTIVE ENTRIES</Text></View>
                </View>
              )}
            </View>
            {queueError ? <Text style={styles.heroAddress}>Outlet details are available. Pull down to retry queue status.</Text> : null}
            {activeEntry ? (
              <Notice tone="success">You already have an active Spotly request. You can follow it here.</Notice>
            ) : null}
            {activeError ? <Notice tone="error">Your existing ticket could not be checked. Refresh before requesting another spot.</Notice> : null}
            {activeError ? <Button label="Check your ticket again" tone="secondary" onPress={() => setRevision((value) => value + 1)} /> : null}
            <Button
              label={activeEntry ? "View your active ticket" : "Request a spot"}
              onPress={() => void joinQueue()}
              disabled={!outlet.isActive || authLoading || activeLoading || activeError || !!identityError}
              loading={joining || activeLoading}
            />
            {!outlet.isActive ? <Text style={styles.heroAddress}>This outlet has paused new requests. Check back later.</Text> : null}
          </Card>

          <View style={{ gap: 12 }}><Button label={favorite ? "Remove from saved" : "Save this place"} tone="secondary" loading={savingPlace} disabled={!!extraError} onPress={() => void savePlace()} />
          {outlet.lat != null && outlet.lng != null ? <Button label="Open map and directions" tone="quiet" onPress={() => void Linking.openURL(`geo:${outlet.lat},${outlet.lng}?q=${outlet.lat},${outlet.lng}(${encodeURIComponent(outlet.name)})`).catch(() => Alert.alert("Map unavailable", outlet.address || "Use the listed outlet coordinates in your map app."))} /> : null}
          <Text style={styles.bodyText}>Published hours {outlet.openTime}–{outlet.closeTime} · {outlet.timezone || "Asia/Kolkata"}</Text></View>
          <View style={styles.sectionHeading}>
            <SectionHeading eyebrow="WHAT THEY OFFER" title="Services & prices" />
            <Text style={styles.sectionMeta}>{services.length} listed</Text>
          </View>
          {services.length ? services.map((service) => (
            <Card key={service.id} style={styles.serviceCard}>
              <View style={styles.serviceTop}>
                <View style={styles.serviceCopy}>
                  <Text style={styles.serviceName}>{service.name}</Text>
                  <Text style={styles.serviceCategory}>{service.categoryName}</Text>
                </View>
                <Text style={service.isAvailable ? styles.servicePrice : styles.unavailable}>
                  {service.isAvailable ? `₹${Number(service.price).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "Unavailable"}
                </Text>
              </View>
              {service.description ? <Text style={styles.serviceDescription}>{service.description}</Text> : null}
            </Card>
          )) : (
            <Card><Text style={styles.bodyText}>No services have been listed for this outlet.</Text></Card>
          )}
          <SectionHeading eyebrow="FROM THE NEIGHBORHOOD" title="Visitor reviews" />
          {extraError ? <Notice>{extraError}</Notice> : null}
          {reviews.map(review => <Card key={review.id}><Text style={styles.serviceName}>{review.rating} / 5 · {review.user?.name || "Visitor"}</Text>{review.comment ? <Text style={styles.bodyText}>{review.comment}</Text> : null}</Card>)}
          {!reviews.length && !extraError ? <Notice>No reviews yet. You can leave a review from your visit history.</Notice> : null}
          <Notice>Requesting a spot joins the outlet queue. Choosing a particular service is not part of the current request.</Notice>
        </>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  backLink: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 13, fontWeight: "700", paddingVertical: 6 },
  outletDescription: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 13, lineHeight: 20, marginTop: -8 },
  heroCard: { padding: 21, gap: 18, backgroundColor: palette.night, borderColor: palette.nightLine, borderRadius: 22 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" },
  heroIdentity: { gap: 15, flexDirection: "row", alignItems: "flex-start", marginTop: 6 },
  outletIdentityText: { gap: 7, flex: 1 },
  outletMark: { width: 54, height: 54, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "#63445A" },
  outletInitial: { fontFamily: "DM Sans",  color: palette.pearl, fontSize: 23, fontWeight: "600" },
  heroCategory: { fontFamily: "Manrope",  color: palette.coral, fontSize: 10, fontWeight: "700", letterSpacing: 1.15 },
  outletName: { fontFamily: "DM Sans",  color: palette.pearl, fontSize: 25, lineHeight: 30, letterSpacing: -0.8, fontWeight: "600" },
  heroAddress: { fontFamily: "Manrope",  color: palette.faded, fontSize: 12.5, lineHeight: 19 },
  queueSummary: { paddingHorizontal: 17, paddingVertical: 19, borderRadius: 16, backgroundColor: palette.nightElevated, gap: 14, borderWidth: 1, borderColor: "#5D4658" },
  queueSummaryTitle: { fontFamily: "DM Sans",  color: palette.faded, fontSize: 10, letterSpacing: 1.15, fontWeight: "600" },
  queueSummaryText: { fontFamily: "Manrope",  color: palette.faded, fontSize: 13, lineHeight: 20 },
  countsRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  countItem: { flex: 1, gap: 5, minWidth: 0 },
  countValue: { fontFamily: "DM Sans",  color: palette.pearl, fontSize: 28, fontWeight: "600", lineHeight: 34, fontVariant: ["tabular-nums"] },
  countLabel: { fontFamily: "Manrope",  color: palette.faded, fontSize: 9, letterSpacing: 0.45, fontWeight: "700" },
  countDivider: { width: 1, height: 37, backgroundColor: palette.nightLine },
  bodyText: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12.5, lineHeight: 19 },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 8, marginTop: 7 },
  sectionMeta: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12 },
  serviceCard: { padding: 17, gap: 8, borderRadius: 16 },
  serviceTop: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  serviceCopy: { flex: 1, gap: 4 },
  serviceName: { fontFamily: "Manrope",  color: colors.ink, fontSize: 16, fontWeight: "700", lineHeight: 21 },
  serviceCategory: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 10.5, letterSpacing: .5, fontWeight: "700" },
  serviceDescription: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12, lineHeight: 19 },
  servicePrice: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 14, fontWeight: "700" },
  unavailable: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12, fontWeight: "700" },
});
