import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/', label: 'Home' },
  { to: '/profile', label: 'Edit Profile' },
  { to: '/closet', label: 'My Closet' },
  { to: '/outfits', label: 'Outfits' },
  { to: '/alerts', label: 'Alerts' },
  { to: '/feed', label: 'Feed' },
  { to: '/friends', label: 'Friends' },
  { to: '/add-friends', label: 'Add Friends' },
]

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col p-4 gap-2">
      <div className="xp-window flex-1 flex flex-col">
        <div className="xp-titlebar">
          <span className="text-sm">📁</span>
          <span>Wardrobe Organizer</span>
        </div>

        {/* Mobile: horizontal tabs at top | Desktop: sidebar left */}
        <div className="flex flex-col md:flex-row flex-1">
          <nav className="bg-xp-panel border-b md:border-b-0 md:border-r border-[#aca899] flex md:flex-col gap-1 px-2 py-1 md:py-3 md:px-3 md:w-40 shrink-0">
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

      {/* Taskbar footer */}
      <div className="bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] text-white text-xs py-1.5 px-4 rounded-sm flex items-center justify-between">
        <span className="font-bold"></span>
        <span>Wardrobe Organizer &middot; {new Date().getFullYear()}</span>
      </div>
    </div>
  )
}
