import { useState, useEffect } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Switch } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeInUp, FadeInDown, FadeOutUp } from "react-native-reanimated";
import { ArrowLeft, Pause, Ban, CheckCircle, TrendingUp, RefreshCw, Check, Sparkles, CalendarClock, Trash2 } from "lucide-react-native";
import MerchantLinkButton from "../../components/ui/MerchantLinkButton";
import MerchantLogo from "../../components/ui/MerchantLogo";
import RenewalCountdown from "../../components/ui/RenewalCountdown";
import TransactionAuthModal from "../../components/ui/TransactionAuthModal";
import { useSubscriptions } from "../../context/SubscriptionsContext";
import { useAuth } from "../../context/AuthContext";
import { subscriptionApi, TransactionHistoryEntry } from "../../services/api";
import { useAutoDismiss } from "../../hooks/use-auto-dismiss";
import { statusColor, statusLabel, cycleSuffix, cycleLabel, FALLBACK_MERCHANT_EMOJI } from "../../utils/subscription";
import { formatTimestamp } from "../../utils/date";
import { formatUsd, formatPkrLabel, USD_TO_PKR } from "../../utils/currency";

type ActionKey = "resume" | "pause" | "cancel" | "renew" | "confirm" | "remove";

export default function SubscriptionDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const {
    subscriptions,
    loading,
    pauseSubscription,
    resumeSubscription,
    cancelSubscription,
    setAutoRenew,
    renewSubscription,
    confirmRenewal,
    deleteSubscription,
  } = useSubscriptions();

  const subscriptionId = Number(id);
  const sub = subscriptions.find((s) => s.id === subscriptionId);

  const [history, setHistory] = useState<TransactionHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [runningAction, setRunningAction] = useState<ActionKey | null>(null);
  const [authRenewVisible, setAuthRenewVisible] = useState(false);
  const [togglingAutoRenew, setTogglingAutoRenew] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  useAutoDismiss(actionError, () => setActionError(null));
  useAutoDismiss(actionSuccess, () => setActionSuccess(null));

  useEffect(() => {
    if (!token || !sub) return;
    setHistoryLoading(true);
    subscriptionApi
      .getHistory(token, sub.id)
      .then((res) => setHistory(res.data))
      .catch(() => setHistory([]))
      .finally(() => setHistoryLoading(false));
  }, [token, sub?.id]);

  const runAction = async (key: ActionKey) => {
    setActionError(null);
    setActionSuccess(null);
    setRunningAction(key);
    try {
      if (key === "resume") await resumeSubscription(subscriptionId);
      else if (key === "pause") await pauseSubscription(subscriptionId);
      else if (key === "cancel") await cancelSubscription(subscriptionId);
      else if (key === "renew") {
        await renewSubscription(subscriptionId);
        setActionSuccess("Subscription renewed successfully.");
      } else if (key === "confirm") {
        await confirmRenewal(subscriptionId);
        setActionSuccess("Upcoming renewal confirmed.");
      } else if (key === "remove") {
        await deleteSubscription(subscriptionId);
        router.back();
      }
    } catch (err: any) {
      setActionError(err?.message || "Couldn't update this subscription. Please try again.");
    } finally {
      setRunningAction(null);
    }
  };

  const handleToggleAutoRenew = async (val: boolean) => {
    setActionError(null);
    setTogglingAutoRenew(true);
    try {
      await setAutoRenew(subscriptionId, val);
    } catch (err: any) {
      setActionError(err?.message || "Couldn't update auto-renew.");
    } finally {
      setTogglingAutoRenew(false);
    }
  };

  if (loading && !sub) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator color="#14ed9e" size="large" />
      </View>
    );
  }

  if (!sub) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingHorizontal: 32 }]}>
        <Text style={styles.notFoundText}>We couldn't find that subscription.</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={16} color="#7e828d" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const usdAmount = sub.amount / USD_TO_PKR;

  const actions: { key: ActionKey; label: string; icon: typeof CheckCircle; color: string }[] = [];
  if (sub.status === "PAUSED" || sub.status === "FLAGGED") {
    actions.push({ key: "resume", label: "Approve", icon: CheckCircle, color: "#14ed9e" });
  }
  if (sub.status === "ACTIVE" || sub.status === "FLAGGED") {
    actions.push({ key: "pause", label: "Pause", icon: Pause, color: "#ffd11a" });
  }
  if (sub.status !== "CANCELLED") {
    actions.push({ key: "cancel", label: "Block", icon: Ban, color: "#f52222" });
  } else {
    actions.push({ key: "remove", label: "Remove", icon: Trash2, color: "#ff4e83" });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>

      {/* Back */}
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <ArrowLeft size={18} color="#7e828d" />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>

      {actionError && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{actionError}</Text>
        </Animated.View>
      )}
      {actionSuccess && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.successBanner}>
          <Text style={styles.successBannerText}>{actionSuccess}</Text>
        </Animated.View>
      )}

      {/* Hero */}
      <Animated.View entering={FadeInUp.duration(400)} style={styles.heroContainer}>
        <MerchantLogo logoUrl={sub.logoUrl} logoEmoji={sub.logoEmoji} size={72} style={{ marginBottom: 12 }} />
        <Text style={styles.subTitle}>{sub.merchantName}</Text>
        <Text style={styles.subCategory}>
          {sub.planName ? `${sub.planName} Plan · ` : ""}
          {sub.category ?? "Uncategorized"}
        </Text>
        <View style={styles.amountRow}>
          <Text style={styles.amountText}>{formatUsd(usdAmount)}</Text>
          <Text style={styles.cycleText}>/{cycleSuffix(sub.billingCycle)}</Text>
        </View>
        <Text style={{ color: "#14ed9e", fontSize: 13.5, fontFamily: "Manrope_700Bold", marginTop: -4, marginBottom: 12 }}>
          {formatPkrLabel(sub.amount)}
        </Text>

        <View style={[styles.badge, { backgroundColor: `${statusColor(sub.status)}33` }]}>
          <Text style={[styles.badgeText, { color: statusColor(sub.status) }]}>{statusLabel(sub.status)}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 }}>
          <MerchantLinkButton
            url={sub.websiteUrl}
            merchantName={sub.merchantName}
            label="View Site"
          />
          <TouchableOpacity
            style={styles.changePlanBtn}
            onPress={() => router.push(`/marketplace/${encodeURIComponent(sub.merchantName)}` as any)}
          >
            <Sparkles size={14} color="#fcfcfc" />
            <Text style={styles.changePlanText}>View All Plans</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* Live Renewal Countdown */}
      {sub.status === "ACTIVE" && (
        <RenewalCountdown targetDateIso={sub.nextRenewalAt} fallbackDate={sub.nextPaymentDate} />
      )}

      {/* Pre-Renewal Confirmation Banner (within 3 days) */}
      {sub.status === "ACTIVE" &&
        sub.nextPaymentDate &&
        Math.ceil((new Date(sub.nextPaymentDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) <= 3 &&
        sub.renewalStatus !== "CONFIRMED" && (
          <View style={styles.reminderCard}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <CalendarClock size={16} color="#ffd11a" />
              <Text style={styles.reminderTitle}>Upcoming Charge Notice</Text>
            </View>
            <Text style={styles.reminderDesc}>
              {formatUsd(usdAmount)} will be charged on{" "}
              {new Date(sub.nextPaymentDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.
              Confirm to continue or cancel before payment is processed.
            </Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={() => runAction("confirm")}
                disabled={runningAction !== null}
              >
                <Text style={styles.confirmBtnText}>Confirm & Continue</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelEarlyBtn}
                onPress={() => runAction("cancel")}
                disabled={runningAction !== null}
              >
                <Text style={styles.cancelEarlyText}>Cancel Before Charge</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

      {/* ChatGPT / Claude-Style Plan, Usage Limits & Benefits */}
      {(sub.usageLimits || (sub.benefits && sub.benefits.length > 0)) && (
        <Animated.View entering={FadeInUp.duration(400).delay(80)} style={styles.planDetailsCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
            <Sparkles size={15} color="#14ed9e" />
            <Text style={styles.planDetailsHeader}>
              {sub.planName ? `${sub.planName} Plan Benefits & Limits` : "Plan Details"}
            </Text>
          </View>
          {sub.usageLimits && (
            <View style={styles.limitsBox}>
              <Text style={styles.limitsLabel}>USAGE LIMITS</Text>
              <Text style={styles.limitsValue}>{sub.usageLimits}</Text>
            </View>
          )}
          {sub.benefits && sub.benefits.length > 0 && (
            <View style={{ gap: 8, marginTop: 10 }}>
              {sub.benefits.map((b, idx) => (
                <View key={idx} style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                  <Check size={14} color="#14ed9e" style={{ marginTop: 2 }} />
                  <Text style={styles.benefitItem}>{b}</Text>
                </View>
              ))}
            </View>
          )}
        </Animated.View>
      )}

      {/* Renewal Management (Auto-Renew + Manual Renew) */}
      {sub.status !== "CANCELLED" && (
        <Animated.View entering={FadeInUp.duration(400).delay(95)} style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.infoLabel}>Automatic Renewal</Text>
              <Text style={{ color: "#7e828d", fontSize: 11.5, fontFamily: "Manrope_400Regular", marginTop: 2 }}>
                {sub.autoRenew
                  ? "Automatically charges your wallet & Stripe on renewal date"
                  : "Manual mode — pauses until you tap Renew Now"}
              </Text>
            </View>
            <Switch
              value={sub.autoRenew}
              onValueChange={handleToggleAutoRenew}
              disabled={togglingAutoRenew}
              trackColor={{ false: "#2a2c38", true: "rgba(20, 237, 158, 0.45)" }}
              thumbColor={sub.autoRenew ? "#14ed9e" : "#7e828d"}
            />
          </View>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.manualRenewBtn}
            onPress={() => setAuthRenewVisible(true)}
            disabled={runningAction !== null}
          >
            {runningAction === "renew" ? (
              <ActivityIndicator size="small" color="#0d0e12" />
            ) : (
              <>
                <RefreshCw size={15} color="#0d0e12" />
                <Text style={styles.manualRenewText}>Renew Manually Now ({formatUsd(usdAmount)})</Text>
              </>
            )}
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Info */}
      <Animated.View entering={FadeInUp.duration(400).delay(100)} style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Billing cycle</Text>
          <Text style={styles.infoValue}>{cycleLabel(sub.billingCycle)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Next payment</Text>
          <Text style={styles.infoValue}>
            {new Date(sub.nextPaymentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Yearly cost</Text>
          <Text style={styles.infoValue}>{formatUsd(usdAmount * 12)}</Text>
        </View>
      </Animated.View>

      {/* Actions */}
      {actions.length > 0 && (
        <Animated.View entering={FadeInUp.duration(400).delay(150)} style={styles.actionGrid}>
          {actions.map((action) => (
            <TouchableOpacity
              key={action.key}
              style={styles.actionCard}
              onPress={() => runAction(action.key)}
              disabled={runningAction !== null}
            >
              <View style={[styles.actionIconBox, { backgroundColor: `${action.color}26` }]}>
                {runningAction === action.key ? (
                  <ActivityIndicator size="small" color={action.color} />
                ) : (
                  <action.icon size={18} color={action.color} />
                )}
              </View>
              <Text style={styles.actionText}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </Animated.View>
      )}

      {/* Payment History */}
      <Animated.View entering={FadeInUp.duration(400).delay(200)}>
        <Text style={styles.historyTitle}>Payment History</Text>
        {historyLoading ? (
          <View style={styles.historyLoading}>
            <ActivityIndicator color="#14ed9e" />
          </View>
        ) : history.length === 0 ? (
          <View style={styles.historyCard}>
            <Text style={styles.emptyHistoryText}>No payment history for this merchant yet.</Text>
          </View>
        ) : (
          <View style={styles.historyCard}>
            {history.map((p, i) => (
              <View key={i}>
                <View style={styles.historyItem}>
                  <View style={styles.historyLeft}>
                    <View style={styles.historyIconBox}>
                      <TrendingUp size={14} color="#7e828d" />
                    </View>
                    <Text style={styles.historyDate}>{formatTimestamp(p.transactionDate)}</Text>
                  </View>
                  <Text style={styles.historyAmount}>{formatUsd(p.amount / USD_TO_PKR)}</Text>
                </View>
                {i < history.length - 1 && <View style={styles.divider} />}
              </View>
            ))}
          </View>
        )}
      </Animated.View>

      <TransactionAuthModal
        visible={authRenewVisible}
        title={`Renew ${sub.merchantName}`}
        onClose={() => setAuthRenewVisible(false)}
        onAuthorized={() => {
          setAuthRenewVisible(false);
          runAction("renew");
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0d0e12" },
  scrollContent: { paddingHorizontal: 20, paddingTop: 48, paddingBottom: 64 },
  centerContent: { justifyContent: "center", alignItems: "center" },
  notFoundText: { color: "#7e828d", fontSize: 14, textAlign: "center", marginBottom: 16, fontFamily: "Manrope_500Medium" },
  backButton: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 24 },
  backText: { color: "#7e828d", fontSize: 14, fontWeight: "500", fontFamily: "Manrope_500Medium" },

  errorBanner: {
    backgroundColor: "rgba(245, 34, 34, 0.15)",
    borderWidth: 1,
    borderColor: "#f52222",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  errorBannerText: { color: "#ff4e83", fontSize: 13, fontFamily: "Manrope_500Medium", textAlign: "center" },
  successBanner: {
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    borderWidth: 1,
    borderColor: "#14ed9e",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  successBannerText: { color: "#14ed9e", fontSize: 13, fontFamily: "Manrope_600SemiBold", textAlign: "center" },
  reminderCard: {
    backgroundColor: "rgba(255, 209, 26, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 209, 26, 0.35)",
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },
  reminderTitle: { color: "#ffd11a", fontSize: 14, fontFamily: "Manrope_800ExtraBold" },
  reminderDesc: { color: "#d5d8e0", fontSize: 13, lineHeight: 19, fontFamily: "Manrope_400Regular" },
  confirmBtn: {
    flex: 1,
    backgroundColor: "#14ed9e",
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
  },
  confirmBtnText: { color: "#0d0e12", fontSize: 12.5, fontFamily: "Manrope_800ExtraBold" },
  cancelEarlyBtn: {
    flex: 1,
    backgroundColor: "rgba(245, 34, 34, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(245, 34, 34, 0.35)",
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelEarlyText: { color: "#f52222", fontSize: 12.5, fontFamily: "Manrope_700Bold" },
  planDetailsCard: {
    backgroundColor: "#15161d",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    marginBottom: 16,
  },
  planDetailsHeader: { color: "#fcfcfc", fontSize: 14, fontFamily: "Manrope_700Bold" },
  limitsBox: {
    backgroundColor: "rgba(20, 237, 158, 0.08)",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.2)",
  },
  limitsLabel: { color: "#14ed9e", fontSize: 10, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.7 },
  limitsValue: { color: "#fcfcfc", fontSize: 13, fontFamily: "Manrope_600SemiBold", marginTop: 3 },
  benefitItem: { flex: 1, color: "#c2c6d1", fontSize: 13, lineHeight: 19, fontFamily: "Manrope_500Medium" },
  manualRenewBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#14ed9e",
    paddingVertical: 13,
    borderRadius: 14,
  },
  manualRenewText: { color: "#0d0e12", fontSize: 13.5, fontFamily: "Manrope_800ExtraBold" },

  heroContainer: { alignItems: "center", marginBottom: 32 },
  logoBox: { width: 64, height: 64, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  subTitle: { color: "#fcfcfc", fontSize: 24, fontWeight: "bold", marginBottom: 4, fontFamily: "Manrope_800ExtraBold" },
  subCategory: { color: "#7e828d", fontSize: 14, marginBottom: 8, fontFamily: "Manrope_400Regular" },
  amountRow: { flexDirection: "row", alignItems: "flex-end", gap: 4, marginBottom: 12 },
  amountText: { color: "#14ed9e", fontSize: 32, fontWeight: "bold", fontFamily: "Manrope_800ExtraBold" },
  cycleText: { color: "#7e828d", fontSize: 12, marginBottom: 6, fontFamily: "Manrope_400Regular" },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 12, fontWeight: "600", fontFamily: "Manrope_700Bold" },
  changePlanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  changePlanText: { color: "#fcfcfc", fontSize: 13, fontFamily: "Manrope_700Bold" },

  infoCard: { backgroundColor: "rgba(35, 36, 47, 0.6)", borderRadius: 16, padding: 16, marginBottom: 24 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  infoLabel: { color: "#7e828d", fontSize: 14, fontFamily: "Manrope_500Medium" },
  infoValue: { color: "#fcfcfc", fontSize: 14, fontWeight: "500", textTransform: "capitalize", fontFamily: "Manrope_600SemiBold" },
  divider: { height: 1, backgroundColor: "#24252e", marginVertical: 12 },

  actionGrid: { flexDirection: "row", gap: 12, marginBottom: 32 },
  actionCard: { flex: 1, backgroundColor: "rgba(35, 36, 47, 0.6)", borderRadius: 16, padding: 12, alignItems: "center", gap: 8 },
  actionIconBox: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  actionText: { color: "#7e828d", fontSize: 11, fontWeight: "500", fontFamily: "Manrope_500Medium" },

  historyTitle: { color: "#fcfcfc", fontSize: 14, fontWeight: "600", marginBottom: 12, fontFamily: "Manrope_700Bold" },
  historyLoading: { backgroundColor: "rgba(35, 36, 47, 0.6)", borderRadius: 16, padding: 32, alignItems: "center" },
  historyCard: { backgroundColor: "rgba(35, 36, 47, 0.6)", borderRadius: 16 },
  emptyHistoryText: { color: "#7e828d", fontSize: 13, fontFamily: "Manrope_400Regular", textAlign: "center", padding: 20 },
  historyItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  historyLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  historyIconBox: { width: 32, height: 32, borderRadius: 8, backgroundColor: "#23242f", alignItems: "center", justifyContent: "center" },
  historyDate: { color: "#7e828d", fontSize: 14, fontFamily: "Manrope_400Regular" },
  historyAmount: { color: "#fcfcfc", fontSize: 14, fontWeight: "500", fontFamily: "Manrope_600SemiBold" }
});
