import { useState, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeInUp, FadeInDown } from "react-native-reanimated";
import { ArrowLeft, Search, ChevronRight, Building2, Smartphone, ShieldCheck, ArrowUpRight, Lock } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { walletApi, cardsApi, FundingProviderData, BankCardData } from "../../services/api";
import MerchantLogo from "../../components/ui/MerchantLogo";
import CreditCard from "../../components/ui/CreditCard";
import { formatPkr } from "../../utils/currency";

type ProviderTab = "BANK" | "WALLET";

export default function DepositLocalPage() {
  const { amount } = useLocalSearchParams<{ amount?: string }>();
  const router = useRouter();
  const { user, token, refreshWallet } = useAuth();

  const parsedAmount = parseFloat(amount || "50") || 50;

  const [providers, setProviders] = useState<FundingProviderData[]>([]);
  const [savedCards, setSavedCards] = useState<BankCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ProviderTab>("BANK");
  const [search, setSearch] = useState("");

  // Selected provider & OTP flow state
  const [selected, setSelected] = useState<FundingProviderData | null>(null);
  const [accountInput, setAccountInput] = useState("");
  const [accountTitle, setAccountTitle] = useState("");
  const [expiryInput, setExpiryInput] = useState("");
  const [cvvInput, setCvvInput] = useState("");
  const [saveCard, setSaveCard] = useState(true);
  const [focusedField, setFocusedField] = useState<"number" | "name" | "expiry" | "cvv" | null>(null);
  const [otpRequestId, setOtpRequestId] = useState<number | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    Promise.all([walletApi.getFundingProviders(token), cardsApi.getCards(token)])
      .then(([provRes, cardsRes]) => {
        setProviders(provRes.data);
        setSavedCards(cardsRes.data);
      })
      .catch((err) => setErrorMsg(err?.message || "Failed to load banks and wallets."))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSelectSavedCard = (card: BankCardData) => {
    setErrorMsg(null);
    const match =
      providers.find((p) => card.providerCode && p.code === card.providerCode) ||
      providers.find((p) => p.name.toLowerCase() === card.brand.toLowerCase()) ||
      providers.find((p) => p.providerType === "BANK");
    if (!match) return;
    setSelected(match);
    setAccountTitle(card.cardholderName || "");
    if (match.providerType === "BANK" && card.expiryMonth !== "00") {
      setExpiryInput(`${card.expiryMonth}/${card.expiryYear}`);
    } else {
      setExpiryInput("");
    }
    setAccountInput("");
    setCvvInput("");
  };

  const filteredProviders = useMemo(() => {
    return providers.filter((p) => {
      const matchesTab = p.providerType === tab;
      const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.code.toLowerCase().includes(search.toLowerCase());
      return matchesTab && matchesSearch;
    });
  }, [providers, tab, search]);

  const resetSelection = () => {
    setSelected(null);
    setAccountInput("");
    setAccountTitle("");
    setExpiryInput("");
    setCvvInput("");
    setFocusedField(null);
    setOtpRequestId(null);
    setOtpCode("");
    setDemoOtp(null);
    setErrorMsg(null);
  };

  const formatAccountInput = (raw: string, providerType: "BANK" | "WALLET"): string => {
    const digits = raw.replace(/\D/g, "");
    if (providerType === "WALLET") {
      const capped = digits.slice(0, 11);
      return capped.length > 4 ? `${capped.slice(0, 4)}-${capped.slice(4)}` : capped;
    }
    const capped = digits.slice(0, 16);
    return capped.replace(/(.{4})/g, "$1-").replace(/-$/, "");
  };

  const formatExpiryInput = (raw: string): string => {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  };

  const handleSendOtp = async () => {
    setErrorMsg(null);
    if (!selected || !token) return;
    const digits = accountInput.replace(/\D/g, "");
    if (selected.providerType === "WALLET") {
      if (!/^03\d{9}$/.test(digits)) {
        setErrorMsg("Enter a valid 11-digit Pakistani mobile number starting with 03 (e.g. 0300-1234567).");
        return;
      }
    } else {
      if (!accountTitle.trim()) {
        setErrorMsg("Please enter the cardholder name.");
        return;
      }
      if (digits.length !== 16) {
        setErrorMsg("Enter a valid 16-digit debit card number (e.g. 4242-0011-2233-4455).");
        return;
      }
      const expDigits = expiryInput.replace(/\D/g, "");
      if (expDigits.length !== 4) {
        setErrorMsg("Enter a valid expiry date (MM/YY).");
        return;
      }
      if (!/^\d{3,4}$/.test(cvvInput)) {
        setErrorMsg("Enter a valid 3 or 4-digit CVV.");
        return;
      }
    }
    setSubmitting(true);
    try {
      const expDigits = expiryInput.replace(/\D/g, "");
      const res = await walletApi.initiateLocalDeposit(
        token,
        selected.code,
        digits,
        parsedAmount,
        selected.providerType === "BANK"
          ? {
              cardholderName: accountTitle.trim(),
              expiryMonth: expDigits.slice(0, 2),
              expiryYear: expDigits.slice(2, 4),
              cvv: cvvInput,
              saveCard,
            }
          : { saveCard }
      );
      setOtpRequestId(res.data.requestId);
      setDemoOtp(res.data.demoOtp);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not send OTP.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    if (!otpRequestId || !otpCode.trim() || !token) {
      setErrorMsg("Enter the 6-digit OTP code.");
      return;
    }
    setSubmitting(true);
    try {
      await walletApi.confirmLocalDeposit(token, otpRequestId, otpCode.trim());
      await refreshWallet();
      router.replace("/(tabs)/wallet");
    } catch (err: any) {
      setErrorMsg(err?.message || "OTP verification failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Top Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (selected ? resetSelection() : router.back())}
          style={styles.backBtn}
        >
          <ArrowLeft size={18} color="#7e828d" />
        </TouchableOpacity>
        <Text style={styles.title}>{selected ? selected.name : "Bank or Wallet"}</Text>
        <View style={styles.amountPill}>
          <Text style={styles.amountPillText}>{formatPkr(parsedAmount)}</Text>
        </View>
      </View>

      {errorMsg && (
        <Animated.View entering={FadeInDown.duration(200)} style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </Animated.View>
      )}

      {!selected ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Saved Cards & Wallets Quick Carousel */}
          {savedCards.length > 0 && (
            <View style={{ marginBottom: 18 }}>
              <Text style={styles.savedSectionLabel}>SAVED CARDS & WALLETS</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.savedCarousel}>
                {savedCards.map((card) => (
                  <TouchableOpacity
                    key={card.id}
                    style={[
                      styles.savedMiniCard,
                      { borderColor: card.defaultCard ? "rgba(20, 237, 158, 0.45)" : "rgba(255,255,255,0.08)" },
                    ]}
                    onPress={() => handleSelectSavedCard(card)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.savedMiniTop}>
                      <MerchantLogo logoUrl={card.logoUrl} logoEmoji="💳" size={22} />
                      {card.defaultCard && (
                        <View style={styles.savedDefaultPill}>
                          <Text style={styles.savedDefaultText}>DEFAULT</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.savedMiniBrand} numberOfLines={1}>
                      {card.brand}
                    </Text>
                    <Text style={styles.savedMiniLast4}>•••• {card.last4}</Text>
                    <Text style={styles.savedMiniExp}>
                      {card.expiryMonth === "00" ? "WALLET" : `EXP ${card.expiryMonth}/${card.expiryYear}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Banks vs Wallets Switcher */}
          <View style={styles.segment}>
            <TouchableOpacity
              style={[styles.segBtn, tab === "BANK" && styles.segBtnActive]}
              onPress={() => {
                setTab("BANK");
                setSearch("");
              }}
            >
              <Building2 size={15} color={tab === "BANK" ? "#0d0e12" : "#7e828d"} />
              <Text style={[styles.segText, tab === "BANK" && styles.segTextActive]}>Banks</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.segBtn, tab === "WALLET" && styles.segBtnActive]}
              onPress={() => {
                setTab("WALLET");
                setSearch("");
              }}
            >
              <Smartphone size={15} color={tab === "WALLET" ? "#0d0e12" : "#7e828d"} />
              <Text style={[styles.segText, tab === "WALLET" && styles.segTextActive]}>Wallets</Text>
            </TouchableOpacity>
          </View>

          {/* Search Filter */}
          <View style={styles.searchBox}>
            <Search size={16} color="#7e828d" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={tab === "BANK" ? "Search Pakistani banks (HBL, UBL, Meezan...)" : "Search wallets (JazzCash, EasyPaisa...)"}
              placeholderTextColor="#7e828d"
              style={styles.searchInput}
            />
          </View>

          {loading ? (
            <ActivityIndicator color="#14ed9e" size="large" style={{ marginTop: 40 }} />
          ) : filteredProviders.length === 0 ? (
            <Text style={styles.emptyText}>No matching {tab === "BANK" ? "banks" : "wallets"} found.</Text>
          ) : (
            <View style={styles.list}>
              {filteredProviders.map((item, idx) => (
                <Animated.View key={item.code} entering={FadeInUp.duration(300).delay(idx * 40)}>
                  <TouchableOpacity
                    style={styles.providerRow}
                    onPress={() => {
                      setErrorMsg(null);
                      setSelected(item);
                    }}
                    activeOpacity={0.85}
                  >
                    <View style={styles.rowLeft}>
                      <MerchantLogo logoUrl={item.logoUrl} logoEmoji="🏦" size={46} />
                      <View>
                        <Text style={styles.providerName}>{item.name}</Text>
                        <Text style={styles.providerSub}>
                          {item.providerType === "BANK" ? "Pakistani Bank · Instant OTP" : "Mobile Wallet · Instant OTP"}
                        </Text>
                      </View>
                    </View>
                    <ChevronRight size={18} color="#7e828d" />
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </View>
          )}
        </ScrollView>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 20}
        >
          <ScrollView
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          <View style={{ marginBottom: 18 }}>
            <CreditCard
              number={accountInput.replace(/\D/g, "")}
              name={
                selected.providerType === "BANK"
                  ? accountTitle || "YOUR NAME"
                  : user?.fullName || "MOBILE WALLET"
              }
              expiry={selected.providerType === "BANK" ? expiryInput : "OTP"}
              cvv={cvvInput}
              focused={focusedField}
              brandName={selected.name}
              logoUrl={selected.logoUrl}
              accentColor={selected.colorHex}
              networkLabel={selected.providerType === "WALLET" ? "WALLET" : "VISA"}
            />
            <Text style={[styles.selectedSub, { textAlign: "center", marginTop: 10 }]}>
              {selected.name} · Depositing{" "}
              <Text style={{ color: "#14ed9e", fontFamily: "Manrope_800ExtraBold" }}>
                {formatPkr(parsedAmount)}
              </Text>
            </Text>
          </View>

          {!otpRequestId ? (
            <View style={styles.formCard}>
              {selected.providerType === "BANK" && (
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>CARDHOLDER NAME</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Shahzaib Arain"
                    placeholderTextColor="#555966"
                    value={accountTitle}
                    onChangeText={setAccountTitle}
                    onFocus={() => setFocusedField("name")}
                  />
                </View>
              )}

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>
                  {selected.providerType === "BANK" ? "DEBIT CARD NUMBER" : "MOBILE ACCOUNT NUMBER"}
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder={selected.providerType === "BANK" ? "e.g. 4242-0011-2233-4455" : "e.g. 0300-1234567"}
                  placeholderTextColor="#555966"
                  keyboardType="numeric"
                  maxLength={selected.providerType === "BANK" ? 19 : 12}
                  value={accountInput}
                  onChangeText={(text) => setAccountInput(formatAccountInput(text, selected.providerType))}
                  onFocus={() => setFocusedField("number")}
                />
              </View>

              {selected.providerType === "BANK" && (
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={[styles.field, { flex: 1 }]}>
                    <Text style={styles.fieldLabel}>EXPIRY (MM/YY)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. 12/28"
                      placeholderTextColor="#555966"
                      keyboardType="numeric"
                      maxLength={5}
                      value={expiryInput}
                      onChangeText={(t) => setExpiryInput(formatExpiryInput(t))}
                      onFocus={() => setFocusedField("expiry")}
                    />
                  </View>

                  <View style={[styles.field, { flex: 1 }]}>
                    <Text style={styles.fieldLabel}>CVV</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="•••"
                      placeholderTextColor="#555966"
                      keyboardType="numeric"
                      secureTextEntry
                      maxLength={4}
                      value={cvvInput}
                      onChangeText={(t) => setCvvInput(t.replace(/\D/g, "").slice(0, 4))}
                      onFocus={() => setFocusedField("cvv")}
                    />
                  </View>
                </View>
              )}

              <View style={styles.saveCardRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                  <Lock size={14} color="#14ed9e" />
                  <Text style={styles.saveCardText}>
                    Save {selected.providerType === "WALLET" ? "wallet" : "card"} securely to NeuroPay
                  </Text>
                </View>
                <Switch
                  value={saveCard}
                  onValueChange={setSaveCard}
                  trackColor={{ false: "#2a2c38", true: "rgba(20, 237, 158, 0.45)" }}
                  thumbColor={saveCard ? "#14ed9e" : "#7e828d"}
                />
              </View>

              <TouchableOpacity
                style={[styles.primaryCta, { backgroundColor: selected.colorHex || "#14ed9e" }]}
                onPress={handleSendOtp}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Text style={[styles.primaryCtaText, { color: "#ffffff" }]}>Send OTP</Text>
                    <ArrowUpRight size={18} color="#ffffff" strokeWidth={3} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.formCard}>
              <Text style={styles.otpHeading}>Enter 6-Digit OTP</Text>
              <Text style={styles.otpSub}>
                Verification code sent to your {selected.name} account.
              </Text>
              {demoOtp && (
                <View style={styles.demoOtpPill}>
                  <Text style={styles.demoOtpText}>Sandbox OTP: {demoOtp}</Text>
                </View>
              )}

              <TextInput
                style={[styles.input, { textAlign: "center", fontSize: 22, letterSpacing: 6 }]}
                placeholder="••••••"
                placeholderTextColor="#555966"
                keyboardType="numeric"
                maxLength={6}
                value={otpCode}
                onChangeText={setOtpCode}
              />

              <TouchableOpacity
                style={styles.primaryCta}
                onPress={handleVerifyOtp}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#0d0e12" />
                ) : (
                  <>
                    <Text style={styles.primaryCtaText}>Verify & Deposit {formatPkr(parsedAmount)}</Text>
                    <ArrowUpRight size={18} color="#0d0e12" strokeWidth={3} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.secureRow}>
            <ShieldCheck size={14} color="#7e828d" />
            <Text style={styles.secureText}>Encrypted OTP verification · Instant NeuroPay credit</Text>
          </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0e12" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#15161d",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: "#fcfcfc", fontSize: 18, fontFamily: "Manrope_800ExtraBold" },
  amountPill: {
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  amountPillText: { color: "#14ed9e", fontSize: 12.5, fontFamily: "Manrope_800ExtraBold" },
  scrollContent: { padding: 20, paddingBottom: 60 },
  errorBanner: {
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "rgba(245, 34, 34, 0.14)",
    borderWidth: 1,
    borderColor: "#f52222",
  },
  errorText: { color: "#ff4e83", fontSize: 13, fontFamily: "Manrope_600SemiBold", textAlign: "center" },
  segment: {
    flexDirection: "row",
    backgroundColor: "#15161d",
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    marginBottom: 14,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  segBtnActive: { backgroundColor: "#14ed9e" },
  segText: { color: "#7e828d", fontSize: 13.5, fontFamily: "Manrope_700Bold" },
  segTextActive: { color: "#0d0e12", fontFamily: "Manrope_800ExtraBold" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#15161d",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    marginBottom: 16,
  },
  searchInput: { flex: 1, color: "#fcfcfc", fontSize: 13.5, fontFamily: "Manrope_500Medium" },
  list: { gap: 10 },
  providerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#15161d",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  providerName: { color: "#fcfcfc", fontSize: 15, fontFamily: "Manrope_700Bold" },
  providerSub: { color: "#7e828d", fontSize: 12, fontFamily: "Manrope_500Medium", marginTop: 2 },
  emptyText: { color: "#7e828d", fontSize: 14, textAlign: "center", marginTop: 32, fontFamily: "Manrope_500Medium" },
  selectedHero: { alignItems: "center", marginBottom: 22, gap: 8 },
  selectedTitle: { color: "#fcfcfc", fontSize: 22, fontFamily: "Manrope_800ExtraBold", marginTop: 4 },
  selectedSub: { color: "#7e828d", fontSize: 13.5, fontFamily: "Manrope_500Medium" },
  formCard: {
    backgroundColor: "#15161d",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    gap: 16,
  },
  field: { gap: 6 },
  fieldLabel: { color: "#7e828d", fontSize: 10.5, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.7 },
  input: {
    backgroundColor: "#0d0e12",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    color: "#fcfcfc",
    paddingHorizontal: 14,
    height: 50,
    fontSize: 15,
    fontFamily: "Manrope_600SemiBold",
  },
  primaryCta: {
    backgroundColor: "#14ed9e",
    height: 54,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  primaryCtaText: { color: "#0d0e12", fontSize: 15, fontFamily: "Manrope_800ExtraBold" },
  otpHeading: { color: "#fcfcfc", fontSize: 18, fontFamily: "Manrope_800ExtraBold", textAlign: "center" },
  otpSub: { color: "#7e828d", fontSize: 13, fontFamily: "Manrope_500Medium", textAlign: "center" },
  demoOtpPill: {
    alignSelf: "center",
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  demoOtpText: { color: "#14ed9e", fontSize: 13, fontFamily: "Manrope_800ExtraBold" },
  secureRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 18 },
  secureText: { color: "#7e828d", fontSize: 11.5, fontFamily: "Manrope_500Medium" },
  saveCardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(20, 237, 158, 0.06)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.18)",
  },
  saveCardText: { color: "#c2c6d1", fontSize: 12.5, fontFamily: "Manrope_600SemiBold" },
  savedSectionLabel: {
    color: "#7e828d",
    fontSize: 10.5,
    fontFamily: "Manrope_800ExtraBold",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  savedCarousel: { gap: 10 },
  savedMiniCard: {
    width: 142,
    backgroundColor: "#15161d",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  savedMiniTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  savedDefaultPill: {
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  savedDefaultText: { color: "#14ed9e", fontSize: 8.5, fontFamily: "Manrope_800ExtraBold" },
  savedMiniBrand: { color: "#fcfcfc", fontSize: 13, fontFamily: "Manrope_700Bold" },
  savedMiniLast4: { color: "#9aa0ac", fontSize: 12, fontFamily: "Manrope_600SemiBold" },
  savedMiniExp: { color: "#6e7382", fontSize: 10.5, fontFamily: "Manrope_500Medium" },
});
