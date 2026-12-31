import React, { useState, useEffect } from "react";
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import Animated, { FadeInUp, FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useRouter } from "expo-router";
import {
  Plus,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
} from "lucide-react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useAuth } from "../../context/AuthContext";
import CreditCard from "../../components/ui/CreditCard";
import TransactionAuthModal from "../../components/ui/TransactionAuthModal";
import { useAutoDismiss } from "../../hooks/use-auto-dismiss";
import { walletApi, gatewayApi, WalletTransactionData } from "../../services/api";
import { formatTimestamp } from "../../utils/date";
import { formatPkr } from "../../utils/currency";

// Ledger entry types that add money read as "in" (green, up-arrow); every
// other type reads as "out" (red, down-arrow) — one rule, reused for both
// the icon and the amount's sign/color instead of a switch per concern.
const INFLOW_TYPES = new Set(["DEPOSIT", "REFUND"]);

function isInflow(type: string) {
  return INFLOW_TYPES.has(type);
}

function describeTransaction(item: WalletTransactionData): string {
  if (!item.description) {
    return item.type.charAt(0) + item.type.slice(1).toLowerCase();
  }
  // Strip raw Stripe session IDs from any legacy rows so UI stays clean
  return item.description.replace(/\s*\(cs_[^)]+\)/gi, "").replace(/^Stripe top-up$/i, "Stripe Wallet Top-Up");
}

function getTransactionBadge(item: WalletTransactionData): { label: string; color: string; bg: string } {
  const desc = (item.description || "").toLowerCase();
  if (desc.includes("jazzcash")) return { label: "JazzCash", color: "#ff5c63", bg: "rgba(216, 35, 42, 0.16)" };
  if (desc.includes("easypaisa")) return { label: "EasyPaisa", color: "#14ed9e", bg: "rgba(0, 168, 89, 0.16)" };
  if (desc.includes("sadapay")) return { label: "SadaPay", color: "#ff8c73", bg: "rgba(255, 107, 74, 0.16)" };
  if (desc.includes("nayapay")) return { label: "NayaPay", color: "#ff8547", bg: "rgba(255, 90, 0, 0.16)" };
  if (desc.includes("hbl") || desc.includes("ubl") || desc.includes("meezan") || desc.includes("mcb")
      || desc.includes("allied") || desc.includes("alfalah") || desc.includes("askari") || desc.includes("faysal")) {
    return { label: "Bank", color: "#4e83ff", bg: "rgba(78, 131, 255, 0.16)" };
  }
  if (desc.includes("stripe")) {
    return { label: "Stripe", color: "#8c85ff", bg: "rgba(99, 91, 255, 0.16)" };
  }
  if (item.type === "CHARGE" || desc.includes("subscribed")) {
    return { label: "Subscription", color: "#ff4e83", bg: "rgba(255, 78, 131, 0.14)" };
  }
  return { label: "Wallet", color: "#14ed9e", bg: "rgba(20, 237, 158, 0.14)" };
}

export default function WalletPage() {
  const router = useRouter();
  const {
    user,
    token,
    wallet,
    walletLoading,
    walletError,
    walletTransactions,
    deposit,
    freezeWallet,
    unfreezeWallet,
    refreshWallet,
  } = useAuth();

  const [expiry, setExpiry] = useState("12/31");
  const [focusedField, setFocusedField] = useState<"number" | "name" | "expiry" | "cvv" | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [isTogglingFreeze, setIsTogglingFreeze] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  useAutoDismiss(actionError, () => setActionError(null));

  // Deposit Modal State
  const [depositModalVisible, setDepositModalVisible] = useState(false);
  const [depositAmount, setDepositAmount] = useState("");
  const [isStripeLoading, setIsStripeLoading] = useState(false);
  const [depositError, setDepositError] = useState<string | null>(null);

  // Virtual Card Gateway Test State
  const [simMerchant, setSimMerchant] = useState("Netflix");
  const [simAmount, setSimAmount] = useState("4400");
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [regenLoading, setRegenLoading] = useState(false);
  const [gatewayAuthVisible, setGatewayAuthVisible] = useState(false);

  const handleRegenerateCard = async () => {
    if (!token) return;
    setRegenLoading(true);
    setSimResult(null);
    try {
      const res = await gatewayApi.regenerateVirtualCard(token);
      setSimResult({ ok: true, text: `New virtual card issued: ${res.data}` });
      await refreshWallet();
    } catch (err: any) {
      setActionError(err?.message || "Could not regenerate virtual card.");
    } finally {
      setRegenLoading(false);
    }
  };

  const handleSimulateGatewayCharge = async () => {
    if (!token || !user?.virtualCardNumber) return;
    const amt = parseFloat(simAmount);
    if (!simMerchant.trim() || isNaN(amt) || amt <= 0) {
      setSimResult({ ok: false, text: "Enter a valid merchant name and amount." });
      return;
    }
    setSimLoading(true);
    setSimResult(null);
    try {
      const res = await gatewayApi.simulateCharge(
        token,
        user.virtualCardNumber,
        simMerchant.trim(),
        amt
      );
      setSimResult({
        ok: res.data.approved,
        text: res.message || (res.data.approved ? "Approved via Virtual Card & Stripe." : "Declined."),
      });
      await refreshWallet();
    } catch (err: any) {
      setSimResult({ ok: false, text: err?.message || "Gateway charge failed." });
    } finally {
      setSimLoading(false);
    }
  };

  useEffect(() => {
    const date = new Date();
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yy = String((date.getFullYear() + 5) % 100);
    setExpiry(`${mm}/${yy}`);
  }, []);

  const cardNumber = user?.virtualCardNumber || "••••••••••••••••";
  const cardholderName = user?.fullName || "Your Name";

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshWallet();
    setRefreshing(false);
  };

  const toggleFreeze = async () => {
    if (!wallet || isTogglingFreeze) return;
    setActionError(null);
    setIsTogglingFreeze(true);
    try {
      if (wallet.frozen) {
        await unfreezeWallet();
      } else {
        await freezeWallet();
      }
    } catch (err: any) {
      setActionError(err?.message || "Couldn't update your card right now. Please try again.");
    } finally {
      setIsTogglingFreeze(false);
    }
  };

  const handleStripeDeposit = async () => {
    setDepositError(null);
    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount < 150) {
      setDepositError("Minimum Stripe top-up is Rs. 150.");
      return;
    }
    if (!token) return;

    setIsStripeLoading(true);
    try {
      const returnUrl = Linking.createURL("wallet");
      const res = await walletApi.createStripeCheckout(token, amount, returnUrl, returnUrl);
      const { checkoutUrl, sessionId } = res.data;

      const authResult = await WebBrowser.openAuthSessionAsync(checkoutUrl, returnUrl);
      if (authResult.type === "success") {
        await walletApi.verifyStripeSession(token, sessionId);
        await refreshWallet();
        setDepositAmount("");
        setDepositModalVisible(false);
      } else if (authResult.type === "cancel" || authResult.type === "dismiss") {
        // Attempt verification in case payment finished right before closing
        try {
          await walletApi.verifyStripeSession(token, sessionId);
          await refreshWallet();
          setDepositAmount("");
          setDepositModalVisible(false);
        } catch {
          setDepositError("Stripe checkout was cancelled.");
        }
      }
    } catch (err: any) {
      setDepositError(err?.message || "Stripe checkout failed. Please try again.");
    } finally {
      setIsStripeLoading(false);
    }
  };

  const handleOpenLocalProviders = () => {
    setDepositError(null);
    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount < 100) {
      setDepositError("Please enter an amount of at least Rs. 100.");
      return;
    }
    setDepositModalVisible(false);
    router.push(`/wallet/deposit-local?amount=${amount.toFixed(2)}` as any);
  };

  // First load, nothing to show yet — a spinner beats a flash of $0.00.
  if (walletLoading && !wallet) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator color="#14ed9e" size="large" />
      </View>
    );
  }

  // Load failed before we ever had data — give a real retry, not a stuck screen.
  if (walletError && !wallet) {
    return (
      <View style={[styles.container, styles.centerContent, styles.errorState]}>
        <Text style={styles.errorStateText}>{walletError}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refreshWallet}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!wallet) {
    return null;
  }

  const isFrozen = wallet.frozen;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#14ed9e" />
      }
    >
      <Animated.View entering={FadeInUp.duration(400)} style={styles.header}>
        <Text style={styles.title}>Your Wallet</Text>
        <Text style={styles.subtitle}>Fund subscriptions securely via your virtual card</Text>
      </Animated.View>

      {actionError && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.actionErrorBanner}>
          <Text style={styles.actionErrorText}>{actionError}</Text>
        </Animated.View>
      )}

      {/* Balance display */}
      <Animated.View entering={FadeInUp.duration(400).delay(100)} style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>AVAILABLE BALANCE</Text>
        <Text style={styles.balanceAmount}>{formatPkr(wallet.balance)}</Text>
        <View style={styles.badge}>
          <View style={[styles.dot, { backgroundColor: isFrozen ? "#ff4e83" : "#14ed9e" }]} />
          <Text style={styles.badgeText}>{isFrozen ? "Card Frozen" : "Card Active"}</Text>
        </View>
      </Animated.View>

      {/* Virtual Card Visualization */}
      <Animated.View entering={FadeInUp.duration(400).delay(150)} style={styles.cardContainer}>
        <View style={[styles.cardInner, isFrozen && styles.frozenOverlay]}>
          <CreditCard
            number={cardNumber.replace(/\s+/g, "")}
            name={cardholderName}
            expiry={expiry}
            cvv="819"
            focused={focusedField}
          />
        </View>

        {isFrozen && (
          <View style={styles.frozenBadgeContainer}>
            <Lock size={16} color="#0d0e12" strokeWidth={3} />
            <Text style={styles.frozenBadgeText}>FROZEN</Text>
          </View>
        )}
      </Animated.View>

      {/* Quick Action Buttons */}
      <Animated.View entering={FadeInUp.duration(400).delay(200)} style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => setDepositModalVisible(true)}
        >
          <View style={[styles.actionIconBox, { backgroundColor: "rgba(20, 237, 158, 0.1)" }]}>
            <Plus size={20} color="#14ed9e" />
          </View>
          <Text style={styles.actionText}>Add Funds</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={toggleFreeze}
          disabled={isTogglingFreeze}
        >
          <View style={[styles.actionIconBox, { backgroundColor: isFrozen ? "rgba(20, 237, 158, 0.1)" : "rgba(255, 78, 131, 0.1)" }]}>
            {isTogglingFreeze ? (
              <ActivityIndicator size="small" color={isFrozen ? "#14ed9e" : "#ff4e83"} />
            ) : isFrozen ? (
              <Unlock size={20} color="#14ed9e" />
            ) : (
              <Lock size={20} color="#ff4e83" />
            )}
          </View>
          <Text style={styles.actionText}>{isFrozen ? "Unfreeze" : "Freeze Card"}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => setShowDetails(prev => !prev)}
        >
          <View style={[styles.actionIconBox, { backgroundColor: "rgba(78, 131, 255, 0.1)" }]}>
            {showDetails ? (
              <EyeOff size={20} color="#4e83ff" />
            ) : (
              <Eye size={20} color="#4e83ff" />
            )}
          </View>
          <Text style={styles.actionText}>{showDetails ? "Hide Info" : "Card Info"}</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Card details expansion */}
      {showDetails && (
        <Animated.View entering={FadeInDown.duration(300)} style={styles.detailsCard}>
          <Text style={styles.detailsTitle}>Secure Card Details</Text>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Card Number</Text>
            <Text style={styles.detailValue}>{cardNumber}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Expiry Date</Text>
            <Text style={styles.detailValue}>{expiry}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>CVV</Text>
            <Text style={styles.detailValue}>819</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Status</Text>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: isFrozen ? "rgba(255, 78, 131, 0.14)" : "rgba(20, 237, 158, 0.14)",
              }}
            >
              <Text style={{ color: isFrozen ? "#ff4e83" : "#14ed9e", fontSize: 11, fontFamily: "Manrope_800ExtraBold" }}>
                {isFrozen ? "FROZEN" : "ACTIVE"}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              marginTop: 14,
              paddingVertical: 11,
              borderRadius: 12,
              backgroundColor: "rgba(78, 131, 255, 0.12)",
              borderWidth: 1,
              borderColor: "rgba(78, 131, 255, 0.3)",
            }}
            onPress={handleRegenerateCard}
            disabled={regenLoading}
            activeOpacity={0.8}
          >
            {regenLoading ? (
              <ActivityIndicator size="small" color="#4e83ff" />
            ) : (
              <>
                <RefreshCw size={14} color="#4e83ff" />
                <Text style={{ color: "#4e83ff", fontSize: 12.5, fontFamily: "Manrope_700Bold" }}>
                  Regenerate Virtual Card
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Virtual Card Gateway Simulator */}
          <View
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 14,
              backgroundColor: "#0d0e12",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.07)",
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <ShieldCheck size={14} color="#14ed9e" />
                <Text style={{ color: "#fcfcfc", fontSize: 12, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.4 }}>
                  VIRTUAL CARD GATEWAY TEST
                </Text>
              </View>
              <Text style={{ color: "#7e828d", fontSize: 10.5, fontFamily: "Manrope_500Medium" }}>
                Wallet + Stripe
              </Text>
            </View>

            {/* Quick FYP Demo Presets */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[
                { label: "Netflix", merchant: "Netflix", amt: "4400" },
                { label: "Spotify", merchant: "Spotify", amt: "2780" },
                { label: "Fraud Test", merchant: "XZMedia", amt: "8500" },
              ].map((preset) => {
                const active = simMerchant === preset.merchant;
                return (
                  <TouchableOpacity
                    key={preset.label}
                    onPress={() => {
                      setSimMerchant(preset.merchant);
                      setSimAmount(preset.amt);
                      setSimResult(null);
                    }}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: active ? "rgba(20, 237, 158, 0.16)" : "rgba(255,255,255,0.05)",
                      borderWidth: 1,
                      borderColor: active ? "rgba(20, 237, 158, 0.45)" : "rgba(255,255,255,0.08)",
                    }}
                  >
                    <Text
                      style={{
                        color: active ? "#14ed9e" : "#8e93a2",
                        fontSize: 11,
                        fontFamily: "Manrope_700Bold",
                      }}
                    >
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={simMerchant}
                onChangeText={setSimMerchant}
                placeholder="Merchant"
                placeholderTextColor="#4a4d58"
                style={{
                  flex: 1.4,
                  backgroundColor: "#15161d",
                  color: "#fcfcfc",
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  fontSize: 12.5,
                  fontFamily: "Manrope_600SemiBold",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                }}
              />
              <TextInput
                value={simAmount}
                onChangeText={setSimAmount}
                placeholder="Rs."
                placeholderTextColor="#4a4d58"
                keyboardType="numeric"
                style={{
                  flex: 1,
                  backgroundColor: "#15161d",
                  color: "#fcfcfc",
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  fontSize: 12.5,
                  fontFamily: "Manrope_600SemiBold",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                }}
              />
            </View>

            <TouchableOpacity
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                paddingVertical: 11,
                borderRadius: 12,
                backgroundColor: "#14ed9e",
              }}
              onPress={() => setGatewayAuthVisible(true)}
              disabled={simLoading}
              activeOpacity={0.85}
            >
              {simLoading ? (
                <ActivityIndicator size="small" color="#0d0e12" />
              ) : (
                <>
                  <ShieldCheck size={15} color="#0d0e12" />
                  <Text style={{ color: "#0d0e12", fontSize: 12.5, fontFamily: "Manrope_800ExtraBold" }}>
                    Simulate Card Charge
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {simResult && (
              <View
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 10,
                  backgroundColor: simResult.ok ? "rgba(20, 237, 158, 0.12)" : "rgba(255, 78, 131, 0.12)",
                  borderWidth: 1,
                  borderColor: simResult.ok ? "rgba(20, 237, 158, 0.35)" : "rgba(255, 78, 131, 0.35)",
                }}
              >
                <Text
                  style={{
                    color: simResult.ok ? "#14ed9e" : "#ff4e83",
                    fontSize: 12,
                    fontFamily: "Manrope_700Bold",
                    textAlign: "center",
                  }}
                >
                  {simResult.text}
                </Text>
              </View>
            )}
          </View>
        </Animated.View>
      )}

      {/* Transaction list */}
      <Animated.View entering={FadeInUp.duration(400).delay(250)} style={styles.transactionsSection}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        {walletTransactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No transactions yet.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {walletTransactions.map((item) => {
              const inflow = isInflow(item.type);
              const Icon = inflow ? TrendingUp : TrendingDown;
              const color = inflow ? "#14ed9e" : "#ff4e83";
              const badge = getTransactionBadge(item);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.transactionCard}
                  onPress={() => router.push(`/transactions/${item.id}` as any)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.flexRow, { flex: 1, paddingRight: 10 }]}>
                    <View style={[styles.iconBox, { backgroundColor: `${color}1A`, borderColor: `${color}33`, borderWidth: 1 }]}>
                      <Icon size={18} color={color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.txTitleRow}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {describeTransaction(item)}
                        </Text>
                        <View style={[styles.txBadge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.txBadgeText, { color: badge.color }]}>{badge.label}</Text>
                        </View>
                      </View>
                      <Text style={styles.itemDate}>
                        {formatTimestamp(item.createdAt)} · Bal {formatPkr(item.balanceAfter)}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={[styles.amount, { color }]}>
                      {inflow ? "+" : "-"}{formatPkr(item.amount)}
                    </Text>
                    <ChevronRight size={15} color="#7e828d" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </Animated.View>

      {/* Add Funds Modal */}
      <Modal
        visible={depositModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDepositModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIndicator} />
            <Text style={styles.modalTitle}>Deposit Funds</Text>
            <Text style={styles.modalSubtitle}>Load money onto your virtual card securely</Text>

            {depositError && (
              <View style={styles.modalError}>
                <Text style={styles.modalErrorText}>{depositError}</Text>
              </View>
            )}

            <View style={styles.inputWrapper}>
              <Text style={[styles.currencySymbol, { fontSize: 18 }]}>Rs.</Text>
              <TextInput
                style={styles.depositInput}
                placeholder="0"
                placeholderTextColor="#4a4d58"
                keyboardType="numeric"
                value={depositAmount}
                onChangeText={setDepositAmount}
                autoFocus
                selectionColor="#14ed9e"
              />
            </View>

            {/* Quick selectors */}
            <View style={styles.quickSelectRow}>
              {["1000", "2500", "5000", "10000"].map((val) => (
                <TouchableOpacity
                  key={val}
                  style={styles.quickSelectBtn}
                  onPress={() => setDepositAmount(val)}
                >
                  <Text style={styles.quickSelectText}>+{Number(val).toLocaleString()}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.modalCta, { backgroundColor: "#635bff", marginBottom: 10 }]}
              onPress={handleStripeDeposit}
              disabled={isStripeLoading}
            >
              {isStripeLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Text style={[styles.modalCtaText, { color: "#ffffff" }]}>Pay with Stripe</Text>
                  <ArrowUpRight size={18} color="#ffffff" strokeWidth={3} />
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalCta, { backgroundColor: "#14ed9e" }]}
              onPress={handleOpenLocalProviders}
              disabled={isStripeLoading}
            >
              <Text style={styles.modalCtaText}>Pay with Bank or Wallet</Text>
              <ArrowUpRight size={18} color="#0d0e12" strokeWidth={3} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => {
                setDepositAmount("");
                setDepositError(null);
                setDepositModalVisible(false);
              }}
              disabled={isStripeLoading}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <TransactionAuthModal
        visible={gatewayAuthVisible}
        title={`Authorize ${simMerchant || "Card"} Charge`}
        onClose={() => setGatewayAuthVisible(false)}
        onAuthorized={() => {
          setGatewayAuthVisible(false);
          handleSimulateGatewayCharge();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0d0e12" },
  scrollContent: { paddingHorizontal: 20, paddingTop: 64, paddingBottom: 100 },
  centerContent: { justifyContent: "center", alignItems: "center" },
  errorState: { paddingHorizontal: 32, gap: 16 },
  errorStateText: { color: "#7e828d", fontSize: 14, textAlign: "center", fontFamily: "Manrope_500Medium" },
  retryButton: { backgroundColor: "#14ed9e", paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  retryButtonText: { color: "#0d0e12", fontSize: 14, fontFamily: "Manrope_700Bold" },
  header: { marginBottom: 20 },
  title: { fontSize: 28, fontWeight: "bold", color: "#fcfcfc", fontFamily: "Manrope_800ExtraBold" },
  subtitle: { color: "#7e828d", fontSize: 13, marginTop: 4, fontFamily: "Manrope_400Regular" },

  actionErrorBanner: {
    backgroundColor: "rgba(245, 34, 34, 0.15)",
    borderWidth: 1,
    borderColor: "#f52222",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  actionErrorText: {
    color: "#ff4e83",
    fontSize: 13,
    fontFamily: "Manrope_500Medium",
    textAlign: "center",
  },

  balanceCard: {
    backgroundColor: "#15161d",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#22232d",
    marginBottom: 20,
  },
  balanceLabel: {
    color: "#7e828d",
    fontSize: 10,
    fontFamily: "Manrope_800ExtraBold",
    letterSpacing: 1,
  },
  balanceAmount: {
    color: "#14ed9e",
    fontSize: 36,
    fontFamily: "Manrope_800ExtraBold",
    marginTop: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.03)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 12,
    borderWidth: 0.5,
    borderColor: "rgba(255,255,255,0.08)",
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { color: "#7e828d", fontSize: 11, fontFamily: "Manrope_500Medium" },

  cardContainer: {
    width: "100%",
    marginBottom: 16,
  },
  cardInner: {
    width: "100%",
  },
  frozenOverlay: {
    opacity: 0.35,
  },
  frozenBadgeContainer: {
    position: "absolute",
    top: "40%",
    backgroundColor: "#ff4e83",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    shadowColor: "#ff4e83",
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5,
  },
  frozenBadgeText: {
    color: "#0d0e12",
    fontSize: 13,
    fontFamily: "Manrope_800ExtraBold",
    letterSpacing: 0.5,
  },

  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: "#15161d",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#22232d",
    gap: 8,
  },
  actionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: {
    color: "#fcfcfc",
    fontSize: 12,
    fontFamily: "Manrope_700Bold",
  },

  detailsCard: {
    backgroundColor: "#15161d",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#22232d",
    gap: 12,
    marginBottom: 24,
  },
  detailsTitle: {
    color: "#fcfcfc",
    fontSize: 14,
    fontFamily: "Manrope_700Bold",
    borderBottomWidth: 1,
    borderBottomColor: "#22232d",
    paddingBottom: 8,
    marginBottom: 4,
  },
  detailItem: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  detailLabel: {
    color: "#7e828d",
    fontSize: 12,
    fontFamily: "Manrope_500Medium",
  },
  detailValue: {
    color: "#fcfcfc",
    fontSize: 12,
    fontFamily: "Manrope_700Bold",
  },

  transactionsSection: {},
  sectionTitle: {
    color: "#fcfcfc",
    fontSize: 16,
    fontFamily: "Manrope_700Bold",
    marginBottom: 16,
  },
  emptyState: {
    backgroundColor: "rgba(35, 36, 47, 0.6)",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
  },
  emptyStateText: {
    color: "#7e828d",
    fontSize: 13,
    fontFamily: "Manrope_400Regular",
  },
  list: { gap: 12 },
  transactionCard: {
    backgroundColor: "#15161d",
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  flexRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  txTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },
  itemTitle: {
    color: "#fcfcfc",
    fontSize: 14,
    fontFamily: "Manrope_700Bold",
    flexShrink: 1,
  },
  txBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  txBadgeText: {
    fontSize: 10,
    fontFamily: "Manrope_800ExtraBold",
  },
  itemDate: {
    color: "#7e828d",
    fontSize: 11,
    fontFamily: "Manrope_500Medium",
  },
  amount: {
    fontSize: 15,
    fontFamily: "Manrope_800ExtraBold",
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#15161d",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderColor: "#24252e",
  },
  modalIndicator: {
    width: 40,
    height: 4,
    backgroundColor: "#24252e",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: {
    color: "#fcfcfc",
    fontSize: 20,
    fontFamily: "Manrope_800ExtraBold",
    textAlign: "center",
  },
  modalSubtitle: {
    color: "#7e828d",
    fontSize: 13,
    fontFamily: "Manrope_400Regular",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
  },
  modalError: {
    backgroundColor: "rgba(245, 34, 34, 0.1)",
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
    borderWidth: 0.5,
    borderColor: "rgba(245,34,34,0.2)",
  },
  modalErrorText: {
    color: "#ff4e83",
    fontSize: 12,
    textAlign: "center",
    fontFamily: "Manrope_500Medium",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0d0e12",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#22232d",
    paddingHorizontal: 20,
    height: 64,
    marginBottom: 16,
  },
  currencySymbol: {
    color: "#14ed9e",
    fontSize: 24,
    fontFamily: "Manrope_800ExtraBold",
    marginRight: 8,
  },
  depositInput: {
    flex: 1,
    color: "#fcfcfc",
    fontSize: 24,
    fontFamily: "Manrope_800ExtraBold",
    // @ts-ignore
    outlineStyle: "none",
  },
  quickSelectRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 24,
  },
  quickSelectBtn: {
    flex: 1,
    backgroundColor: "#23242f",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  quickSelectText: {
    color: "#fcfcfc",
    fontSize: 13,
    fontFamily: "Manrope_600SemiBold",
  },
  modalCta: {
    backgroundColor: "#14ed9e",
    height: 54,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#14ed9e",
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  modalCtaText: {
    color: "#0d0e12",
    fontSize: 16,
    fontFamily: "Manrope_800ExtraBold",
  },
  modalCancel: {
    alignItems: "center",
    paddingVertical: 14,
    marginTop: 8,
  },
  modalCancelText: {
    color: "#7e828d",
    fontSize: 14,
    fontFamily: "Manrope_600SemiBold",
  },
  pkTabRow: {
    flexDirection: "row",
    backgroundColor: "#0d0e12",
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  pkTabBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: "center" },
  pkTabBtnActive: { backgroundColor: "#14ed9e" },
  pkTabText: { color: "#7e828d", fontSize: 12.5, fontFamily: "Manrope_700Bold" },
  pkTabTextActive: { color: "#0d0e12", fontFamily: "Manrope_800ExtraBold" },
  providerList: { gap: 10, paddingBottom: 14 },
  providerCard: {
    width: 96,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: "#0d0e12",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    gap: 6,
  },
  providerName: { color: "#fcfcfc", fontSize: 11, fontFamily: "Manrope_700Bold", textAlign: "center" },
  pkInput: {
    backgroundColor: "#0d0e12",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    color: "#fcfcfc",
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    fontFamily: "Manrope_600SemiBold",
    marginBottom: 12,
  },
  demoOtpText: {
    color: "#14ed9e",
    fontSize: 12,
    fontFamily: "Manrope_700Bold",
    textAlign: "center",
    marginBottom: 8,
  },
});
