import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { Outlet, QueueEntry, Review, User } from "@spotly/types";
import { UpdateUserProfileDtoSchema } from "@spotly/types";
import api from "../../lib/api";
import { useAuth } from "../../providers/AuthProvider";
import { Button, Card, colors, Field, LoadingState, Notice, PageFrame } from "../ui";
import { Eyebrow, SectionHeading, StatusPill } from "../experience";
type Area = "Saved" | "History" | "Profile";
type Place = Outlet & { merchant?: { name: string } };
type Visit = QueueEntry & { outlet: Place };
type Saved = { id: string; outletId: string; outlet: Place };

export default function AccountScreen() {
  const router = useRouter(), params = useLocalSearchParams<{ section?: string }>();
  const { user, loading: authLoading, identityError, signOut } = useAuth();
  const [area, setArea] = useState<Area>(params.section === "saved" ? "Saved" : params.section === "history" ? "History" : "Profile");
  const [saved, setSaved] = useState<Saved[]>([]), [history, setHistory] = useState<Visit[]>([]);
  const [name, setName] = useState(""), [phone, setPhone] = useState(""), [location, setLocation] = useState("");
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(""), [success, setSuccess] = useState("");
  const [review, setReview] = useState<{ outletId: string; name: string; rating: number; comment: string } | null>(null);
  const generation = useRef(0), writing = useRef(false);
  const load = useCallback(async () => {
    const seq = ++generation.current;
    setSaved([]); setHistory([]); setReview(null); setName(""); setPhone(""); setLocation("");
    if (!user || authLoading || identityError) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const data = (await api.get(area === "Saved" ? "/favorite" : area === "History" ? "/queue/history" : "/user/me")).data.data;
      if (seq !== generation.current) return;
      if (area === "Saved") setSaved(data ?? []);
      else if (area === "History") setHistory(data ?? []);
      else { const profile = data as User; setName(profile.name ?? ""); setPhone(profile.phone ?? ""); setLocation(profile.location ?? ""); }
    } catch (cause) { if (seq === generation.current) setError(cause instanceof Error ? cause.message : "Could not load your account. Try again."); }
    finally { if (seq === generation.current) setLoading(false); }
  }, [user, authLoading, identityError, area]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; }; }, [load]));
  async function write(action: () => Promise<unknown>, message: string) {
    if (writing.current || loading || error || identityError) return;
    writing.current = true; setBusy(true); setSuccess(""); generation.current++;
    const draft = { name, phone, location, review };
    let failure = "";
    try { await action(); setSuccess(message); }
    catch (cause) { failure = cause instanceof Error ? cause.message : "The change could not be confirmed. Refresh before retrying."; }
    finally { writing.current = false; setBusy(false); }
    await load(); if (failure) { setName(draft.name); setPhone(draft.phone); setLocation(draft.location); setReview(draft.review); setError(failure); }
  }
  async function openReview(visit: Visit) {
    if (busy) return;
    const seq = ++generation.current; setBusy(true); setError("");
    try {
      const own = (await api.get(`/review/outlet/${visit.outletId}/mine`)).data.data as Review | null;
      if (seq === generation.current) setReview({ outletId: visit.outletId, name: visit.outlet.name, rating: own?.rating ?? 5, comment: own?.comment ?? "" });
    } catch (cause) { if (seq === generation.current) setError(cause instanceof Error ? cause.message : "Could not load your review."); }
    finally { if (seq === generation.current) setBusy(false); }
  }
  return <PageFrame activeTab="account" onRefresh={() => void load()} refreshing={loading}>
    <SectionHeading eyebrow="YOUR EVERYDAY PLACES" title="A little more familiar." />
    <View style={s.tabs} accessibilityRole="tablist">{(["Saved", "History", "Profile"] as Area[]).map(tab => <Pressable key={tab} disabled={busy} accessibilityRole="tab" accessibilityState={{ selected: area === tab }} onPress={() => { generation.current++; setArea(tab); setSuccess(""); }} style={[s.tab, area === tab && s.selected]}><Text style={[s.tabText, area === tab && s.selectedText]}>{tab}</Text></Pressable>)}</View>
    {authLoading || loading ? <LoadingState label="Loading your account…" /> : null}
    {!user && !authLoading ? <Card><Text style={s.title}>Your places, together.</Text><Text style={s.body}>Sign in to save places, revisit your history and manage your profile.</Text><Button label="Sign in" onPress={() => router.push({ pathname: "/sign-in", params: { returnTo: "/account" } })} /></Card> : null}
    {error ? <Card><Notice tone="error">{error}</Notice><Button label="Refresh account" onPress={() => void load()} /></Card> : null}
    {success ? <Notice tone="success">{success}</Notice> : null}
    {user && !loading && !error && !identityError && <>
      {area === "Saved" && <>{!saved.length ? <Card><Text style={s.title}>Make room for a favorite.</Text><Text style={s.body}>Save an outlet from its details page and find it here next time.</Text><Button label="Discover places" onPress={() => router.replace("/discover")} /></Card> : null}{saved.map(place => <Card key={place.id}><Eyebrow>{place.outlet.merchant?.name ?? "SAVED PLACE"}</Eyebrow><Text style={s.title}>{place.outlet.name}</Text><Text style={s.body}>{place.outlet.address ?? "Address not provided"}</Text><StatusPill label={place.outlet.isActive ? "Requests enabled" : "Requests paused"} tone={place.outlet.isActive ? "success" : "muted"} /><Button label="View place" onPress={() => router.push({ pathname: "/outlet/[outletId]", params: { outletId: place.outletId } })} /><Button label="Remove from saved" tone="quiet" disabled={busy} onPress={() => void write(() => api.delete(`/favorite/${place.outletId}`), "Removed from saved")} /></Card>)}</>}
      {area === "History" && <>{!history.length ? <Notice>Your visits will appear here after you request a spot.</Notice> : null}{history.map(visit => <Card key={visit.id}><View style={s.visitHead}><Text style={s.token}>{String(visit.tokenNumber).padStart(3, "0")}</Text><View style={{ flex: 1, gap: 5 }}><Eyebrow>{visit.outlet.merchant?.name ?? "YOUR VISIT"}</Eyebrow><Text style={s.title}>{visit.outlet.name}</Text></View></View><Text style={s.body}>{new Date(visit.createdAt).toLocaleDateString()} · {visit.status.replaceAll("_", " ")}</Text><Button label="View pass" tone="secondary" onPress={() => router.push({ pathname: "/queue", params: { entryId: visit.id } })} />{visit.status === "SERVED" ? <Button label="Write or edit review" tone="quiet" disabled={busy} onPress={() => void openReview(visit)} /> : null}</Card>)}</>}
      {review && <Card><Text style={s.title}>Your visit to {review.name}</Text><Text style={s.body}>Rating · {review.rating} of 5</Text><View style={s.tabs}>{[1, 2, 3, 4, 5].map(rating => <Button key={rating} label={String(rating)} tone={review.rating === rating ? "primary" : "quiet"} disabled={busy} onPress={() => setReview({ ...review, rating })} />)}</View><Field label="Your review (optional)" value={review.comment} multiline editable={!busy} onChangeText={comment => setReview({ ...review, comment })} /><Button label="Save review" loading={busy} onPress={() => void write(() => api.post("/review", { outletId: review.outletId, rating: review.rating, comment: review.comment.trim() }), "Review saved")} /><Button label="Cancel review" disabled={busy} tone="quiet" onPress={() => setReview(null)} /></Card>}
      {area === "Profile" && <Card><Eyebrow>YOUR ACCOUNT</Eyebrow><Text style={s.body}>{user.email}</Text><Field label="Name" value={name} onChangeText={setName} editable={!busy} /><Field label="Phone (optional)" value={phone} onChangeText={setPhone} editable={!busy} keyboardType="phone-pad" /><Field label="Area (optional)" value={location} onChangeText={setLocation} editable={!busy} /><Button label="Save profile" loading={busy} onPress={() => {
        const result = UpdateUserProfileDtoSchema.safeParse({ name: name.trim(), phone: phone.trim(), location: location.trim() });
        if (!result.success) { Alert.alert("Check profile", result.error.issues[0].message); return; }
        void write(() => api.patch("/user/me", result.data), "Profile saved");
      }} /><Button label="Sign out" tone="danger" disabled={busy} onPress={() => Alert.alert("Sign out?", "Your saved places and visits stay with this account.", [{ text: "Stay", style: "cancel" }, { text: "Sign out", onPress: () => void signOut().then(() => router.replace("/")).catch(() => Alert.alert("Could not sign out", "Check your connection and try again.")) }])} /></Card>}
    </>}
  </PageFrame>;
}
const s = StyleSheet.create({ tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, tab: { flex: 1, minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }, selected: { backgroundColor: colors.brand }, tabText: { color: colors.ink, fontFamily: "Manrope", fontWeight: "600" }, selectedText: { color: colors.white }, title: { fontFamily: "DM Sans", fontSize: 22, fontWeight: "600", color: colors.ink }, body: { fontFamily: "Manrope", fontSize: 14, lineHeight: 22, color: colors.secondary }, visitHead: { flexDirection: "row", gap: 18, alignItems: "center" }, token: { fontSize: 40, fontFamily: "DM Sans", color: colors.brand, fontVariant: ["tabular-nums"] } });
