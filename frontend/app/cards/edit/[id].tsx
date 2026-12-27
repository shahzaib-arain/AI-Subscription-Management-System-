import { useState, useEffect } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator, Alert
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { CreditCard as CardIcon, User, Calendar, Lock } from "lucide-react-native";
import CreditCard from "../../../components/ui/CreditCard";
import { useAuth } from "../../../context/AuthContext";
import { cardsApi } from "../../../services/api";

type FocusedField = "number" | "name" | "expiry" | "cvv" | null;



import KeyboardAvoidingWrapper from "../../../components/KeyboardAvoidingWrapper";

export default function EditCardPage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();

  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [focused, setFocused] = useState<FocusedField>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token || !id) return;
    cardsApi.getCards(token).then((res) => {
      const found = res.data.find((c) => String(c.id) === String(id));
      if (found) {
        setNumber(`424242424242${found.last4}`);
        setName(found.cardholderName);
        setExpiry(`${found.expiryMonth}/${found.expiryYear}`);
      }
    }).catch(() => {});
  }, [token, id]);

  const handleUpdate = async () => {
    const digits = number.replace(/\D/g, "");
    const expDigits = expiry.replace(/\D/g, "");
    if (digits.length < 4 || expDigits.length !== 4 || !name.trim()) {
      Alert.alert("Invalid Card", "Please enter card number, cardholder name, and MM/YY expiry.");
      return;
    }
    if (!token || !id) return;
    setSaving(true);
    try {
      const brand = digits.startsWith("4") ? "Visa" : digits.startsWith("5") ? "Mastercard" : "Bank Card";
      await cardsApi.updateCard(token, Number(id), {
        brand,
        last4: digits.slice(-4),
        expiryMonth: expDigits.slice(0, 2),
        expiryYear: expDigits.slice(2, 4),
        cardholderName: name.trim(),
        colorHex: brand === "Visa" ? "#4e83ff" : "#ffd11a",
      });
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to update card.");
    } finally {
      setSaving(false);
    }
  };

  const getValue = (key: FocusedField) => {
    if (key === "number") {
      // Format with spaces for better display/autofill compatibility
      return number.replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim();
    }
    if (key === "name")   return name;
    if (key === "expiry") return expiry;
    if (key === "cvv")    return cvv;
    return "";
  };

  const handleChange = (key: FocusedField, text: string) => {
    if (key === "number") {
      const c = text.replace(/\D/g, "");
      if (c.length <= 16) setNumber(c);
    } else if (key === "name") {
      setName(text);
    } else if (key === "expiry") {
      const c = text.replace(/\D/g, "");
      if (c.length <= 4)
        setExpiry(c.length > 2 ? `${c.slice(0, 2)}/${c.slice(2)}` : c);
    } else if (key === "cvv") {
      const c = text.replace(/\D/g, "");
      if (c.length <= 4) setCvv(c);
    }
  };

  return (
    <KeyboardAvoidingWrapper contentContainerStyle={styles.scroll}>
      {/* Fixed Card Preview at top for stability */}
      <View style={styles.previewContainer}>
        <CreditCard 
          number={number} 
          name={name} 
          expiry={expiry} 
          cvv={cvv} 
          focused={focused} 
        />
      </View>

      {/* Form */}
      <View style={styles.form}>
        {/* Card Number */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.fieldLabel, focused === "number" && styles.fieldLabelActive]}>
            Card Number
          </Text>
          <View style={styles.inputRow}>
            <CardIcon size={18} color={focused === "number" ? "#14ed9e" : "#7e828d"} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="•••• •••• •••• ••••"
              placeholderTextColor="#4a4d58"
              value={getValue("number")}
              onChangeText={(t) => handleChange("number", t)}
              onFocus={() => {
                setTimeout(() => setFocused("number"), 50);
              }}
              onBlur={() => {}}
              keyboardType="numeric"
              maxLength={19}
              selectionColor="#14ed9e"
              autoComplete="off"
              importantForAutofill="no"
              blurOnSubmit={false}
              // @ts-ignore
              outlineStyle="none"
            />
          </View>
        </View>

        {/* Cardholder Name */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.fieldLabel, focused === "name" && styles.fieldLabelActive]}>
            Cardholder Name
          </Text>
          <View style={styles.inputRow}>
            <User size={18} color={focused === "name" ? "#14ed9e" : "#7e828d"} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="Full name on card"
              placeholderTextColor="#4a4d58"
              value={name}
              onChangeText={setName}
              onFocus={() => {
                setTimeout(() => setFocused("name"), 50);
              }}
              onBlur={() => {}}
              keyboardType="default"
              maxLength={40}
              selectionColor="#14ed9e"
              autoCapitalize="words"
              autoComplete="off"
              importantForAutofill="no"
              blurOnSubmit={false}
              // @ts-ignore
              outlineStyle="none"
            />
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 14 }}>
          {/* Expiry */}
          <View style={[styles.fieldBlock, { flex: 1 }]}>
            <Text style={[styles.fieldLabel, focused === "expiry" && styles.fieldLabelActive]}>
              Expiry Date
            </Text>
            <View style={styles.inputRow}>
              <Calendar size={18} color={focused === "expiry" ? "#14ed9e" : "#7e828d"} style={styles.icon} />
              <TextInput
                style={styles.input}
                placeholder="MM / YY"
                placeholderTextColor="#4a4d58"
                value={expiry}
                onChangeText={(t) => {
                  const cleaned = t.replace(/\D/g, "");
                  if (cleaned.length <= 4) {
                    setExpiry(cleaned.length > 2 ? `${cleaned.slice(0, 2)}/${cleaned.slice(2)}` : cleaned);
                  }
                }}
                onFocus={() => {
                  setTimeout(() => setFocused("expiry"), 50);
                }}
                onBlur={() => {}}
                keyboardType="numeric"
                maxLength={5}
                selectionColor="#14ed9e"
                autoComplete="off"
                importantForAutofill="no"
                blurOnSubmit={false}
                // @ts-ignore
                outlineStyle="none"
              />
            </View>
          </View>

          {/* CVV */}
          <View style={[styles.fieldBlock, { flex: 1 }]}>
            <Text style={[styles.fieldLabel, focused === "cvv" && styles.fieldLabelActive]}>
              CVV / CVC
            </Text>
            <View style={styles.inputRow}>
              <Lock size={18} color={focused === "cvv" ? "#14ed9e" : "#7e828d"} style={styles.icon} />
              <TextInput
                style={styles.input}
                placeholder="•••"
                placeholderTextColor="#4a4d58"
                value={getValue("cvv")}
                onChangeText={(t) => handleChange("cvv", t)}
                onFocus={() => {
                  setTimeout(() => setFocused("cvv"), 50);
                }}
                onBlur={() => {}}
                keyboardType="numeric"
                secureTextEntry
                maxLength={4}
                selectionColor="#14ed9e"
                autoComplete="off"
                importantForAutofill="no"
                blurOnSubmit={false}
                // @ts-ignore
                outlineStyle="none"
              />
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.cta}
          onPress={handleUpdate}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? <ActivityIndicator color="#0d0e12" /> : <Text style={styles.ctaText}>Update Card</Text>}
        </TouchableOpacity>

        <View style={styles.secureRow}>
          <Lock size={11} color="#4a4d58" />
          <Text style={styles.secureText}>256-bit encrypted · Never stored in plaintext</Text>
        </View>
      </View>
    </KeyboardAvoidingWrapper>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: "#0d0e12" },
  scroll: { paddingHorizontal: 22, paddingTop: 0, paddingBottom: 48 },

  previewContainer: {
    paddingHorizontal: 22,
    paddingTop: 10,
    backgroundColor: "#0d0e12",
  },

  form: { gap: 14, marginTop: 8 },

  fieldBlock: { gap: 6 },
  fieldLabel: { color: "#7e828d", fontSize: 11, fontFamily: "Manrope_600SemiBold", letterSpacing: 0.8, textTransform: "uppercase" },
  fieldLabelActive: { color: "#14ed9e" },

  inputRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#15161d",
    borderRadius: 12, borderWidth: 1, borderColor: "#22232d",
    paddingHorizontal: 14, height: 52,
  },
  inputRowFocused: {
    borderColor: "#14ed9e",
    shadowColor: "#14ed9e", shadowOpacity: 0.12, shadowRadius: 8, 
    elevation: Platform.OS === "android" ? 0 : 4,
  },
  icon:  { marginRight: 10 },
  input: {
    flex: 1, color: "#fcfcfc", fontSize: 15,
    fontFamily: "Manrope_500Medium",
    // @ts-ignore
    outlineStyle: "none", borderWidth: 0,
  },

  cta: {
    backgroundColor: "#14ed9e", height: 56, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
    marginTop: 12,
    shadowColor: "#14ed9e", shadowOpacity: 0.35, shadowRadius: 14,
  },
  ctaText: { color: "#0d0e12", fontSize: 16, fontFamily: "Manrope_800ExtraBold" },

  secureRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, marginTop: 16 },
  secureText: { color: "#4a4d58", fontSize: 11, fontFamily: "Manrope_400Regular" },
});
