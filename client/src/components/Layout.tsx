import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/', label: 'Home' },
  { to: '/closet', label: 'My Closet' },
  { to: '/outfits', label: 'Outfits' },
]

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <nav className="glass sticky top-0 z-50 mx-4 mt-4 px-6 py-3 flex items-center justify-between">
        <NavLink to="/" className="text-xl font-extrabold tracking-tight text-aero-deep">
          Wardrobe
        </NavLink>

        <ul className="flex gap-1">
          {links.map(({ to, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-aero-leaf text-white shadow-md'
                      : 'text-aero-deep hover:bg-white/40'
                  }`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Page content */}
      <main className="flex-1 px-4 py-8 max-w-6xl mx-auto w-full">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="text-center text-sm text-aero-muted py-6">
        Wardrobe Organizer &middot; {new Date().getFullYear()}
      </footer>
    </div>
  )
}
