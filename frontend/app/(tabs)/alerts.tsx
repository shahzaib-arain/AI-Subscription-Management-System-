import { useState, useMemo } from "react";
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
} from "react-native";
import { useRouter } from "expo-router";
import {
  ShieldAlert,
  ShieldCheck,
  Ban,
  Lock,
  CheckCircle2,
  X,
  ArrowUpRight,
} from "lucide-react-native";
import { useSubscriptions } from "../../context/SubscriptionsContext";
import { useAuth } from "../../context/AuthContext";
import { AlertData } from "../../services/api";
import AlertCard from "../../components/ui/AlertCard";
import MerchantLinkButton from "../../components/ui/MerchantLinkButton";
import { formatRelativeTime } from "../../utils/date";

type FilterKey = "ALL" | "UNREAD" | "HIGH" | "RESOLVED";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "UNREAD", label: "Unread" },
  { key: "HIGH", label: "High Risk" },
  { key: "RESOLVED", label: "Resolved" },
];

export default function AlertsPage() {
  const router = useRouter();
  const {
    alerts,
    loading,
    error,
    refresh,
    markAlertRead,
    resolveAlert,
    cancelSubscription,
    confirmRenewal,
  } = useSubscriptions();
  const { wallet, freezeWallet } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [selectedAlert, setSelectedAlert] = useState<AlertData | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const unreadCount = alerts.filter((a) => !a.read && !a.resolved).length;
  const highRiskCount = alerts.filter((a) => a.severity === "HIGH" && !a.resolved).length;
  const resolvedCount = alerts.filter((a) => a.resolved).length;

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (filter === "UNREAD") return !a.read && !a.resolved;
      if (filter === "HIGH") return a.severity === "HIGH" && !a.resolved;
      if (filter === "RESOLVED") return a.resolved;
      return true;
    });
  }, [alerts, filter]);

  const openAlertDetail = (alert: AlertData) => {
    setSelectedAlert(alert);
    if (!alert.read) {
      markAlertRead(alert.id).catch(() => {});
    }
  };

  const handleDismiss = async (alert: AlertData) => {
    setActionBusy(true);
    try {
      await resolveAlert(alert.id, "DISMISSED");
      if (selectedAlert?.id === alert.id) {
        setSelectedAlert(null);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmRenewal = async (alert: AlertData) => {
    if (!alert.subscriptionId) return;
    setActionBusy(true);
    try {
      await confirmRenewal(alert.subscriptionId);
      await resolveAlert(alert.id, "CONFIRMED");
      setSelectedAlert(null);
    } finally {
      setActionBusy(false);
    }
  };

  const handleBlockSubscription = async (alert: AlertData) => {
    if (!alert.subscriptionId) return;
    setActionBusy(true);
    try {
      await cancelSubscription(alert.subscriptionId);
      await resolveAlert(alert.id, "BLOCKED");
      setSelectedAlert(null);
    } finally {
      setActionBusy(false);
    }
  };

  const handleFreezeCard = async (alert: AlertData) => {
    setActionBusy(true);
    try {
      if (wallet && !wallet.frozen) {
        await freezeWallet();
      }
      await resolveAlert(alert.id, "CARD_FROZEN");
      setSelectedAlert(null);
    } finally {
      setActionBusy(false);
    }
  };

  if (loading && alerts.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator color="#14ed9e" size="large" />
      </View>
    );
  }

  if (error && alerts.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent, styles.errorState]}>
        <Text style={styles.errorStateText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refresh}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#14ed9e" />}
      >
        <View style={styles.headerRow}>
          <Text style={styles.title}>Fraud & Anomalies</Text>
          {unreadCount > 0 && (
            <View style={styles.badgeCount}>
              <Text style={styles.badgeText}>{unreadCount} new</Text>
            </View>
          )}
        </View>

        {/* Risk Summary Banner */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryIconBox}>
            {highRiskCount > 0 ? (
              <ShieldAlert size={24} color="#f52222" />
            ) : (
              <ShieldCheck size={24} color="#14ed9e" />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>
              {highRiskCount > 0
                ? `${highRiskCount} High-Risk Anomal${highRiskCount === 1 ? "y" : "ies"}`
                : "Account Shield Active"}
            </Text>
            <Text style={styles.summarySub}>
              {unreadCount} unread · {resolvedCount} resolved
            </Text>
          </View>
        </View>

        {/* Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(f.key)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {filteredAlerts.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No alerts in this view — everything looks normal.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filteredAlerts.map((alert, i) => (
              <AlertCard
                key={alert.id}
                alert={alert}
                index={i}
                onPress={() => openAlertDetail(alert)}
                onDismiss={() => handleDismiss(alert)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Alert Detail & Action Modal */}
      <Modal
        visible={selectedAlert !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedAlert(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedAlert(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            {selectedAlert && (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalBadge}>
                    <Text style={styles.modalBadgeText}>
                      {selectedAlert.severity} RISK · {selectedAlert.type}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedAlert(null)} hitSlop={8}>
                    <X size={20} color="#7e828d" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalTitle}>{selectedAlert.title}</Text>
                <Text style={styles.modalTime}>{formatRelativeTime(selectedAlert.createdAt)}</Text>
                <Text style={styles.modalDesc}>{selectedAlert.description}</Text>

                {selectedAlert.websiteUrl && (
                  <View style={{ marginTop: 12, alignItems: "flex-start" }}>
                    <MerchantLinkButton
                      url={selectedAlert.websiteUrl}
                      merchantName={selectedAlert.subscriptionName ?? undefined}
                      label="View Site"
                    />
                  </View>
                )}

                <View style={styles.modalActions}>
                  {selectedAlert.type === "RENEWAL_REMINDER" && selectedAlert.subscriptionId && !selectedAlert.resolved && (
                    <TouchableOpacity
                      style={styles.safeBtn}
                      disabled={actionBusy}
                      onPress={() => handleConfirmRenewal(selectedAlert)}
                    >
                      <CheckCircle2 size={16} color="#0d0e12" />
                      <Text style={styles.safeBtnText}>Confirm & Continue Renewal</Text>
                    </TouchableOpacity>
                  )}

                  {selectedAlert.subscriptionId && (
                    <TouchableOpacity
                      style={styles.dangerBtn}
                      disabled={actionBusy}
                      onPress={() => handleBlockSubscription(selectedAlert)}
                    >
                      <Ban size={16} color="#f52222" />
                      <Text style={styles.dangerBtnText}>
                        {selectedAlert.type === "RENEWAL_REMINDER" ? "Cancel Before Charge" : "Block Subscription"}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {selectedAlert.type === "FRAUD" && (
                    <TouchableOpacity
                      style={styles.warnBtn}
                      disabled={actionBusy}
                      onPress={() => handleFreezeCard(selectedAlert)}
                    >
                      <Lock size={16} color="#ffd11a" />
                      <Text style={styles.warnBtnText}>Freeze Virtual Card</Text>
                    </TouchableOpacity>
                  )}

                  {selectedAlert.subscriptionId && (
                    <TouchableOpacity
                      style={styles.secondaryBtn}
                      onPress={() => {
                        const subId = selectedAlert.subscriptionId;
                        setSelectedAlert(null);
                        router.push(`/subscriptions/${subId}` as any);
                      }}
                    >
                      <ArrowUpRight size={16} color="#fcfcfc" />
                      <Text style={styles.secondaryBtnText}>Open Subscription</Text>
                    </TouchableOpacity>
                  )}

                  {!selectedAlert.resolved && (
                    <TouchableOpacity
                      style={styles.safeBtn}
                      disabled={actionBusy}
                      onPress={() => handleDismiss(selectedAlert)}
                    >
                      <CheckCircle2 size={16} color="#0d0e12" />
                      <Text style={styles.safeBtnText}>Mark Safe & Resolve</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0d0e12" },
  centerContent: { justifyContent: "center", alignItems: "center" },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 110 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  title: { color: "#fcfcfc", fontSize: 28, fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.5 },
  badgeCount: { backgroundColor: "rgba(20, 237, 158, 0.14)", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  badgeText: { color: "#14ed9e", fontSize: 12, fontFamily: "Manrope_700Bold" },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    backgroundColor: "#15161d",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    marginBottom: 16,
  },
  summaryIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitle: { color: "#fcfcfc", fontSize: 16, fontFamily: "Manrope_700Bold" },
  summarySub: { color: "#7e828d", fontSize: 13, fontFamily: "Manrope_500Medium", marginTop: 2 },
  filterRow: { gap: 8, paddingBottom: 16 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#15161d",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  filterChipActive: {
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    borderColor: "rgba(20, 237, 158, 0.35)",
  },
  filterText: { color: "#7e828d", fontSize: 13, fontFamily: "Manrope_600SemiBold" },
  filterTextActive: { color: "#14ed9e", fontFamily: "Manrope_700Bold" },
  list: { gap: 12 },
  emptyState: { padding: 32, alignItems: "center" },
  emptyStateText: { color: "#7e828d", fontSize: 14, fontFamily: "Manrope_500Medium", textAlign: "center" },
  errorState: { paddingHorizontal: 32, gap: 16 },
  errorStateText: { color: "#f52222", fontSize: 14, textAlign: "center", fontFamily: "Manrope_500Medium" },
  retryButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: "#14ed9e" },
  retryButtonText: { color: "#0d0e12", fontFamily: "Manrope_700Bold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalSheet: {
    backgroundColor: "#15161d",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 36,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  modalBadge: { backgroundColor: "rgba(245, 34, 34, 0.14)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  modalBadgeText: { color: "#f52222", fontSize: 11, fontFamily: "Manrope_800ExtraBold" },
  modalTitle: { color: "#fcfcfc", fontSize: 20, fontFamily: "Manrope_800ExtraBold" },
  modalTime: { color: "#7e828d", fontSize: 12, fontFamily: "Manrope_500Medium", marginTop: 4 },
  modalDesc: { color: "#c2c6d1", fontSize: 14, lineHeight: 22, fontFamily: "Manrope_400Regular", marginTop: 12 },
  modalActions: { gap: 10, marginTop: 22 },
  dangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "rgba(245, 34, 34, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 34, 34, 0.3)",
  },
  dangerBtnText: { color: "#f52222", fontSize: 14, fontFamily: "Manrope_700Bold" },
  warnBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "rgba(255, 209, 26, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 209, 26, 0.3)",
  },
  warnBtnText: { color: "#ffd11a", fontSize: 14, fontFamily: "Manrope_700Bold" },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  secondaryBtnText: { color: "#fcfcfc", fontSize: 14, fontFamily: "Manrope_700Bold" },
  safeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#14ed9e",
  },
  safeBtnText: { color: "#0d0e12", fontSize: 14, fontFamily: "Manrope_800ExtraBold" },
});
