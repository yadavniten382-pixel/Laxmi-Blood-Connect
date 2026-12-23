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
  Menu,
  MessageSquare,
  Presentation,
  QrCode,
  Quote,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useAuth } from '@/src/context/AuthContext';

interface AdminNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  superAdminOnly?: boolean;
}

const ADMIN_NAV: AdminNavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users & Roles', icon: Users, superAdminOnly: true },
  { to: '/admin/donors', label: 'Donor Management', icon: Droplet },
  { to: '/admin/blood-requests', label: 'Blood Requests', icon: HeartPulse },
  { to: '/admin/hospitals', label: 'Hospitals & Blood Banks', icon: Building2 },
  { to: '/admin/ambulances', label: 'Ambulances', icon: Ambulance },
  { to: '/admin/campaigns', label: 'Campaigns', icon: Calendar },
  { to: '/admin/blogs', label: 'Blogs', icon: FileText },
  { to: '/admin/donations', label: 'Fundraising', icon: HandHeart, superAdminOnly: true },
  { to: '/admin/beneficiaries', label: 'Beneficiaries', icon: HandHeart },
  { to: '/admin/partners', label: 'Partners', icon: Handshake, superAdminOnly: true },
  { to: '/admin/team', label: 'Team Management', icon: Users, superAdminOnly: true },
  { to: '/admin/feedback', label: 'Feedback', icon: MessageSquare },
  { to: '/admin/community-voice', label: 'Community Voice', icon: Quote },
  { to: '/admin/content', label: 'Website Content', icon: FileText, superAdminOnly: true },
  { to: '/admin/qr-settings', label: 'Organization QR', icon: QrCode, superAdminOnly: true },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3, superAdminOnly: true },
  { to: '/admin/settings', label: 'Locations & Logs', icon: Settings, superAdminOnly: true },
  { to: '/admin/email-logs', label: 'Email Alerts', icon: Mail, superAdminOnly: true },
  { to: '/admin/hero-slides', label: 'Hero Slideshow', icon: Presentation, superAdminOnly: true },
  { to: '/admin/gallery', label: 'Photo Gallery', icon: Images, superAdminOnly: true },
  { to: '/admin/terms', label: 'Terms & Policies', icon: ScrollText, superAdminOnly: true },
  { to: '/admin/portal-images', label: 'Explore Portal Photos', icon: ImageIcon, superAdminOnly: true },
];

export function AdminLayout() {
  const { user, isSuperAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = ADMIN_NAV.filter((item) => !item.superAdminOnly || isSuperAdmin);
  const roleLabel = isSuperAdmin ? 'Super Admin' : 'Admin (Limited Access)';
  const consoleTitle = isSuperAdmin ? 'LBC Super Admin' : 'LBC Admin Panel';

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
          <div className="min-w-0">
            <p className="font-display font-bold text-sm leading-tight truncate">{consoleTitle}</p>
            <p className="text-[11px] font-semibold text-[#A4161A] truncate">{roleLabel}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {visibleNav.map((item, idx) => {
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
                <span className="truncate">
                  {idx + 1}. {item.label}
                </span>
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
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/assets/lbc-logo-mark.png"
                  alt="Laxmi Blood Connects logo"
                  className="h-8 w-8 rounded-md border border-gray-200 bg-white p-1 object-contain"
                />
                <div className="min-w-0">
                  <span className="font-display font-bold text-sm block truncate">{consoleTitle}</span>
                  <span className="text-[11px] font-semibold text-[#A4161A] block truncate">{roleLabel}</span>
                </div>
              </div>
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-1.5 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {visibleNav.map((item, idx) => {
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
                    <span>
                      {idx + 1}. {item.label}
                    </span>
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
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-gray-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 hover:bg-gray-100 cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-gray-600 min-w-0">
              {isSuperAdmin ? (
                <ShieldCheck className="h-4 w-4 text-[#D62828] shrink-0" />
              ) : (
                <Activity className="h-4 w-4 text-[#D62828] shrink-0" />
              )}
              <span className="truncate font-medium">
                {isSuperAdmin
                  ? 'Laxmi Blood Connects — Super Admin Console'
                  : 'Laxmi Blood Connects — Operations Admin Panel'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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
