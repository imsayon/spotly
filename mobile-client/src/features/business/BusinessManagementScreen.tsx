import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { CreateOutletDtoSchema, UpdateOutletDtoSchema, UpdateMerchantDtoSchema, type Merchant, type Outlet, type MenuCategory, type MenuItem, type QueueEntry } from "@spotly/types";
import api from "../../lib/api";
import { useAuth } from "../../providers/AuthProvider";
import { Button, Card, colors, Field, LoadingState, Notice, PageFrame } from "../ui";
import { Eyebrow, SectionHeading, StatusPill } from "../experience";

type Area = "Outlets" | "Services" | "Activity" | "Account";
type OutletForm = { id: string; name: string; address: string; openTime: string; closeTime: string; timezone: string; lat: string; lng: string };
type ItemForm = { id: string; categoryId: string; name: string; description: string; price: string };
const emptyOutlet: OutletForm = { id: "", name: "", address: "", openTime: "09:00", closeTime: "21:00", timezone: "Asia/Kolkata", lat: "", lng: "" };

export default function BusinessManagementScreen() {
  const router = useRouter();
  const { user, loading: authLoading, identityError, signOut } = useAuth();
  const [area, setArea] = useState<Area>("Outlets"), [merchant, setMerchant] = useState<Merchant | null>(null);
  const [outlets, setOutlets] = useState<Outlet[]>([]), [outletId, setOutletId] = useState("");
  const [menu, setMenu] = useState<MenuCategory[]>([]), [activity, setActivity] = useState<QueueEntry[]>([]);
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState(""), [success, setSuccess] = useState("");
  const [outletForm, setOutletForm] = useState<OutletForm | null>(null), [itemForm, setItemForm] = useState<ItemForm | null>(null), [categoryName, setCategoryName] = useState("");
  const [businessName, setBusinessName] = useState(""), [businessCategory, setBusinessCategory] = useState(""), [description, setDescription] = useState(""), [phone, setPhone] = useState("");
  const generation = useRef(0), writing = useRef(false), chosen = useRef("");
  const selected = outlets.find(outlet => outlet.id === outletId);
  const blocked = loading || saving || !!error || !!identityError;

  const load = useCallback(async () => {
    const seq = ++generation.current;
    if (!user || authLoading || identityError) { setMerchant(null); setOutlets([]); setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const m = (await api.get("/merchant/me")).data.data as Merchant;
      const list = (await api.get(`/outlet/merchant/${m.id}`)).data.data as Outlet[];
      const id = list.some(outlet => outlet.id === chosen.current) ? chosen.current : list[0]?.id ?? "";
      const details = id && area !== "Outlets" && area !== "Account" ? (await api.get(area === "Services" ? `/menu/outlet/${id}` : `/queue/outlet/${id}/history`)).data.data : [];
      if (seq !== generation.current) return;
      setMerchant(m); setOutlets(list); chosen.current = id; setOutletId(id);
      if (area === "Services") setMenu(details);
      if (area === "Activity") setActivity(details);
      if (area === "Account") { setBusinessName(m.name); setBusinessCategory(m.category); setDescription(m.description ?? ""); setPhone(m.phone ?? ""); }
    } catch (cause) {
      if (seq === generation.current) setError(cause instanceof Error ? cause.message : "Could not load your business. Try again.");
    } finally { if (seq === generation.current) setLoading(false); }
  }, [user, authLoading, identityError, area]);
  useFocusEffect(useCallback(() => { setMerchant(null); setOutlets([]); void load(); return () => { generation.current++; }; }, [load]));

  async function write(action: () => Promise<unknown>, message: string) {
    if (writing.current || blocked) return;
    writing.current = true; setSaving(true); setError(""); setSuccess(""); generation.current++;
    const draft = { businessName, businessCategory, description, phone };
    let failure = "";
    try { await action(); setOutletForm(null); setItemForm(null); setCategoryName(""); setSuccess(message); }
    catch (cause) { failure = cause instanceof Error ? cause.message : "The change could not be confirmed. Refresh before retrying."; }
    finally { writing.current = false; setSaving(false); }
    // Reconcile even after an ambiguous response; do not repeat a write automatically.
    await load(); if (failure) { setBusinessName(draft.businessName); setBusinessCategory(draft.businessCategory); setDescription(draft.description); setPhone(draft.phone); setError(failure); }
  }
  function confirm(title: string, detail: string, action: () => Promise<unknown>) {
    Alert.alert(title, detail, [{ text: "Keep", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => void write(action, "Deleted") }]);
  }
  async function saveOutlet() {
    if (!outletForm || !merchant) return;
    const coordinates = outletForm.lat.trim() || outletForm.lng.trim() ? { lat: Number(outletForm.lat || NaN), lng: Number(outletForm.lng || NaN) } : { lat: null, lng: null };
    const data = { name: outletForm.name.trim(), address: outletForm.address.trim(), openTime: outletForm.openTime, closeTime: outletForm.closeTime, timezone: outletForm.timezone.trim(), ...coordinates };
    const parsed = outletForm.id ? UpdateOutletDtoSchema.safeParse(data) : CreateOutletDtoSchema.safeParse({ ...data, merchantId: merchant.id });
    if (!parsed.success) { Alert.alert("Check outlet details", parsed.error.issues[0].message); return; }
    await write(() => outletForm.id ? api.patch(`/outlet/${outletForm.id}`, parsed.data) : api.post("/outlet", parsed.data), "Outlet saved");
  }
  async function saveItem() {
    if (!itemForm) return;
    const price = Number(itemForm.price);
    if (!itemForm.name.trim() || !itemForm.price.trim() || !Number.isFinite(price) || price < 0) { Alert.alert("Check service details", "Enter a name and a price of zero or more."); return; }
    const data = { name: itemForm.name.trim(), description: itemForm.description.trim(), price };
    await write(() => itemForm.id ? api.patch(`/menu/item/${itemForm.id}`, data) : api.post("/menu/item", { ...data, categoryId: itemForm.categoryId }), "Service saved");
  }
  const editOutlet = (outlet: Outlet) => setOutletForm({ id: outlet.id, name: outlet.name, address: outlet.address ?? "", openTime: outlet.openTime, closeTime: outlet.closeTime, timezone: outlet.timezone, lat: outlet.lat?.toString() ?? "", lng: outlet.lng?.toString() ?? "" });
  const editItem = (item: MenuItem) => setItemForm({ id: item.id, categoryId: item.categoryId, name: item.name, description: item.description ?? "", price: String(item.price) });

  return <PageFrame showNav={false} refreshing={loading} onRefresh={() => void load()}>
    <Button label="← Back to queue" tone="quiet" onPress={() => router.replace("/business")} />
    <SectionHeading eyebrow="SPOTLY BUSINESS / WORKSPACE" title="Make every visit work." />
    <View style={s.tabs} accessibilityRole="tablist">{(["Outlets", "Services", "Activity", "Account"] as Area[]).map(tab => <Pressable key={tab} disabled={saving} accessibilityRole="tab" accessibilityState={{ selected: area === tab }} style={[s.tab, area === tab && s.selected]} onPress={() => { generation.current++; setArea(tab); setOutletForm(null); setItemForm(null); setSuccess(""); }}><Text style={[s.tabLabel, area === tab && s.selectedLabel]}>{tab}</Text></Pressable>)}</View>
    {!user && !authLoading ? <Button label="Sign in to your business" onPress={() => router.push({ pathname: "/sign-in", params: { returnTo: "/business-manage" } })} /> : null}
    {loading || authLoading ? <LoadingState label="Loading your business…" /> : null}
    {error ? <Card><Notice tone="error">{error}</Notice><Button label="Refresh workspace" onPress={() => void load()} /></Card> : null}
    {success ? <Notice tone="success">{success}</Notice> : null}
    {merchant && <>
      <View style={s.context}><Eyebrow>{merchant.name}</Eyebrow><Text style={s.body}>{selected?.name ?? "Create your first outlet"}</Text></View>
      <View style={s.tabs}>{outlets.map(outlet => <Button key={outlet.id} label={outlet.name} tone={outletId === outlet.id ? "primary" : "quiet"} disabled={saving} onPress={() => { generation.current++; chosen.current = outlet.id; setOutletId(outlet.id); setOutletForm(null); setItemForm(null); void load(); }} />)}</View>
      {area === "Outlets" && <>
        <SectionHeading title="Your places." action={<Button label="Add outlet" disabled={blocked} onPress={() => setOutletForm({ ...emptyOutlet })} />} />
        {outlets.map(outlet => <Card key={outlet.id}><Text style={s.title}>{outlet.name}</Text><Text style={s.body}>{outlet.address || "Address not provided"}</Text><StatusPill label={outlet.isActive ? "Requests enabled" : "Requests paused"} tone={outlet.isActive ? "success" : "muted"} /><Text style={s.body}>Published hours {outlet.openTime}–{outlet.closeTime} · {outlet.timezone}</Text><View style={s.actions}><Button label="Edit outlet" disabled={blocked} tone="secondary" onPress={() => editOutlet(outlet)} /><Button label={outlet.isActive ? "Pause requests" : "Enable requests"} disabled={blocked} tone="quiet" onPress={() => void write(() => api.patch(`/outlet/${outlet.id}/active`, undefined, { params: { active: !outlet.isActive } }), "Request availability updated")} /><Button label="Delete outlet" disabled={blocked || outlet.isActive} tone="danger" onPress={() => confirm("Delete outlet?", "Pause requests and finish active visits first. Deleting this outlet also removes its services, visits, saved places and reviews. This cannot be undone.", () => api.delete(`/outlet/${outlet.id}`))} /></View></Card>)}
        {outletForm && <Card><Text style={s.title}>{outletForm.id ? "Edit outlet" : "New outlet"}</Text>{([ ["name", "Outlet name"], ["address", "Address"], ["openTime", "Opens at · HH:MM"], ["closeTime", "Closes at · HH:MM"], ["timezone", "Time zone · e.g. Asia/Kolkata"], ["lat", "Latitude (optional)"], ["lng", "Longitude (optional)"] ] as const).map(([key, label]) => <Field key={key} label={label} value={outletForm[key]} editable={!saving} onChangeText={value => setOutletForm({ ...outletForm, [key]: value })} autoCapitalize="none" />)}<Text style={s.body}>Hours are published information. Request availability is controlled separately.</Text><Button label="Save outlet" loading={saving} disabled={blocked} onPress={() => void saveOutlet()} /><Button label="Cancel edit" disabled={saving} tone="quiet" onPress={() => setOutletForm(null)} /></Card>}
      </>}
      {area === "Services" && selected && <>
        <SectionHeading eyebrow="OUTLET SERVICES" title="What people visit for." />
        {!loading && menu.length === 0 ? <Notice>No service categories yet. Add one below.</Notice> : null}
        {menu.map(category => <Card key={category.id}><Text style={s.title}>{category.name}</Text>{(category.items ?? []).map(item => <View style={s.row} key={item.id}><View style={s.rowTop}><Text style={s.itemName}>{item.name}</Text><Text style={s.price}>₹{item.price.toFixed(2)}</Text></View>{item.description ? <Text style={s.body}>{item.description}</Text> : null}<StatusPill label={item.isAvailable ? "Available" : "Unavailable"} tone={item.isAvailable ? "success" : "muted"} /><View style={s.actions}><Button label="Edit" tone="quiet" disabled={blocked} onPress={() => editItem(item)} /><Button label={item.isAvailable ? "Make unavailable" : "Make available"} tone="quiet" disabled={blocked} onPress={() => void write(() => api.patch(`/menu/item/${item.id}/availability`, undefined, { params: { available: !item.isAvailable } }), "Availability updated")} /><Button label="Delete" tone="danger" disabled={blocked} onPress={() => confirm("Delete service?", `Remove ${item.name} from this outlet?`, () => api.delete(`/menu/item/${item.id}`))} /></View></View>)}<Button label="Add service" tone="secondary" disabled={blocked} onPress={() => setItemForm({ id: "", categoryId: category.id, name: "", description: "", price: "" })} /></Card>)}
        {itemForm && <Card><Text style={s.title}>{itemForm.id ? "Edit service" : "New service"}</Text><Field label="Service name" value={itemForm.name} editable={!saving} onChangeText={name => setItemForm({ ...itemForm, name })} /><Field label="Description" value={itemForm.description} editable={!saving} onChangeText={description => setItemForm({ ...itemForm, description })} /><Field label="Price · INR" value={itemForm.price} keyboardType="decimal-pad" editable={!saving} onChangeText={price => setItemForm({ ...itemForm, price })} /><Button label="Save service" loading={saving} disabled={blocked} onPress={() => void saveItem()} /><Button label="Cancel edit" tone="quiet" disabled={saving} onPress={() => setItemForm(null)} /></Card>}
        <Card><Field label="New category" value={categoryName} editable={!saving} onChangeText={setCategoryName} placeholder="e.g. Haircuts, Coffee" /><Button label="Add category" disabled={blocked || !categoryName.trim()} loading={saving} onPress={() => void write(() => api.post("/menu/category", { outletId: selected.id, name: categoryName.trim() }), "Category added")} /></Card>
      </>}
      {area === "Activity" && selected && <>
        <SectionHeading eyebrow={selected.timezone} title="Today's visits." />
        <Text style={s.body}>Requests created during this outlet's current local day.</Text>
        <View style={s.summary}>{[ ["Requests", activity.length], ["Served", activity.filter(e => e.status === "SERVED").length], ["Ended", activity.filter(e => ["MISSED", "CANCELLED"].includes(e.status)).length] ].map(([label, value]) => <View style={s.metric} key={label}><Text style={s.body}>{label}</Text><Text style={s.count}>{value}</Text></View>)}</View>
        {!loading && activity.length === 0 ? <Notice>No requests today.</Notice> : null}
        {activity.map(entry => <View key={entry.id} style={s.row}><Text style={s.title}>{String(entry.tokenNumber).padStart(3, "0")}</Text><Text style={s.body}>{entry.status.replaceAll("_", " ")}</Text><Text style={s.body}>{new Date(entry.createdAt).toLocaleTimeString([], { timeZone: selected.timezone, hour: "numeric", minute: "2-digit" })}</Text></View>)}
      </>}
      {area === "Account" && <Card><Eyebrow>BUSINESS DETAILS</Eyebrow><Field label="Business name" value={businessName} onChangeText={setBusinessName} editable={!saving} /><Field label="Category" value={businessCategory} onChangeText={setBusinessCategory} editable={!saving} /><Field label="Description" value={description} onChangeText={setDescription} editable={!saving} multiline /><Field label="Business phone" value={phone} onChangeText={setPhone} editable={!saving} keyboardType="phone-pad" /><Button label="Save business" loading={saving} disabled={blocked} onPress={() => {
        const parsed = UpdateMerchantDtoSchema.safeParse({ name: businessName.trim(), category: businessCategory.trim(), description: description.trim(), phone: phone.trim() });
        if (!parsed.success) { Alert.alert("Check business details", parsed.error.issues[0].message); return; }
        void write(() => api.patch("/merchant/me", parsed.data), "Business saved");
      }} /><Text style={s.body}>Signed in as {user?.email}</Text><Button label="Sign out" tone="danger" disabled={saving} onPress={() => Alert.alert("Sign out?", "Your business stays available to your customers.", [{ text: "Stay", style: "cancel" }, { text: "Sign out", onPress: () => void signOut().then(() => router.replace("/business")).catch(() => Alert.alert("Could not sign out", "Try again when connected.")) }])} /></Card>}
      {!selected && area !== "Outlets" && area !== "Account" ? <Notice>Add an outlet to manage its services and activity.</Notice> : null}
    </>}
  </PageFrame>;
}
const s = StyleSheet.create({
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, tab: { minHeight: 48, justifyContent: "center", paddingHorizontal: 13, borderRadius: 9, borderWidth: 1, borderColor: colors.border }, selected: { backgroundColor: colors.brand }, tabLabel: { color: colors.ink, fontFamily: "Manrope", fontWeight: "600" }, selectedLabel: { color: colors.white },
  context: { gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border }, title: { color: colors.ink, fontFamily: "DM Sans", fontWeight: "600", fontSize: 24 }, body: { color: colors.secondary, fontFamily: "Manrope", fontSize: 14, lineHeight: 22 }, actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, row: { gap: 12, paddingVertical: 18, borderBottomWidth: 1, borderColor: colors.border }, rowTop: { flexDirection: "row", gap: 16 }, itemName: { flex: 1, color: colors.ink, fontFamily: "DM Sans", fontSize: 18 }, price: { color: colors.brandStrong, fontFamily: "Manrope", fontWeight: "600" }, summary: { flexDirection: "row", gap: 10 }, metric: { flex: 1, padding: 12, gap: 12, backgroundColor: colors.surface, borderRadius: 12 }, count: { fontFamily: "DM Sans", fontSize: 32, color: colors.ink },
});
