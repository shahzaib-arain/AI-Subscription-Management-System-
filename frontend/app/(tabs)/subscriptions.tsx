import { useState, useMemo, useEffect } from "react";
import {
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeInUp } from "react-native-reanimated";
import { Search, Plus, CreditCard, Sparkles, ChevronRight, RefreshCw } from "lucide-react-native";
import { useSubscriptions } from "../../context/SubscriptionsContext";
import { statusColor, statusLabel, cycleSuffix } from "../../utils/subscription";
import { formatPkr } from "../../utils/currency";
import MerchantLogo from "../../components/ui/MerchantLogo";
import MerchantLinkButton from "../../components/ui/MerchantLinkButton";
import RenewalCountdown from "../../components/ui/RenewalCountdown";

type SegmentMode = "INTEGRATED" | "NOT_INTEGRATED";
const STATUS_FILTERS = ["All", "Active", "Paused", "Flagged", "Cancelled"] as const;

export default function SubscriptionsPage() {
  const router = useRouter();
  const { subscriptions, plans, loading, error, refresh } = useSubscriptions();

  const [segment, setSegment] = useState<SegmentMode>("NOT_INTEGRATED");
  const [segmentInitialized, setSegmentInitialized] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!loading && !segmentInitialized) {
      setSegment(subscriptions.length > 0 ? "INTEGRATED" : "NOT_INTEGRATED");
      setSegmentInitialized(true);
    }
  }, [loading, subscriptions.length, segmentInitialized]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  // Active/integrated merchant names on user's card (excluding cancelled)
  const integratedNames = useMemo(() => {
    return new Set(
      subscriptions
        .filter((s) => s.status !== "CANCELLED")
        .map((s) => s.merchantName.toLowerCase())
    );
  }, [subscriptions]);

  // Group plans into unique platforms not yet integrated on the user's card
  const notIntegratedSites = useMemo(() => {
    const map = new Map<
      string,
      {
        merchantName: string;
        logoEmoji: string | null;
        logoUrl?: string | null;
        websiteUrl?: string | null;
        category: string;
        minPrice: number;
        planCount: number;
      }
    >();

    for (const plan of plans) {
      if (integratedNames.has(plan.merchantName.toLowerCase())) continue;
      const existing = map.get(plan.merchantName);
      if (existing) {
        existing.minPrice = Math.min(existing.minPrice, plan.price);
        existing.planCount += 1;
      } else {
        map.set(plan.merchantName, {
          merchantName: plan.merchantName,
          logoEmoji: plan.logoEmoji,
          logoUrl: plan.logoUrl,
          websiteUrl: plan.websiteUrl,
          category: plan.category ?? "Other",
          minPrice: plan.price,
          planCount: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.merchantName.localeCompare(b.merchantName));
  }, [plans, integratedNames]);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    notIntegratedSites.forEach((s) => set.add(s.category));
    return Array.from(set);
  }, [notIntegratedSites]);

  const filteredIntegrated = useMemo(() => {
    return subscriptions.filter((sub) => {
      const matchesSearch = sub.merchantName.toLowerCase().includes(search.toLowerCase());
      const matchesTab = statusFilter === "All" || sub.status === statusFilter.toUpperCase();
      return matchesSearch && matchesTab;
    });
  }, [subscriptions, search, statusFilter]);

  const filteredNotIntegrated = useMemo(() => {
    return notIntegratedSites.filter((site) => {
      const matchesSearch =
        site.merchantName.toLowerCase().includes(search.toLowerCase()) ||
        site.category.toLowerCase().includes(search.toLowerCase());
      const matchesCat = categoryFilter === "All" || site.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [notIntegratedSites, search, categoryFilter]);

  if (loading && subscriptions.length === 0 && plans.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator color="#14ed9e" size="large" />
      </View>
    );
  }

  if (error && subscriptions.length === 0) {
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#14ed9e" />}
    >
      <View style={styles.header}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={styles.title}>Subscriptions</Text>
          <Text style={styles.subtitle}>Manage your active plans and discover new services</Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push("/marketplace" as any)}
          hitSlop={8}
        >
          <Plus size={20} color="#0d0e12" strokeWidth={3} />
        </TouchableOpacity>
      </View>

      {/* Segmented Switcher: Subscribed vs Discover */}
      <View style={styles.segmentContainer}>
        <TouchableOpacity
          style={[styles.segmentBtn, segment === "INTEGRATED" && styles.segmentBtnActive]}
          onPress={() => setSegment("INTEGRATED")}
        >
          <CreditCard size={15} color={segment === "INTEGRATED" ? "#0d0e12" : "#7e828d"} />
          <Text style={[styles.segmentText, segment === "INTEGRATED" && styles.segmentTextActive]}>
            Subscribed
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, segment === "NOT_INTEGRATED" && styles.segmentBtnActive]}
          onPress={() => setSegment("NOT_INTEGRATED")}
        >
          <Sparkles size={15} color={segment === "NOT_INTEGRATED" ? "#0d0e12" : "#7e828d"} />
          <Text style={[styles.segmentText, segment === "NOT_INTEGRATED" && styles.segmentTextActive]}>
            Discover
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Search size={16} color="#7e828d" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={
            segment === "INTEGRATED" ? "Search active subscriptions..." : "Search 20+ platforms & plans..."
          }
          placeholderTextColor="#7e828d"
          style={styles.searchInput}
        />
      </View>

      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
        {(segment === "INTEGRATED" ? STATUS_FILTERS : categories).map((chip) => {
          const active = segment === "INTEGRATED" ? statusFilter === chip : categoryFilter === chip;
          return (
            <TouchableOpacity
              key={chip}
              onPress={() => (segment === "INTEGRATED" ? setStatusFilter(chip) : setCategoryFilter(chip))}
              style={[styles.tabButton, active && styles.tabButtonActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{chip}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Content */}
      {segment === "INTEGRATED" ? (
        filteredIntegrated.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              {subscriptions.length === 0
                ? "No active subscriptions yet. Fund your wallet and pick a platform under Discover to get started."
                : "No subscriptions match this filter."}
            </Text>
            {subscriptions.length === 0 && (
              <TouchableOpacity
                style={{
                  marginTop: 14,
                  backgroundColor: "#14ed9e",
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                  borderRadius: 12,
                }}
                onPress={() => setSegment("NOT_INTEGRATED")}
              >
                <Text style={{ color: "#0d0e12", fontSize: 13, fontFamily: "Manrope_800ExtraBold" }}>
                  Browse Discover Platforms
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.list}>
            {filteredIntegrated.map((sub, i) => (
              <Animated.View key={sub.id} entering={FadeInUp.duration(350).delay(i * 50)}>
                <TouchableOpacity
                  style={styles.card}
                  onPress={() => router.push(`/subscriptions/${sub.id}` as any)}
                  activeOpacity={0.85}
                >
                  <View style={styles.cardLeft}>
                    <MerchantLogo logoUrl={sub.logoUrl} logoEmoji={sub.logoEmoji} size={46} />
                    <View style={{ flex: 1 }}>
                      <View style={styles.nameRow}>
                        <Text style={styles.subName} numberOfLines={1}>
                          {sub.merchantName}
                        </Text>
                        {sub.planName && (
                          <View style={styles.planPill}>
                            <Text style={styles.planPillText}>{sub.planName}</Text>
                          </View>
                        )}
                        {sub.status !== "ACTIVE" && (
                          <View style={[styles.badge, { backgroundColor: `${statusColor(sub.status)}26` }]}>
                            <Text style={[styles.badgeText, { color: statusColor(sub.status) }]}>
                              {statusLabel(sub.status)}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.subCategory}>
                        {sub.category ?? "General"} · {sub.billingCycle.toLowerCase()}
                      </Text>
                      <View style={styles.metaBadgesRow}>
                        {sub.status === "ACTIVE" && (
                          <RenewalCountdown
                            targetDateIso={sub.nextRenewalAt}
                            fallbackDate={sub.nextPaymentDate}
                            compact
                          />
                        )}
                        <View style={styles.autoRenewPill}>
                          <RefreshCw size={9} color={sub.autoRenew ? "#14ed9e" : "#7e828d"} />
                          <Text style={[styles.autoRenewText, { color: sub.autoRenew ? "#14ed9e" : "#7e828d" }]}>
                            {sub.autoRenew ? "Auto" : "Manual"}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={styles.amountCol}>
                    <Text style={styles.subAmount}>{formatPkr(sub.amount)}</Text>
                    <Text style={styles.subCycle}>/{cycleSuffix(sub.billingCycle)}</Text>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>
        )
      ) : filteredNotIntegrated.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>All matching platforms are already integrated on your card!</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {filteredNotIntegrated.map((site, i) => (
            <Animated.View key={site.merchantName} entering={FadeInUp.duration(350).delay(i * 40)}>
              <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(`/marketplace/${encodeURIComponent(site.merchantName)}` as any)}
                activeOpacity={0.85}
              >
                <View style={styles.cardLeft}>
                  <MerchantLogo logoUrl={site.logoUrl} logoEmoji={site.logoEmoji} size={46} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <Text style={styles.subName}>{site.merchantName}</Text>
                    </View>
                    <Text style={styles.subCategory}>
                      {site.category} · {site.planCount} plan{site.planCount > 1 ? "s" : ""} · From {formatPkr(site.minPrice)}
                    </Text>
                    <View style={{ marginTop: 6, flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <MerchantLinkButton url={site.websiteUrl} merchantName={site.merchantName} label="View Site" />
                    </View>
                  </View>
                </View>
                <ChevronRight size={18} color="#7e828d" />
              </TouchableOpacity>
            </Animated.View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0d0e12" },
  centerContent: { justifyContent: "center", alignItems: "center" },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 110 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  title: { color: "#fcfcfc", fontSize: 28, fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.5 },
  subtitle: { color: "#7e828d", fontSize: 12.5, fontFamily: "Manrope_500Medium", marginTop: 2 },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#14ed9e",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  segmentContainer: {
    flexDirection: "row",
    backgroundColor: "#15161d",
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    marginBottom: 14,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  segmentBtnActive: {
    backgroundColor: "#14ed9e",
  },
  segmentText: {
    color: "#7e828d",
    fontSize: 13,
    fontFamily: "Manrope_700Bold",
  },
  segmentTextActive: {
    color: "#0d0e12",
    fontFamily: "Manrope_800ExtraBold",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#15161d",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    marginBottom: 12,
  },
  searchInput: { flex: 1, color: "#fcfcfc", fontSize: 14, fontFamily: "Manrope_500Medium" },
  tabsRow: { gap: 8, paddingBottom: 14 },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "#15161d",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  tabButtonActive: { backgroundColor: "rgba(20, 237, 158, 0.14)", borderColor: "rgba(20, 237, 158, 0.35)" },
  tabText: { color: "#7e828d", fontSize: 12.5, fontFamily: "Manrope_600SemiBold" },
  tabTextActive: { color: "#14ed9e", fontFamily: "Manrope_700Bold" },
  list: { gap: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 20,
    backgroundColor: "#15161d",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  cardLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1, paddingRight: 10 },
  nameRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  subName: { color: "#fcfcfc", fontSize: 15.5, fontFamily: "Manrope_700Bold" },
  planPill: {
    backgroundColor: "rgba(78, 131, 255, 0.15)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  planPillText: { color: "#7ca4ff", fontSize: 10, fontFamily: "Manrope_700Bold" },
  notIntegratedPill: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  notIntegratedText: { color: "#9aa0ac", fontSize: 9.5, fontFamily: "Manrope_700Bold" },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  badgeText: { fontSize: 10, fontFamily: "Manrope_700Bold" },
  subCategory: { color: "#7e828d", fontSize: 12, fontFamily: "Manrope_500Medium", marginTop: 2 },
  metaBadgesRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  autoRenewPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  autoRenewText: { fontSize: 10, fontFamily: "Manrope_700Bold" },
  amountCol: { alignItems: "flex-end" },
  subAmount: { color: "#fcfcfc", fontSize: 16, fontFamily: "Manrope_800ExtraBold" },
  subCycle: { color: "#7e828d", fontSize: 11, fontFamily: "Manrope_500Medium" },
  emptyState: { padding: 32, alignItems: "center" },
  emptyStateText: { color: "#7e828d", fontSize: 14, textAlign: "center", fontFamily: "Manrope_500Medium" },
  errorState: { paddingHorizontal: 32, gap: 16 },
  errorStateText: { color: "#f52222", fontSize: 14, textAlign: "center", fontFamily: "Manrope_500Medium" },
  retryButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: "#14ed9e" },
  retryButtonText: { color: "#0d0e12", fontFamily: "Manrope_700Bold" },
});
