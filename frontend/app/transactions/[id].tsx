import { useRef, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeInUp, FadeInDown, FadeOutUp } from "react-native-reanimated";
import { ArrowLeft, CheckCircle2, Share2, Download, Receipt, ExternalLink, ShieldCheck } from "lucide-react-native";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import * as MediaLibrary from "expo-media-library";
import * as FileSystem from "expo-file-system/legacy";
import { useAuth } from "../../context/AuthContext";
import { useSubscriptions } from "../../context/SubscriptionsContext";
import { useAutoDismiss } from "../../hooks/use-auto-dismiss";
import { formatTimestamp } from "../../utils/date";
import { formatPkr } from "../../utils/currency";

function cleanDescription(desc?: string | null, type?: string): string {
  if (!desc) return type ? type.charAt(0) + type.slice(1).toLowerCase() : "Transaction";
  return desc.replace(/\s*\(cs_[^)]+\)/gi, "").replace(/^Stripe top-up$/i, "Stripe Wallet Top-Up");
}

function resolveTypeLabel(desc: string, type: string): string {
  const lower = desc.toLowerCase();
  if (lower.includes("auto-renewal")) return "Auto-Renewal";
  if (lower.includes("renew")) return "Manual Renewal";
  if (lower.includes("subscribed")) return "Subscription Activation";
  if (lower.includes("stripe")) return "Stripe Top-Up";
  if (type === "DEPOSIT") return "Wallet Deposit";
  if (type === "REFUND") return "Refund";
  return "Wallet Charge";
}

export default function TransactionInvoicePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, walletTransactions } = useAuth();
  const { subscriptions } = useSubscriptions();

  const receiptRef = useRef<any>(null);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  useAutoDismiss(feedback, () => setFeedback(null));
  useAutoDismiss(errorMsg, () => setErrorMsg(null));

  const tx = walletTransactions.find((t) => String(t.id) === String(id));

  if (!tx) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={styles.emptyText}>Invoice not found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color="#7e828d" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isInflow = tx.type === "DEPOSIT" || tx.type === "REFUND";
  const desc = cleanDescription(tx.description, tx.type);
  const typeLabel = resolveTypeLabel(desc, tx.type);
  const invoiceNo = `INV-${String(tx.id).padStart(5, "0")}`;
  const methodLabel =
    tx.paymentMethod ||
    (desc.toLowerCase().includes("stripe")
      ? "Stripe Checkout"
      : isInflow
      ? "NeuroPay Wallet"
      : "NeuroPay Wallet + Stripe");

  const matchedSub = subscriptions.find((s) =>
    desc.toLowerCase().includes(s.merchantName.toLowerCase())
  );

  const captureReceiptImage = async (): Promise<string> => {
    if (!receiptRef.current) {
      throw new Error("Receipt view is not ready.");
    }
    return await captureRef(receiptRef.current, {
      format: "png",
      quality: 1,
      result: "tmpfile",
    });
  };

  const handleSaveReceipt = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setSaving(true);
    try {
      const uri = await captureReceiptImage();
      let savedViaMediaLibrary = false;
      try {
        const { status } = await MediaLibrary.requestPermissionsAsync(true);
        if (status === "granted") {
          await MediaLibrary.saveToLibraryAsync(uri);
          savedViaMediaLibrary = true;
        }
      } catch {
        // Expo Go on Android restricts MediaLibrary permissions; fall back to SAF below.
      }

      if (savedViaMediaLibrary) {
        setFeedback("Receipt saved to your Photos / Gallery.");
        return;
      }

      const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg("Please select a folder (e.g. Downloads) to save the receipt.");
        return;
      }
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
        perm.directoryUri,
        `NeuroPay_${invoiceNo}.png`,
        "image/png"
      );
      await FileSystem.writeAsStringAsync(destUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      setFeedback(`Saved NeuroPay_${invoiceNo}.png to your selected folder.`);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not save receipt image.");
    } finally {
      setSaving(false);
    }
  };

  const handleShareReceipt = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setSharing(true);
    try {
      const uri = await captureReceiptImage();
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        setErrorMsg("Sharing is not available on this device.");
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: `NeuroPay Receipt (${invoiceNo})`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not share receipt image.");
    } finally {
      setSharing(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
        <ArrowLeft size={18} color="#7e828d" />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>

      {feedback && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.successBanner}>
          <Text style={styles.successBannerText}>{feedback}</Text>
        </Animated.View>
      )}
      {errorMsg && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorMsg}</Text>
        </Animated.View>
      )}

      {/* Capturable Branded Receipt Card */}
      <Animated.View entering={FadeInUp.duration(350)}>
        <View ref={receiptRef} collapsable={false} style={styles.receiptSheet}>
          <View style={styles.brandHeader}>
            <View style={styles.brandLeft}>
              <View style={styles.iconCircle}>
                <Receipt size={20} color="#14ed9e" />
              </View>
              <View>
                <Text style={styles.brandName}>NeuroPay</Text>
                <Text style={styles.brandTag}>OFFICIAL PAYMENT RECEIPT</Text>
              </View>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: isInflow ? "rgba(20, 237, 158, 0.14)" : "rgba(99, 91, 255, 0.16)" },
              ]}
            >
              <CheckCircle2 size={12} color={isInflow ? "#14ed9e" : "#8c85ff"} />
              <Text style={[styles.statusText, { color: isInflow ? "#14ed9e" : "#8c85ff" }]}>
                {isInflow ? "CREDITED" : "PAID"}
              </Text>
            </View>
          </View>

          <View style={styles.amountBlock}>
            <Text style={[styles.amountText, { color: isInflow ? "#14ed9e" : "#fcfcfc" }]}>
              {isInflow ? "+" : "-"}{formatPkr(tx.amount)}
            </Text>
            <Text style={styles.descTitle}>{desc}</Text>
            <Text style={styles.invoiceSub}>
              {invoiceNo} · {formatTimestamp(tx.createdAt)}
            </Text>
          </View>

          <View style={styles.dashedDivider} />

          <View style={styles.rowsContainer}>
            <View style={styles.row}>
              <Text style={styles.label}>Invoice Number</Text>
              <Text style={styles.value}>{invoiceNo}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Account Holder</Text>
              <Text style={styles.value}>{user?.fullName || "User"}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Transaction Type</Text>
              <Text style={styles.value}>{typeLabel}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Payment Method</Text>
              <Text style={styles.value}>{methodLabel}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Balance After</Text>
              <Text style={[styles.value, { color: "#14ed9e" }]}>{formatPkr(tx.balanceAfter)}</Text>
            </View>
            {tx.externalRef && (
              <View style={styles.row}>
                <Text style={styles.label}>Stripe Reference</Text>
                <Text style={[styles.value, { maxWidth: "56%" }]} numberOfLines={1} ellipsizeMode="middle">
                  {tx.externalRef}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.receiptFooter}>
            <ShieldCheck size={13} color="#14ed9e" />
            <Text style={styles.footerText}>Verified by NeuroPay Smart Wallet</Text>
          </View>
        </View>
      </Animated.View>

      {/* Action Buttons */}
      <Animated.View entering={FadeInUp.duration(350).delay(120)} style={styles.actions}>
        <View style={styles.dualBtnRow}>
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSaveReceipt}
            disabled={saving || sharing}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#fcfcfc" />
            ) : (
              <>
                <Download size={16} color="#fcfcfc" />
                <Text style={styles.saveBtnText}>Save Receipt</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionPrimaryBtn}
            onPress={handleShareReceipt}
            disabled={sharing || saving}
            activeOpacity={0.85}
          >
            {sharing ? (
              <ActivityIndicator size="small" color="#0d0e12" />
            ) : (
              <>
                <Share2 size={16} color="#0d0e12" />
                <Text style={styles.actionPrimaryText}>Share Receipt</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {matchedSub && (
          <TouchableOpacity
            style={styles.subLinkBtn}
            onPress={() => router.push(`/subscriptions/${matchedSub.id}` as any)}
          >
            <ExternalLink size={15} color="#14ed9e" />
            <Text style={styles.subLinkText}>View {matchedSub.merchantName} Subscription</Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0d0e12" },
  centerContent: { justifyContent: "center", alignItems: "center", padding: 24 },
  scrollContent: { padding: 20, paddingTop: 52, paddingBottom: 48 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 18 },
  backText: { color: "#7e828d", fontSize: 14, fontFamily: "Manrope_500Medium" },
  emptyText: { color: "#7e828d", fontSize: 15, fontFamily: "Manrope_600SemiBold", marginBottom: 16 },
  successBanner: {
    backgroundColor: "rgba(20, 237, 158, 0.14)",
    borderWidth: 1,
    borderColor: "#14ed9e",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  successBannerText: { color: "#14ed9e", fontSize: 13, fontFamily: "Manrope_600SemiBold", textAlign: "center" },
  errorBanner: {
    backgroundColor: "rgba(245, 34, 34, 0.14)",
    borderWidth: 1,
    borderColor: "#f52222",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorBannerText: { color: "#ff4e83", fontSize: 13, fontFamily: "Manrope_600SemiBold", textAlign: "center" },
  receiptSheet: {
    backgroundColor: "#15161d",
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 20,
  },
  brandHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  brandLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: { color: "#fcfcfc", fontSize: 16, fontFamily: "Manrope_800ExtraBold" },
  brandTag: { color: "#7e828d", fontSize: 9.5, fontFamily: "Manrope_700Bold", letterSpacing: 0.8 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusText: { fontSize: 10.5, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.6 },
  amountBlock: { alignItems: "center", paddingVertical: 8 },
  amountText: { fontSize: 38, fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.5 },
  descTitle: { color: "#fcfcfc", fontSize: 16, fontFamily: "Manrope_700Bold", marginTop: 6, textAlign: "center" },
  invoiceSub: { color: "#7e828d", fontSize: 12, fontFamily: "Manrope_500Medium", marginTop: 4 },
  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.12)",
    marginVertical: 18,
  },
  rowsContainer: { gap: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { color: "#7e828d", fontSize: 13, fontFamily: "Manrope_500Medium" },
  value: { color: "#fcfcfc", fontSize: 13, fontFamily: "Manrope_700Bold" },
  receiptFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
  },
  footerText: { color: "#7e828d", fontSize: 11.5, fontFamily: "Manrope_600SemiBold" },
  actions: { gap: 12 },
  dualBtnRow: { flexDirection: "row", gap: 12 },
  saveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    backgroundColor: "#15161d",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  saveBtnText: { color: "#fcfcfc", fontSize: 14, fontFamily: "Manrope_700Bold" },
  actionPrimaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    backgroundColor: "#14ed9e",
  },
  actionPrimaryText: { color: "#0d0e12", fontSize: 14, fontFamily: "Manrope_800ExtraBold" },
  subLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: "rgba(20, 237, 158, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.25)",
  },
  subLinkText: { color: "#14ed9e", fontSize: 13.5, fontFamily: "Manrope_700Bold" },
});
