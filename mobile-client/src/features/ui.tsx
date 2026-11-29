import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../providers/AuthProvider";
import { businessApp } from "../lib/variant";

export const colors = {
  page: "#F8F2EC",
  surface: "#FFFCF8",
  raised: "#EDE2DD",
  ink: "#302630",
  secondary: "#66575F",
  subtle: "#87737E",
  border: "#DED2CC",
  brand: "#65445D",
  brandStrong: "#50354A",
  brandSoft: "#F1E5ED",
  merchantBrand: "#315E52",
  merchantBorder: "#CCD6CE",
  merchantSoft: "#DFEBE4",
  success: "#32745B",
  successSoft: "#E1EFE8",
  warning: "#9A672B",
  warningSoft: "#F8EBDC",
  danger: "#B6444B",
  dangerSoft: "#F7E2E4",
  white: "#FFFCF8",
};
if (businessApp) Object.assign(colors, {
  page:"#F1F2EC",surface:"#FFFCF8",raised:"#E4EDE5",ink:"#193E34",secondary:"#53685E",
  subtle:"#84968A",border:"#D1DBD0",brand:"#23574A",brandStrong:"#193E34",
  brandSoft:"#DFEBE3",white:"#FFFCF8",merchantBrand:"#23574A"
});

type PageFrameProps = {
  children: ReactNode;
  activeTab?: "discover" | "queue";
  showNav?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
};

export function PageFrame({
  children,
  activeTab,
  showNav = true,
  refreshing = false,
  onRefresh,
}: PageFrameProps) {
  const router = useRouter();
  const { user, signOut, identityError, loading, retryIdentity } = useAuth();

  const signOutConfirmed = () => {
    Alert.alert("Sign out of Spotly?", "Your active ticket will remain linked to this account.", [
      { text: "Stay signed in", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => void signOut().then(() => router.replace("/")).catch(() => {
          Alert.alert("Could not sign out", "Check your connection and try again.");
        }),
      },
    ]);
  };

  const openBusiness = () => {
    const url = process.env.EXPO_PUBLIC_MERCHANT_URL ?? "https://spotly-merchant-ob90.onrender.com";
    void Linking.openURL(url).catch(() => Alert.alert("Business portal unavailable", "Please try again when your connection is restored."));
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          style={styles.brandLockup}
          onPress={() => router.replace("/")}
          accessibilityRole="button"
          accessibilityLabel="Spotly home"
          hitSlop={8}
        >
          <Image source={require("../../assets/spotly-app-icon.png")} style={styles.brandMark} resizeMode="contain" />
          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>{businessApp ? "spotly. / business" : "spotly."}</Text>
            <Text style={styles.brandCaption}>PLACES · PEOPLE · YOUR TIME</Text>
          </View>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.accountAction, pressed && styles.navPressed]}
          onPress={user ? signOutConfirmed : () => router.push({ pathname: "/sign-in", params: { returnTo: activeTab === "queue" ? "/queue" : "/discover" } })}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={user ? "Account menu: sign out" : "Sign in to Spotly"}
        >
          <Text style={styles.accountActionLabel}>{user ? "ACCOUNT" : "SIGN IN"}</Text>
          <View style={styles.accountCircle}>
            <Text style={styles.accountGlyph}>{user ? (user.email?.charAt(0).toUpperCase() || "S") : "→"}</Text>
          </View>
        </Pressable>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} /> : undefined}
      >
        {identityError ? <Card><Notice tone="error">{identityError}</Notice><Button label="Reconnect account" onPress={retryIdentity} loading={loading} /></Card> : null}
        {children}
        <View style={styles.canvasFooter}>
          <View style={styles.canvasFooterRule} />
          <Text style={styles.canvasFooterText}>SPOTLY · ONE VISIT AT A TIME</Text>
        </View>
      </ScrollView>
      {showNav ? (
        <View style={styles.bottomNav} accessibilityRole="tablist">
          <Pressable
            style={({ pressed }) => [styles.navItem, activeTab === "discover" && styles.navItemActive, pressed && styles.navPressed]}
            onPress={() => router.replace("/discover")}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "discover" }}
          >
            <Text style={[styles.navIcon, activeTab === "discover" && styles.navIconActive]}>⌕</Text>
            <Text style={[styles.navLabel, activeTab === "discover" && styles.navLabelActive]}>Discover</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.navItem, activeTab === "queue" && styles.navItemActive, pressed && styles.navPressed]}
            onPress={() => router.replace("/queue")}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "queue" }}
          >
            <Text style={[styles.navIcon, activeTab === "queue" && styles.navIconActive]}>◷</Text>
            <Text style={[styles.navLabel, activeTab === "queue" && styles.navLabelActive]}>Your ticket</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.navItem, pressed && styles.navPressed]}
            onPress={openBusiness}
            accessibilityRole="link"
            accessibilityHint="Opens Spotly for businesses in a browser"
          >
            <Text style={styles.navIcon}>↗</Text>
            <Text style={styles.navLabel}>Business</Text>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "primary" | "secondary" | "quiet" | "danger";
};

export function Button({ label, onPress, disabled = false, loading = false, tone = "primary" }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        tone === "primary" && styles.buttonPrimary,
        tone === "secondary" && styles.buttonSecondary,
        tone === "quiet" && styles.buttonQuiet,
        tone === "danger" && styles.buttonDanger,
        (disabled || loading) && styles.buttonDisabled,
        pressed && !disabled && !loading && styles.buttonPressed,
      ]}
    >
      {loading ? <ActivityIndicator color={tone === "primary" || tone === "danger" ? colors.white : colors.brandStrong} /> : <Text style={[styles.buttonLabel, (tone === "secondary" || tone === "quiet") && styles.buttonLabelDark, tone === "danger" && styles.buttonDangerLabel]}>{label}</Text>}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; hint?: string };

export function Field({ label, hint, style, ...inputProps }: FieldProps) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...inputProps}
        style={[styles.fieldInput, style]}
        placeholderTextColor={colors.subtle}
        selectionColor={colors.brand}
        accessibilityLabel={label}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" | "success" }) {
  return (
    <View style={[styles.notice, tone === "error" && styles.noticeError, tone === "success" && styles.noticeSuccess]} accessibilityRole={tone === "error" ? "alert" : "text"}>
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <View style={styles.loadingState}><ActivityIndicator color={colors.brand} /><Text style={styles.loadingLabel}>{label}</Text></View>;
}

export function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function formatDistance(meters?: number | null) {
  if (meters == null || !Number.isFinite(meters)) return null;
  return meters < 1000 ? `${Math.round(meters)} m away` : `${(meters / 1000).toFixed(1)} km away`;
}

export function pageTitle(title: string, subtitle: string) {
  return (
    <View style={styles.pageHeading}>
      <Text style={styles.kicker}>SPOTLY · {title.toUpperCase()}</Text>
      <Text style={styles.pageTitle}>{title}</Text>
      <Text style={styles.pageSubtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.page },
  header: { minHeight: 74, paddingHorizontal: 19, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  brandLockup: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 34, height: 34, borderRadius: 11, overflow: "hidden", backgroundColor: colors.brand },
  brandName: { color: colors.ink, fontSize: 19, lineHeight: 23, fontWeight: "700", letterSpacing: -0.8 },
  brandCopy: { gap: 1 },
  brandCaption: { color: colors.subtle, fontSize: 8, lineHeight: 11, fontWeight: "700", letterSpacing: 0.5 },
  accountAction: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 6 },
  accountActionLabel: { color: colors.secondary, fontSize: 10, letterSpacing: 0.7, fontWeight: "700" },
  accountCircle: { width: 33, height: 33, borderRadius: 12, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  accountGlyph: { color: colors.brandStrong, fontSize: 15, fontWeight: "700" },
  scroll: { flex: 1 },
  content: { width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 18, paddingTop: 22, paddingBottom: 28, gap: 19 },
  bottomNav: { minHeight: 76, paddingHorizontal: 15, paddingTop: 9, paddingBottom: 7, flexDirection: "row", gap: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: 12 },
  navItemActive: { backgroundColor: colors.brandSoft },
  navLabel: { color: colors.secondary, fontWeight: "700", fontSize: 11 },
  navLabelActive: { color: colors.brandStrong },
  navIcon: { color: colors.secondary, fontSize: 23, lineHeight: 28 },
  navIconActive: { color: colors.brandStrong },
  navPressed: { opacity: 0.65 },
  canvasFooter: { gap: 13, marginTop: 18 },
  canvasFooterRule: { height: 1, backgroundColor: colors.border },
  canvasFooterText: { color: colors.subtle, fontSize: 9, fontWeight: "700", letterSpacing: 1.1 },
  button: { minHeight: 48, paddingHorizontal: 18, borderRadius: 14, alignItems: "center", justifyContent: "center", alignSelf: "flex-start" },
  buttonPrimary: { backgroundColor: colors.brand },
  buttonSecondary: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  buttonQuiet: { backgroundColor: "transparent" },
  buttonDanger: { backgroundColor: colors.danger },
  buttonDisabled: { opacity: 0.56 },
  buttonPressed: { opacity: 0.8 },
  buttonLabel: { color: colors.white, fontSize: 14, fontWeight: "700" },
  buttonLabelDark: { color: colors.ink },
  buttonDangerLabel: { color: colors.white },
  fieldWrap: { gap: 7 },
  fieldLabel: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  fieldInput: { minHeight: 48, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 12, color: colors.ink, backgroundColor: colors.surface, fontSize: 15 },
  fieldHint: { color: colors.secondary, fontSize: 12 },
  card: { padding: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 17, gap: 10 },
  notice: { padding: 13, backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.border, borderRadius: 9 },
  noticeError: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  noticeSuccess: { backgroundColor: colors.successSoft, borderColor: colors.success },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  loadingState: { minHeight: 130, gap: 12, alignItems: "center", justifyContent: "center" },
  loadingLabel: { color: colors.secondary, fontSize: 14 },
  pageHeading: { gap: 8 },
  kicker: { color: colors.brandStrong, fontSize: 11, letterSpacing: 1.4, fontWeight: "800" },
  pageTitle: { color: colors.ink, fontSize: 32, lineHeight: 40, letterSpacing: -0.6, fontWeight: "600" },
  pageSubtitle: { maxWidth: 620, color: colors.secondary, fontSize: 15, lineHeight: 22 },
});
