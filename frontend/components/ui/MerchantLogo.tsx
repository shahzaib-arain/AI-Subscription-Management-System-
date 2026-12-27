import { useState } from "react";
import { View, Text, StyleSheet, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { FALLBACK_MERCHANT_EMOJI } from "../../utils/subscription";

interface MerchantLogoProps {
  logoUrl?: string | null;
  logoEmoji?: string | null;
  size?: number;
  style?: ViewStyle;
}

/**
 * Displays the real site logo fetched from the DB-backed logoUrl,
 * falling back cleanly to the merchant emoji if unavailable.
 */
export default function MerchantLogo({ logoUrl, logoEmoji, size = 44, style }: MerchantLogoProps) {
  const [failed, setFailed] = useState(false);
  const radius = Math.round(size * 0.3);
  const imgSize = Math.round(size * 0.62);

  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, borderRadius: radius },
        style,
      ]}
    >
      {logoUrl && !failed ? (
        <Image
          source={{ uri: logoUrl }}
          style={{ width: imgSize, height: imgSize, borderRadius: Math.round(imgSize * 0.22) }}
          contentFit="contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={{ fontSize: Math.round(size * 0.48) }}>
          {logoEmoji ?? FALLBACK_MERCHANT_EMOJI}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
});
