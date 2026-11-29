import { useCallback, useRef, useState } from "react";
import * as Location from "expo-location";
import { useFocusEffect, useRouter } from "expo-router";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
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
import { Eyebrow, SectionHeading, StatusPill, palette } from "../experience";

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
      {pass ? <View style={styles.passPanel}><Eyebrow inverse>YOUR CURRENT PASS</Eyebrow><Text style={styles.passNumber}>{String(pass.tokenNumber).padStart(3, "0")}</Text><Text style={styles.passOutlet}>{pass.outlet?.name ?? "Your visit"}</Text><Text style={styles.passCopy}>{pass.status.replaceAll("_", " ")}</Text><Button label="Open your pass" onPress={() => router.push({ pathname: "/queue", params: { entryId: pass.id } })} /></View> : null}
      {passError ? <Notice>Your current pass could not be refreshed. Open Your ticket to check its latest status.</Notice> : null}
      <View style={styles.discoveryHero}>
        <View style={styles.heroCircle} accessible={false} />
        <Eyebrow>SPOTLY / EXPLORE</Eyebrow>
        <Text style={styles.discoveryTitle}>Your next stop,</Text>
        <Text style={styles.discoveryAccent}>made easier.</Text>
        <Text style={styles.discoverySub}>A good day leaves room for the places that matter. Find an outlet and see whether it is accepting requests.</Text>
      </View>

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
          <Button label={center ? "Use my location" : "Find nearby"} tone="secondary" onPress={() => void useCurrentLocation()} loading={locationLoading} />
          {center ? <Button label="Search everywhere" tone="quiet" onPress={() => void runSearch({ center: null })} loading={loading} /> : null}
        </View>
        {center ? <Text style={styles.locationLabel}>Area: {center.label}</Text> : null}
        <Pressable onPress={() => setAreaPanelOpen((open) => !open)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.textLink}>{areaPanelOpen ? "Close area search" : "Choose an area by name"}</Text>
        </Pressable>
        {locationMessage ? <Notice>{locationMessage}</Notice> : null}
      </Card>

      {!searched ? (
        <View style={styles.quickSearch}>
          <SectionHeading eyebrow="START SOMEWHERE" title="What's on your list?" />
          <View style={styles.quickCategories}>
            {[
              ["Coffee", "coffee"],
              ["Dining", "restaurant"],
              ["Health", "clinic"],
              ["Salon", "salon"],
            ].map(([label, term]) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={`Search ${label.toLowerCase()} businesses`}
                onPress={() => { setQuery(term); void runSearch({ query: term, center: null }); }}
                style={({ pressed }) => [styles.quickCategory, pressed && styles.quickCategoryPressed]}
              >
                <Text style={styles.quickCategoryInitial}>{label.charAt(0)}</Text>
                <Text style={styles.quickCategoryLabel}>{label}</Text>
                <Text style={styles.quickCategoryArrow}>↗</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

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

      <View style={styles.resultsHeading}>
        <View>
          <Text style={styles.kicker}>{mode === "nearby" ? "NEARBY" : mode === "global" ? "SEARCH RESULTS" : "YOUR NEXT STOP"}</Text>
          <Text style={styles.sectionTitle}>{loading ? "Finding places…" : error ? "Places unavailable" : searched ? `${outlets.length} ${outlets.length === 1 ? "outlet" : "outlets"}` : "Ready when you are"}</Text>
        </View>
        {error ? <Pressable onPress={() => void runSearch()} accessibilityRole="button"><Text style={styles.textLink}>Retry</Text></Pressable> : null}
      </View>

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
      {!loading && !searched ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Start with a place or a search.</Text>
          <Text style={styles.bodyText}>Allow location for outlets within 10 km, or search everywhere by business, category, or place name.</Text>
          <Button label="Find places near me" onPress={() => void useCurrentLocation()} loading={locationLoading} />
        </Card>
      ) : null}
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
  passPanel: { backgroundColor: palette.night, padding: 24, gap: 10, borderRadius: 18 },
  passNumber: { fontFamily: "DM Sans", fontWeight: "600", fontSize: 66, color: palette.pearl, fontVariant: ["tabular-nums"] },
  passOutlet: { fontFamily: "DM Sans", fontSize: 24, color: palette.pearl },
  passCopy: { fontFamily: "Manrope", fontSize: 13, color: palette.faded },

  discoveryHero: { position: "relative", overflow: "hidden", borderRadius: 22, backgroundColor: palette.night, paddingHorizontal: 21, paddingTop: 27, paddingBottom: 29, gap: 4 },
  heroCircle: { position: "absolute", top: -110, right: -110, width: 255, height: 255, borderRadius: 130, borderWidth: 40, borderColor: "#4A3543" },
  discoveryTitle: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 34, lineHeight: 41, letterSpacing: -1.05, fontWeight: "600", marginTop: 12 },
  discoveryAccent: { fontFamily: "DM Sans",  color: colors.brand, fontSize: 34, lineHeight: 41, letterSpacing: -1.05, fontWeight: "600" },
  discoverySub: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12.5, lineHeight: 20, maxWidth: 315, marginTop: 10 },
  quickSearch: { gap: 14 },
  quickCategories: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  quickCategory: { width: "48.5%", flexGrow: 1, minHeight: 110, padding: 14, borderRadius: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 3 },
  quickCategoryPressed: { backgroundColor: colors.brandSoft },
  quickCategoryInitial: { fontFamily: "DM Sans",  color: colors.brandStrong, fontSize: 27, fontWeight: "600", lineHeight: 32 },
  quickCategoryLabel: { fontFamily: "Manrope",  color: colors.ink, fontSize: 13, fontWeight: "700" },
  quickCategoryArrow: { fontFamily: "Manrope",  position: "absolute", top: 12, right: 14, color: colors.secondary, fontSize: 17 },
  outletCategory: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 11, fontWeight: "700", letterSpacing: 0.15 },
  openDetailsBox: { borderRadius: 10, minHeight: 32, backgroundColor: colors.brandSoft, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },

  searchCard: { gap: 15, padding: 18, borderRadius: 19, marginTop: -3 },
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
