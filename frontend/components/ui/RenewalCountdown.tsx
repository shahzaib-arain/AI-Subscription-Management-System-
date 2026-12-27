import { useState, useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Clock } from "lucide-react-native";

interface RenewalCountdownProps {
  targetDateIso?: string | null;
  fallbackDate?: string | null;
  compact?: boolean;
}

function getTimeLeft(targetMs: number) {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { diff, days, hours, minutes, seconds };
}

/**
 * Live ticking countdown timer for active subscriptions.
 * Supports both a compact pill for list cards and a full 4-segment hero timer.
 */
export default function RenewalCountdown({
  targetDateIso,
  fallbackDate,
  compact = false,
}: RenewalCountdownProps) {
  const raw = targetDateIso || (fallbackDate ? `${fallbackDate}T09:00:00` : null);
  const targetMs = raw ? new Date(raw).getTime() : 0;

  const [timeLeft, setTimeLeft] = useState(() => (targetMs ? getTimeLeft(targetMs) : null));

  useEffect(() => {
    if (!targetMs) return;
    setTimeLeft(getTimeLeft(targetMs));
    const interval = setInterval(() => {
      setTimeLeft(getTimeLeft(targetMs));
    }, 1000);
    return () => clearInterval(interval);
  }, [targetMs]);

  if (!timeLeft) return null;

  const urgent = timeLeft.days <= 3;
  const accent = timeLeft.diff === 0 ? "#f52222" : urgent ? "#ffd11a" : "#14ed9e";

  if (compact) {
    return (
      <View style={[styles.compactPill, { backgroundColor: `${accent}18`, borderColor: `${accent}40` }]}>
        <Clock size={10} color={accent} />
        <Text style={[styles.compactText, { color: accent }]}>
          {timeLeft.diff === 0
            ? "Due now"
            : `${timeLeft.days}d ${String(timeLeft.hours).padStart(2, "0")}h ${String(timeLeft.minutes).padStart(2, "0")}m`}
        </Text>
      </View>
    );
  }

  const segments = [
    { label: "DAYS", value: String(timeLeft.days).padStart(2, "0") },
    { label: "HRS", value: String(timeLeft.hours).padStart(2, "0") },
    { label: "MIN", value: String(timeLeft.minutes).padStart(2, "0") },
    { label: "SEC", value: String(timeLeft.seconds).padStart(2, "0") },
  ];

  return (
    <View style={[styles.heroCard, { borderColor: `${accent}33` }]}>
      <View style={styles.heroHeader}>
        <Clock size={14} color={accent} />
        <Text style={[styles.heroLabel, { color: accent }]}>
          {timeLeft.diff === 0 ? "RENEWAL DUE NOW" : "NEXT RENEWAL COUNTDOWN"}
        </Text>
      </View>
      <View style={styles.segmentsRow}>
        {segments.map((seg) => (
          <View key={seg.label} style={styles.segmentBox}>
            <Text style={styles.segmentValue}>{seg.value}</Text>
            <Text style={styles.segmentLabel}>{seg.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  compactPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  compactText: {
    fontSize: 10,
    fontFamily: "Manrope_700Bold",
  },
  heroCard: {
    width: "100%",
    backgroundColor: "#15161d",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 12,
  },
  heroLabel: {
    fontSize: 11,
    fontFamily: "Manrope_800ExtraBold",
    letterSpacing: 0.8,
  },
  segmentsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  segmentBox: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  segmentValue: {
    color: "#fcfcfc",
    fontSize: 20,
    fontFamily: "Manrope_800ExtraBold",
  },
  segmentLabel: {
    color: "#7e828d",
    fontSize: 9,
    fontFamily: "Manrope_700Bold",
    marginTop: 2,
    letterSpacing: 0.6,
  },
});
