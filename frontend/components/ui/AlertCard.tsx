import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import {
  AlertTriangle,
  TrendingUp,
  Eye,
  Sparkles,
  Wallet,
  CheckCircle2,
  ShieldAlert,
  ChevronRight,
  CalendarClock,
} from "lucide-react-native";
import { AlertData } from "../../services/api";
import { formatRelativeTime } from "../../utils/date";

const iconMap: Record<string, typeof TrendingUp> = {
  PRICE_INCREASE: TrendingUp,
  FRAUD: ShieldAlert,
  UNUSED: Eye,
  NEW_DETECTED: Sparkles,
  BUDGET_EXCEEDED: Wallet,
  RENEWAL_REMINDER: CalendarClock,
};

const typeLabelMap: Record<string, string> = {
  PRICE_INCREASE: "Price Hike",
  FRAUD: "Anomaly / Fraud",
  UNUSED: "Unused",
  NEW_DETECTED: "New Pattern",
  BUDGET_EXCEEDED: "Budget Cap",
  RENEWAL_REMINDER: "Upcoming Renewal",
};

const severityColors: Record<string, { bg: string; border: string; text: string }> = {
  HIGH: { bg: "rgba(245, 34, 34, 0.14)", border: "rgba(245, 34, 34, 0.35)", text: "#f52222" },
  MEDIUM: { bg: "rgba(255, 209, 26, 0.14)", border: "rgba(255, 209, 26, 0.35)", text: "#ffd11a" },
  LOW: { bg: "rgba(20, 237, 158, 0.14)", border: "rgba(20, 237, 158, 0.3)", text: "#14ed9e" },
};

interface AlertCardProps {
  alert: AlertData;
  index: number;
  onPress: () => void;
  onDismiss: () => void;
}

/**
 * Reusable fraud & anomaly alert card with severity pill, category tag,
 * unread indicator, and quick inline dismiss action.
 */
export default function AlertCard({ alert, index, onPress, onDismiss }: AlertCardProps) {
  const Icon = iconMap[alert.type] ?? AlertTriangle;
  const colors = severityColors[alert.severity] ?? severityColors.LOW;
  const typeLabel = typeLabelMap[alert.type] ?? alert.type;

  return (
    <Animated.View entering={FadeInUp.duration(350).delay(index * 45)}>
      <TouchableOpacity
        style={[
          styles.card,
          !alert.read && !alert.resolved && styles.unreadCard,
          alert.resolved && styles.resolvedCard,
        ]}
        onPress={onPress}
        activeOpacity={0.85}
      >
        <View style={[styles.iconBox, { backgroundColor: colors.bg, borderColor: colors.border }]}>
          <Icon size={20} color={colors.text} />
        </View>

        <View style={styles.content}>
          <View style={styles.topRow}>
            <View style={styles.pillsRow}>
              <View style={[styles.severityPill, { backgroundColor: colors.bg }]}>
                <Text style={[styles.severityText, { color: colors.text }]}>{alert.severity}</Text>
              </View>
              <View style={styles.typePill}>
                <Text style={styles.typeText}>{typeLabel}</Text>
              </View>
              {alert.resolved && (
                <View style={styles.resolvedPill}>
                  <CheckCircle2 size={11} color="#14ed9e" />
                  <Text style={styles.resolvedText}>Resolved</Text>
                </View>
              )}
            </View>
            {!alert.read && !alert.resolved && <View style={styles.unreadDot} />}
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {alert.title}
          </Text>
          <Text style={styles.description} numberOfLines={2}>
            {alert.description}
          </Text>

          <View style={styles.footerRow}>
            <Text style={styles.timeText}>{formatRelativeTime(alert.createdAt)}</Text>
            <View style={styles.actionsRow}>
              {!alert.resolved && (
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    onDismiss();
                  }}
                  style={styles.dismissBtn}
                  hitSlop={8}
                >
                  <Text style={styles.dismissText}>Mark Safe</Text>
                </TouchableOpacity>
              )}
              <ChevronRight size={16} color="#7e828d" />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    backgroundColor: "#15161d",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  unreadCard: {
    borderColor: "rgba(20, 237, 158, 0.25)",
  },
  resolvedCard: {
    opacity: 0.68,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
    gap: 6,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  severityPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  severityText: {
    fontSize: 10,
    fontFamily: "Manrope_800ExtraBold",
    letterSpacing: 0.4,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  typeText: {
    color: "#9aa0ac",
    fontSize: 10,
    fontFamily: "Manrope_600SemiBold",
  },
  resolvedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
  },
  resolvedText: {
    color: "#14ed9e",
    fontSize: 10,
    fontFamily: "Manrope_700Bold",
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#14ed9e",
  },
  title: {
    color: "#fcfcfc",
    fontSize: 15,
    fontFamily: "Manrope_700Bold",
  },
  description: {
    color: "#9aa0ac",
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "Manrope_400Regular",
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  timeText: {
    color: "#6b707c",
    fontSize: 12,
    fontFamily: "Manrope_500Medium",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dismissBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  dismissText: {
    color: "#fcfcfc",
    fontSize: 12,
    fontFamily: "Manrope_600SemiBold",
  },
});
