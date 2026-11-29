import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Card, colors, PageFrame } from "../ui";
import { Eyebrow, HeroPanel, palette, SectionHeading } from "../experience";

const merchantUrl = process.env.EXPO_PUBLIC_MERCHANT_URL ?? "https://spotly-merchant-ob90.onrender.com";

const journey = [
  ["01", "Discover", "Find a nearby place, or look for a business by name."],
  ["02", "Request", "Ask for a spot. The business confirms if it can accept you."],
  ["03", "Arrive", "Follow the live state of your ticket and visit when called."],
] as const;

export default function WelcomeScreen() {
  const router = useRouter();

  const openMerchantWorkspace = () => {
    void Linking.openURL(merchantUrl).catch(() => {
      Alert.alert("Business portal unavailable", "Check your connection and try again.");
    });
  };

  return (
    <PageFrame showNav={false}>
      <HeroPanel
        eyebrow="FIND YOUR NEXT LOCAL STOP"
        title="Less time"
        accent="waiting around."
        description="Discover nearby businesses. Request a spot when you're ready. Keep your day yours."
      >
        <View style={styles.heroFooter}>
          <Text style={styles.heroFooterLine}>A MORE CONSIDERED WAY TO VISIT</Text>
          <View style={styles.heroFootRule} />
          <Text style={styles.heroFooterNumber}>01 / 03</Text>
        </View>
      </HeroPanel>

      <Pressable
        onPress={() => router.push("/discover")}
        accessibilityRole="button"
        accessibilityLabel="Discover nearby businesses"
        style={({ pressed }) => [styles.mainAction, pressed && styles.pressed]}
      >
        <View style={styles.mainActionCopy}>
          <Eyebrow inverse>FOR YOUR EVERYDAY PLACES</Eyebrow>
          <Text style={styles.mainActionTitle}>Find a place.</Text>
          <Text style={styles.mainActionDescription}>Browse local outlets and their listed services.</Text>
        </View>
        <View style={styles.mainActionArrow}><Text style={styles.mainActionArrowText}>→</Text></View>
      </Pressable>

      <View style={styles.passPreview} accessible accessibilityLabel="Illustrative queue pass with no real token">
        <View style={styles.passHeader}>
          <View><Text style={styles.passKicker}>A CLEARER VISIT</Text><Text style={styles.passTitle}>A digital spot in line.</Text></View>
          <View style={styles.passMonogram}><Image source={require("../../../assets/spotly-app-icon.png")} style={{ width: 32, height: 32 }} /></View>
        </View>
        <View style={styles.passDivider} />
        <View style={styles.passBody}>
          <View style={styles.passNumber}>
            <Text style={styles.passNumberLabel}>YOUR PASS</Text>
            <Text style={styles.passNumberValue}>—</Text>
          </View>
          <View style={styles.passSummary}>
            <Text style={styles.passExample}>ILLUSTRATIVE PASS</Text>
            <Text style={styles.passSummaryTitle}>Your place, once confirmed.</Text>
            <Text style={styles.passSummaryBody}>See when your request is accepted and when the counter calls you.</Text>
          </View>
        </View>
        <View style={styles.passFooter}>
          <View style={styles.passFooterLine} />
          <Text style={styles.passFooterText}>No made-up waiting times. Just verified queue states.</Text>
        </View>
      </View>

      <SectionHeading eyebrow="THE EASY PART" title="Three steps. One clear visit." />
      <View style={styles.stepList}>
        {journey.map(([number, title, detail], index) => (
          <View style={[styles.stepRow, index < journey.length - 1 && styles.stepRowBorder]} key={number}>
            <View style={styles.stepBadge}><Text style={styles.stepNumber}>{number}</Text></View>
            <View style={styles.stepCopy}><Text style={styles.stepTitle}>{title}</Text><Text style={styles.stepDetail}>{detail}</Text></View>
          </View>
        ))}
      </View>

      <Card style={styles.businessCard}>
        <View style={styles.businessHeader}><Eyebrow>RUN A BUSINESS?</Eyebrow><Text style={styles.businessMark}>↗</Text></View>
        <Text style={styles.businessTitle}>A calmer front desk.</Text>
        <Text style={styles.businessDescription}>Accept requests, call the next customer, and manage your outlet in Spotly for business.</Text>
        <Pressable onPress={openMerchantWorkspace} accessibilityRole="link" accessibilityHint="Opens the merchant landing page in your browser" style={({ pressed }) => [styles.businessButton, pressed && styles.pressed]}>
          <Text style={styles.businessButtonText}>Explore for business</Text>
          <Text style={styles.businessButtonArrow}>↗</Text>
        </Pressable>
      </Card>
      <Text style={styles.footnote}>Browse without an account. Sign in when you need to request a spot.</Text>
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  heroFooter: { flexDirection: "row", alignItems: "center", gap: 13, marginTop: 27 },
  heroFooterLine: { fontFamily: "Manrope",  color: palette.faded, fontSize: 9, fontWeight: "700", letterSpacing: 0.95 },
  heroFootRule: { flex: 1, height: 1, backgroundColor: palette.nightLine },
  heroFooterNumber: { fontFamily: "Manrope",  color: palette.coral, fontSize: 10, fontWeight: "700" },
  mainAction: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 19, padding: 21, backgroundColor: colors.brand, minHeight: 143 },
  mainActionCopy: { flex: 1, gap: 6 },
  mainActionTitle: { fontFamily: "DM Sans",  color: palette.pearl, fontSize: 25, lineHeight: 30, letterSpacing: -0.65, fontWeight: "600" },
  mainActionDescription: { fontFamily: "Manrope",  color: "#E2CBD9", fontSize: 12, lineHeight: 18 },
  mainActionArrow: { width: 43, height: 43, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#AB879F" },
  mainActionArrowText: { fontFamily: "DM Sans",  color: palette.pearl, fontSize: 23 },
  pressed: { opacity: 0.75 },
  passPreview: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 20, overflow: "hidden", paddingHorizontal: 20, paddingTop: 22, paddingBottom: 18 },
  passHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 15 },
  passKicker: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 10, letterSpacing: 1.2, fontWeight: "700" },
  passTitle: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 21, lineHeight: 27, fontWeight: "600", marginTop: 6 },
  passMonogram: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.brand, justifyContent: "center", alignItems: "center" },
  passMonogramText: { fontFamily: "DM Sans",  fontSize: 23, fontWeight: "600", color: colors.white },
  passDivider: { borderTopWidth: 1, borderTopColor: colors.border, borderStyle: "dashed", marginVertical: 20 },
  passBody: { flexDirection: "row", alignItems: "center", gap: 18 },
  passNumber: { gap: 5, minWidth: 83 },
  passNumberLabel: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 9.5, letterSpacing: 1, fontWeight: "700" },
  passNumberValue: { fontFamily: "DM Sans",  color: colors.brand, fontSize: 74, fontWeight: "600", lineHeight: 82 },
  passSummary: { flex: 1, gap: 7 },
  passExample: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 9, letterSpacing: 1.1, fontWeight: "700" },
  passSummaryTitle: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 17, fontWeight: "600", lineHeight: 22 },
  passSummaryBody: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12.5, lineHeight: 19 },
  passFooter: { gap: 12, paddingTop: 10 },
  passFooterLine: { height: 1, backgroundColor: colors.border },
  passFooterText: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 11, lineHeight: 17 },
  stepList: { paddingHorizontal: 2 },
  stepRow: { flexDirection: "row", gap: 14, paddingVertical: 18 },
  stepRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  stepBadge: { width: 45, height: 45, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandSoft },
  stepNumber: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 15, fontWeight: "700" },
  stepCopy: { flex: 1, gap: 5 },
  stepTitle: { fontFamily: "DM Sans",  color: colors.ink, fontSize: 17, fontWeight: "600" },
  stepDetail: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 12.5, lineHeight: 19 },
  businessCard: { gap: 9, padding: 23, backgroundColor: "#E6EDE6", borderColor: "#C7D5CA" },
  businessHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  businessMark: { fontFamily: "DM Sans",  color: palette.pine, fontSize: 22 },
  businessTitle: { fontFamily: "DM Sans",  color: "#1C4438", fontSize: 23, lineHeight: 29, letterSpacing: -0.6, fontWeight: "600" },
  businessDescription: { fontFamily: "Manrope",  color: "#557266", fontSize: 12.5, lineHeight: 20 },
  businessButton: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 11, minHeight: 47, marginTop: 9, paddingHorizontal: 15, borderRadius: 12, backgroundColor: palette.pine },
  businessButtonText: { fontFamily: "Manrope",  color: "#F8FCF7", fontSize: 13, fontWeight: "700" },
  businessButtonArrow: { fontFamily: "Manrope",  color: "#F8FCF7", fontSize: 19 },
  footnote: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 11, lineHeight: 17, textAlign: "center" },
});
