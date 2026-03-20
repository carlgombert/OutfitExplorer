import { useState, useEffect } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { username } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')

  const links = [
    { to: '/', label: '/home', icon: '🏠' },
    { to: '/closet', label: '/closet', icon: '👕' },
    { to: '/outfits', label: '/outfits', icon: '👔' },
    /*
    Add in future updates
    { to: '/feed', label: '/feed', icon: '📰' },
    { to: '/messages', label: '/messages', icon: '💬' },
    { to: '/alerts', label: '/alerts', icon: '🔔' },
    { to: '/friends', label: '/friends', icon: '👥' },
    { to: '/add-friends', label: '/add friends', icon: '➕' },
     */
    { to: '/user/' + (username || ''), label: '/profile', icon: '👤' },
    { to: '/edit_profile', label: '/edit profile', icon: '⚙️' },
  ]

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  return (
    <div className="min-h-screen flex flex-col p-2 md:p-4 gap-2">
      <div className="xp-window flex-1 flex flex-col">
        <div className="xp-titlebar justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-sm">📁</span>
            <span>OutfitExplorer</span>
          </div>
          <button
            onClick={() => setDark((d) => !d)}
            className="text-sm opacity-80 hover:opacity-100 transition-opacity"
            title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {dark ? '☀️' : '🌙'}
          </button>
        </div>

        <div className="flex flex-col md:flex-row flex-1">
          {/* Desktop sidebar – unchanged */}
          <nav className="hidden md:flex md:flex-col gap-1 bg-xp-panel md:border-r border-[#aca899] md:py-3 md:px-3 md:w-40 shrink-0">
            {links.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  isActive ? 'xp-tab xp-tab-active' : 'xp-tab'
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Page content */}
          <div className="xp-body flex-1 overflow-y-auto max-h-[calc(100vh-8rem)]">
            <Outlet />
          </div>
        </div>
      </div>

      {/* ── Mobile bottom nav bar ── */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] border-t border-[#003c74] flex items-center justify-around px-1 py-1.5 safe-bottom">
        {links.slice(0, 4).map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 rounded text-white text-[10px] leading-tight ${isActive ? 'bg-white/20' : ''}`
            }
          >
            <span className="text-base">{icon}</span>
            <span>{label}</span>
          </NavLink>
        ))}
        {/* More button */}
        <button
          onClick={() => setMobileMenuOpen((o) => !o)}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded text-white text-[10px] leading-tight ${mobileMenuOpen ? 'bg-white/20' : ''}`}
        >
          <span className="text-base">☰</span>
          <span>More</span>
        </button>
      </div>

      {/* ── Mobile "More" drawer ── */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-30" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="xp-more-drawer absolute bottom-14 inset-x-2 bg-xp-panel border border-[#aca899] rounded shadow-lg p-2 grid grid-cols-3 gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {links.slice(4).map(({ to, label, icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 py-2 rounded text-xs ${isActive ? 'xp-tab-active font-bold' : 'hover:bg-xp-silver'}`
                }
              >
                <span className="text-lg">{icon}</span>
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}

      {/* Desktop taskbar footer */}
      <div className="hidden md:flex xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] text-white text-xs py-1.5 px-4 rounded-sm items-center justify-between">
        <span className="font-bold"></span>
        <span>OutfitExplorer &middot; {new Date().getFullYear()}</span>
      </div>

      {/* Spacer so page content isn't hidden behind mobile bottom nav */}
      <div className="md:hidden h-16 shrink-0" />
    </div>
  )
}
