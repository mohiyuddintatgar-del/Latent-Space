'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  authenticateDemoUser,
  clearSessionUserId,
  createAlert,
  getLatestLocationForAlert,
  getSessionUserId,
  getUserSettings,
  loadDemoDatabase,
  markIncidentNotificationRead,
  processEscalations,
  recordLocationUpdate,
  removeTrustedContact,
  resetDemoDatabase,
  resolveAlert,
  resumeSharingLocation,
  setSessionUserId,
  stopSharingLocation,
  subscribeDemoSync,
  tickEnRouteResponders,
  updateResponderStatus,
  updateUserSettings,
  upsertTrustedContact,
} from '@/lib/demo-store';
import { nextWalkingPoint } from '@/lib/geo';
import {
  ContactTier,
  DemoDatabase,
  LocationMode,
  Profile,
  ResponderProgressStatus,
  UserSettings,
} from '@/lib/types';

interface SafeCircleContextValue {
  hydrated: boolean;
  db: DemoDatabase;
  currentUser: Profile | null;
  currentSettings: UserSettings | null;
  nowMs: number;
  batteryPct: number;
  batteryOverride: number | null;
  setBatteryOverride: (val: number | null) => void;
  gpsState: 'simulated' | 'real_active' | 'real_fallback';
  telemetryPausedForTest: boolean;
  setTelemetryPausedForTest: (paused: boolean) => void;
  loginWithEmail: (
    email: string,
    password: string
  ) => { ok: boolean; error?: string };
  loginQuickAccount: (userId: string) => void;
  logout: () => void;
  resetDemo: () => void;
  triggerSosNow: () => string | null;
  stopSharing: (alertId: string) => void;
  resumeSharing: (alertId: string) => void;
  resolveMyAlert: (alertId: string) => void;
  saveSettings: (patch: Partial<Omit<UserSettings, 'user_id'>>) => void;
  setLocationMode: (mode: LocationMode) => void;
  saveContact: (contactId: string, tier: ContactTier) => void;
  deleteContact: (trustedContactId: string) => void;
  setResponderProgress: (
    alertId: string,
    status: Exclude<ResponderProgressStatus, 'pending'>
  ) => void;
  clearIncidentNewBadge: (incidentId: string) => void;
}

const SafeCircleContext = createContext<SafeCircleContextValue | null>(null);

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<{
    level: number;
    addEventListener?: (type: string, listener: () => void) => void;
    removeEventListener?: (type: string, listener: () => void) => void;
  }>;
}

const emptySubscribe = () => () => {};

function subscribeSession(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('safecircle:session-updated', callback);
  return () => {
    window.removeEventListener('safecircle:session-updated', callback);
  };
}

export function SafeCircleProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const sessionUserId = useSyncExternalStore(
    subscribeSession,
    getSessionUserId,
    () => null
  );
  const [db, setDb] = useState<DemoDatabase>(() => loadDemoDatabase());
  const [nowMs, setNowMs] = useState<number>(0);
  const [simulatedBattery, setSimulatedBattery] = useState<number>(84);
  const [realBattery, setRealBattery] = useState<number | null>(null);
  const [batteryOverride, setBatteryOverride] = useState<number | null>(null);
  const [realGpsStatus, setRealGpsStatus] = useState<
    'real_active' | 'real_fallback'
  >('real_fallback');
  const [telemetryPausedForTest, setTelemetryPausedForTest] = useState(false);

  const realCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const walkStepRef = useRef<number>(1);

  // Cross-tab listeners + 3-second polling backup
  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      setDb(loadDemoDatabase());
      setNowMs(Date.now());
    }, 0);

    const unsubSync = subscribeDemoSync(() => {
      setDb(loadDemoDatabase());
    });

    const tick1s = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    const poll3s = window.setInterval(() => {
      processEscalations();
      tickEnRouteResponders(undefined, 3);
      setDb(loadDemoDatabase());
    }, 3000);

    return () => {
      window.clearTimeout(initTimer);
      unsubSync();
      window.clearInterval(tick1s);
      window.clearInterval(poll3s);
    };
  }, []);

  const currentUser = useMemo(() => {
    if (!hydrated || !sessionUserId) return null;
    return db.profiles.find((p) => p.id === sessionUserId) ?? null;
  }, [hydrated, db.profiles, sessionUserId]);

  const currentSettings = useMemo(() => {
    if (!currentUser) return null;
    return getUserSettings(db, currentUser.id);
  }, [db, currentUser]);

  const locationMode: LocationMode = currentSettings?.location_mode ?? 'simulated';

  // Real GPS watchPosition & Battery API when in 'real' mode
  useEffect(() => {
    if (!hydrated || !currentUser || locationMode !== 'real') {
      realCoordsRef.current = null;
      return;
    }

    let watchId: number | null = null;
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          realCoordsRef.current = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setRealGpsStatus('real_active');
        },
        () => {
          realCoordsRef.current = null;
          setRealGpsStatus('real_fallback');
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 8000 }
      );
    }

    const nav = navigator as NavigatorWithBattery;
    let mounted = true;
    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((bat) => {
          if (!mounted) return;
          setRealBattery(Math.round(bat.level * 100));
        })
        .catch(() => {
          // ignore unsupported battery API
        });
    }

    return () => {
      mounted = false;
      if (watchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [hydrated, currentUser, locationMode]);

  const gpsState: 'simulated' | 'real_active' | 'real_fallback' =
    locationMode === 'real' ? realGpsStatus : 'simulated';

  const effectiveBatteryPct = useMemo(() => {
    if (batteryOverride !== null) return batteryOverride;
    if (locationMode === 'real' && realBattery !== null) return realBattery;
    return Math.round(simulatedBattery);
  }, [batteryOverride, locationMode, realBattery, simulatedBattery]);

  const myActiveAlert = useMemo(() => {
    if (!currentUser) return null;
    return (
      db.alerts.find(
        (a) => a.user_id === currentUser.id && a.status === 'active'
      ) ?? null
    );
  }, [db.alerts, currentUser]);

  // 3-second active telemetry uploader (stops immediately on Resolve or Stop sharing)
  useEffect(() => {
    if (
      !hydrated ||
      !currentUser ||
      !myActiveAlert ||
      !myActiveAlert.is_sharing_location ||
      telemetryPausedForTest
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      const latestDb = loadDemoDatabase();
      const alert = latestDb.alerts.find(
        (a) =>
          a.id === myActiveAlert.id &&
          a.status === 'active' &&
          a.is_sharing_location
      );
      if (!alert) return;

      const latestLoc = getLatestLocationForAlert(latestDb, alert.id);
      let nextLat = latestLoc?.lat ?? currentUser.startLat;
      let nextLng = latestLoc?.lng ?? currentUser.startLng;

      if (locationMode === 'real' && realCoordsRef.current) {
        nextLat = realCoordsRef.current.lat;
        nextLng = realCoordsRef.current.lng;
      } else {
        walkStepRef.current += 1;
        const walked = nextWalkingPoint(
          nextLat,
          nextLng,
          walkStepRef.current
        );
        nextLat = walked.lat;
        nextLng = walked.lng;
      }

      // Slowly drain simulated battery by 1% every ~4 intervals unless overridden
      let pct = batteryOverride;
      if (pct === null) {
        if (locationMode === 'real' && realBattery !== null) {
          pct = realBattery;
        } else {
          setSimulatedBattery((prev) => {
            const drained = Math.max(5, Number((prev - 0.25).toFixed(2)));
            return drained;
          });
          pct = Math.max(5, Math.round(simulatedBattery - 0.25));
        }
      }

      const updated = recordLocationUpdate({
        alertId: alert.id,
        userId: currentUser.id,
        lat: nextLat,
        lng: nextLng,
        batteryPct: pct,
      });
      setDb(updated);
    }, 3000);

    return () => window.clearInterval(timer);
  }, [
    hydrated,
    currentUser,
    myActiveAlert,
    locationMode,
    batteryOverride,
    realBattery,
    simulatedBattery,
    telemetryPausedForTest,
  ]);

  const loginWithEmail = useCallback(
    (email: string, password: string) => {
      const res = authenticateDemoUser(email, password);
      if (res.profile) {
        setDb(loadDemoDatabase());
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },
    []
  );

  const loginQuickAccount = useCallback((userId: string) => {
    setSessionUserId(userId);
    setDb(loadDemoDatabase());
    setBatteryOverride(null);
    setTelemetryPausedForTest(false);
  }, []);

  const logout = useCallback(() => {
    clearSessionUserId();
    setBatteryOverride(null);
    setTelemetryPausedForTest(false);
  }, []);

  const resetDemo = useCallback(() => {
    const fresh = resetDemoDatabase();
    setDb(fresh);
    setSimulatedBattery(84);
    setBatteryOverride(null);
    setTelemetryPausedForTest(false);
    walkStepRef.current = 1;
  }, []);

  const triggerSosNow = useCallback(() => {
    if (!currentUser) return null;
    const coords =
      locationMode === 'real' && realCoordsRef.current
        ? realCoordsRef.current
        : { lat: currentUser.startLat, lng: currentUser.startLng };
    const { db: nextDb, alertId } = createAlert({
      userId: currentUser.id,
      lat: coords.lat,
      lng: coords.lng,
      batteryPct: effectiveBatteryPct,
    });
    setDb(nextDb);
    setTelemetryPausedForTest(false);
    return alertId;
  }, [currentUser, locationMode, effectiveBatteryPct]);

  const stopSharing = useCallback(
    (alertId: string) => {
      if (!currentUser) return;
      setDb(stopSharingLocation(alertId, currentUser.id));
    },
    [currentUser]
  );

  const resumeSharing = useCallback(
    (alertId: string) => {
      if (!currentUser) return;
      setDb(resumeSharingLocation(alertId, currentUser.id));
    },
    [currentUser]
  );

  const resolveMyAlert = useCallback(
    (alertId: string) => {
      if (!currentUser) return;
      setDb(resolveAlert(alertId, currentUser.id));
    },
    [currentUser]
  );

  const saveSettings = useCallback(
    (patch: Partial<Omit<UserSettings, 'user_id'>>) => {
      if (!currentUser) return;
      setDb(updateUserSettings(currentUser.id, patch));
    },
    [currentUser]
  );

  const setLocationMode = useCallback(
    (mode: LocationMode) => {
      if (!currentUser) return;
      setDb(updateUserSettings(currentUser.id, { location_mode: mode }));
    },
    [currentUser]
  );

  const saveContact = useCallback(
    (contactId: string, tier: ContactTier) => {
      if (!currentUser) return;
      setDb(upsertTrustedContact(currentUser.id, contactId, tier));
    },
    [currentUser]
  );

  const deleteContact = useCallback(
    (trustedContactId: string) => {
      if (!currentUser) return;
      setDb(removeTrustedContact(currentUser.id, trustedContactId));
    },
    [currentUser]
  );

  const setResponderProgress = useCallback(
    (
      alertId: string,
      status: Exclude<ResponderProgressStatus, 'pending'>
    ) => {
      if (!currentUser) return;
      setDb(
        updateResponderStatus({
          alertId,
          responderId: currentUser.id,
          status,
        })
      );
    },
    [currentUser]
  );

  const clearIncidentNewBadge = useCallback(
    (incidentId: string) => {
      if (!currentUser) return;
      setDb(markIncidentNotificationRead(currentUser.id, incidentId));
    },
    [currentUser]
  );

  const value: SafeCircleContextValue = {
    hydrated,
    db,
    currentUser,
    currentSettings,
    nowMs,
    batteryPct: effectiveBatteryPct,
    batteryOverride,
    setBatteryOverride,
    gpsState,
    telemetryPausedForTest,
    setTelemetryPausedForTest,
    loginWithEmail,
    loginQuickAccount,
    logout,
    resetDemo,
    triggerSosNow,
    stopSharing,
    resumeSharing,
    resolveMyAlert,
    saveSettings,
    setLocationMode,
    saveContact,
    deleteContact,
    setResponderProgress,
    clearIncidentNewBadge,
  };

  return (
    <SafeCircleContext.Provider value={value}>
      {children}
    </SafeCircleContext.Provider>
  );
}

export function useSafeCircle() {
  const ctx = useContext(SafeCircleContext);
  if (!ctx) {
    throw new Error('useSafeCircle must be used inside SafeCircleProvider');
  }
  return ctx;
}
