import { useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, ArrowRight, Phone, ShieldCheck, Lock, Eye, EyeOff } from "lucide-react-native";
import { authApi } from "../../services/api";
import { MIN_PASSWORD_LENGTH, isValidPhone, sanitizePakistaniPhone } from "../../utils/validation";
import KeyboardAvoidingWrapper from "../../components/KeyboardAvoidingWrapper";
import PasswordStrengthMeter from "../../components/ui/PasswordStrengthMeter";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [activeOtpIdx, setActiveOtpIdx] = useState(0);
  const otpRefs = useRef<any[]>([]);
  const otp = otpDigits.join("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const cleanPhone = phoneNumber.replace(/\D/g, "");

  const handleSendOtp = async () => {
    setNotice(null);
    if (!isValidPhone(phoneNumber)) {
      setNotice("Enter an 11-digit Pakistani mobile number starting with 03.");
      return;
    }
    setLoading(true);
    try {
      await authApi.sendForgotPasswordOtp(cleanPhone);
      setOtpDigits(["", "", "", "", "", ""]);
      setActiveOtpIdx(0);
      setStep(2);
      setTimeout(() => otpRefs.current[0]?.focus(), 200);
    } catch (err: any) {
      setNotice(err?.message || "Could not send OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setNotice(null);
    if (otp.length < 6) {
      setNotice("Enter the 6-digit OTP.");
      return;
    }
    setLoading(true);
    try {
      await authApi.verifyOtp(cleanPhone, otp);
      setStep(3);
    } catch (err: any) {
      setNotice(err?.message || "Invalid OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setNotice(null);
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setNotice(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setNotice("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPasswordByOtp(cleanPhone, otp, newPassword);
      setNotice("Password reset successful! Redirecting to Sign In...");
      setTimeout(() => router.replace("/auth/login"), 1000);
    } catch (err: any) {
      setNotice(err?.message || "Could not reset password.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpCellChange = (idx: number, text: string) => {
    const clean = text.replace(/\D/g, "");
    if (clean.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 && idx + i < 6; i++) {
        if (clean[i] !== undefined) next[idx + i] = clean[i];
      }
      setOtpDigits(next);
      const targetIdx = Math.min(5, idx + clean.length);
      setActiveOtpIdx(targetIdx);
      otpRefs.current[targetIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      setActiveOtpIdx(idx + 1);
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (idx: number, key: string) => {
    if (key === "Backspace" && !otpDigits[idx] && idx > 0) {
      const next = [...otpDigits];
      next[idx - 1] = "";
      setOtpDigits(next);
      setActiveOtpIdx(idx - 1);
      otpRefs.current[idx - 1]?.focus();
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(20, 237, 158, 0.14)", "rgba(13, 14, 18, 0)"]}
        style={styles.ambientGlow}
        pointerEvents="none"
      />
      <KeyboardAvoidingWrapper contentContainerStyle={styles.scrollContent}>
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3) : router.back())}
          >
            <ArrowLeft size={18} color="#fcfcfc" />
          </TouchableOpacity>
          <View style={styles.stepPill}>
            <Text style={styles.stepPillText}>STEP {step} OF 3</Text>
          </View>
        </View>

        <Text style={styles.title}>
          {step === 1 ? "Forgot Password" : step === 2 ? "Enter OTP" : "Set New Password"}
        </Text>
        <Text style={styles.subtitle}>
          {step === 1
            ? "Enter your registered mobile number to receive a verification OTP."
            : step === 2
              ? "Tap any oval cell below to enter the 6-digit OTP."
              : "Create a strong new password for your NeuroPay wallet."}
        </Text>

        {notice && (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        )}

        <View style={styles.card}>
          {step === 1 && (
            <View style={{ gap: 14 }}>
              <View style={styles.inputWrapper}>
                <Phone size={18} color="#14ed9e" style={{ marginRight: 10 }} />
                <TextInput
                  placeholder="0312-3456789"
                  placeholderTextColor="#555966"
                  value={phoneNumber}
                  onChangeText={(t) => setPhoneNumber(sanitizePakistaniPhone(t))}
                  style={styles.input}
                  keyboardType="number-pad"
                  maxLength={12}
                  selectionColor="#14ed9e"
                />
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSendOtp} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#0d0e12" />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>Send OTP</Text>
                    <ArrowRight size={18} color="#0d0e12" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {step === 2 && (
            <View style={{ gap: 18, alignItems: "center" }}>
              <View style={styles.otpSentPill}>
                <ShieldCheck size={15} color="#14ed9e" />
                <Text style={styles.otpSentText}>OTP sent to {phoneNumber}</Text>
              </View>

              <View style={styles.otpOvalRow}>
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const digit = otpDigits[idx];
                  const isCurrent = activeOtpIdx === idx;
                  return (
                    <TextInput
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      value={digit}
                      onChangeText={(t) => handleOtpCellChange(idx, t)}
                      onKeyPress={({ nativeEvent }) => handleOtpKeyPress(idx, nativeEvent.key)}
                      onFocus={() => setActiveOtpIdx(idx)}
                      keyboardType="number-pad"
                      maxLength={6}
                      selectTextOnFocus
                      selectionColor="#14ed9e"
                      style={[
                        styles.otpOvalBox,
                        digit ? styles.otpOvalFilled : null,
                        isCurrent ? styles.otpOvalActive : null,
                      ]}
                    />
                  );
                })}
              </View>

              {otp.length === 6 && (
                <TouchableOpacity style={[styles.primaryBtn, { width: "100%" }]} onPress={handleVerifyOtp} disabled={loading}>
                  {loading ? (
                    <ActivityIndicator color="#0d0e12" />
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>Continue</Text>
                      <ArrowRight size={18} color="#0d0e12" />
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}

          {step === 3 && (
            <View style={{ gap: 14 }}>
              <View>
                <View style={styles.inputWrapper}>
                  <Lock size={18} color="#14ed9e" style={{ marginRight: 10 }} />
                  <TextInput
                    placeholder="New password"
                    placeholderTextColor="#555966"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    style={styles.input}
                    secureTextEntry={!showNew}
                    selectionColor="#14ed9e"
                  />
                  <TouchableOpacity onPress={() => setShowNew((p) => !p)}>
                    {showNew ? <EyeOff size={18} color="#7e828d" /> : <Eye size={18} color="#7e828d" />}
                  </TouchableOpacity>
                </View>
                <PasswordStrengthMeter password={newPassword} />
              </View>

              <View style={styles.inputWrapper}>
                <Lock size={18} color="#14ed9e" style={{ marginRight: 10 }} />
                <TextInput
                  placeholder="Confirm password"
                  placeholderTextColor="#555966"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  style={styles.input}
                  secureTextEntry={!showConfirm}
                  selectionColor="#14ed9e"
                />
                <TouchableOpacity onPress={() => setShowConfirm((p) => !p)}>
                  {showConfirm ? <EyeOff size={18} color="#7e828d" /> : <Eye size={18} color="#7e828d" />}
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.primaryBtn} onPress={handleResetPassword} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#0d0e12" />
                ) : (
                  <Text style={styles.primaryBtnText}>Reset Password</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingWrapper>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0e12" },
  ambientGlow: { position: "absolute", top: 0, left: 0, right: 0, height: 240 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 40 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.3)",
  },
  stepPillText: { color: "#14ed9e", fontSize: 11, fontFamily: "Manrope_800ExtraBold" },
  title: { color: "#fcfcfc", fontSize: 24, fontFamily: "Manrope_800ExtraBold", marginBottom: 6 },
  subtitle: { color: "#8a8f9e", fontSize: 13.5, lineHeight: 20, marginBottom: 20, fontFamily: "Manrope_400Regular" },
  noticeBox: {
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "#14ed9e",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  noticeText: { color: "#14ed9e", fontSize: 13, fontFamily: "Manrope_600SemiBold", textAlign: "center" },
  card: {
    backgroundColor: "#151722",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0d0f16",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 14,
    height: 54,
  },
  input: { flex: 1, color: "#fcfcfc", fontSize: 15, fontFamily: "Manrope_600SemiBold" },
  primaryBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: "#14ed9e",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { color: "#0d0e12", fontSize: 15, fontFamily: "Manrope_800ExtraBold" },
  otpSentPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.25)",
  },
  otpSentText: { color: "#fcfcfc", fontSize: 13, fontFamily: "Manrope_600SemiBold" },
  otpOvalRow: { flexDirection: "row", justifyContent: "center", gap: 8, width: "100%" },
  otpOvalBox: {
    width: 44,
    height: 58,
    borderRadius: 999,
    backgroundColor: "#0d0f16",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.12)",
    color: "#fcfcfc",
    fontSize: 21,
    fontFamily: "Manrope_800ExtraBold",
    textAlign: "center",
    padding: 0,
  },
  otpOvalActive: { borderColor: "#14ed9e" },
  otpOvalFilled: { backgroundColor: "rgba(20, 237, 158, 0.12)", borderColor: "#14ed9e" },
});
