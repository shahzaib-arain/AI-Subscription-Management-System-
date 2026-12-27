import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { CreditCard as CardIcon, MoreVertical, Star } from "lucide-react-native";
import { BankCardData } from "../../services/api";
import MerchantLogo from "./MerchantLogo";

interface BankCardItemProps {
  card: BankCardData;
  onMenuPress: () => void;
}

/**
 * Reusable funding bank card row backed by the PostgreSQL bank_cards table.
 */
export default function BankCardItem({ card, onMenuPress }: BankCardItemProps) {
  const accent = card.colorHex || "#4e83ff";
  const gradientBg = `${accent}26`;

  return (
    <LinearGradient
      colors={[gradientBg, "#15161d"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.cardItem,
        card.defaultCard && { borderColor: "rgba(20, 237, 158, 0.4)" },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTypeContainer}>
          {card.logoUrl ? (
            <MerchantLogo logoUrl={card.logoUrl} size={28} />
          ) : (
            <CardIcon size={20} color={accent} />
          )}
          <Text style={styles.cardType}>{card.brand}</Text>
          {card.defaultCard && (
            <View style={styles.defaultBadge}>
              <Star size={10} color="#14ed9e" />
              <Text style={styles.defaultText}>DEFAULT</Text>
            </View>
          )}
        </View>
        <TouchableOpacity onPress={onMenuPress} style={styles.menuBtn} hitSlop={8}>
          <MoreVertical size={18} color="#9aa0ac" />
        </TouchableOpacity>
      </View>

      <Text style={styles.cardNumber}>•••• •••• •••• {card.last4}</Text>

      <View style={styles.cardFooter}>
        <View>
          <Text style={styles.label}>CARDHOLDER</Text>
          <Text style={styles.value}>{card.cardholderName}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.label}>{card.expiryMonth === "00" ? "TYPE" : "EXPIRES"}</Text>
          <Text style={styles.value}>
            {card.expiryMonth === "00" ? "WALLET" : `${card.expiryMonth}/${card.expiryYear}`}
          </Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  cardItem: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 16,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTypeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardType: {
    color: "#fcfcfc",
    fontSize: 16,
    fontFamily: "Manrope_700Bold",
  },
  defaultBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "rgba(20, 237, 158, 0.14)",
  },
  defaultText: {
    color: "#14ed9e",
    fontSize: 10,
    fontFamily: "Manrope_800ExtraBold",
  },
  menuBtn: {
    padding: 4,
  },
  cardNumber: {
    color: "#fcfcfc",
    fontSize: 20,
    letterSpacing: 2,
    fontFamily: "Manrope_700Bold",
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  label: {
    color: "#7e828d",
    fontSize: 10,
    fontFamily: "Manrope_700Bold",
    letterSpacing: 0.6,
  },
  value: {
    color: "#fcfcfc",
    fontSize: 14,
    fontFamily: "Manrope_600SemiBold",
    marginTop: 2,
  },
});
