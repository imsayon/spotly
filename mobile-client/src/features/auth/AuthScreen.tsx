import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "../../providers/AuthProvider";
import {
  Button,
  Card,
  colors,
  errorMessage,
  Field,
  Notice,
  PageFrame,
} from "../ui";
import { Eyebrow, palette } from "../experience";
import { safeReturnTo } from "./returnTo";
import { businessApp } from "../../lib/variant";

export type AuthMode = "sign-in" | "sign-up" | "recover" | "update-password";

export default function AuthScreen({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ returnTo?: string | string[]; email?: string | string[] }>();
  const { user, loading, identityError, signInWithEmail, signUpWithEmail, resendSignupConfirmation, requestPasswordReset, signInWithGoogle, updatePassword } = useAuth();
  const returnTo = safeReturnTo(Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo);
  const [email, setEmail] = useState(Array.isArray(params.email) ? params.email[0] || "" : params.email || "");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!loading && user && !identityError && mode !== "update-password") router.replace(returnTo);
  }, [identityError, loading, mode, returnTo, router, user]);

  const submit = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "sign-in") {
        await signInWithEmail(email.trim(), password);
      } else if (mode === "sign-up") {
        const result = await signUpWithEmail(email.trim(), password, name.trim() || undefined);
        if (result.requiresEmailConfirmation) {
          setConfirmationPending(true);
          setNotice("Check your inbox for a confirmation link. You can sign in here after confirming your email.");
        }
      } else if (mode === "recover") {
        await requestPasswordReset(email.trim());
        setNotice("If that address is registered, a password reset link is on its way.");
      } else {
        if (password.length < 8 || password !== confirmation) {
          throw new Error("Use at least 8 characters and make both passwords match.");
        }
        await updatePassword(password);
        setNotice("Password updated.");
        router.replace(returnTo);
      }
    } catch (cause) {
      setError(errorMessage(cause, "That action could not be completed. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  };

  const resendConfirmation = async () => {
    setBusy(true);
    setError("");
    try {
      await resendSignupConfirmation(email.trim());
      setNotice("A new confirmation link was sent if this address can receive one.");
    } catch (cause) {
      setError(errorMessage(cause, "The confirmation link could not be sent. Try again shortly."));
    } finally {
      setBusy(false);
    }
  };

  const continueWithGoogle = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const signedIn = await signInWithGoogle();
      if (!signedIn) setNotice("Google sign-in was cancelled. You can continue with email instead.");
    } catch (cause) {
      setError(errorMessage(cause, "Google sign-in could not start. Try email sign-in instead."));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "sign-in" ? (businessApp ? "Welcome to your front desk" : "Welcome back") : mode === "sign-up" ? "Create your account" : mode === "recover" ? "Reset your password" : "Choose a new password";
  const subtitle = mode === "sign-in"
    ? "Sign in to keep your queue request moving."
    : mode === "sign-up"
      ? "Create an account to manage your Spotly workspace."
      : mode === "recover"
        ? "We’ll send a reset link if the address can receive one."
        : "Your recovery link is limited to this password update.";

  return (
    <PageFrame showNav={false}>
      <View style={styles.authIntro}>
        <View style={styles.authAccentBar} />
        <Eyebrow inverse>{businessApp ? "SPOTLY BUSINESS ACCOUNT" : "YOUR SPOTLY ACCOUNT"}</Eyebrow>
        <Text style={styles.authHeading}>{title}</Text>
        <Text style={styles.authSubtitle}>{subtitle}</Text>
      </View>
      <Card style={styles.authCard}>
        <View style={styles.authCardHeading}>
          <Text style={styles.cardHeadingText}>{mode === "sign-in" ? "SIGN IN" : mode === "sign-up" ? "JOIN SPOTLY" : "ACCOUNT RECOVERY"}</Text>
          <View style={styles.cardHeadingPill}><Image source={businessApp ? require("../../../assets/spotly-business-icon.png") : require("../../../assets/spotly-app-icon.png")} style={{ width: 30, height: 30 }} /></View>
        </View>
        {mode === "sign-in" || mode === "sign-up" ? (
          <>
            <Button label="Continue with Google" tone="secondary" onPress={() => void continueWithGoogle()} loading={busy} />
            <View style={styles.divider}><View style={styles.dividerLine} /><Text style={styles.dividerText}>OR CONTINUE WITH EMAIL</Text><View style={styles.dividerLine} /></View>
          </>
        ) : null}
        {mode === "sign-up" ? (
          <Field label="Name (optional)" value={name} onChangeText={setName} autoComplete="name" textContentType="name" returnKeyType="next" />
        ) : null}
        {mode !== "update-password" ? (
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType={mode === "recover" ? "done" : "next"}
          />
        ) : null}
        {mode === "sign-in" || mode === "sign-up" ? (
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            textContentType={mode === "sign-up" ? "newPassword" : "password"}
            hint={mode === "sign-up" ? "Use at least 8 characters." : undefined}
            returnKeyType="done"
          />
        ) : null}
        {mode === "update-password" ? (
          <>
            <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" hint="Use at least 8 characters." />
            <Field label="Confirm new password" value={confirmation} onChangeText={setConfirmation} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="done" />
          </>
        ) : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        {notice ? <Notice tone="success">{notice}</Notice> : null}
        {mode === "sign-up" && confirmationPending ? (
          <Pressable onPress={() => void resendConfirmation()} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>{busy ? "Sending…" : "Resend confirmation link"}</Text>
          </Pressable>
        ) : null}
        {mode === "sign-in" ? (
          <Pressable onPress={() => router.push({ pathname: "/recover", params: { returnTo, email } })} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>Forgot password?</Text>
          </Pressable>
        ) : null}
        <Button
          label={mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : mode === "recover" ? "Send reset link" : "Update password"}
          onPress={() => void submit()}
          loading={busy}
        />
        {mode === "sign-in" ? (
          <Pressable onPress={() => router.push({ pathname: "/sign-up", params: { returnTo } })} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>New to Spotly? Create an account</Text>
          </Pressable>
        ) : mode === "sign-up" || mode === "recover" || mode === "update-password" ? (
          <Pressable onPress={() => router.replace({ pathname: "/sign-in", params: { returnTo, email } })} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>Back to sign in</Text>
          </Pressable>
        ) : null}
        <View style={styles.privacyBox}><Text style={styles.privacyCopy}>YOUR TICKET IS PRIVATE</Text><Text style={styles.privacyDetail}>Spotly keeps your queue pass linked to your account, so you can return to the same visit.</Text></View>
      </Card>
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  authIntro: { gap: 7, padding: 20, borderRadius: 16, backgroundColor: businessApp ? "#18292C" : palette.night },
  authAccentBar: { width: 34, height: 3, borderRadius: 4, backgroundColor: palette.coral, marginBottom: 13 },
  authHeading: { fontFamily: "DM Sans",  color: palette.pearl, fontSize: 34, lineHeight: 41, letterSpacing: -1, fontWeight: "600", marginTop: 2 },
  authSubtitle: { fontFamily: "Manrope",  color: palette.faded, fontSize: 13.5, lineHeight: 21, maxWidth: 340 },
  authCard: { gap: 17, padding: 21, borderRadius: 20, backgroundColor: colors.surface, borderColor: colors.border },
  authCardHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 15 },
  cardHeadingText: { fontFamily: "DM Sans",  color: colors.brandStrong, fontSize: 10, letterSpacing: 1.3, fontWeight: "600" },
  cardHeadingPill: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.brandSoft },
  cardHeadingMark: { fontFamily: "DM Sans",  color: colors.brandStrong, fontSize: 15, fontWeight: "600" },
  divider: { flexDirection: "row", alignItems: "center", gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 10, fontWeight: "700", letterSpacing: .7 },
  link: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 13, fontWeight: "700", lineHeight: 19 },
  privacyBox: { borderTopWidth: 1, borderTopColor: colors.border, gap: 6, paddingTop: 15 },
  privacyCopy: { fontFamily: "Manrope",  color: colors.brandStrong, fontSize: 10, letterSpacing: 1, fontWeight: "700" },
  privacyDetail: { fontFamily: "Manrope",  color: colors.secondary, fontSize: 11.5, lineHeight: 18 },
});
