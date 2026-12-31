import { useEffect, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInUp } from "react-native-reanimated";
import {
  ArrowLeft,
  Phone,
  CreditCard,
  Calendar,
  MapPin,
  Shield,
  KeyRound,
  AtSign,
  Edit3,
  Check,
  ChevronRight,
  BadgeCheck,
} from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { userApi, UserProfileData } from "../../services/api";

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

export default function PersonalDetailsPage() {
  const router = useRouter();
  const { token } = useAuth();
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    userApi
      .getProfile(token)
      .then((res) => {
        setProfile(res.data);
        setFullName(res.data.fullName || "");
        setAddress(res.data.address || "");
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleSave = async () => {
    if (!token || !fullName.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await userApi.updateProfile(token, {
        fullName: fullName.trim(),
        address: address.trim(),
      });
      setProfile(res.data);
      setEditing(false);
      setNotice("Personal details updated.");
    } catch (err: any) {
      setNotice(err?.message || "Could not update details.");
    } finally {
      setSaving(false);
    }
  };

  const displayName = profile?.fullName || "NeuroPay User";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const vcLast4 = (profile?.virtualCardNumber || "").replace(/\D/g, "").slice(-4);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(20, 237, 158, 0.16)", "rgba(13, 14, 18, 0)"]}
        style={styles.ambientGlow}
        pointerEvents="none"
      />
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft size={18} color="#fcfcfc" />
          </TouchableOpacity>
          <Text style={styles.title}>Personal Details</Text>
          <TouchableOpacity
            style={[styles.editBtn, editing && styles.saveBtnActive]}
            onPress={() => (editing ? handleSave() : setEditing(true))}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#0d0e12" />
            ) : editing ? (
              <>
                <Check size={14} color="#0d0e12" />
                <Text style={[styles.editBtnText, { color: "#0d0e12" }]}>Save</Text>
              </>
            ) : (
              <>
                <Edit3 size={14} color="#14ed9e" />
                <Text style={[styles.editBtnText, { color: "#14ed9e" }]}>Edit</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {notice && (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        )}

        {loading ? (
          <ActivityIndicator color="#14ed9e" size="large" style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Hero Identity Card */}
            <Animated.View entering={FadeInUp.duration(350)}>
              <LinearGradient
                colors={["#1a222d", "#141722"]}
                style={styles.heroCard}
              >
                <View style={styles.heroTopRow}>
                  <View style={styles.avatarRing}>
                    {profile?.selfieImage ? (
                      <Image source={{ uri: profile.selfieImage }} style={styles.avatarImg} />
                    ) : (
                      <View style={styles.avatarFallback}>
                        <Text style={styles.avatarInitials}>{initials || "NP"}</Text>
                      </View>
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    {editing ? (
                      <TextInput
                        value={fullName}
                        onChangeText={setFullName}
                        style={styles.heroInput}
                        selectionColor="#14ed9e"
                      />
                    ) : (
                      <Text style={styles.heroName}>{displayName}</Text>
                    )}

                    <View style={styles.handleRow}>
                      <AtSign size={13} color="#14ed9e" />
                      <Text style={styles.heroHandle}>
                        {profile?.neuroPayId || "not-assigned@neuropay"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.verifiedPill}>
                    <BadgeCheck size={13} color="#14ed9e" />
                    <Text style={styles.verifiedText}>KYC</Text>
                  </View>
                </View>
              </LinearGradient>
            </Animated.View>

            {/* 2-Column Info Grid */}
            <Animated.View entering={FadeInUp.duration(350).delay(80)} style={styles.gridRow}>
              <View style={styles.gridCard}>
                <View style={styles.gridIconBox}>
                  <Phone size={16} color="#14ed9e" />
                </View>
                <Text style={styles.gridLabel}>MOBILE NUMBER</Text>
                <Text style={styles.gridValue}>{formatDisplayPhone(profile?.phoneNumber)}</Text>
              </View>

              <View style={styles.gridCard}>
                <View style={styles.gridIconBox}>
                  <Calendar size={16} color="#14ed9e" />
                </View>
                <Text style={styles.gridLabel}>DATE OF BIRTH</Text>
                <Text style={styles.gridValue}>{formatDisplayDob(profile?.dateOfBirth)}</Text>
              </View>
            </Animated.View>

            <Animated.View entering={FadeInUp.duration(350).delay(120)} style={styles.gridRow}>
              <View style={styles.gridCard}>
                <View style={styles.gridIconBox}>
                  <CreditCard size={16} color="#14ed9e" />
                </View>
                <Text style={styles.gridLabel}>CNIC NUMBER</Text>
                <Text style={styles.gridValue} numberOfLines={1}>
                  {maskCnic(profile?.cnicNumber)}
                </Text>
              </View>

              <View style={styles.gridCard}>
                <View style={styles.gridIconBox}>
                  <Shield size={16} color="#14ed9e" />
                </View>
                <Text style={styles.gridLabel}>VIRTUAL CARD</Text>
                <Text style={styles.gridValue}>•••• {vcLast4 || "••••"}</Text>
              </View>
            </Animated.View>

            {/* Full-Width Residential Address Card */}
            <Animated.View entering={FadeInUp.duration(350).delay(160)} style={styles.addressCard}>
              <View style={styles.addressHeader}>
                <View style={styles.gridIconBox}>
                  <MapPin size={16} color="#14ed9e" />
                </View>
                <Text style={styles.gridLabel}>RESIDENTIAL ADDRESS</Text>
              </View>
              {editing ? (
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  style={styles.addressInput}
                  placeholder="Enter residential address"
                  placeholderTextColor="#555966"
                  multiline
                  selectionColor="#14ed9e"
                />
              ) : (
                <Text style={styles.addressValue}>{profile?.address || "Not provided"}</Text>
              )}
            </Animated.View>

            {/* Change Your MPIN Action Card */}
            <Animated.View entering={FadeInUp.duration(350).delay(200)}>
              <TouchableOpacity
                onPress={() => router.push("/profile/change-mpin" as any)}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={["rgba(20, 237, 158, 0.14)", "rgba(21, 23, 34, 0.95)"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.mpinCard}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                    <View style={styles.mpinIconBox}>
                      <KeyRound size={19} color="#14ed9e" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.mpinTitle}>Change Your MPIN</Text>
                      <Text style={styles.mpinSubtitle}>Verify mobile OTP to set a new 4-digit PIN</Text>
                    </View>
                  </View>
                  <ChevronRight size={19} color="#14ed9e" />
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0e12" },
  ambientGlow: { position: "absolute", top: 0, left: 0, right: 0, height: 240 },
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 48 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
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
  title: { color: "#fcfcfc", fontSize: 18, fontFamily: "Manrope_800ExtraBold" },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.35)",
  },
  saveBtnActive: { backgroundColor: "#14ed9e", borderColor: "#14ed9e" },
  editBtnText: { fontSize: 12.5, fontFamily: "Manrope_800ExtraBold" },
  noticeBox: {
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "#14ed9e",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  noticeText: { color: "#14ed9e", fontSize: 12.5, fontFamily: "Manrope_600SemiBold", textAlign: "center" },

  heroCard: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.25)",
    marginBottom: 14,
  },
  heroTopRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatarRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    padding: 2,
    borderWidth: 2,
    borderColor: "#14ed9e",
  },
  avatarImg: { width: "100%", height: "100%", borderRadius: 28 },
  avatarFallback: {
    flex: 1,
    borderRadius: 28,
    backgroundColor: "#14ed9e",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: { color: "#0d0e12", fontSize: 20, fontFamily: "Manrope_800ExtraBold" },
  heroName: { color: "#fcfcfc", fontSize: 18, fontFamily: "Manrope_800ExtraBold" },
  heroInput: {
    color: "#fcfcfc",
    fontSize: 16,
    fontFamily: "Manrope_700Bold",
    backgroundColor: "#0d0f16",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#14ed9e",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  handleRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  heroHandle: { color: "#14ed9e", fontSize: 12.5, fontFamily: "Manrope_700Bold" },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.35)",
  },
  verifiedText: { color: "#14ed9e", fontSize: 10.5, fontFamily: "Manrope_800ExtraBold" },

  gridRow: { flexDirection: "row", gap: 12, marginBottom: 12 },
  gridCard: {
    flex: 1,
    backgroundColor: "#151722",
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    gap: 6,
  },
  gridIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  gridLabel: { color: "#7e828d", fontSize: 10, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.7 },
  gridValue: { color: "#fcfcfc", fontSize: 13.5, fontFamily: "Manrope_700Bold" },

  addressCard: {
    backgroundColor: "#151722",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    marginBottom: 14,
    gap: 8,
  },
  addressHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  addressValue: { color: "#fcfcfc", fontSize: 14, lineHeight: 20, fontFamily: "Manrope_600SemiBold" },
  addressInput: {
    color: "#fcfcfc",
    fontSize: 14,
    fontFamily: "Manrope_600SemiBold",
    backgroundColor: "#0d0f16",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#14ed9e",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  mpinCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.3)",
  },
  mpinIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "rgba(20, 237, 158, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  mpinTitle: { color: "#fcfcfc", fontSize: 14.5, fontFamily: "Manrope_800ExtraBold" },
  mpinSubtitle: { color: "#8a8f9e", fontSize: 11.5, fontFamily: "Manrope_400Regular", marginTop: 2 },
});
