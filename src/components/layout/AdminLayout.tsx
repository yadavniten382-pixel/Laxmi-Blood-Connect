import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  BarChart3,
  Building2,
  Calendar,
  Droplet,
  FileText,
  HandHeart,
  Handshake,
  HeartPulse,
  Image as ImageIcon,
  Images,
  LayoutDashboard,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  Presentation,
  QrCode,
  ScrollText,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useAuth } from '@/src/context/AuthContext';

const ADMIN_NAV = [
  { to: '/lbc/developer', label: '1. Dashboard', icon: LayoutDashboard, end: true },
  { to: '/lbc/developer/users', label: '2. User Management', icon: Users },
  { to: '/lbc/developer/donors', label: '3. Donor Management', icon: Droplet },
  { to: '/lbc/developer/blood-requests', label: '4. Blood Requests', icon: HeartPulse },
  { to: '/lbc/developer/hospitals', label: '5. Hospitals', icon: Building2 },
  { to: '/lbc/developer/blood-banks', label: '6. Blood Banks', icon: Building2 },
  { to: '/lbc/developer/ambulances', label: '7. Ambulances', icon: Ambulance },
  { to: '/lbc/developer/campaigns', label: '8. Campaigns', icon: Calendar },
  { to: '/lbc/developer/blogs', label: '9. Blogs', icon: FileText },
  { to: '/lbc/developer/donations', label: '10. Fundraising', icon: HandHeart },
  { to: '/lbc/developer/beneficiaries', label: '11. Beneficiaries', icon: HandHeart },
  { to: '/lbc/developer/partners', label: '12. Partners', icon: Handshake },
  { to: '/lbc/developer/team', label: '13. Team Management', icon: Users },
  { to: '/lbc/developer/feedback', label: '14. Feedback', icon: MessageSquare },
  { to: '/lbc/developer/content', label: '15. Website Content', icon: FileText },
  { to: '/lbc/developer/qr-settings', label: '16. Organization QR', icon: QrCode },
  { to: '/lbc/developer/reports', label: '17. Reports & Analytics', icon: BarChart3 },
  { to: '/lbc/developer/settings', label: '18. Locations & Logs', icon: Settings },
  { to: '/lbc/developer/email-logs', label: '19. Email Alerts', icon: Mail },
  { to: '/lbc/developer/hero-slides', label: '20. Hero Slideshow', icon: Presentation },
  { to: '/lbc/developer/gallery', label: '21. Photo Gallery', icon: Images },
  { to: '/lbc/developer/terms', label: '22. Terms & Policies', icon: ScrollText },
  { to: '/lbc/developer/portal-images', label: '23. Explore Portal Photos', icon: ImageIcon },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] text-[#252525]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-gray-200 bg-white">
        <div className="h-16 px-5 border-b border-gray-200 flex items-center gap-2.5">
          <img
            src="/assets/lbc-logo-mark.png"
            alt="Laxmi Blood Connects logo"
            className="h-9 w-9 rounded-lg border border-gray-200 bg-white p-1 object-contain"
          />
          <div>
            <p className="font-display font-bold text-sm leading-tight">LBC Developer Console</p>
            <p className="text-[11px] text-gray-500 capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#D62828] text-white'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-gray-200 space-y-2">
          <Button asChild size="sm" variant="outline" className="w-full">
            <Link to="/">View Public Site</Link>
          </Button>
          <Button size="sm" variant="ghost" className="w-full" onClick={() => logout()}>
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 bg-white h-full flex flex-col border-r border-gray-200 z-10">
            <div className="h-16 px-4 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img
                  src="/assets/lbc-logo-mark.png"
                  alt="Laxmi Blood Connects logo"
                  className="h-8 w-8 rounded-md border border-gray-200 bg-white p-1 object-contain"
                />
                <span className="font-display font-bold text-sm">LBC Developer Console</span>
              </div>
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-1.5 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium ${
                        isActive ? 'bg-[#D62828] text-white' : 'text-gray-700 hover:bg-gray-100'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-gray-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 hover:bg-gray-100 cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Activity className="h-4 w-4 text-[#D62828]" />
              <span>Laxmi Blood Connect Operations Console</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs font-medium text-gray-600">{user?.email}</span>
            <Button asChild size="sm" variant="outline">
              <Link to="/dashboard">User View</Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
