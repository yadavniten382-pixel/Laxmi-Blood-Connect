import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CheckCheck,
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
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi } from '@/src/services/api';
import type { AdminNotificationCategory, AdminNotificationItem } from '@/src/types/lbc';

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

const CATEGORY_LABEL: Record<AdminNotificationCategory, string> = {
  blood_request: 'Blood Request',
  ambulance: 'Ambulance',
  user: 'New User',
  donor: 'Donor Approval',
  beneficiary: 'Beneficiary',
  donation: 'Donation',
  blog: 'Blog Review',
  feedback: 'Feedback',
};

const CATEGORY_BADGE: Record<AdminNotificationCategory, string> = {
  blood_request: 'bg-red-100 text-[#7F1D1D]',
  ambulance: 'bg-amber-100 text-amber-900',
  user: 'bg-blue-100 text-blue-900',
  donor: 'bg-rose-100 text-rose-900',
  beneficiary: 'bg-purple-100 text-purple-900',
  donation: 'bg-emerald-100 text-emerald-900',
  blog: 'bg-indigo-100 text-indigo-900',
  feedback: 'bg-gray-100 text-gray-800',
};

function readStorageKey(userId?: string) {
  return `lbc_admin_notif_read_v1_${userId || 'anon'}`;
}

export function AdminLayout() {
  const { user, isSuperAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(readStorageKey(user?.id));
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  });
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(readStorageKey(user?.id));
      const parsed = raw ? JSON.parse(raw) : [];
      setReadIds(new Set(Array.isArray(parsed) ? parsed : []));
    } catch {
      setReadIds(new Set());
    }
  }, [user?.id]);

  const persistReadIds = (next: Set<string>) => {
    setReadIds(next);
    try {
      localStorage.setItem(readStorageKey(user?.id), JSON.stringify(Array.from(next).slice(-400)));
    } catch {
      // Ignore storage quota errors
    }
  };

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await lbcApi.getAdminNotifications(isSuperAdmin);
      setNotifications(res.notifications || []);
    } catch {
      // Keep previous list on transient network failure
    } finally {
      setNotifLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadNotifications();
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [loadNotifications]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    if (notifOpen) {
      document.addEventListener('mousedown', onDocClick);
      document.addEventListener('keydown', onKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  const handleOpenNotification = (item: AdminNotificationItem) => {
    const next = new Set(readIds);
    next.add(item.id);
    persistReadIds(next);
    setNotifOpen(false);
    navigate(item.targetPath);
  };

  const handleMarkAllRead = () => {
    const next = new Set(readIds);
    for (const n of notifications) next.add(n.id);
    persistReadIds(next);
  };

  const visibleNav = ADMIN_NAV.filter((item) => !item.superAdminOnly || isSuperAdmin);
  const roleLabel = isSuperAdmin ? 'Super Admin' : 'Admin (Limited Access)';
  const consoleTitle = isSuperAdmin ? 'LBC Nepal Super Admin' : 'LBC Nepal Admin Panel';

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] text-[#252525]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-gray-200 bg-white">
        <div className="h-16 px-5 border-b border-gray-200 flex items-center gap-2.5">
          <img
            src="/assets/lbc-logo-mark.png?v=2"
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
                  src="/assets/lbc-logo-mark.png?v=2"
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
        <header className="sticky top-0 z-30 h-16 border-b border-gray-200 bg-white px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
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

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Open admin notifications"
                onClick={() => {
                  const opening = !notifOpen;
                  setNotifOpen(opening);
                  if (opening) void loadNotifications();
                }}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-[#D62828] transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[#D62828] px-1 text-[10px] font-bold text-white font-mono-num shadow-xs">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  {/* Mobile dim backdrop so tapping outside dismisses cleanly */}
                  <div
                    aria-hidden="true"
                    onClick={() => setNotifOpen(false)}
                    className="fixed inset-0 z-40 bg-black/25 sm:hidden"
                  />

                  <div
                    role="dialog"
                    aria-label="Admin notifications"
                    className="fixed left-3 right-3 top-[4.25rem] max-h-[calc(100dvh-5.25rem)] flex flex-col sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 sm:max-w-[calc(100vw-2rem)] sm:max-h-[min(32rem,calc(100dvh-6rem))] rounded-xl border border-gray-200 bg-white shadow-2xl z-50 overflow-hidden"
                  >
                    <div className="shrink-0 flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 px-3.5 sm:px-4 py-3 bg-[#F8F9FA]">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#252525] leading-snug">
                          Notifications ({unreadCount} unread)
                        </p>
                        <p className="text-[11px] text-gray-500">Tap any alert to open that section</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void loadNotifications()}
                          aria-label="Refresh notifications"
                          className="p-1.5 rounded-md text-gray-500 hover:bg-gray-200/70 hover:text-[#252525] cursor-pointer"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${notifLoading ? 'animate-spin' : ''}`} />
                        </button>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#A4161A] hover:bg-red-50 whitespace-nowrap cursor-pointer"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            <span>Mark all read</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          aria-label="Close notifications"
                          className="p-1.5 rounded-md text-gray-500 hover:bg-gray-200/70 hover:text-[#252525] sm:hidden cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-gray-100">
                      {notifLoading && notifications.length === 0 ? (
                        <p className="py-10 text-center text-xs text-gray-500">Loading notifications...</p>
                      ) : notifications.length === 0 ? (
                        <p className="py-10 text-center text-xs text-gray-500 px-4">No pending alerts or new requests.</p>
                      ) : (
                        notifications.map((item) => {
                          const isRead = readIds.has(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleOpenNotification(item)}
                              className={`w-full text-left px-3.5 sm:px-4 py-3 hover:bg-gray-50 active:bg-gray-100 transition-colors cursor-pointer ${
                                isRead ? 'bg-white' : 'bg-red-50/45'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                <span
                                  className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                    CATEGORY_BADGE[item.category] || 'bg-gray-100 text-gray-700'
                                  }`}
                                >
                                  {CATEGORY_LABEL[item.category] || item.category}
                                </span>
                                <span className="text-[10px] font-mono-num text-gray-500 whitespace-nowrap">
                                  {new Date(item.created_at).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-[#252525] flex items-start gap-1.5 leading-snug">
                                {!isRead && <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#D62828] shrink-0" />}
                                <span className="min-w-0 break-words">{item.title}</span>
                              </p>
                              {item.description && (
                                <p className="text-[11px] text-gray-600 mt-1 leading-relaxed break-words">
                                  {item.description}
                                </p>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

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
