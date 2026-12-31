import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInUp } from "react-native-reanimated";
import { ShieldCheck, CheckCircle2, Clock, ArrowRight } from "lucide-react-native";

const VERIFICATION_SECONDS = 10;

export default function VerifyingAccountPage() {
  const router = useRouter();
  const [secondsLeft, setSecondsLeft] = useState(VERIFICATION_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const progressPct = Math.round(((VERIFICATION_SECONDS - secondsLeft) / VERIFICATION_SECONDS) * 100);
  const done = secondsLeft <= 0;

  const checks = [
    { label: "Mobile Number & OTP Verified", passed: true },
    { label: "CNIC & Live Selfie Submitted", passed: true },
    { label: "NADRA & SBP Compliance Screening", passed: secondsLeft <= 6 },
    { label: "Issuing NeuroPay Virtual Card & Wallet", passed: secondsLeft <= 2 },
  ];

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(20, 237, 158, 0.16)", "rgba(13, 14, 18, 0)"]}
        style={styles.ambientGlow}
        pointerEvents="none"
      />

      <Animated.View entering={FadeInUp.duration(400)} style={styles.content}>
        <View style={styles.iconRing}>
          <ShieldCheck size={38} color="#14ed9e" />
        </View>

        <Text style={styles.badge}>SBP KYC VERIFICATION</Text>
        <Text style={styles.title}>
          {done ? "Your Wallet Is Ready!" : "Verifying Your Account"}
        </Text>
        <Text style={styles.subtitle}>
          {done
            ? "Identity verification is complete. You can now link a funding card or explore NeuroPay."
            : "Under SBP wallet rules, we verify your CNIC, selfie, and details before activating your wallet."}
        </Text>

        {/* Big Clock Countdown Card */}
        <View style={styles.timerCard}>
          <View style={styles.bigClockRing}>
            <Clock size={20} color="#14ed9e" style={{ marginBottom: 4 }} />
            <Text style={styles.bigClockValue}>
              00:{String(secondsLeft).padStart(2, "0")}
            </Text>
            <Text style={styles.bigClockUnit}>
              {done ? "COMPLETE" : "SECONDS LEFT"}
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
        </View>

        {/* Live Verification Checklist */}
        <View style={styles.checklistCard}>
          {checks.map((item) => (
            <View key={item.label} style={styles.checkRow}>
              {item.passed ? (
                <CheckCircle2 size={18} color="#14ed9e" />
              ) : (
                <ActivityIndicator size="small" color="#14ed9e" style={{ width: 18, height: 18 }} />
              )}
              <Text style={[styles.checkText, item.passed && { color: "#fcfcfc" }]}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, !done && styles.primaryBtnDisabled]}
          onPress={() => router.replace("/auth/add-card")}
          disabled={!done}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>
            {done ? "Continue to Wallet Setup" : `Please wait (${secondsLeft}s)...`}
          </Text>
          {done && <ArrowRight size={18} color="#0d0e12" />}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0e12", justifyContent: "center", paddingHorizontal: 22 },
  ambientGlow: { position: "absolute", top: 0, left: 0, right: 0, height: 280 },
  content: { alignItems: "center" },
  iconRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 2,
    borderColor: "#14ed9e",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  badge: { color: "#14ed9e", fontSize: 11, fontFamily: "Manrope_800ExtraBold", letterSpacing: 1.1, marginBottom: 6 },
  title: { color: "#fcfcfc", fontSize: 25, fontFamily: "Manrope_800ExtraBold", textAlign: "center" },
  subtitle: {
    color: "#8a8f9e",
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 22,
    fontFamily: "Manrope_400Regular",
  },
  timerCard: {
    width: "100%",
    backgroundColor: "#151722",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 14,
    gap: 16,
    alignItems: "center",
  },
  bigClockRing: {
    width: 138,
    height: 138,
    borderRadius: 69,
    backgroundColor: "#0d0f16",
    borderWidth: 3,
    borderColor: "#14ed9e",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#14ed9e",
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  bigClockValue: { color: "#fcfcfc", fontSize: 32, fontFamily: "Manrope_800ExtraBold", letterSpacing: 1 },
  bigClockUnit: { color: "#14ed9e", fontSize: 9.5, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.9, marginTop: 2 },
  progressTrack: { width: "100%", height: 6, borderRadius: 999, backgroundColor: "#0d0f16", overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: "#14ed9e", borderRadius: 999 },
  checklistCard: {
    width: "100%",
    backgroundColor: "#151722",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 14,
    marginBottom: 22,
  },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  checkText: { color: "#7e828d", fontSize: 13, fontFamily: "Manrope_600SemiBold", flex: 1 },
  primaryBtn: {
    width: "100%",
    height: 54,
    borderRadius: 14,
    backgroundColor: "#14ed9e",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: "#0d0e12", fontSize: 15, fontFamily: "Manrope_800ExtraBold" },
});
