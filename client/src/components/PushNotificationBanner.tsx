import { useState, useEffect } from "react";
import {
  isPushSupported,
  getNotificationPermission,
  subscribeUserToPush,
} from "../util/PushManager";
import { useAuth } from "../context/AuthContext";

export default function PushNotificationBanner() {
  const { token } = useAuth();
  const [show, setShow] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>(
    getNotificationPermission(),
  );
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(
    localStorage.getItem("push_banner_dismissed") === "true",
  );

  useEffect(() => {
    async function checkSupport() {
      const supported = await isPushSupported();
      if (supported && permission === "default" && !dismissed && token) {
        setShow(true);
      } else if (supported && permission === "granted" && token) {
        // If already granted, ensure we are subscribed on the server
        void subscribeUserToPush(token);
      }
    }
    void checkSupport();
  }, [permission, dismissed, token]);

  async function handleEnable() {
    if (!token) return;
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("denied");
      setShow(false);
      return;
    }
    setLoading(true);

    // Request permission
    const result = await window.Notification.requestPermission();
    setPermission(result);

    if (result === "granted") {
      const success = await subscribeUserToPush(token);
      if (success) {
        setShow(false);
      }
    }
    setLoading(false);
  }

  function handleDismiss() {
    setDismissed(true);
    localStorage.setItem("push_banner_dismissed", "true");
    setShow(false);
  }

  if (!show) return null;

  return (
    <div className="xp-card mx-3 mt-2 border-[#7f9db9] bg-gradient-to-r from-[#fff7e7] to-[#fff1d7] dark:from-[#2a2a1a] dark:to-[#202010]">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#e0cba0] bg-[#eee3cc] dark:bg-[#3a3a2a]">
        <div className="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-4 h-4 text-[#e3a300] shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span className="font-semibold text-xs text-[#785a12]">
            Enable Push Notifications
          </span>
        </div>
        <button
          onClick={handleDismiss}
          className="text-[#745a00] hover:text-[#e3a300] text-xs font-bold leading-none px-1"
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
      <div className="p-3 flex items-center justify-between gap-3">
        <p className="text-[11px] text-xp-muted dark:text-[#aa8844] leading-snug">
          Get real-time alerts for comments, mentions, and friend requests.
        </p>
        <button
          onClick={() => void handleEnable()}
          disabled={loading}
          className="btn-xp text-xs px-3 py-1 shrink-0"
        >
          {loading ? "Enabling..." : "Enable"}
        </button>
      </div>
    </div>
  );
}
