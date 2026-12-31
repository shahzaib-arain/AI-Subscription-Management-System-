import { useState, useEffect, useRef } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Image, Alert } from "react-native";
import { useRouter, Link } from "expo-router";
import Animated, { FadeInDown, FadeInRight, FadeOutUp } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import {
  Lock,
  User,
  ArrowRight,
  ArrowLeft,
  Phone,
  CheckCircle2,
  Eye,
  EyeOff,
  CreditCard,
  MapPin,
  Calendar,
  Camera,
  AtSign,
  KeyRound,
  ShieldCheck,
  Navigation,
  Sparkles,
} from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services/api";
import KeyboardAvoidingWrapper from "../../components/KeyboardAvoidingWrapper";
import PasswordStrengthMeter from "../../components/ui/PasswordStrengthMeter";
import DobCalendarModal from "../../components/ui/DobCalendarModal";
import {
  MIN_PASSWORD_LENGTH,
  isValidPhone,
  sanitizePakistaniPhone,
  formatCnicInput,
  isValidCnic,
  isAtLeast18,
} from "../../utils/validation";
import { useAutoDismiss } from "../../hooks/use-auto-dismiss";

type DocSlot = "front" | "back" | "selfie";

const STEP_META = [
  {
    badge: "MOBILE",
    title: "Enter your mobile number",
    desc: "We’ll send a 6-digit verification code to secure your wallet.",
    Icon: Phone,
  },
  {
    badge: "VERIFY",
    title: "Verify your number",
    desc: "Tap any oval cell below to enter or edit your 6-digit OTP.",
    Icon: ShieldCheck,
  },
  {
    badge: "IDENTITY",
    title: "CNIC & residential details",
    desc: "Required by SBP regulations to issue your NeuroPay virtual card.",
    Icon: CreditCard,
  },
  {
    badge: "DOCUMENTS",
    title: "Upload identity documents",
    desc: "Capture clear photos of your CNIC and a quick live selfie.",
    Icon: Camera,
  },
  {
    badge: "NEUROPAY ID",
    title: "Claim your NeuroPay ID",
    desc: "Your unique wallet handle for instant transfers & payments.",
    Icon: AtSign,
  },
  {
    badge: "SECURITY",
    title: "Secure your account",
    desc: "Create your login password and 4-digit payment MPIN.",
    Icon: Lock,
  },
];

export default function SignUpPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [focused, setFocused] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const otpRefs = useRef<any[]>([]);

  const { register, error: apiError, clearError } = useAuth();

  // Step 1 & 2: Mobile & OTP
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [activeOtpIdx, setActiveOtpIdx] = useState<number>(0);
  const otp = otpDigits.join("");
  const [otpLoading, setOtpLoading] = useState(false);

  // Step 3: CNIC, DOB & Location/Address
  const [cnicNumber, setCnicNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [dobModalVisible, setDobModalVisible] = useState(false);
  const [address, setAddress] = useState("");
  const [addressRevealed, setAddressRevealed] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  // Step 4: Identity Documents
  const [cnicFrontImage, setCnicFrontImage] = useState<string | null>(null);
  const [cnicBackImage, setCnicBackImage] = useState<string | null>(null);
  const [selfieImage, setSelfieImage] = useState<string | null>(null);

  // Step 5: Profile & Unique NeuroPay ID
  const [fullName, setFullName] = useState("");
  const [neuroPayId, setNeuroPayId] = useState("");
  const [neuroPayEdited, setNeuroPayEdited] = useState(false);
  const [npIdStatus, setNpIdStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    suggestion: string | null;
  }>({ checking: false, available: null, suggestion: null });

  // Step 6: Security (Password & MPIN)
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mpin, setMpin] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showMpin, setShowMpin] = useState(false);

  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    clearError();
  }, []);

  useEffect(() => {
    if (step === 2) {
      setTimeout(() => otpRefs.current[0]?.focus(), 200);
    }
  }, [step]);

  // Live NeuroPay ID availability check
  useEffect(() => {
    if (step !== 5 || !neuroPayId.includes("@")) {
      setNpIdStatus({ checking: false, available: null, suggestion: null });
      return;
    }
    setNpIdStatus((s) => ({ ...s, checking: true }));
    const timer = setTimeout(() => {
      authApi
        .checkNeuroPayId(neuroPayId)
        .then((res) => {
          setNpIdStatus({
            checking: false,
            available: res.data.available,
            suggestion: res.data.suggestion,
          });
        })
        .catch(() => setNpIdStatus({ checking: false, available: null, suggestion: null }));
    }, 350);
    return () => clearTimeout(timer);
  }, [neuroPayId, step]);

  const handleOtpCellChange = (idx: number, text: string) => {
    const clean = text.replace(/\D/g, "");
    if (clean.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 && idx + i < 6; i++) {
        if (clean[i] !== undefined) next[idx + i] = clean[i];
      }
      setOtpDigits(next);
      const targetIdx = Math.min(5, idx + clean.length);
      setActiveOtpIdx(targetIdx);
      otpRefs.current[targetIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      setActiveOtpIdx(idx + 1);
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (idx: number, key: string) => {
    if (key === "Backspace" && !otpDigits[idx] && idx > 0) {
      const next = [...otpDigits];
      next[idx - 1] = "";
      setOtpDigits(next);
      setActiveOtpIdx(idx - 1);
      otpRefs.current[idx - 1]?.focus();
    }
  };

  useAutoDismiss(validationError, () => setValidationError(null));
  useAutoDismiss(apiError, clearError);

  const cleanPhone = phoneNumber.replace(/\D/g, "");
  const badPhonePrefix = cleanPhone.length >= 2 && !cleanPhone.startsWith("03");
  const phoneError =
    phoneNumber.length > 0 && !isValidPhone(phoneNumber) && (badPhonePrefix || (touched.phone && focused !== "phone"))
      ? "Enter an 11-digit number starting with 03 (e.g. 0312-3456789)."
      : null;
  const cnicError =
    cnicNumber.length > 0 && !isValidCnic(cnicNumber) && touched.cnic && focused !== "cnic"
      ? "Enter 13-digit CNIC (XXXXX-XXXXXXX-X)."
      : null;
  const dobError =
    dateOfBirth.length > 0 && !isAtLeast18(dateOfBirth)
      ? "Must be at least 18 years old."
      : null;
  const confirmError =
    confirmPassword.length > 0 && confirmPassword !== password && touched.cpw && focused !== "cpw"
      ? "Passwords do not match."
      : null;

  const handleNameChange = (name: string) => {
    setFullName(name);
    if (!neuroPayEdited) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "");
      const phoneSuffix = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : "786";
      setNeuroPayId(slug ? `${slug}${phoneSuffix}@neuropay` : "");
    }
  };

  const handleShareLocation = async () => {
    setValidationError(null);
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setValidationError("Location permission denied. You can type your address manually.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (places.length > 0) {
        const p = places[0];
        const parts = [p.name, p.street, p.district, p.city, p.region, p.country].filter(Boolean);
        setAddress(parts.join(", "));
      } else {
        setAddress(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      }
    } catch {
      setValidationError("Could not fetch GPS location. Please enter your address manually.");
    } finally {
      setAddressRevealed(true);
      setLocationLoading(false);
    }
  };

  const pickDocument = async (slot: DocSlot) => {
    const launch = async (useCamera: boolean) => {
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setValidationError("Camera permission is required to capture this photo.");
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          cameraType: slot === "selfie" ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
          quality: 0.4,
          base64: true,
        });
        if (!res.canceled && res.assets[0]) {
          const dataUri = res.assets[0].base64
            ? `data:image/jpeg;base64,${res.assets[0].base64}`
            : res.assets[0].uri;
          if (slot === "front") setCnicFrontImage(dataUri);
          else if (slot === "back") setCnicBackImage(dataUri);
          else setSelfieImage(dataUri);
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setValidationError("Gallery permission is required to select an image.");
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.4,
          base64: true,
        });
        if (!res.canceled && res.assets[0]) {
          const dataUri = res.assets[0].base64
            ? `data:image/jpeg;base64,${res.assets[0].base64}`
            : res.assets[0].uri;
          if (slot === "front") setCnicFrontImage(dataUri);
          else if (slot === "back") setCnicBackImage(dataUri);
          else setSelfieImage(dataUri);
        }
      }
    };

    if (slot === "selfie") {
      await launch(true);
      return;
    }

    Alert.alert("Upload Document", "Choose how to provide this verification image:", [
      { text: "Take Photo", onPress: () => launch(true) },
      { text: "Choose from Gallery", onPress: () => launch(false) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const handleSendOtp = async () => {
    setValidationError(null);
    clearError();
    if (!isValidPhone(phoneNumber)) {
      setValidationError("Enter a valid 11-digit Pakistani mobile number starting with 03.");
      return;
    }
    setOtpLoading(true);
    try {
      await authApi.sendOtp(cleanPhone);
      setOtpDigits(["", "", "", "", "", ""]);
      setActiveOtpIdx(0);
      setStep(2);
    } catch (err: any) {
      setValidationError(err?.message || "Could not send OTP.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleNextStep = async () => {
    setValidationError(null);
    clearError();

    if (step === 2) {
      if (otp.length < 6) {
        setValidationError("Please enter the 6-digit OTP.");
        return;
      }
      setOtpLoading(true);
      try {
        await authApi.verifyOtp(cleanPhone, otp.trim());
        setStep(3);
      } catch (err: any) {
        setValidationError(err?.message || "Invalid OTP. Please try again.");
      } finally {
        setOtpLoading(false);
      }
      return;
    }

    if (step === 3) {
      if (!isValidCnic(cnicNumber)) {
        setValidationError("Enter a valid 13-digit CNIC (XXXXX-XXXXXXX-X).");
        return;
      }
      if (!isAtLeast18(dateOfBirth)) {
        setValidationError("Select a valid Date of Birth (must be 18+).");
        return;
      }
      if (!address.trim() || address.trim().length < 6) {
        setValidationError("Please share your location or enter your residential address.");
        return;
      }
      setStep(4);
      return;
    }

    if (step === 4) {
      if (!cnicFrontImage || !cnicBackImage || !selfieImage) {
        setValidationError("Please upload CNIC Front, CNIC Back, and your Selfie.");
        return;
      }
      setStep(5);
      return;
    }

    if (step === 5) {
      if (!fullName.trim()) {
        setValidationError("Please enter your full name.");
        return;
      }
      if (!neuroPayId.trim() || !neuroPayId.endsWith("@neuropay")) {
        setValidationError("NeuroPay ID must end with @neuropay (e.g. shahzaib6789@neuropay).");
        return;
      }
      if (npIdStatus.available === false) {
        setValidationError("This NeuroPay ID is already taken. Tap the suggested ID below.");
        return;
      }
      setStep(6);
    }
  };

  const handleSignUp = async () => {
    setValidationError(null);
    clearError();

    if (password.length < MIN_PASSWORD_LENGTH) {
      setValidationError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setValidationError("Passwords do not match.");
      return;
    }
    if (!/^\d{4}$/.test(mpin)) {
      setValidationError("Enter a 4-digit MPIN for transaction authorization.");
      return;
    }

    setLoading(true);
    try {
      await register({
        fullName: fullName.trim(),
        password,
        phoneNumber: cleanPhone,
        cnicNumber: cnicNumber.trim(),
        cnicFrontImage: cnicFrontImage || undefined,
        cnicBackImage: cnicBackImage || undefined,
        selfieImage: selfieImage || undefined,
        address: address.trim(),
        dateOfBirth: /^\d{2}-\d{2}-\d{4}$/.test(dateOfBirth.trim())
          ? dateOfBirth.trim().split("-").reverse().join("-")
          : dateOfBirth.trim(),
        neuroPayId: neuroPayId.trim().toLowerCase(),
        mpin: mpin.trim(),
        otp: otp.trim(),
      });
      router.replace("/auth/verifying-account");
    } catch {
      // handled by AuthContext
    } finally {
      setLoading(false);
    }
  };

  const displayError = validationError || apiError;
  const meta = STEP_META[step - 1];
  const StepIcon = meta.Icon;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(20, 237, 158, 0.16)", "rgba(13, 14, 18, 0.0)"]}
        style={styles.ambientGlow}
        pointerEvents="none"
      />

      <KeyboardAvoidingWrapper contentContainerStyle={styles.scrollContent}>
        <View style={styles.formContainer}>
          {/* Top Navigation Bar */}
          <View style={styles.topBar}>
            {step > 1 ? (
              <TouchableOpacity
                style={styles.topBackBtn}
                onPress={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5 | 6)}
              >
                <ArrowLeft size={18} color="#fcfcfc" />
              </TouchableOpacity>
            ) : (
              <LinearGradient colors={["#14ed9e", "#0bb879"]} style={styles.brandChip}>
                <Text style={styles.brandChipText}>NP</Text>
              </LinearGradient>
            )}

            <View style={styles.stepPill}>
              <Text style={styles.stepPillText}>STEP {step} OF 6</Text>
            </View>
          </View>

          {/* Segmented Progress Bar */}
          <View style={styles.progressRow}>
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.progressBar,
                  idx < step && styles.progressBarDone,
                  idx === step && styles.progressBarActive,
                ]}
              />
            ))}
          </View>

          {/* Modern Hero Header with Icon Badge */}
          <View style={styles.heroBlock}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroIconBadge}>
                <StepIcon size={20} color="#14ed9e" />
              </View>
              <Text style={styles.heroBadge}>{meta.badge}</Text>
            </View>
            <Text style={styles.title}>{meta.title}</Text>
            <Text style={styles.subtitle}>{meta.desc}</Text>
          </View>

          {displayError && (
            <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(200)} style={styles.noticeAlert}>
              <Text style={styles.noticeAlertText}>{displayError}</Text>
              {displayError.toLowerCase().includes("already registered") && (
                <TouchableOpacity onPress={() => router.replace("/auth/login")} style={{ marginTop: 6 }}>
                  <Text style={[styles.noticeAlertText, { textDecorationLine: "underline", fontFamily: "Manrope_800ExtraBold" }]}>
                    Go to Sign In &rarr;
                  </Text>
                </TouchableOpacity>
              )}
            </Animated.View>
          )}

          {/* Glassmorphic Card Surface */}
          <Animated.View key={`step-${step}`} entering={FadeInRight.duration(240)} style={styles.stepCard}>
            {/* STEP 1: MOBILE NUMBER ONLY + SEND OTP */}
            {step === 1 && (
              <View style={styles.inputGroup}>
                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>PAKISTANI MOBILE NUMBER</Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      (focused === "phone" || phoneError) && styles.inputWrapperAccent,
                    ]}
                  >
                    <View style={styles.inputIconBox}>
                      <Phone size={16} color="#14ed9e" />
                    </View>
                    <TextInput
                      placeholder="0312-3456789"
                      placeholderTextColor="#555966"
                      value={phoneNumber}
                      onChangeText={(t) => setPhoneNumber(sanitizePakistaniPhone(t))}
                      style={styles.input}
                      keyboardType="number-pad"
                      maxLength={12}
                      onFocus={() => setFocused("phone")}
                      onBlur={() => {
                        setFocused(null);
                        setTouched((t) => ({ ...t, phone: true }));
                      }}
                      selectionColor="#14ed9e"
                    />
                    {isValidPhone(phoneNumber) && <CheckCircle2 size={18} color="#14ed9e" />}
                  </View>
                  {phoneError && <Text style={styles.fieldNoticeText}>{phoneError}</Text>}
                </View>

                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleSendOtp}
                  disabled={otpLoading}
                  activeOpacity={0.85}
                >
                  {otpLoading ? (
                    <ActivityIndicator color="#0d0e12" />
                  ) : (
                    <>
                      <Text style={styles.submitText}>Send OTP</Text>
                      <ArrowRight size={18} color="#0d0e12" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 2: OVAL 6-DIGIT OTP VERIFICATION */}
            {step === 2 && (
              <View style={styles.otpSection}>
                <View style={styles.otpSentPill}>
                  <ShieldCheck size={15} color="#14ed9e" />
                  <Text style={styles.otpSentText}>OTP sent to {phoneNumber}</Text>
                </View>

                <View style={styles.otpOvalRow}>
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const digit = otpDigits[idx];
                    const isCurrent = activeOtpIdx === idx;
                    return (
                      <TextInput
                        key={idx}
                        ref={(el) => {
                          otpRefs.current[idx] = el;
                        }}
                        value={digit}
                        onChangeText={(t) => handleOtpCellChange(idx, t)}
                        onKeyPress={({ nativeEvent }) => handleOtpKeyPress(idx, nativeEvent.key)}
                        onFocus={() => setActiveOtpIdx(idx)}
                        keyboardType="number-pad"
                        maxLength={6}
                        selectTextOnFocus
                        selectionColor="#14ed9e"
                        style={[
                          styles.otpOvalBox,
                          styles.otpOvalDigitInput,
                          digit ? styles.otpOvalFilled : null,
                          isCurrent ? styles.otpOvalActive : null,
                        ]}
                      />
                    );
                  })}
                </View>

                <TouchableOpacity onPress={handleSendOtp} disabled={otpLoading}>
                  <Text style={styles.resendText}>Resend OTP</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 3: CNIC, DOB & SHARE LOCATION -> ADDRESS */}
            {step === 3 && (
              <View style={styles.inputGroup}>
                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>CNIC NUMBER</Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      (focused === "cnic" || cnicError) && styles.inputWrapperAccent,
                    ]}
                  >
                    <View style={styles.inputIconBox}>
                      <CreditCard size={16} color="#14ed9e" />
                    </View>
                    <TextInput
                      placeholder="42101-1234567-1"
                      placeholderTextColor="#555966"
                      value={cnicNumber}
                      onChangeText={(t) => setCnicNumber(formatCnicInput(t))}
                      style={styles.input}
                      keyboardType="number-pad"
                      maxLength={15}
                      onFocus={() => setFocused("cnic")}
                      onBlur={() => {
                        setFocused(null);
                        setTouched((t) => ({ ...t, cnic: true }));
                      }}
                      selectionColor="#14ed9e"
                    />
                    {isValidCnic(cnicNumber) && <CheckCircle2 size={18} color="#14ed9e" />}
                  </View>
                  {cnicError && <Text style={styles.fieldNoticeText}>{cnicError}</Text>}
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>DATE OF BIRTH</Text>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setDobModalVisible(true)}
                    style={[styles.inputWrapper, (dobError || dateOfBirth) && styles.inputWrapperAccent]}
                  >
                    <View style={styles.inputIconBox}>
                      <Calendar size={16} color="#14ed9e" />
                    </View>
                    <Text style={[styles.input, !dateOfBirth && { color: "#555966" }]}>
                      {dateOfBirth || "Tap to open Calendar"}
                    </Text>
                    {isAtLeast18(dateOfBirth) && <CheckCircle2 size={18} color="#14ed9e" />}
                  </TouchableOpacity>
                  {dobError && <Text style={styles.fieldNoticeText}>{dobError}</Text>}
                </View>

                <TouchableOpacity
                  style={styles.locationBtn}
                  onPress={handleShareLocation}
                  disabled={locationLoading}
                  activeOpacity={0.85}
                >
                  {locationLoading ? (
                    <ActivityIndicator size="small" color="#14ed9e" />
                  ) : (
                    <>
                      <Navigation size={15} color="#14ed9e" />
                      <Text style={styles.locationBtnText}>
                        {addressRevealed ? "Refresh Location for Address" : "Turn On / Share Location for Address"}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {(addressRevealed || address.length > 0) && (
                  <Animated.View entering={FadeInDown.duration(220)} style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>RESIDENTIAL ADDRESS</Text>
                    <View style={[styles.inputWrapper, focused === "addr" && styles.inputWrapperAccent]}>
                      <View style={styles.inputIconBox}>
                        <MapPin size={16} color="#14ed9e" />
                      </View>
                      <TextInput
                        placeholder="House, Street, City"
                        placeholderTextColor="#555966"
                        value={address}
                        onChangeText={setAddress}
                        style={styles.input}
                        onFocus={() => setFocused("addr")}
                        onBlur={() => setFocused(null)}
                        selectionColor="#14ed9e"
                      />
                    </View>
                  </Animated.View>
                )}
              </View>
            )}

            {/* STEP 4: STYLISH SQUARE IDENTITY DOCUMENT CARDS */}
            {step === 4 && (
              <View style={styles.inputGroup}>
                <View style={styles.docHeaderPill}>
                  <Sparkles size={13} color="#14ed9e" />
                  <Text style={styles.docHeaderPillText}>SBP KYC Verification</Text>
                </View>

                {/* Row 1: CNIC Front & Back in one line */}
                <View style={styles.docSquareRow}>
                  {[
                    {
                      key: "front" as DocSlot,
                      title: "CNIC Front",
                      uri: cnicFrontImage,
                    },
                    {
                      key: "back" as DocSlot,
                      title: "CNIC Back",
                      uri: cnicBackImage,
                    },
                  ].map((doc) => (
                    <TouchableOpacity
                      key={doc.key}
                      style={[styles.docSquareCard, doc.uri && styles.stylishDocCardDone]}
                      onPress={() => pickDocument(doc.key)}
                      activeOpacity={0.85}
                    >
                      {doc.uri ? (
                        <>
                          <Image source={{ uri: doc.uri }} style={styles.docSquareFullImage} resizeMode="cover" />
                          <View style={styles.docSquareOverlayLabel}>
                            <Text style={styles.docSquareOverlayText}>{doc.title} ✓</Text>
                          </View>
                        </>
                      ) : (
                        <>
                          <View style={styles.docSquareIconBox}>
                            <Camera size={24} color="#14ed9e" />
                          </View>
                          <Text style={styles.docSquareTitle}>{doc.title}</Text>
                          <View style={styles.stylishDocBadge}>
                            <Text style={styles.stylishDocBadgeText}>Upload</Text>
                          </View>
                        </>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Row 2: Live Selfie centered square card */}
                <View style={styles.docSelfieRow}>
                  <TouchableOpacity
                    style={[styles.docSquareCard, styles.docSelfieSquare, selfieImage && styles.stylishDocCardDone]}
                    onPress={() => pickDocument("selfie")}
                    activeOpacity={0.85}
                  >
                    {selfieImage ? (
                      <>
                        <Image source={{ uri: selfieImage }} style={styles.docSquareFullImage} resizeMode="cover" />
                        <View style={styles.docSquareOverlayLabel}>
                          <Text style={styles.docSquareOverlayText}>Live Selfie ✓</Text>
                        </View>
                      </>
                    ) : (
                      <>
                        <View style={styles.docSquareIconBox}>
                          <Camera size={26} color="#14ed9e" />
                        </View>
                        <Text style={styles.docSquareTitle}>Live Selfie</Text>
                        <View style={styles.stylishDocBadge}>
                          <Text style={styles.stylishDocBadgeText}>Take Photo</Text>
                        </View>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* STEP 5: PROFILE & UNIQUE NEUROPAY ID */}
            {step === 5 && (
              <View style={styles.inputGroup}>
                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>FULL NAME</Text>
                  <View style={[styles.inputWrapper, focused === "name" && styles.inputWrapperAccent]}>
                    <View style={styles.inputIconBox}>
                      <User size={16} color="#14ed9e" />
                    </View>
                    <TextInput
                      placeholder="Muhammad Shahzaib"
                      placeholderTextColor="#555966"
                      value={fullName}
                      onChangeText={handleNameChange}
                      style={styles.input}
                      autoCapitalize="words"
                      onFocus={() => setFocused("name")}
                      onBlur={() => setFocused(null)}
                      selectionColor="#14ed9e"
                    />
                  </View>
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>NEUROPAY ID</Text>
                  <View style={[styles.inputWrapper, focused === "npid" && styles.inputWrapperAccent]}>
                    <View style={styles.inputIconBox}>
                      <AtSign size={16} color="#14ed9e" />
                    </View>
                    <TextInput
                      placeholder="shahzaib6789@neuropay"
                      placeholderTextColor="#555966"
                      value={neuroPayId}
                      onChangeText={(t) => {
                        setNeuroPayEdited(true);
                        setNeuroPayId(t.toLowerCase().replace(/\s+/g, ""));
                      }}
                      style={styles.input}
                      autoCapitalize="none"
                      onFocus={() => setFocused("npid")}
                      onBlur={() => setFocused(null)}
                      selectionColor="#14ed9e"
                    />
                    {npIdStatus.checking ? (
                      <ActivityIndicator size="small" color="#14ed9e" />
                    ) : npIdStatus.available === true ? (
                      <CheckCircle2 size={18} color="#14ed9e" />
                    ) : null}
                  </View>

                  {npIdStatus.available === true && (
                    <Text style={styles.fieldNoticeText}>Available ✓ — Unique to your wallet</Text>
                  )}
                  {npIdStatus.available === false && npIdStatus.suggestion && (
                    <TouchableOpacity
                      onPress={() => {
                        setNeuroPayEdited(true);
                        setNeuroPayId(npIdStatus.suggestion!);
                      }}
                    >
                      <Text style={styles.fieldNoticeText}>
                        Already taken. Tap to use {npIdStatus.suggestion}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {/* STEP 6: PASSWORD & 4-DIGIT MPIN */}
            {step === 6 && (
              <View style={styles.inputGroup}>
                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>PASSWORD</Text>
                  <View style={[styles.inputWrapper, focused === "pw" && styles.inputWrapperAccent]}>
                    <View style={styles.inputIconBox}>
                      <Lock size={16} color="#14ed9e" />
                    </View>
                    <TextInput
                      placeholder="Minimum 8 characters"
                      placeholderTextColor="#555966"
                      value={password}
                      onChangeText={setPassword}
                      style={styles.input}
                      secureTextEntry={!showPassword}
                      onFocus={() => setFocused("pw")}
                      onBlur={() => setFocused(null)}
                      selectionColor="#14ed9e"
                    />
                    <TouchableOpacity onPress={() => setShowPassword((p) => !p)} hitSlop={8}>
                      {showPassword ? <EyeOff size={18} color="#7e828d" /> : <Eye size={18} color="#7e828d" />}
                    </TouchableOpacity>
                  </View>
                  <PasswordStrengthMeter password={password} />
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>CONFIRM PASSWORD</Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      (focused === "cpw" || confirmError) && styles.inputWrapperAccent,
                    ]}
                  >
                    <View style={styles.inputIconBox}>
                      <Lock size={16} color="#14ed9e" />
                    </View>
                    <TextInput
                      placeholder="Re-enter password"
                      placeholderTextColor="#555966"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      style={styles.input}
                      secureTextEntry={!showConfirmPassword}
                      onFocus={() => setFocused("cpw")}
                      onBlur={() => {
                        setFocused(null);
                        setTouched((t) => ({ ...t, cpw: true }));
                      }}
                      selectionColor="#14ed9e"
                    />
                    <TouchableOpacity onPress={() => setShowConfirmPassword((p) => !p)} hitSlop={8}>
                      {showConfirmPassword ? <EyeOff size={18} color="#7e828d" /> : <Eye size={18} color="#7e828d" />}
                    </TouchableOpacity>
                  </View>
                  {confirmError && <Text style={styles.fieldNoticeText}>{confirmError}</Text>}
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>4-DIGIT TRANSACTION MPIN</Text>
                  <View style={[styles.inputWrapper, focused === "mpin" && styles.inputWrapperAccent]}>
                    <View style={styles.inputIconBox}>
                      <KeyRound size={16} color="#14ed9e" />
                    </View>
                    <TextInput
                      placeholder="••••"
                      placeholderTextColor="#555966"
                      value={mpin}
                      onChangeText={(t) => setMpin(t.replace(/\D/g, "").slice(0, 4))}
                      style={styles.input}
                      keyboardType="number-pad"
                      maxLength={4}
                      secureTextEntry={!showMpin}
                      onFocus={() => setFocused("mpin")}
                      onBlur={() => setFocused(null)}
                      selectionColor="#14ed9e"
                    />
                    <TouchableOpacity onPress={() => setShowMpin((p) => !p)} hitSlop={8}>
                      {showMpin ? <EyeOff size={18} color="#7e828d" /> : <Eye size={18} color="#7e828d" />}
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.infoHint}>Used with Fingerprint / Screen Lock to approve payments.</Text>
                </View>
              </View>
            )}
          </Animated.View>

          {/* Primary Action Button (Steps 2–6) */}
          {step >= 2 && (
            <View style={styles.navRow}>
              {(step > 2 || otp.length === 6) && step < 6 && (
                <TouchableOpacity
                  style={[styles.submitButton, { flex: 1 }]}
                  onPress={handleNextStep}
                  disabled={otpLoading}
                  activeOpacity={0.85}
                >
                  {otpLoading ? (
                    <ActivityIndicator color="#0d0e12" />
                  ) : (
                    <>
                      <Text style={styles.submitText}>Continue</Text>
                      <ArrowRight size={18} color="#0d0e12" />
                    </>
                  )}
                </TouchableOpacity>
              )}

              {step === 6 && (
                <TouchableOpacity
                  style={[styles.submitButton, { flex: 1 }]}
                  onPress={handleSignUp}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#0d0e12" />
                  ) : (
                    <>
                      <Text style={styles.submitText}>Create Wallet Account</Text>
                      <ArrowRight size={18} color="#0d0e12" />
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Link href="/auth/login" asChild>
              <TouchableOpacity>
                <Text style={styles.linkText}>Sign in</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>

        <DobCalendarModal
          visible={dobModalVisible}
          value={dateOfBirth}
          onClose={() => setDobModalVisible(false)}
          onSelect={(dob) => setDateOfBirth(dob)}
        />
      </KeyboardAvoidingWrapper>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0e12" },
  ambientGlow: { position: "absolute", top: 0, left: 0, right: 0, height: 280 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 32, justifyContent: "flex-start" },
  formContainer: { width: "100%" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  topBackBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandChip: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  brandChipText: { color: "#0d0e12", fontSize: 15, fontFamily: "Manrope_800ExtraBold" },
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.3)",
  },
  stepPillText: { color: "#14ed9e", fontSize: 11, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.8 },
  progressRow: { flexDirection: "row", gap: 6, marginBottom: 22 },
  progressBar: { flex: 1, height: 4, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" },
  progressBarDone: { backgroundColor: "rgba(20, 237, 158, 0.45)" },
  progressBarActive: { backgroundColor: "#14ed9e" },
  heroBlock: { marginBottom: 20 },
  heroTopRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  heroIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroBadge: { color: "#14ed9e", fontSize: 11.5, fontFamily: "Manrope_800ExtraBold", letterSpacing: 1.1 },
  title: { fontSize: 26, color: "#fcfcfc", fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.4 },
  subtitle: { fontSize: 13.5, color: "#8a8f9e", marginTop: 6, lineHeight: 20, fontFamily: "Manrope_400Regular" },
  stepCard: {
    backgroundColor: "#151722",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  inputGroup: { gap: 14 },
  fieldBlock: { gap: 6 },
  fieldLabel: { color: "#7e828d", fontSize: 10.5, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.8, marginLeft: 2 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0d0f16",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 10,
    height: 54,
  },
  inputWrapperAccent: { borderColor: "#14ed9e" },
  inputIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  input: { flex: 1, color: "#fcfcfc", fontSize: 14.5, fontFamily: "Manrope_500Medium" },
  fieldNoticeText: { color: "#14ed9e", fontSize: 11.5, fontFamily: "Manrope_600SemiBold", marginLeft: 4 },
  infoHint: { color: "#8a8f9e", fontSize: 11.5, fontFamily: "Manrope_400Regular", marginTop: 2, marginLeft: 2 },
  locationBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.35)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  locationBtnText: { color: "#14ed9e", fontSize: 13, fontFamily: "Manrope_700Bold" },
  otpSection: { gap: 18, alignItems: "center", paddingVertical: 8 },
  otpSentPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.25)",
  },
  otpSentText: { color: "#fcfcfc", fontSize: 13, fontFamily: "Manrope_600SemiBold" },
  otpOvalRow: { flexDirection: "row", justifyContent: "center", gap: 8, width: "100%" },
  otpOvalBox: {
    width: 44,
    height: 58,
    borderRadius: 999,
    backgroundColor: "#0d0f16",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  otpOvalActive: {
    borderColor: "#14ed9e",
    shadowColor: "#14ed9e",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  otpOvalFilled: {
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderColor: "#14ed9e",
  },
  otpOvalDigitInput: {
    color: "#fcfcfc",
    fontSize: 21,
    fontFamily: "Manrope_800ExtraBold",
    textAlign: "center",
    padding: 0,
  },
  resendText: { color: "#14ed9e", fontSize: 13.5, fontFamily: "Manrope_700Bold" },
  docHeaderPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(20, 237, 158, 0.25)",
  },
  docHeaderPillText: { color: "#14ed9e", fontSize: 11, fontFamily: "Manrope_700Bold" },
  docSquareRow: {
    flexDirection: "row",
    gap: 12,
  },
  docSelfieRow: {
    alignItems: "center",
    marginTop: 6,
  },
  docSquareCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 20,
    backgroundColor: "#0d0f16",
    borderWidth: 1.4,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    gap: 8,
    overflow: "hidden",
  },
  docSelfieSquare: {
    flex: 0,
    width: "52%",
  },
  docSquareIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  docSquareFullImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  docSquareOverlayLabel: {
    position: "absolute",
    bottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(13, 14, 18, 0.82)",
    borderWidth: 1,
    borderColor: "#14ed9e",
  },
  docSquareOverlayText: {
    color: "#14ed9e",
    fontSize: 11,
    fontFamily: "Manrope_800ExtraBold",
  },
  docSquareTitle: {
    color: "#fcfcfc",
    fontSize: 13.5,
    fontFamily: "Manrope_700Bold",
    textAlign: "center",
  },
  stylishDocCardDone: {
    borderStyle: "solid",
    borderColor: "#14ed9e",
    backgroundColor: "rgba(20, 237, 158, 0.08)",
    padding: 0,
  },
  stylishDocBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(20, 237, 158, 0.14)",
  },
  stylishDocBadgeDone: { backgroundColor: "#14ed9e" },
  stylishDocBadgeText: { color: "#14ed9e", fontSize: 11, fontFamily: "Manrope_800ExtraBold" },
  navRow: { flexDirection: "row", gap: 12, marginTop: 18 },
  submitButton: {
    height: 54,
    backgroundColor: "#14ed9e",
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
    shadowColor: "#14ed9e",
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  submitText: { color: "#0d0e12", fontSize: 15, fontFamily: "Manrope_800ExtraBold" },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: 22 },
  footerText: { color: "#7e828d", fontSize: 13.5, fontFamily: "Manrope_400Regular" },
  linkText: { color: "#14ed9e", fontSize: 13.5, fontFamily: "Manrope_700Bold" },
  noticeAlert: {
    backgroundColor: "rgba(20, 237, 158, 0.12)",
    borderWidth: 1,
    borderColor: "#14ed9e",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  noticeAlertText: { color: "#14ed9e", fontSize: 13, fontFamily: "Manrope_600SemiBold", textAlign: "center" },
});
