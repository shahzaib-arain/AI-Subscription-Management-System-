import { useState, useEffect, useCallback } from "react";
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert as RNAlert,
  Switch,
  Platform,
  Image,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import Animated, { FadeInUp, FadeInDown, FadeOutUp } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import * as LocalAuthentication from "expo-local-authentication";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Shield,
  CreditCard,
  HelpCircle,
  LogOut,
  ChevronRight,
  Settings,
  BellRing,
  BellOff,
  Fingerprint,
  Phone,
  AtSign,
  User,
  Camera,
} from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { useSubscriptions } from "../../context/SubscriptionsContext";
import { userApi, cardsApi, UserSettingsData, UserProfileData, BankCardData } from "../../services/api";
import { computeSpendSummary } from "../../utils/subscription";
import { formatPkr } from "../../utils/currency";
import { useAutoDismiss } from "../../hooks/use-auto-dismiss";
import MerchantLogo from "../../components/ui/MerchantLogo";

const menuItems = [
  { icon: User, label: "Personal Details", color: "#14ed9e", route: "/profile/personal-details" },
  { icon: Shield, label: "Security & Privacy", color: "#14ed9e", route: null },
  { icon: CreditCard, label: "Payment Methods", color: "#a96df5", route: "/cards" },
  { icon: Settings, label: "AI Detection Settings", color: "#14ed9e", route: null },
  { icon: HelpCircle, label: "Help & Support", color: "#7e828d", route: null },
];

function formatDisplayPhone(phone?: string | null): string {
  if (!phone) return "—";
  const d = phone.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("03")) {
    return `${d.slice(0, 4)}-${d.slice(4)}`;
  }
  return phone;
}

function formatDisplayDob(dob?: string | null): string {
  if (!dob) return "Not provided";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    const [y, m, d] = dob.split("-");
    return `${d}-${m}-${y}`;
  }
  return dob;
}

function maskCnic(cnic?: string | null): string {
  if (!cnic) return "Not provided";
  if (cnic.length >= 15) {
    return `${cnic.slice(0, 5)}-•••••••-${cnic.slice(-1)}`;
  }
  return cnic;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, token, logout } = useAuth();
  const { subscriptions } = useSubscriptions();
  const { activeCount, totalMonthly, savedThisMonth } = computeSpendSummary(subscriptions);

  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [settings, setSettings] = useState<UserSettingsData | null>(null);
  const [savedCards, setSavedCards] = useState<BankCardData[]>([]);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [budgetInput, setBudgetInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);
  useAutoDismiss(saveError, () => setSaveError(null));
  useAutoDismiss(saveSuccess, () => setSaveSuccess(null));

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      cardsApi.getCards(token).then((res) => setSavedCards(res.data)).catch(() => {});
      userApi.getProfile(token).then((res) => setProfile(res.data)).catch(() => {});
      if (Platform.OS !== "web") {
        Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
          AsyncStorage.getItem("np_bio_enabled"),
          AsyncStorage.getItem("np_bio_creds"),
        ])
          .then(([hw, enrolled, flag, creds]) => {
            setBioAvailable(Boolean(hw && enrolled));
            setBioEnabled(flag === "true" || (flag !== "false" && Boolean(creds)));
          })
          .catch(() => {});
      }
    }, [token])
  );

  useEffect(() => {
    if (!token) return;
    setSettingsLoading(true);
    Promise.all([userApi.getSettings(token), userApi.getProfile(token)])
      .then(([settingsRes, profileRes]) => {
        setSettings(settingsRes.data);
        setBudgetInput(settingsRes.data.budgetCap !== null ? String(settingsRes.data.budgetCap) : "");
        setProfile(profileRes.data);
      })
      .catch(() => {})
      .finally(() => setSettingsLoading(false));
  }, [token]);

  const handleToggleBiometric = async (nextVal: boolean) => {
    setSaveError(null);
    setSaveSuccess(null);
    if (nextVal) {
      if (!bioAvailable) {
        setSaveError("No fingerprint or screen lock is enrolled on this device.");
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: "Verify Fingerprint / Screen Lock to enable",
        cancelLabel: "Cancel",
        disableDeviceFallback: false,
      });
      if (!res.success) return;
      await AsyncStorage.setItem("np_bio_enabled", "true");
      setBioEnabled(true);
      const creds = await AsyncStorage.getItem("np_bio_creds");
      setSaveSuccess(
        creds
          ? "Fingerprint / Screen Lock login enabled."
          : "Enabled! Sign in once with your password to save biometric access on this device."
      );
    } else {
      await AsyncStorage.setItem("np_bio_enabled", "false");
      setBioEnabled(false);
      setSaveSuccess("Fingerprint / Screen Lock login disabled.");
    }
  };

  const handleSaveCap = async () => {
    if (!token) return;
    setSaveError(null);
    setSaveSuccess(null);
    const trimmed = budgetInput.trim();
    const parsed = trimmed === "" ? null : Number(trimmed);
    if (parsed !== null && (Number.isNaN(parsed) || parsed <= 0)) {
      setSaveError("Enter a positive amount, or leave blank to clear your cap.");
      return;
    }

    setSaving(true);
    try {
      const res = await userApi.updateBudgetCap(token, parsed);
      setSettings(res.data);
      setSaveSuccess(parsed === null ? "Budget cap cleared." : `Monthly cap set to ${formatPkr(parsed)}.`);
    } catch (err: any) {
      setSaveError(err?.message || "Couldn't save your budget cap. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/auth/login");
  };

  const handleUploadAvatar = () => {
    if (!token) return;
    const launch = async (useCamera: boolean) => {
      try {
        if (useCamera) {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            setSaveError("Camera permission is required.");
            return;
          }
          const res = await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            cameraType: ImagePicker.CameraType.front,
            quality: 0.4,
            base64: true,
          });
          if (!res.canceled && res.assets[0]) {
            const uri = res.assets[0].base64
              ? `data:image/jpeg;base64,${res.assets[0].base64}`
              : res.assets[0].uri;
            const updated = await userApi.updateProfile(token, { selfieImage: uri });
            setProfile(updated.data);
            setSaveSuccess("Profile picture updated.");
          }
        } else {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            setSaveError("Gallery permission is required.");
            return;
          }
          const res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.4,
            base64: true,
          });
          if (!res.canceled && res.assets[0]) {
            const uri = res.assets[0].base64
              ? `data:image/jpeg;base64,${res.assets[0].base64}`
              : res.assets[0].uri;
            const updated = await userApi.updateProfile(token, { selfieImage: uri });
            setProfile(updated.data);
            setSaveSuccess("Profile picture updated.");
          }
        }
      } catch (err: any) {
        setSaveError(err?.message || "Could not update profile picture.");
      }
    };

    RNAlert.alert("Update Profile Picture", "Choose how to upload your photo:", [
      { text: "Take Photo", onPress: () => launch(true) },
      { text: "Choose from Gallery", onPress: () => launch(false) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const displayName = profile?.fullName || user?.fullName || "NeuroPay User";
  const displayPhone = formatDisplayPhone(profile?.phoneNumber || user?.phoneNumber);
  const displayHandle = profile?.neuroPayId || user?.neuroPayId;
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const vcLast4 = (profile?.virtualCardNumber || user?.virtualCardNumber || "").replace(/\D/g, "").slice(-4);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(20, 237, 158, 0.14)", "rgba(13, 14, 18, 0)"]}
        style={styles.ambientGlow}
        pointerEvents="none"
      />
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Avatar & Identity */}
        <Animated.View entering={FadeInUp.duration(400)} style={styles.avatarContainer}>
          <TouchableOpacity style={styles.avatarRing} onPress={handleUploadAvatar} activeOpacity={0.85}>
            {profile?.selfieImage ? (
              <Image source={{ uri: profile.selfieImage }} style={styles.avatarPhoto} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials || "NP"}</Text>
              </View>
            )}
            <View style={styles.avatarCameraBadge}>
              <Camera size={13} color="#0d0e12" />
            </View>
          </TouchableOpacity>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.phoneSub}>{displayPhone}</Text>
          {displayHandle && (
            <View style={styles.handlePill}>
              <AtSign size={13} color="#14ed9e" />
              <Text style={styles.handlePillText}>{displayHandle}</Text>
            </View>
          )}
        </Animated.View>

        {/* Spend Summary */}
        <Animated.View entering={FadeInUp.duration(400).delay(80)} style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>ACTIVE</Text>
            <Text style={styles.statValue}>{activeCount}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>MONTHLY SPEND</Text>
            <Text style={[styles.statValue, { color: "#14ed9e" }]}>{formatPkr(totalMonthly)}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>SAVED</Text>
            <Text style={[styles.statValue, { color: "#a96df5" }]}>{formatPkr(savedThisMonth)}</Text>
          </View>
        </Animated.View>

        {/* Budget Cap */}
        <Animated.View entering={FadeInUp.duration(400).delay(150)} style={styles.card}>
          <Text style={styles.cardTitle}>Monthly Budget Cap</Text>
          <Text style={styles.cardSubtitle}>
            Get alerted the moment your active subscriptions cross this monthly limit.
          </Text>

          {saveError && (
            <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{saveError}</Text>
            </Animated.View>
          )}
          {saveSuccess && (
            <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.successBanner}>
              <Text style={styles.successBannerText}>{saveSuccess}</Text>
            </Animated.View>
          )}

          {settingsLoading ? (
            <ActivityIndicator color="#14ed9e" style={{ marginVertical: 12 }} />
          ) : (
            <View style={styles.budgetRow}>
              <View style={styles.budgetInputWrapper}>
                <Text style={[styles.currencySymbol, { fontSize: 13 }]}>Rs.</Text>
                <TextInput
                  value={budgetInput}
                  onChangeText={setBudgetInput}
                  placeholder="No cap set"
                  placeholderTextColor="#4a4d58"
                  keyboardType="numeric"
                  style={styles.budgetInput}
                  selectionColor="#14ed9e"
                />
              </View>
              <TouchableOpacity
                style={[styles.saveButton, saving && { opacity: 0.6 }]}
                onPress={handleSaveCap}
                disabled={saving}
              >
                {saving ? <ActivityIndicator size="small" color="#0d0e12" /> : <Text style={styles.saveButtonText}>Save</Text>}
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>

        {/* Push Notifications */}
        <Animated.View entering={FadeInUp.duration(400).delay(190)} style={styles.card}>
          <View style={styles.pushRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
              <View style={[styles.detailIconBox, !settings?.pushNotificationsEnabled && { backgroundColor: "rgba(126, 130, 141, 0.12)" }]}>
                {settings?.pushNotificationsEnabled ? (
                  <BellRing size={18} color="#14ed9e" />
                ) : (
                  <BellOff size={18} color="#7e828d" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Push Notifications</Text>
                <Text style={styles.cardSubtitle}>
                  {settings?.pushNotificationsEnabled
                    ? "Enabled on this device."
                    : "Local alerts active in app; enable device permissions for background push."}
                </Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Fingerprint / Screen Lock Login */}
        <Animated.View entering={FadeInUp.duration(400).delay(210)} style={styles.card}>
          <View style={[styles.pushRow, { justifyContent: "space-between" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, paddingRight: 10 }}>
              <View
                style={[
                  styles.detailIconBox,
                  !bioEnabled && { backgroundColor: "rgba(126, 130, 141, 0.12)" },
                ]}
              >
                <Fingerprint size={18} color={bioEnabled ? "#14ed9e" : "#7e828d"} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Fingerprint / Screen Lock Login</Text>
                <Text style={styles.cardSubtitle}>
                  {bioAvailable
                    ? bioEnabled
                      ? "Enabled — sign in & approve transactions using your device lock."
                      : "Turn on to log in quickly using Fingerprint or Screen Lock."
                    : "Enroll a fingerprint or screen lock in your phone Settings first."}
                </Text>
              </View>
            </View>
            <Switch
              value={bioEnabled}
              onValueChange={handleToggleBiometric}
              trackColor={{ false: "#2a2c38", true: "rgba(20, 237, 158, 0.45)" }}
              thumbColor={bioEnabled ? "#14ed9e" : "#7e828d"}
            />
          </View>
        </Animated.View>

        {/* Saved Cards & Funding Sources */}
        <Animated.View entering={FadeInUp.duration(400).delay(230)} style={styles.card}>
          <View style={styles.savedHeader}>
            <Text style={styles.cardTitle}>Saved Cards &amp; Wallets</Text>
            <TouchableOpacity onPress={() => router.push("/cards" as any)}>
              <Text style={styles.manageLink}>Manage</Text>
            </TouchableOpacity>
          </View>
          {savedCards.length === 0 ? (
            <Text style={styles.cardSubtitle}>No saved funding cards yet.</Text>
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              {savedCards.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={styles.savedRow}
                  onPress={() => router.push("/cards" as any)}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <MerchantLogo logoUrl={c.logoUrl} logoEmoji="💳" size={26} />
                    <View>
                      <Text style={styles.savedBrand}>{c.brand}</Text>
                      <Text style={styles.savedMeta}>
                        •••• {c.last4} · {c.expiryMonth === "00" ? "WALLET" : `${c.expiryMonth}/${c.expiryYear}`}
                      </Text>
                    </View>
                  </View>
                  {c.defaultCard && (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </Animated.View>

        {/* Menu */}
        <Animated.View entering={FadeInUp.duration(400).delay(250)} style={styles.menuCard}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.label}
              style={[styles.menuItem, index !== menuItems.length - 1 && styles.borderBottom]}
              onPress={() =>
                item.route
                  ? router.push(item.route as any)
                  : RNAlert.alert(item.label, "Coming soon.")
              }
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconBox, { backgroundColor: `${item.color}1A` }]}>
                  <item.icon size={18} color={item.color} />
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
              </View>
              <ChevronRight size={18} color="#7e828d" />
            </TouchableOpacity>
          ))}
        </Animated.View>

        {/* Logout */}
        <Animated.View entering={FadeInUp.duration(400).delay(280)}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <LogOut size={18} color="#f52222" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0e12" },
  ambientGlow: { position: "absolute", top: 0, left: 0, right: 0, height: 260 },
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 110 },
  avatarContainer: { alignItems: "center", marginBottom: 22 },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    padding: 3,
    borderWidth: 2,
    borderColor: "#14ed9e",
    marginBottom: 12,
    shadowColor: "#14ed9e",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  avatar: {
    flex: 1,
    borderRadius: 42,
    backgroundColor: "#14ed9e",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarPhoto: { width: "100%", height: "100%", borderRadius: 42 },
  avatarCameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#14ed9e",
    borderWidth: 2,
    borderColor: "#0d0e12",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#0d0e12", fontSize: 28, fontFamily: "Manrope_800ExtraBold" },
  name: { color: "#fcfcfc", fontSize: 22, fontFamily: "Manrope_800ExtraBold" },
  phoneSub: { color: "#8a8f9e", fontSize: 13.5, marginTop: 3, fontFamily: "Manrope_500Medium" },
  handlePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.3)",
  },
  handlePillText: { color: "#14ed9e", fontSize: 12.5, fontFamily: "Manrope_700Bold" },

  statsCard: {
    backgroundColor: "#151722",
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  statItem: { flex: 1, alignItems: "center" },
  statLabel: { color: "#7e828d", fontSize: 10, fontFamily: "Manrope_700Bold", marginBottom: 4, letterSpacing: 0.6 },
  statValue: { color: "#fcfcfc", fontSize: 16, fontFamily: "Manrope_800ExtraBold" },
  statDivider: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.08)" },

  card: {
    backgroundColor: "#151722",
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  sectionHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  kycPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.3)",
  },
  kycPillText: { color: "#14ed9e", fontSize: 10, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.6 },
  detailList: { gap: 12 },
  detailRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  detailIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  detailLabel: { color: "#7e828d", fontSize: 11, fontFamily: "Manrope_600SemiBold" },
  detailValue: { color: "#fcfcfc", fontSize: 13.5, fontFamily: "Manrope_600SemiBold", marginTop: 1 },
  docBadgesRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 5 },
  docStatusChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  docStatusChipActive: {
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    borderColor: "rgba(20, 237, 158, 0.35)",
  },
  docStatusText: { color: "#7e828d", fontSize: 10.5, fontFamily: "Manrope_700Bold" },

  cardTitle: { color: "#fcfcfc", fontSize: 15, fontFamily: "Manrope_700Bold" },
  cardSubtitle: { color: "#7e828d", fontSize: 12.5, lineHeight: 18, marginTop: 4, fontFamily: "Manrope_400Regular" },
  budgetRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  budgetInputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0d0e12",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 14,
    height: 46,
  },
  currencySymbol: { color: "#7e828d", fontFamily: "Manrope_700Bold", marginRight: 6 },
  budgetInput: { flex: 1, color: "#fcfcfc", fontSize: 16, fontFamily: "Manrope_700Bold" },
  saveButton: {
    backgroundColor: "#14ed9e",
    borderRadius: 12,
    paddingHorizontal: 20,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: { color: "#0d0e12", fontSize: 14, fontFamily: "Manrope_800ExtraBold" },
  pushRow: { flexDirection: "row", alignItems: "center" },

  errorBanner: {
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "#14ed9e",
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  errorBannerText: { color: "#14ed9e", fontSize: 12.5, fontFamily: "Manrope_500Medium" },
  successBanner: {
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    borderWidth: 1,
    borderColor: "#14ed9e",
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  successBannerText: { color: "#14ed9e", fontSize: 12.5, fontFamily: "Manrope_500Medium" },

  menuCard: {
    backgroundColor: "#151722",
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  menuItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  menuLeft: { flexDirection: "row", alignItems: "center", gap: 14 },
  menuIconBox: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  menuLabel: { color: "#fcfcfc", fontSize: 15, fontFamily: "Manrope_600SemiBold" },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
    backgroundColor: "rgba(245, 34, 34, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 34, 34, 0.25)",
  },
  logoutText: { color: "#f52222", fontSize: 15, fontFamily: "Manrope_700Bold" },
  savedHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  manageLink: { color: "#14ed9e", fontSize: 13, fontFamily: "Manrope_700Bold" },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#0d0e12",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  savedBrand: { color: "#fcfcfc", fontSize: 13.5, fontFamily: "Manrope_700Bold" },
  savedMeta: { color: "#7e828d", fontSize: 11.5, fontFamily: "Manrope_400Regular", marginTop: 2 },
  defaultBadge: {
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  defaultBadgeText: { color: "#14ed9e", fontSize: 9.5, fontFamily: "Manrope_800ExtraBold" },
});
