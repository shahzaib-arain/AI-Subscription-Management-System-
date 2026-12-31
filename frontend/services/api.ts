import Constants from "expo-constants";
import { Platform } from "react-native";

const getBaseUrl = () => {
  if (Platform.OS === "web") {
    return "http://localhost:8080/api/v1";
  }
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri ? hostUri.split(":")[0] : "localhost";
  return `http://${host}:8080/api/v1`;
};

export const API_BASE_URL = getBaseUrl();

export interface SignUpParams {
  fullName: string;
  email?: string;
  password?: string;
  phoneNumber: string;
  cnicNumber?: string;
  cnicFrontImage?: string;
  cnicBackImage?: string;
  selfieImage?: string;
  address?: string;
  dateOfBirth?: string;
  neuroPayId?: string;
  mpin?: string;
  otp?: string;
}

export interface SignInParams {
  phoneNumber?: string;
  email?: string;
  password?: string;
}

export interface ForgotPasswordParams {
  email: string;
}

export interface ResetPasswordParams {
  token: string;
  newPassword?: string;
}

export interface UserInfo {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  virtualCardNumber: string;
  neuroPayId?: string;
  hasMpin?: boolean;
  role: string;
}

export interface AuthResponseData {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserInfo;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

/**
 * The backend reports field-level validation problems (e.g. "Password must
 * contain uppercase, lowercase, digit, and special character") inside
 * `data`, keyed by field name — not just in the top-level `message`. Pull
 * those out so the real reason reaches the screen instead of a generic
 * "Validation failed".
 */
function extractErrorMessage(json: any, status: number): string {
  const fieldErrors = json?.data;
  if (fieldErrors && typeof fieldErrors === "object" && !Array.isArray(fieldErrors)) {
    const messages = Object.values(fieldErrors).filter(
      (value): value is string => typeof value === "string" && value.length > 0
    );
    if (messages.length > 0) {
      return messages.join(" ");
    }
  }
  return json?.message || `Request failed with status ${status}. Please try again.`;
}

/**
 * Custom fetch wrapper that handles auth headers and parses responses
 */
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;

  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (networkError) {
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }

  const text = await response.text();
  let json: any;
  try {
    json = text ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  if (!response.ok) {
    throw new Error(extractErrorMessage(json, response.status));
  }

  return json as ApiResponse<T>;
}

export interface WalletData {
  id: number;
  balance: number;
  currency: string;
  frozen: boolean;
  updatedAt: string;
}

export interface WalletTransactionData {
  id: number;
  type: string;
  amount: number;
  balanceAfter: number;
  description: string;
  externalRef?: string | null;
  paymentMethod?: string | null;
  createdAt: string;
}

/**
 * Same request() core as every other call — this just attaches the bearer
 * token, so authenticated endpoints don't need their own fetch logic.
 */
async function authorizedRequest<T>(
  endpoint: string,
  token: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const headers = new Headers(options.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  return request<T>(endpoint, { ...options, headers });
}

export interface StripeCheckoutData {
  sessionId: string;
  checkoutUrl: string;
}

export interface FundingProviderData {
  id: number;
  code: string;
  name: string;
  providerType: "BANK" | "WALLET";
  country: string;
  websiteUrl: string;
  logoUrl: string;
  colorHex: string;
}

export interface LocalDepositInitiateData {
  requestId: number;
  providerName: string;
  maskedAccount: string;
  demoOtp: string;
}

export const walletApi = {
  getWallet: (token: string) => authorizedRequest<WalletData>("/wallet", token),

  getFundingProviders: (token: string) =>
    authorizedRequest<FundingProviderData[]>("/wallet/funding-providers", token),

  initiateLocalDeposit: (
    token: string,
    providerCode: string,
    accountNumber: string,
    amount: number,
    cardDetails?: {
      cardholderName?: string;
      expiryMonth?: string;
      expiryYear?: string;
      cvv?: string;
      saveCard?: boolean;
    }
  ) =>
    authorizedRequest<LocalDepositInitiateData>("/wallet/local/initiate", token, {
      method: "POST",
      body: JSON.stringify({ providerCode, accountNumber, amount, ...cardDetails }),
    }),

  confirmLocalDeposit: (token: string, requestId: number, otp: string) =>
    authorizedRequest<WalletData>("/wallet/local/confirm", token, {
      method: "POST",
      body: JSON.stringify({ requestId, otp }),
    }),

  deposit: (token: string, amount: number) =>
    authorizedRequest<WalletData>("/wallet/deposit", token, {
      method: "POST",
      body: JSON.stringify({ amount }),
    }),

  createStripeCheckout: (token: string, amount: number, successUrl?: string, cancelUrl?: string) =>
    authorizedRequest<StripeCheckoutData>("/wallet/stripe/checkout-session", token, {
      method: "POST",
      body: JSON.stringify({ amount, successUrl, cancelUrl }),
    }),

  verifyStripeSession: (token: string, sessionId: string) =>
    authorizedRequest<WalletData>("/wallet/stripe/verify-session", token, {
      method: "POST",
      body: JSON.stringify({ sessionId }),
    }),

  freeze: (token: string) =>
    authorizedRequest<WalletData>("/wallet/freeze", token, { method: "POST" }),

  unfreeze: (token: string) =>
    authorizedRequest<WalletData>("/wallet/unfreeze", token, { method: "POST" }),

  getTransactions: (token: string) =>
    authorizedRequest<WalletTransactionData[]>("/wallet/transactions", token),
};

export interface SubscriptionData {
  id: number;
  merchantName: string;
  logoEmoji: string | null;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  amount: number;
  currency: string;
  billingCycle: string;
  nextPaymentDate: string;
  nextRenewalAt?: string | null;
  autoRenew: boolean;
  renewalStatus?: string;
  planName?: string | null;
  usageLimits?: string | null;
  benefits?: string[] | null;
  status: string;
  category: string | null;
}

export interface AlertData {
  id: number;
  type: string;
  title: string;
  description: string;
  severity: string;
  subscriptionId: number | null;
  subscriptionName: string | null;
  websiteUrl?: string | null;
  read: boolean;
  resolved: boolean;
  resolutionAction?: string | null;
  createdAt: string;
}

export interface TransactionHistoryEntry {
  amount: number;
  description: string;
  transactionDate: string;
}

export const subscriptionApi = {
  getSubscriptions: (token: string) =>
    authorizedRequest<SubscriptionData[]>("/subscriptions", token),

  pause: (token: string, id: number) =>
    authorizedRequest<SubscriptionData>(`/subscriptions/${id}/pause`, token, { method: "PATCH" }),

  resume: (token: string, id: number) =>
    authorizedRequest<SubscriptionData>(`/subscriptions/${id}/resume`, token, { method: "PATCH" }),

  cancel: (token: string, id: number) =>
    authorizedRequest<SubscriptionData>(`/subscriptions/${id}/cancel`, token, { method: "PATCH" }),

  setAutoRenew: (token: string, id: number, enabled: boolean) =>
    authorizedRequest<SubscriptionData>(`/subscriptions/${id}/auto-renew?enabled=${enabled}`, token, { method: "PATCH" }),

  renew: (token: string, id: number) =>
    authorizedRequest<SubscriptionData>(`/subscriptions/${id}/renew`, token, { method: "POST" }),

  confirmRenewal: (token: string, id: number) =>
    authorizedRequest<SubscriptionData>(`/subscriptions/${id}/confirm-renewal`, token, { method: "POST" }),

  getHistory: (token: string, id: number) =>
    authorizedRequest<TransactionHistoryEntry[]>(`/subscriptions/${id}/history`, token),

  delete: (token: string, id: number) =>
    authorizedRequest<void>(`/subscriptions/${id}`, token, { method: "DELETE" }),
};

export const alertApi = {
  getAlerts: (token: string) => authorizedRequest<AlertData[]>("/alerts", token),

  markRead: (token: string, id: number) =>
    authorizedRequest<AlertData>(`/alerts/${id}/read`, token, { method: "PATCH" }),

  resolveAlert: (token: string, id: number, action: string = "RESOLVED") =>
    authorizedRequest<AlertData>(`/alerts/${id}/resolve?action=${encodeURIComponent(action)}`, token, {
      method: "PATCH",
    }),
};

export interface BankCardData {
  id: number;
  brand: string;
  last4: string;
  expiryMonth: string;
  expiryYear: string;
  cardholderName: string;
  defaultCard: boolean;
  colorHex: string;
  providerCode?: string | null;
  logoUrl?: string | null;
  createdAt: string;
}

export interface BankCardPayload {
  brand: string;
  last4: string;
  expiryMonth: string;
  expiryYear: string;
  cardholderName: string;
  colorHex?: string;
  defaultCard?: boolean;
}

export const cardsApi = {
  getCards: (token: string) => authorizedRequest<BankCardData[]>("/cards", token),

  addCard: (token: string, payload: BankCardPayload) =>
    authorizedRequest<BankCardData>("/cards", token, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateCard: (token: string, id: number, payload: BankCardPayload) =>
    authorizedRequest<BankCardData>(`/cards/${id}`, token, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteCard: (token: string, id: number) =>
    authorizedRequest<void>(`/cards/${id}`, token, { method: "DELETE" }),

  setDefault: (token: string, id: number) =>
    authorizedRequest<BankCardData>(`/cards/${id}/default`, token, { method: "PATCH" }),
};

export interface UserSettingsData {
  budgetCap: number | null;
  pushNotificationsEnabled: boolean;
}

export interface UserProfileData {
  fullName: string;
  phoneNumber: string;
  email: string | null;
  neuroPayId: string | null;
  cnicNumber: string | null;
  dateOfBirth: string | null;
  address: string | null;
  virtualCardNumber: string;
  selfieImage: string | null;
  hasCnicFront: boolean;
  hasCnicBack: boolean;
  hasMpin: boolean;
}

export const userApi = {
  getSettings: (token: string) => authorizedRequest<UserSettingsData>("/users/me/settings", token),

  getProfile: (token: string) => authorizedRequest<UserProfileData>("/users/me/profile", token),

  updateProfile: (token: string, payload: { fullName?: string; address?: string; selfieImage?: string }) =>
    authorizedRequest<UserProfileData>("/users/me/profile", token, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  updateBudgetCap: (token: string, budgetCap: number | null) =>
    authorizedRequest<UserSettingsData>("/users/me/budget-cap", token, {
      method: "PUT",
      body: JSON.stringify({ budgetCap }),
    }),

  registerPushToken: (token: string, pushToken: string) =>
    authorizedRequest<void>("/users/me/push-token", token, {
      method: "POST",
      body: JSON.stringify({ token: pushToken }),
    }),

  verifyMpin: (token: string, mpin: string) =>
    authorizedRequest<{ verified: boolean }>("/users/me/verify-mpin", token, {
      method: "POST",
      body: JSON.stringify({ mpin }),
    }),

  sendMpinOtp: (token: string, phoneNumber: string) =>
    authorizedRequest<void>("/users/me/mpin/send-otp", token, {
      method: "POST",
      body: JSON.stringify({ phoneNumber }),
    }),

  changeMpin: (token: string, otp: string, newMpin: string) =>
    authorizedRequest<void>("/users/me/change-mpin", token, {
      method: "POST",
      body: JSON.stringify({ otp, newMpin }),
    }),
};

export interface PlanData {
  id: number;
  merchantName: string;
  logoEmoji: string | null;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  category: string | null;
  planName: string;
  description: string | null;
  price: number;
  pkrPrice?: number;
  currency: string;
  billingCycle: string;
  popular: boolean;
  usageLimits?: string | null;
  benefits?: string[] | null;
}

export const marketplaceApi = {
  getPlans: (token: string) => authorizedRequest<PlanData[]>("/marketplace/plans", token),

  subscribe: (token: string, planId: number) =>
    authorizedRequest<SubscriptionData>(`/marketplace/plans/${planId}/subscribe`, token, { method: "POST" }),
};

export interface CategorySpendData {
  category: string;
  monthlyAmount: number;
}

export interface MonthlySpendData {
  month: string;
  totalSpend: number;
}

export interface SpendAnalyticsData {
  categoryBreakdown: CategorySpendData[];
  monthlyTrend: MonthlySpendData[];
  projectedNextMonth: number;
}

export const analyticsApi = {
  getSummary: (token: string) => authorizedRequest<SpendAnalyticsData>("/analytics/summary", token),
};

export interface GatewayChargeResult {
  approved: boolean;
  reason: string;
  merchantName?: string;
  amount?: number;
  currency?: string;
}

export const gatewayApi = {
  simulateCharge: (
    token: string,
    virtualCardNumber: string,
    merchantName: string,
    amount: number
  ) =>
    authorizedRequest<GatewayChargeResult>("/gateway/charge", token, {
      method: "POST",
      body: JSON.stringify({ virtualCardNumber, merchantName, amount }),
    }),

  regenerateVirtualCard: (token: string) =>
    authorizedRequest<string>("/wallet/virtual-card/regenerate", token, { method: "POST" }),
};

export const authApi = {
  signUp: (params: SignUpParams) => 
    request<AuthResponseData>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  signIn: (params: SignInParams) =>
    request<AuthResponseData>("/auth/signin", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  forgotPassword: (params: ForgotPasswordParams) =>
    request<void>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  resetPassword: (params: ResetPasswordParams) =>
    request<void>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  sendOtp: (phoneNumber: string) =>
    request<void>("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ phoneNumber }),
    }),

  verifyOtp: (phoneNumber: string, otp: string) =>
    request<void>("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phoneNumber, otp }),
    }),

  checkNeuroPayId: (id: string) =>
    request<{ available: boolean; valid: boolean; suggestion: string }>(
      `/auth/check-neuropay-id?id=${encodeURIComponent(id)}`
    ),

  sendForgotPasswordOtp: (phoneNumber: string) =>
    request<void>("/auth/forgot-password/send-otp", {
      method: "POST",
      body: JSON.stringify({ phoneNumber }),
    }),

  resetPasswordByOtp: (phoneNumber: string, otp: string, newPassword: string) =>
    request<void>("/auth/forgot-password/reset", {
      method: "POST",
      body: JSON.stringify({ phoneNumber, otp, newPassword }),
    }),
};
