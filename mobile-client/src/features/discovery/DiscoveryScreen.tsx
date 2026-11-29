import { useCallback, useRef, useState } from "react";
import * as Location from "expo-location";
import { useFocusEffect, useRouter } from "expo-router";
import { AppState, Image, Pressable, StyleSheet, Text, View } from "react-native";
import api from "../../lib/api";
import { useAuth } from "../../providers/AuthProvider";
import {
  Button,
  Card,
  colors,
  errorMessage,
  Field,
  formatDistance,
  LoadingState,
  Notice,
  PageFrame,
} from "../ui";
import { Eyebrow, StatusPill, VisitProgress, palette } from "../experience";

type Center = { latitude: number; longitude: number; label: string };
type DiscoveryOutlet = {
  id: string;
  merchantId: string;
  name: string;
  address: string | null;
  isActive: boolean;
  distanceMeters: number | null;
  merchant: { name: string; category: string; verified: boolean };
};
type AreaResult = { label: string; latitude: number; longitude: number };
type SearchMode = "nearby" | "global";

export default function DiscoveryScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [pass, setPass] = useState<{ id: string; tokenNumber: number; status: string; outlet?: { name: string } } | null>(null);
  const [passError, setPassError] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true, fetching = false;
    setPass(null);
    const refresh = async () => {
      if (!user || authLoading || fetching) return;
      fetching = true;
      try { const result = await api.get("/queue/active"); if (active) { setPass(result.data.data ?? null); setPassError(false); } }
      catch { if (active) setPassError(true); }
      finally { fetching = false; }
    };
    void refresh();
    const timer = setInterval(() => { if (AppState.currentState === "active") void refresh(); }, 20_000);
    const listener = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    return () => { active = false; clearInterval(timer); listener.remove(); };
  }, [user, authLoading]));
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [categories, setCategories] = useState<string[]>([]);
  const [center, setCenter] = useState<Center | null>(null);
  const [mode, setMode] = useState<SearchMode | null>(null);
  const [outlets, setOutlets] = useState<DiscoveryOutlet[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [areaPanelOpen, setAreaPanelOpen] = useState(false);
  const [areaQuery, setAreaQuery] = useState("");
  const [areas, setAreas] = useState<AreaResult[]>([]);
  const [areaLoading, setAreaLoading] = useState(false);
  const [areaError, setAreaError] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [searched, setSearched] = useState(false);
  const requestId = useRef(0);
  const categoryScope = useRef("");

  const runSearch = useCallback(async (
    next: { query?: string; category?: string; center?: Center | null } = {},
  ) => {
    const searchText = (next.query ?? query).trim();
    const selectedCenter = next.center !== undefined ? next.center : mode === "global" ? null : center;
    if (!selectedCenter && !searchText) {
      requestId.current += 1;
      setLoading(false);
      setError("Use your location or enter a business, category, or place name to search everywhere.");
      setOutlets([]);
      setSearched(false);
      return;
    }

    const searchMode: SearchMode = selectedCenter ? "nearby" : "global";
    const scope = `${searchMode}|${searchText.toLocaleLowerCase()}|${selectedCenter ? `${selectedCenter.latitude},${selectedCenter.longitude}` : "global"}`;
    const scopeChanged = categoryScope.current !== scope;
    const selectedCategory = next.category ?? (scopeChanged ? "All" : category);
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    setMode(searchMode);
    setSearched(true);
    try {
      const params: Record<string, string | number> = {
        mode: searchMode,
        limit: 50,
      };
      if (searchText) params.q = searchText;
      if (selectedCategory !== "All") params.category = selectedCategory;
      if (selectedCenter) {
        params.lat = selectedCenter.latitude;
        params.lng = selectedCenter.longitude;
      }
      const response = await api.get("/outlet/discover", { params });
      if (currentRequest !== requestId.current) return;
      const items = (response.data.data?.items || []) as DiscoveryOutlet[];
      setOutlets(items);
      const foundCategories = items.map((outlet) => outlet.merchant.category).filter(Boolean);
      if (scopeChanged) {
        categoryScope.current = scope;
        setCategory("All");
        setCategories(["All", ...Array.from(new Set(foundCategories))]);
      } else {
        setCategories((current) => ["All", ...Array.from(new Set([...current.filter((value) => value !== "All"), ...foundCategories]))]);
      }
    } catch (cause) {
      if (currentRequest === requestId.current) {
        setError(errorMessage(cause, "Places could not be loaded. Check your connection and try again."));
        setOutlets([]);
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [category, center, mode, query]);

  const useCurrentLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationMessage("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setLocationMessage("Location access is off. Search everywhere or choose an area by name.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const nextCenter = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        label: "Current location",
      };
      setCenter(nextCenter);
      setLocationMessage("");
      await runSearch({ center: nextCenter });
    } catch (cause) {
      setLocationMessage(errorMessage(cause, "Could not read your location. Choose an area or search everywhere."));
    } finally {
      setLocationLoading(false);
    }
  }, [runSearch]);

  const searchAreas = useCallback(async () => {
    const value = areaQuery.trim();
    if (value.length < 2) {
      setAreaError("Enter at least two characters.");
      return;
    }
    setAreaLoading(true);
    setAreaError("");
    try {
      const response = await api.get("/location/search", { params: { q: value } });
      setAreas((response.data.data?.items || []) as AreaResult[]);
      if (!response.data.data?.items?.length) setAreaError("No matching places found. Try a city or neighborhood.");
    } catch (cause) {
      setAreas([]);
      setAreaError(errorMessage(cause, "That place could not be found. Try again shortly."));
    } finally {
      setAreaLoading(false);
    }
  }, [areaQuery]);

  const selectArea = (area: AreaResult) => {
    const nextCenter = { latitude: area.latitude, longitude: area.longitude, label: area.label };
    setCenter(nextCenter);
    setAreaPanelOpen(false);
    setAreas([]);
    setCategory("All");
    void runSearch({ center: nextCenter, category: "All" });
  };

  const selectCategory = (value: string) => {
    setCategory(value);
    if (searched) void runSearch({ category: value });
  };

  return (
    <PageFrame activeTab="discover">
      <View style={styles.discoveryHero}>
        <View style={styles.heroTopline}><Eyebrow>{user ? "YOUR PERSONAL SPACE" : "YOUR CITY. YOUR TIME."}</Eyebrow><Text style={styles.heroEdition}>SPOTLY / EVERYDAY</Text></View>
        <Text style={styles.discoveryTitle}>{user ? "Where will your\nday take you?" : "Find your place.\nKeep your day."}</Text>
        <Text style={styles.discoverySub}>Good coffee. Everyday care. A little time for you. Find a place and request your spot.</Text>
      </View>
      {pass ? <Pressable accessibilityRole="button" accessibilityLabel="Open your current pass" onPress={() => router.push({ pathname: "/queue", params: { entryId: pass.id } })} style={styles.passPanel}>
        <View style={styles.passHeader}><Eyebrow inverse>YOUR DIGITAL PASS</Eyebrow><Text style={styles.passCopy}>OPEN PASS ↗</Text></View>
        <View style={styles.passBody}><Text style={styles.passNumber}>{String(pass.tokenNumber).padStart(3, "0")}</Text><View style={styles.passInfo}><Text style={styles.passOutlet}>{pass.outlet?.name ?? "Your visit"}</Text><Text style={styles.passCopy}>{pass.status === "PENDING_ACCEPTANCE" ? "Awaiting acceptance" : pass.status === "CALLED" ? "You’ve been called" : pass.status.replaceAll("_", " ")}</Text></View></View>
        <VisitProgress status={pass.status as "PENDING_ACCEPTANCE" | "WAITING" | "CALLED"} />
      </Pressable> : null}
      {passError ? <Notice>Your current pass could not be refreshed. Open Your ticket to check its latest status.</Notice> : null}
      {!searched ? <View style={styles.neighborhood}>
        <View style={styles.mapHeader}><Text style={styles.mapKicker}>EXPLORE THE EVERYDAY</Text><Text style={styles.mapCaption}>ILLUSTRATED NEIGHBORHOOD</Text></View>
        <View style={styles.mapCanvas}>
          <Image source={require("../../../assets/neighborhood.png")} style={styles.mapImage} resizeMode="cover" accessible={false} />
          {[
            { label: "Coffee", term: "coffee", symbol: "☕", left: "17%", top: "23%" },
            { label: "Salon", term: "salon", symbol: "✂", left: "69%", top: "18%" },
            { label: "Health", term: "clinic", symbol: "+", left: "56%", top: "60%" },
            { label: "Dining", term: "restaurant", symbol: "◌", left: "17%", top: "70%" },
          ].map(place => <Pressable key={place.label} accessibilityRole="button" accessibilityLabel={`Search ${place.label.toLowerCase()} businesses`} style={[styles.mapPin, { left: place.left as `${number}%`, top: place.top as `${number}%` }]} onPress={() => { setQuery(place.term); void runSearch({ query: place.term, center: null }); }}>
            <View style={styles.mapPinIcon}><Text style={styles.mapSymbol}>{place.symbol}</Text></View><Text style={styles.mapPinLabel}>{place.label}</Text>
          </Pressable>)}
        </View>
        <View style={styles.mapFoot}><View style={styles.mapFootCopy}><Text style={styles.mapFootTitle}>A good place to start.</Text><Text style={styles.bodyText}>Tap a category to find real outlets.</Text></View><Pressable style={styles.locateAction} accessibilityRole="button" accessibilityLabel="Find places near me" accessibilityState={{ busy: locationLoading }} onPress={() => void useCurrentLocation()}><Text style={styles.locateText}>{locationLoading ? "…" : "↗"}</Text></Pressable></View>
      </View> : null}

      <Card style={styles.searchCard}>
        <Field
          label="Business or place"
          value={query}
          onChangeText={setQuery}
          placeholder="Try a business name, category, or area"
          returnKeyType="search"
          onSubmitEditing={() => void runSearch()}
        />
        <View style={styles.searchActions}>
          <Button label="Search" onPress={() => void runSearch()} loading={loading} />
          <Button label={center ? "Use my location" : "Near me"} tone="secondary" onPress={() => void useCurrentLocation()} loading={locationLoading} />
          {center ? <Button label="Search everywhere" tone="quiet" onPress={() => void runSearch({ center: null })} loading={loading} /> : null}
        </View>
        {center ? <Text style={styles.locationLabel}>Area: {center.label}</Text> : null}
        <Pressable onPress={() => setAreaPanelOpen((open) => !open)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.textLink}>{areaPanelOpen ? "Close area search" : "Choose an area by name"}</Text>
        </Pressable>
        {locationMessage ? <Notice>{locationMessage}</Notice> : null}
      </Card>


      {areaPanelOpen ? (
        <Card>
          <Field
            label="City or neighborhood"
            value={areaQuery}
            onChangeText={setAreaQuery}
            placeholder="Search for an area"
            returnKeyType="search"
            onSubmitEditing={() => void searchAreas()}
          />
          <Button label="Find area" onPress={() => void searchAreas()} loading={areaLoading} />
          {areaError ? <Notice tone="error">{areaError}</Notice> : null}
          {areas.map((area, index) => (
            <Pressable key={`${area.latitude}:${area.longitude}:${index}`} style={styles.areaOption} onPress={() => selectArea(area)} accessibilityRole="button">
              <Text style={styles.areaLabel}>{area.label}</Text>
              <Text style={styles.textLink}>Use this area</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}

      {searched ? <View style={styles.resultsHeading}>
        <View>
          <Text style={styles.kicker}>{mode === "nearby" ? "NEARBY" : mode === "global" ? "SEARCH RESULTS" : "YOUR NEXT STOP"}</Text>
          <Text style={styles.sectionTitle}>{loading ? "Finding places…" : error ? "Places unavailable" : searched ? `${outlets.length} ${outlets.length === 1 ? "outlet" : "outlets"}` : "Ready when you are"}</Text>
        </View>
        {error ? <Pressable onPress={() => void runSearch()} accessibilityRole="button"><Text style={styles.textLink}>Retry</Text></Pressable> : null}
      </View> : null}

      {searched && outlets.length > 0 ? (
        <View style={styles.categoryRow}>
          {categories.map((value) => (
            <Pressable key={value} onPress={() => selectCategory(value)} style={[styles.categoryChip, category === value && styles.categoryChipActive]} accessibilityRole="button" accessibilityState={{ selected: category === value }}>
              <Text style={[styles.categoryLabel, category === value && styles.categoryLabelActive]}>{value}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {loading ? <LoadingState label={mode === "global" ? "Searching for places…" : "Looking for nearby places…"} /> : null}
      {!loading && searched && !error && outlets.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No outlets found</Text>
          <Text style={styles.bodyText}>Try a different search, category, or area.</Text>
        </Card>
      ) : null}
      {!loading ? outlets.map((outlet) => (
        <Pressable
          key={outlet.id}
          onPress={() => router.push({ pathname: "/outlet/[outletId]", params: { outletId: outlet.id } })}
          accessibilityRole="button"
          accessibilityLabel={`View ${outlet.name} at ${outlet.merchant.name}`}
        >
          <Card style={styles.outletCard}>
            <View style={styles.outletTop}>
              <View style={styles.outletMark}><Text style={styles.outletInitial}>{outlet.merchant.name?.slice(0, 1).toUpperCase() || "S"}</Text></View>
              <StatusPill label={outlet.isActive ? "Requests open" : "Requests paused"} tone={outlet.isActive ? "success" : "muted"} />
            </View>
            <Text style={styles.merchantName}>{outlet.merchant.name}</Text>
            <Text style={styles.outletName}>{outlet.name}</Text>
            <Text style={styles.outletCategory}>{outlet.merchant.category || "Everyday services"}</Text>
            {outlet.address ? <Text style={styles.bodyText} numberOfLines={2}>{outlet.address}</Text> : null}
            <View style={styles.outletFooter}>
              <Text style={styles.distance}>{formatDistance(outlet.distanceMeters) || "View outlet details"}</Text>
              <View style={styles.openDetailsBox}><Text style={styles.openDetails}>Explore →</Text></View>
            </View>
          </Card>
        </Pressable>
      )) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  discoveryHero: { paddingTop: 4, paddingBottom: 3, gap: 14 },
  heroTopline: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  heroEdition: { fontFamily: "Manrope", fontSize: 8, letterSpacing: .6, color: colors.subtle, fontWeight: "700" },
  discoveryTitle: { fontFamily: "DM Sans", color: colors.ink, fontSize: 43, lineHeight: 46, letterSpacing: -1.9, fontWeight: "600" },
  discoverySub: { fontFamily: "Manrope", color: colors.secondary, fontSize: 13, lineHeight: 21, maxWidth: 360 },
  neighborhood: { borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  mapHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8, padding: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  mapKicker: { fontFamily: "Manrope", fontSize: 8, fontWeight: "700", letterSpacing: .8, color: colors.brandStrong },
  mapCaption: { fontFamily: "Manrope", fontSize: 7, fontWeight: "700", letterSpacing: .35, color: colors.secondary },
  mapCanvas: { height: 244, overflow: "hidden" },
  mapImage: { position: "absolute", width: "100%", height: "100%" },
  mapPin: { position: "absolute", alignItems: "center", transform: [{ translateX: -19 }, { translateY: -19 }], minWidth: 50, minHeight: 54 },
  mapPinIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", elevation: 3 },
  mapSymbol: { color: colors.brandStrong, fontFamily: "DM Sans", fontSize: 21, fontWeight: "600" },
  mapPinLabel: { backgroundColor: colors.surface, color: colors.ink, borderRadius: 5, marginTop: 4, paddingVertical: 3, paddingHorizontal: 7, fontFamily: "Manrope", fontSize: 9, fontWeight: "700" },
  mapFoot: { padding: 16, flexDirection: "row", alignItems: "center", gap: 12 },
  mapFootCopy: { flex: 1, gap: 3 },
  mapFootTitle: { color: colors.ink, fontFamily: "DM Sans", fontWeight: "600", fontSize: 18, letterSpacing: -.5 },
  locateAction: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand },
  locateText: { color: colors.white, fontSize: 25 },
  passPanel: { backgroundColor: palette.night, padding: 20, gap: 15, borderRadius: 18 },
  passHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  passBody: { flexDirection: "row", alignItems: "center", gap: 20 },
  passInfo: { flex: 1, gap: 7, borderLeftWidth: 1, borderLeftColor: palette.nightLine, paddingLeft: 17 },
  passNumber: { fontFamily: "DM Sans", fontWeight: "600", fontSize: 67, lineHeight: 75, letterSpacing: -3, color: palette.pearl, fontVariant: ["tabular-nums"] },
  passOutlet: { fontFamily: "DM Sans", fontWeight: "600", fontSize: 20, color: palette.pearl },
  passCopy: { fontFamily: "Manrope", fontSize: 10, color: palette.faded, letterSpacing: .2 },
  outletCategory: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 11, fontWeight: "700", letterSpacing: 0.15 },
  openDetailsBox: { borderRadius: 10, minHeight: 32, backgroundColor: colors.brandSoft, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },

  searchCard: { gap: 14, padding: 18, borderRadius: 18 },
  searchActions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  locationLabel: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12 },
  textLink: { fontFamily: "Manrope",  color: colors.brandStrong, fontWeight: "700", fontSize: 13 },
  areaOption: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 },
  areaLabel: { fontFamily: "Manrope",  color: colors.ink, fontSize: 14, lineHeight: 20 },
  resultsHeading: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginTop: 8 },
  kicker: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 10, letterSpacing: 1.3, fontWeight: "700" },
  sectionTitle: { fontFamily: "DM Sans",  marginTop: 5, color: colors.ink, fontSize: 24, lineHeight: 29, fontWeight: "600", letterSpacing: -0.6 },
  categoryRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categoryChip: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 99, backgroundColor: colors.surface },
  categoryChipActive: { borderColor: colors.brand, backgroundColor: colors.brand },
  categoryLabel: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12, fontWeight: "700" },
  categoryLabelActive: { color: colors.white },
  emptyCard: { alignItems: "flex-start", backgroundColor: colors.surface },
  emptyTitle: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 17, fontWeight: "600" },
  bodyText: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 13, lineHeight: 19 },
  outletCard: { gap: 7, padding: 19, borderRadius: 19 },
  outletTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  outletMark: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandSoft },
  outletInitial: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 18, fontWeight: "700" },
  outletStatusRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  outletStatus: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 11, fontWeight: "700" },
  merchantName: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 12, fontWeight: "700" },
  outletName: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 23, lineHeight: 28, letterSpacing: -0.45, fontWeight: "600" },
  outletFooter: { marginTop: 6, paddingTop: 11, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  distance: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12 },
  openDetails: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 12, fontWeight: "700" },
});
