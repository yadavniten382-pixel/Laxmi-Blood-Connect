import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Skeleton, StatCardsSkeleton, TableRowsSkeleton } from '@/src/components/common/SkeletonLoaders';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi } from '@/src/services/api';
import { formatCurrencyNPR, formatDate } from '@/src/lib/utils';
import type { AdminActivityLog, AdminOverviewStats } from '@/src/types/lbc';

export function AdminOverviewPage() {
  const { isSuperAdmin } = useAuth();
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [charts, setCharts] = useState<{
    bloodGroupCounts: Array<{ blood_group: string; donors: number; requests: number }>;
    campaignSummary: Array<{ name: string; count: number }>;
  } | null>(null);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    lbcApi
      .getAdminOverview()
      .then((res) => {
        setStats(res.stats);
        setCharts(res.charts);
        setLogs(res.activity_logs);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <StatCardsSkeleton count={8} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-56 w-full rounded-lg" />
          </div>
          <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
            <div className="p-5 pb-3">
              <Skeleton className="h-5 w-40" />
            </div>
            <TableRowsSkeleton rows={5} cols={3} />
          </div>
        </div>
      </div>
    );
  }

  const kpis = [
    ...(isSuperAdmin
      ? [{ label: 'Total Registered Users', value: stats.totalUsers, to: '/admin/users' }]
      : []),
    { label: 'Total Approved Donors', value: stats.approvedDonors, to: '/admin/donors' },
    { label: 'Pending Donor Apps', value: stats.pendingDonorApplications, to: '/admin/donors', highlight: stats.pendingDonorApplications > 0 },
    { label: 'Total Blood Requests', value: stats.totalBloodRequests, to: '/admin/blood-requests' },
    { label: 'Total Campaigns', value: stats.totalCampaigns, to: '/admin/campaigns' },
    { label: 'Completed Campaigns', value: stats.completedCampaigns, to: '/admin/campaigns' },
    { label: 'Ongoing Campaigns', value: stats.ongoingCampaigns, to: '/admin/campaigns' },
    { label: 'Upcoming Campaigns', value: stats.upcomingCampaigns, to: '/admin/campaigns' },
    ...(isSuperAdmin
      ? [
          { label: 'Verified Donations (NPR)', value: formatCurrencyNPR(stats.totalVerifiedDonationsAmount), to: '/admin/donations' },
          { label: 'Pending Receipt Verifications', value: stats.pendingReceiptVerifications, to: '/admin/donations', highlight: stats.pendingReceiptVerifications > 0 },
        ]
      : []),
    { label: 'Pending Beneficiary Apps', value: stats.pendingBeneficiaryApplications, to: '/admin/beneficiaries', highlight: stats.pendingBeneficiaryApplications > 0 },
    { label: 'Pending Blog Submissions', value: stats.pendingBlogSubmissions, to: '/admin/blogs', highlight: stats.pendingBlogSubmissions > 0 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#252525]">
          {isSuperAdmin ? 'Super Admin Overview' : 'Admin Dashboard'}
        </h1>
        <p className="text-sm text-gray-600">
          {isSuperAdmin
            ? 'Full real-time control across users, roles, donor registries, emergency requests, campaigns, content, and finances.'
            : 'Day-to-day operational overview for donors, blood requests, hospitals, ambulances, campaigns, blogs, and beneficiary requests.'}
        </p>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Link key={kpi.label} to={kpi.to}>
            <Card className="hover:border-gray-300 transition-colors h-full">
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-gray-500">{kpi.label}</p>
                <p className={`font-mono-num text-2xl font-bold mt-1 ${kpi.highlight ? 'text-[#D62828]' : 'text-[#252525]'}`}>
                  {kpi.value}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recharts Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Donors vs Blood Requests by Group</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.bloodGroupCounts || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="blood_group" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="donors" name="Approved Donors" fill="#252525" radius={[4, 4, 0, 0]} />
                <Bar dataKey="requests" name="Blood Requests" fill="#D62828" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Campaigns by Lifecycle Status</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.campaignSummary || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Campaigns" fill="#D62828" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Admin Audit Log (Super Admin only) */}
      {isSuperAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Admin Audit Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {logs.length === 0 ? (
              <p className="text-sm text-gray-500">No admin actions logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500">
                      <th className="py-2 pr-4 font-medium">Admin</th>
                      <th className="py-2 pr-4 font-medium">Action</th>
                      <th className="py-2 pr-4 font-medium">Entity</th>
                      <th className="py-2 font-medium">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {logs.slice(0, 10).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 pr-4 font-medium text-[#252525]">{log.admin_name}</td>
                        <td className="py-2.5 pr-4 text-gray-700">{log.action}</td>
                        <td className="py-2.5 pr-4 text-gray-500">{log.entity_type}</td>
                        <td className="py-2.5 font-mono-num text-gray-500">{formatDate(log.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
