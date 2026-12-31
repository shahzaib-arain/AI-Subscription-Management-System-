import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { Fingerprint, KeyRound, Eye, EyeOff, X, ShieldCheck } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { userApi } from "../../services/api";

interface TransactionAuthModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onAuthorized: () => void;
}

export default function TransactionAuthModal({
  visible,
  title = "Authorize Transaction",
  subtitle = "Verify using your 4-digit MPIN or device Fingerprint / Screen Lock.",
  onClose,
  onAuthorized,
}: TransactionAuthModalProps) {
  const { token } = useAuth();
  const [mpin, setMpin] = useState("");
  const [showMpin, setShowMpin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  useEffect(() => {
    if (!visible) {
      setMpin("");
      setError(null);
      setLoading(false);
      return;
    }
    if (Platform.OS !== "web") {
      LocalAuthentication.hasHardwareAsync()
        .then(async (hasHw) => {
          if (!hasHw) return setBiometricAvailable(false);
          const enrolled = await LocalAuthentication.isEnrolledAsync();
          setBiometricAvailable(enrolled);
        })
        .catch(() => setBiometricAvailable(false));
    }
  }, [visible]);

  const handleBiometric = async () => {
    setError(null);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: title,
        cancelLabel: "Use MPIN",
        disableDeviceFallback: false,
      });
      if (result.success) {
        onAuthorized();
      } else {
        setError("Biometric authentication cancelled. Enter your MPIN.");
      }
    } catch {
      setError("Biometric authentication unavailable. Enter your MPIN.");
    }
  };

  const handleVerifyMpin = async () => {
    setError(null);
    if (!/^\d{4}$/.test(mpin)) {
      setError("Enter your 4-digit MPIN.");
      return;
    }
    if (!token) return;
    setLoading(true);
    try {
      const res = await userApi.verifyMpin(token, mpin);
      if (res.success && res.data?.verified) {
        onAuthorized();
      } else {
        setError(res.message || "Incorrect MPIN.");
      }
    } catch (err: any) {
      setError(err?.message || "Incorrect MPIN.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ShieldCheck size={20} color="#14ed9e" />
              <Text style={styles.title}>{title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <X size={20} color="#7e828d" />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>{subtitle}</Text>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.inputWrapper}>
            <KeyRound size={18} color="#14ed9e" />
            <TextInput
              value={mpin}
              onChangeText={(t) => setMpin(t.replace(/\D/g, "").slice(0, 4))}
              placeholder="Enter 4-digit MPIN"
              placeholderTextColor="#5a5e6b"
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry={!showMpin}
              style={styles.input}
              selectionColor="#14ed9e"
            />
            <TouchableOpacity onPress={() => setShowMpin((p) => !p)} hitSlop={8}>
              {showMpin ? <EyeOff size={18} color="#7e828d" /> : <Eye size={18} color="#7e828d" />}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleVerifyMpin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#0d0e12" />
            ) : (
              <Text style={styles.primaryBtnText}>Verify MPIN &amp; Pay</Text>
            )}
          </TouchableOpacity>

          {biometricAvailable && (
            <TouchableOpacity style={styles.bioBtn} onPress={handleBiometric}>
              <Fingerprint size={20} color="#14ed9e" />
              <Text style={styles.bioBtnText}>Use Fingerprint / Screen Lock</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  sheet: {
    backgroundColor: "#15161d",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 14,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#fcfcfc", fontSize: 16.5, fontFamily: "Manrope_800ExtraBold" },
  subtitle: { color: "#8e93a2", fontSize: 13, lineHeight: 19, fontFamily: "Manrope_400Regular" },
  errorBox: {
    backgroundColor: "rgba(245, 34, 34, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(245, 34, 34, 0.4)",
    borderRadius: 10,
    padding: 10,
  },
  errorText: { color: "#ff4e83", fontSize: 12.5, fontFamily: "Manrope_600SemiBold", textAlign: "center" },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#0d0e12",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 14,
    height: 52,
  },
  input: { flex: 1, color: "#fcfcfc", fontSize: 16, letterSpacing: 4, fontFamily: "Manrope_700Bold" },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#14ed9e",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: "#0d0e12", fontSize: 14.5, fontFamily: "Manrope_800ExtraBold" },
  bioBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.35)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  bioBtnText: { color: "#14ed9e", fontSize: 13.5, fontFamily: "Manrope_700Bold" },
});
