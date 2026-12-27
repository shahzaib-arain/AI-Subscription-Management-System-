import { TouchableOpacity, Text, StyleSheet, ViewStyle } from "react-native";
import { ExternalLink } from "lucide-react-native";
import { openMerchantWebsite } from "../../utils/linking";

interface MerchantLinkButtonProps {
  url?: string | null;
  merchantName?: string;
  label?: string;
  style?: ViewStyle;
}

/**
 * Reusable "View Site" button that opens the DB-backed merchant URL
 * without interrupting the in-app subscription/payment flow.
 */
export default function MerchantLinkButton({
  url,
  merchantName,
  label = "View Site",
  style,
}: MerchantLinkButtonProps) {
  if (!url) return null;

  return (
    <TouchableOpacity
      style={[styles.button, style]}
      onPress={() => openMerchantWebsite(url, merchantName)}
      activeOpacity={0.8}
    >
      <ExternalLink size={14} color="#14ed9e" />
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.3)",
  },
  text: {
    color: "#14ed9e",
    fontSize: 13,
    fontFamily: "Manrope_700Bold",
  },
});
