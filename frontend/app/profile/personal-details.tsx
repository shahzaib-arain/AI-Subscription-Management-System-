import { useEffect, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowLeft,
  Phone,
  CreditCard,
  Calendar,
  MapPin,
  Shield,
  KeyRound,
  AtSign,
  User,
  Edit3,
  Check,
  ChevronRight,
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

  const vcLast4 = (profile?.virtualCardNumber || "").replace(/\D/g, "").slice(-4);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(20, 237, 158, 0.14)", "rgba(13, 14, 18, 0)"]}
        style={styles.ambientGlow}
        pointerEvents="none"
      />
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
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
            {/* Glassmorphic Details Card */}
            <View style={styles.card}>
              <View style={styles.row}>
                <View style={styles.iconBox}>
                  <User size={16} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>FULL NAME</Text>
                  {editing ? (
                    <TextInput
                      value={fullName}
                      onChangeText={setFullName}
                      style={styles.input}
                      selectionColor="#14ed9e"
                    />
                  ) : (
                    <Text style={styles.value}>{profile?.fullName || "—"}</Text>
                  )}
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <View style={styles.iconBox}>
                  <AtSign size={16} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>NEUROPAY ID</Text>
                  <Text style={[styles.value, { color: "#14ed9e" }]}>
                    {profile?.neuroPayId || "Not assigned"}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <View style={styles.iconBox}>
                  <Phone size={16} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>MOBILE NUMBER</Text>
                  <Text style={styles.value}>{formatDisplayPhone(profile?.phoneNumber)}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <View style={styles.iconBox}>
                  <CreditCard size={16} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>CNIC NUMBER</Text>
                  <Text style={styles.value}>{maskCnic(profile?.cnicNumber)}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <View style={styles.iconBox}>
                  <Calendar size={16} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>DATE OF BIRTH</Text>
                  <Text style={styles.value}>{formatDisplayDob(profile?.dateOfBirth)}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <View style={styles.iconBox}>
                  <MapPin size={16} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>RESIDENTIAL ADDRESS</Text>
                  {editing ? (
                    <TextInput
                      value={address}
                      onChangeText={setAddress}
                      style={styles.input}
                      placeholder="Enter residential address"
                      placeholderTextColor="#555966"
                      selectionColor="#14ed9e"
                    />
                  ) : (
                    <Text style={styles.value}>{profile?.address || "Not provided"}</Text>
                  )}
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <View style={styles.iconBox}>
                  <Shield size={16} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>NEUROPAY VIRTUAL CARD</Text>
                  <Text style={styles.value}>•••• •••• •••• {vcLast4 || "••••"}</Text>
                </View>
              </View>
            </View>

            {/* Change MPIN Card */}
            <TouchableOpacity
              style={styles.mpinCard}
              onPress={() => router.push("/profile/change-mpin" as any)}
              activeOpacity={0.85}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                <View style={styles.mpinIconBox}>
                  <KeyRound size={18} color="#14ed9e" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mpinTitle}>Change Your MPIN</Text>
                  <Text style={styles.mpinSubtitle}>Verify mobile OTP to set a new 4-digit PIN</Text>
                </View>
              </View>
              <ChevronRight size={18} color="#14ed9e" />
            </TouchableOpacity>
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
  scrollContent: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 48 },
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
  card: {
    backgroundColor: "#151722",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 16,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 },
  divider: { height: 1, backgroundColor: "rgba(255,255,255,0.06)", marginVertical: 10 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { color: "#7e828d", fontSize: 10, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.7 },
  value: { color: "#fcfcfc", fontSize: 14.5, fontFamily: "Manrope_600SemiBold", marginTop: 2 },
  input: {
    color: "#fcfcfc",
    fontSize: 14,
    fontFamily: "Manrope_600SemiBold",
    backgroundColor: "#0d0f16",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#14ed9e",
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 4,
  },
  mpinCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#151722",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.25)",
  },
  mpinIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  mpinTitle: { color: "#fcfcfc", fontSize: 14.5, fontFamily: "Manrope_700Bold" },
  mpinSubtitle: { color: "#8a8f9e", fontSize: 11.5, fontFamily: "Manrope_400Regular", marginTop: 2 },
});
