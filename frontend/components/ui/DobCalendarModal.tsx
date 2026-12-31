import React, { useMemo, useState } from "react";
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet } from "react-native";
import { Calendar, X, ChevronLeft, ChevronRight } from "lucide-react-native";

interface DobCalendarModalProps {
  visible: boolean;
  value: string;
  onClose: () => void;
  onSelect: (dob: string) => void;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export default function DobCalendarModal({
  visible,
  value,
  onClose,
  onSelect,
}: DobCalendarModalProps) {
  const maxYear = new Date().getFullYear() - 18;
  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = maxYear; y >= maxYear - 80; y--) arr.push(y);
    return arr;
  }, [maxYear]);

  const initialParts = /^\d{2}-\d{2}-\d{4}$/.test(value)
    ? (() => {
        const [dd, mm, yyyy] = value.split("-").map(Number);
        return [yyyy, mm, dd];
      })()
    : [2002, 1, 1];

  const [year, setYear] = useState(Math.min(initialParts[0], maxYear));
  const [month, setMonth] = useState(initialParts[1] - 1);
  const [day, setDay] = useState(initialParts[2]);
  const [showYears, setShowYears] = useState(false);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const handleConfirm = () => {
    const safeDay = Math.min(day, daysInMonth);
    const formatted = `${String(safeDay).padStart(2, "0")}-${String(month + 1).padStart(2, "0")}-${year}`;
    onSelect(formatted);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Calendar size={18} color="#14ed9e" />
              <Text style={styles.title}>Select Date of Birth</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <X size={20} color="#7e828d" />
            </TouchableOpacity>
          </View>

          {/* Month & Year Bar */}
          <View style={styles.navBar}>
            <TouchableOpacity
              style={styles.navIconBtn}
              onPress={() => {
                if (month === 0) {
                  setMonth(11);
                  setYear((y) => Math.max(maxYear - 80, y - 1));
                } else {
                  setMonth((m) => m - 1);
                }
              }}
            >
              <ChevronLeft size={18} color="#fcfcfc" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.monthYearBtn} onPress={() => setShowYears((s) => !s)}>
              <Text style={styles.monthYearText}>
                {MONTHS[month]} {year}
              </Text>
              <Text style={styles.tapYearHint}>{showYears ? "Calendar" : "Tap for Year"}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navIconBtn}
              onPress={() => {
                if (month === 11) {
                  if (year < maxYear) {
                    setMonth(0);
                    setYear((y) => y + 1);
                  }
                } else {
                  setMonth((m) => m + 1);
                }
              }}
            >
              <ChevronRight size={18} color="#fcfcfc" />
            </TouchableOpacity>
          </View>

          {showYears ? (
            <ScrollView style={styles.yearGridScroll} contentContainerStyle={styles.yearGrid}>
              {years.map((y) => {
                const active = y === year;
                return (
                  <TouchableOpacity
                    key={y}
                    style={[styles.yearPill, active && styles.yearPillActive]}
                    onPress={() => {
                      setYear(y);
                      setShowYears(false);
                    }}
                  >
                    <Text style={[styles.yearText, active && { color: "#0d0e12" }]}>{y}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <>
              <View style={styles.weekRow}>
                {WEEKDAYS.map((w) => (
                  <Text key={w} style={styles.weekLabel}>
                    {w}
                  </Text>
                ))}
              </View>

              <View style={styles.dayGrid}>
                {cells.map((d, idx) => {
                  if (d === null) {
                    return <View key={`empty-${idx}`} style={styles.dayCell} />;
                  }
                  const active = d === Math.min(day, daysInMonth);
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[styles.dayCell, active && styles.dayCellActive]}
                      onPress={() => setDay(d)}
                    >
                      <Text style={[styles.dayText, active && styles.dayTextActive]}>{d}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm}>
            <Text style={styles.confirmBtnText}>
              Confirm ({String(Math.min(day, daysInMonth)).padStart(2, "0")}-
              {String(month + 1).padStart(2, "0")}-{year})
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", paddingHorizontal: 20 },
  sheet: {
    backgroundColor: "#15161d",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 14,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#fcfcfc", fontSize: 16, fontFamily: "Manrope_800ExtraBold" },
  navBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  navIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#23242f",
    alignItems: "center",
    justifyContent: "center",
  },
  monthYearBtn: { alignItems: "center" },
  monthYearText: { color: "#fcfcfc", fontSize: 15.5, fontFamily: "Manrope_700Bold" },
  tapYearHint: { color: "#14ed9e", fontSize: 11, fontFamily: "Manrope_600SemiBold" },
  yearGridScroll: { maxHeight: 220 },
  yearGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", paddingVertical: 4 },
  yearPill: {
    width: 64,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#23242f",
    alignItems: "center",
  },
  yearPillActive: { backgroundColor: "#14ed9e" },
  yearText: { color: "#fcfcfc", fontSize: 13, fontFamily: "Manrope_700Bold" },
  weekRow: { flexDirection: "row" },
  weekLabel: { flex: 1, textAlign: "center", color: "#7e828d", fontSize: 11.5, fontFamily: "Manrope_700Bold" },
  dayGrid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    width: "14.285%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  dayCellActive: { backgroundColor: "#14ed9e" },
  dayText: { color: "#fcfcfc", fontSize: 13.5, fontFamily: "Manrope_600SemiBold" },
  dayTextActive: { color: "#0d0e12", fontFamily: "Manrope_800ExtraBold" },
  confirmBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#14ed9e",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { color: "#0d0e12", fontSize: 14, fontFamily: "Manrope_800ExtraBold" },
});
