import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useAuth } from "./AuthContext";
import {
  subscriptionApi,
  alertApi,
  marketplaceApi,
  SubscriptionData,
  AlertData,
  PlanData,
} from "../services/api";

interface SubscriptionsContextType {
  subscriptions: SubscriptionData[];
  alerts: AlertData[];
  plans: PlanData[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  pauseSubscription: (id: number) => Promise<void>;
  resumeSubscription: (id: number) => Promise<void>;
  cancelSubscription: (id: number) => Promise<void>;
  setAutoRenew: (id: number, enabled: boolean) => Promise<void>;
  renewSubscription: (id: number) => Promise<void>;
  confirmRenewal: (id: number) => Promise<void>;
  deleteSubscription: (id: number) => Promise<void>;
  markAlertRead: (id: number) => Promise<void>;
  resolveAlert: (id: number, action?: string) => Promise<void>;
}

const SubscriptionsContext = createContext<SubscriptionsContextType | undefined>(undefined);

export const SubscriptionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, refreshWallet } = useAuth();
  const [subscriptions, setSubscriptions] = useState<SubscriptionData[]>([]);
  const [alerts, setAlerts] = useState<AlertData[]>([]);
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notifiedAlertIds = useRef<Set<number>>(new Set());

  const dispatchLocalOsNotifications = async (incoming: AlertData[]) => {
    if (Platform.OS === "web") return;
    const toNotify = incoming.filter(
      (a) =>
        !a.read &&
        !a.resolved &&
        (a.severity === "HIGH" || a.type === "RENEWAL_REMINDER") &&
        !notifiedAlertIds.current.has(a.id)
    );
    for (const alert of toNotify) {
      notifiedAlertIds.current.add(alert.id);
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: alert.title,
            body: alert.description,
            sound: "default",
          },
          trigger: null,
        });
      } catch {
        // Ignore if notification permissions were denied
      }
    }
  };

  const load = async (activeToken: string) => {
    setLoading(true);
    setError(null);
    try {
      const [subscriptionsRes, alertsRes, plansRes] = await Promise.all([
        subscriptionApi.getSubscriptions(activeToken),
        alertApi.getAlerts(activeToken),
        marketplaceApi.getPlans(activeToken),
      ]);
      setSubscriptions(subscriptionsRes.data);
      setAlerts(alertsRes.data);
      setPlans(plansRes.data);
      dispatchLocalOsNotifications(alertsRes.data);
    } catch (e: any) {
      setError(e.message || "Failed to load subscriptions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      load(token);
    } else {
      setSubscriptions([]);
      setAlerts([]);
      setPlans([]);
      setError(null);
    }
  }, [token]);

  const refresh = async () => {
    if (!token) return;
    await load(token);
  };

  const updateSub = (updated: SubscriptionData) => {
    setSubscriptions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const pauseSubscription = async (id: number) => {
    if (!token) return;
    const response = await subscriptionApi.pause(token, id);
    updateSub(response.data);
  };

  const resumeSubscription = async (id: number) => {
    if (!token) return;
    const response = await subscriptionApi.resume(token, id);
    updateSub(response.data);
  };

  const cancelSubscription = async (id: number) => {
    if (!token) return;
    const response = await subscriptionApi.cancel(token, id);
    updateSub(response.data);
  };

  const setAutoRenew = async (id: number, enabled: boolean) => {
    if (!token) return;
    const response = await subscriptionApi.setAutoRenew(token, id, enabled);
    updateSub(response.data);
  };

  const renewSubscription = async (id: number) => {
    if (!token) return;
    const response = await subscriptionApi.renew(token, id);
    updateSub(response.data);
    await refreshWallet();
  };

  const confirmRenewal = async (id: number) => {
    if (!token) return;
    const response = await subscriptionApi.confirmRenewal(token, id);
    updateSub(response.data);
  };

  const markAlertRead = async (id: number) => {
    if (!token) return;
    const response = await alertApi.markRead(token, id);
    setAlerts((prev) => prev.map((a) => (a.id === id ? response.data : a)));
  };

  const resolveAlert = async (id: number, action: string = "RESOLVED") => {
    if (!token) return;
    const response = await alertApi.resolveAlert(token, id, action);
    setAlerts((prev) => prev.map((a) => (a.id === id ? response.data : a)));
  };

  const deleteSubscription = async (id: number) => {
    if (!token) return;
    await subscriptionApi.delete(token, id);
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <SubscriptionsContext.Provider
      value={{
        subscriptions,
        alerts,
        plans,
        loading,
        error,
        refresh,
        pauseSubscription,
        resumeSubscription,
        cancelSubscription,
        setAutoRenew,
        renewSubscription,
        confirmRenewal,
        deleteSubscription,
        markAlertRead,
        resolveAlert,
      }}
    >
      {children}
    </SubscriptionsContext.Provider>
  );
};

export const useSubscriptions = () => {
  const context = useContext(SubscriptionsContext);
  if (context === undefined) {
    throw new Error("useSubscriptions must be used within a SubscriptionsProvider");
  }
  return context;
};
