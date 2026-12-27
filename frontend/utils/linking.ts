import * as WebBrowser from "expo-web-browser";
import { Alert, Linking } from "react-native";

/**
 * Opens a merchant's official website stored in the DB via an in-app browser
 * sheet (falling back to the system browser if needed).
 */
export async function openMerchantWebsite(url?: string | null, merchantName?: string) {
  if (!url) {
    Alert.alert(
      "Website Unavailable",
      `No official website link is stored for ${merchantName || "this merchant"} yet.`
    );
    return;
  }

  const normalized = url.startsWith("http://") || url.startsWith("https://") ? url : `https://${url}`;
  try {
    await WebBrowser.openBrowserAsync(normalized, {
      toolbarColor: "#0d0e12",
      controlsColor: "#14ed9e",
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
    });
  } catch {
    const supported = await Linking.canOpenURL(normalized);
    if (supported) {
      await Linking.openURL(normalized);
    } else {
      Alert.alert("Cannot Open Link", `Unable to open ${normalized}`);
    }
  }
}
