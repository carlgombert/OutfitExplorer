import { useMemo, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { fetchConversations } from "../api/messages";
import { fetchUnreadCount } from "../api/notifications";
import { qk } from "../util/queryKeys";
import closetIcon from "../assets/closet.svg";
import friendsIcon from "../assets/friends.svg";
import profileIcon from "../assets/profile.svg";
import settingsIcon from "../assets/settings.svg";
import messageIcon from "../assets/message.svg";
import networkIcon from "../assets/network.svg";
import helpIcon from "../assets/help.svg";
import hangerIcon from "../assets/hanger.svg";
import calendarIcon from "../assets/calender.svg";
import alertIcon from "../assets/alert.svg";
import storeIcon from "../assets/store.svg";
import logo from "../assets/logo.png";
import OfflineBanner from "./OfflineBanner";
import PwaInstallBanner from "./PwaInstallBanner";
import PushNotificationBanner from "./PushNotificationBanner";
import HintBanner from "./HintBanner";

export default function Layout() {
  const { username } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: conversations = [] } = useQuery({
    queryKey: qk.messageConversations(),
    queryFn: fetchConversations,
    staleTime: 5 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 15 * 1000,
  });

  const unreadMessageCount = useMemo(
    () =>
      conversations.reduce(
        (sum, conversation) => sum + (conversation.unread_count || 0),
        0,
      ),
    [conversations],
  );

  const { data: notifUnread } = useQuery({
    queryKey: qk.notificationsUnread(),
    queryFn: fetchUnreadCount,
    staleTime: 5_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 30_000,
  });
  const unreadNotifCount = notifUnread?.count ?? 0;

  const links = [
    { to: "/closet", label: "/closet", icon: closetIcon },
    { to: "/outfits", label: "/outfits", icon: hangerIcon },
    { to: "/feed", label: "/feed", icon: networkIcon },
    { to: "/notifications", label: "/notifs", icon: alertIcon },
    { to: "/calendar", label: "/calendar", icon: calendarIcon },
    { to: "/stores", label: "/stores", icon: storeIcon },
    { to: "/friends", label: "/friends", icon: friendsIcon },
    { to: "/messages", label: "/messages", icon: messageIcon },
    { to: "/user/" + (username || ""), label: "/profile", icon: profileIcon },
    { to: "/edit_profile", label: "/settings", icon: settingsIcon },
    { to: "/help", label: "/help", icon: helpIcon },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col p-2 md:p-4 gap-2">
      <div className="xp-window flex-1 flex flex-col">
        <div className="xp-titlebar justify-between">
          <div className="flex items-center gap-1.5">
            <img src={logo} alt="" className="w-5 h-5" />
            <span>OutfitExplorer</span>
          </div>
          {/* Theme toggle moved to settings */}
        </div>

        {/* PWA install prompt and offline status banners */}
        <PwaInstallBanner />
        <PushNotificationBanner />
        <OfflineBanner />

        <div className="flex flex-col md:flex-row flex-1">
          {/* Desktop sidebar – unchanged */}
          <nav className="hidden md:flex md:flex-col gap-1 bg-xp-panel md:border-r border-[#aca899] dark:border-[#3a3a5c] md:py-3 md:px-3 md:w-40 shrink-0">
            {links.map(({ to, label }) => {
              const isMessagesLink = to === "/messages";
              const isNotificationsLink = to === "/notifications";

              return (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `${isActive ? "xp-tab xp-tab-active" : "xp-tab"} relative`
                  }
                >
                  <span>{label}</span>
                  {isMessagesLink && unreadMessageCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[#d40000] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                      {unreadMessageCount > 99 ? "99+" : unreadMessageCount}
                    </span>
                  )}
                  {isNotificationsLink && unreadNotifCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[#d40000] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                      {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Page content */}
          <div className="xp-body flex-1 overflow-y-auto max-h-[calc(100dvh-8rem)]">
            <div className="p-2 space-y-2">
              <HintBanner
                hintId="pwa-ios-standalone"
                message="Using an iPhone or a Mac? Open Safari, tap share and tap 'Add to Home Screen' for the full app experience and reliable notifications."
              />
            </div>
            <Outlet />
          </div>
        </div>
      </div>

      {/* ── Mobile bottom nav bar ── */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] border-t border-[#003c74] flex items-center justify-around px-1 py-1.5 safe-bottom">
        {links.slice(0, 4).map(({ to, label, icon }) => {
          const isNotificationsLink = to === "/notifications";
          return (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 px-2 py-1 rounded text-white text-[10px] leading-tight ${isActive ? "bg-white/20" : ""}`
              }
            >
              {isNotificationsLink && unreadNotifCount > 0 && (
                <span className="absolute top-0 right-0 min-w-4 h-4 px-1 rounded-full bg-[#d40000] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                  {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                </span>
              )}
              <img src={icon} alt="" className="w-5 h-5 brightness-0 invert" />
              <span>{label.replaceAll("/", "")}</span>
            </NavLink>
          );
        })}
        {/* More button */}
        <button
          onClick={() => setMobileMenuOpen((o) => !o)}
          className={`relative flex flex-col items-center gap-0.5 px-2 py-1 rounded text-white text-[10px] leading-tight ${mobileMenuOpen ? "bg-white/20" : ""}`}
        >
          {!mobileMenuOpen && unreadMessageCount > 0 && (
            <span className="absolute top-0 right-0 min-w-4 h-4 px-1 rounded-full bg-[#d40000] text-white text-[9px] font-bold flex items-center justify-center leading-none">
              {unreadMessageCount > 99 ? "99+" : unreadMessageCount}
            </span>
          )}
          <span className="text-base">☰</span>
          <span>More</span>
        </button>
      </div>

      {/* ── Mobile "More" drawer ── */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-30"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="xp-more-drawer absolute bottom-14 inset-x-2 bg-xp-panel border border-[#aca899] dark:border-[#3a3a5c] rounded shadow-lg p-2 grid grid-cols-3 gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {links.slice(4).map(({ to, label, icon }) => {
              const isMessagesLink = to === "/messages";
              const isNotificationsLink = to === "/notifications";

              return (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `relative flex flex-col items-center gap-1 py-2 rounded text-xs ${isActive ? "xp-tab-active font-bold" : "hover:bg-xp-silver"}`
                  }
                >
                  {isMessagesLink && unreadMessageCount > 0 && (
                    <span className="absolute top-1 right-3 min-w-4 h-4 px-1 rounded-full bg-[#d40000] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                      {unreadMessageCount > 99 ? "99+" : unreadMessageCount}
                    </span>
                  )}
                  {isNotificationsLink && unreadNotifCount > 0 && (
                    <span className="absolute top-1 right-3 min-w-4 h-4 px-1 rounded-full bg-[#d40000] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                      {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                    </span>
                  )}
                  <img src={icon} alt="" className="w-5 h-5" />
                  <span>{label.replaceAll("/", "")}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      )}

      {/* Desktop taskbar footer */}
      <div className="hidden md:flex xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] text-white text-xs py-1.5 px-4 rounded-sm items-center justify-between">
        <span className="font-bold"></span>
        <span>
          <a
            href="https://www.linkedin.com/in/cgombert/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-extrabold hover:underline"
          >
            Carl Gombert
          </a>{" "}
          &middot; {new Date().getFullYear()}
        </span>
      </div>

      {/* Spacer so page content isn't hidden behind mobile bottom nav */}
      <div className="md:hidden h-16 shrink-0" />
    </div>
  );
}
