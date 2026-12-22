import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, Users } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { StatusTag } from '@/src/components/common/StatusTag';
import { lbcApi } from '@/src/services/api';
import { formatDate } from '@/src/lib/utils';
import type { Campaign } from '@/src/types/lbc';

export function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [totalCampaigns, setTotalCampaigns] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      lbcApi.getCampaigns(statusFilter),
      lbcApi.getHomepageData().catch(() => null),
    ])
      .then(([res, homeRes]) => {
        setCampaigns(res.campaigns);
        if (homeRes?.stats?.total_campaigns !== undefined) {
          setTotalCampaigns(homeRes.stats.total_campaigns);
        } else if (!statusFilter) {
          setTotalCampaigns(res.campaigns.length);
        }
      })
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          {totalCampaigns !== null && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#D62828]/25 bg-[#FEF2F2] px-3 py-1 text-xs font-bold text-[#B91C1C]">
              <Calendar className="h-3.5 w-3.5" />
              <span className="font-mono-num">{totalCampaigns} Total Campaigns Done Till Now</span>
            </div>
          )}
          <h1 className="font-display text-3xl font-bold text-[#252525]">
            Blood Donation Campaigns
          </h1>
          <p className="text-sm text-gray-600">
            Community blood mobilization camps categorized by ongoing, upcoming, and completed status.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-gray-200/70 rounded-lg self-start">
          {[
            { id: '', label: 'All Campaigns' },
            { id: 'ongoing', label: 'Ongoing' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Completed' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id ? 'bg-white text-[#252525] shadow-sm' : 'text-gray-600 hover:text-[#252525]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-gray-600">
            No campaigns found for this status filter.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map((camp) => (
            <Card key={camp.id} className="overflow-hidden flex flex-col">
              <div className="h-48 bg-gray-100 border-b border-gray-200 overflow-hidden">
                {camp.cover_image ? (
                  <img
                    src={camp.cover_image}
                    alt={camp.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-gray-400">
                    <Calendar className="h-8 w-8" />
                  </div>
                )}
              </div>
              <CardContent className="pt-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <StatusTag status={camp.status} />
                    <span className="font-mono-num text-xs text-gray-500">
                      {formatDate(camp.event_date)} · {camp.event_time}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#252525] leading-snug">{camp.title}</h2>
                  <p className="text-xs text-gray-600 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{camp.venue}</span>
                  </p>
                  <p className="text-sm text-gray-600 line-clamp-2">{camp.description}</p>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num font-semibold text-gray-700 whitespace-nowrap">
                      {camp.total_participants} participants
                    </span>
                    {Array.isArray(camp.collaborating_partners) && camp.collaborating_partners.length > 0 && (
                      <div className="flex -space-x-1.5 overflow-hidden">
                        {camp.collaborating_partners.slice(0, 3).map((p, idx) =>
                          p.logo_url ? (
                            <img
                              key={`${camp.id}-cp-${idx}`}
                              src={p.logo_url}
                              alt={p.name}
                              title={p.name}
                              referrerPolicy="no-referrer"
                              className="h-5 w-5 rounded-full border border-white bg-white object-cover ring-1 ring-gray-200"
                            />
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <Link to={`/campaigns/${camp.id}`}>View Details</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function CampaignDetailPage() {
  const { id } = useParams();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    lbcApi
      .getCampaignById(id)
      .then((res) => setCampaign(res.campaign))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 h-80 bg-gray-200 rounded-xl animate-pulse my-8" />;
  }

  if (!campaign) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <p className="text-lg font-semibold">Campaign not found</p>
        <Button asChild variant="outline">
          <Link to="/campaigns">Back to Campaigns</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-8">
      <Link to="/campaigns" className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-[#D62828]">
        <ArrowLeft className="h-4 w-4" />
        Back to Campaigns
      </Link>

      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
        {campaign.cover_image && (
          <div className="h-72 sm:h-96 bg-gray-100 border-b border-gray-200">
            <img
              src={campaign.cover_image}
              alt={campaign.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusTag status={campaign.status} />
            <span className="font-mono-num text-sm text-gray-500">
              {formatDate(campaign.event_date)} · {campaign.event_time}
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold text-[#252525]">{campaign.title}</h1>
          <p className="text-gray-700 leading-relaxed">{campaign.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100 text-sm">
            <div>
              <p className="text-xs text-gray-500">Venue & Municipality</p>
              <p className="font-semibold text-[#252525] mt-0.5">{campaign.venue}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Organizer</p>
              <p className="font-semibold text-[#252525] mt-0.5">{campaign.organizer}</p>
            </div>
          </div>

          {((Array.isArray(campaign.collaborating_partners) && campaign.collaborating_partners.length > 0) ||
            campaign.supporting_partners) && (
            <div className="space-y-2.5 pt-4 border-t border-gray-100">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Collaborating & Supporting Partners
              </p>
              {Array.isArray(campaign.collaborating_partners) && campaign.collaborating_partners.length > 0 ? (
                <div className="flex flex-wrap gap-3">
                  {campaign.collaborating_partners.map((partner, idx) => (
                    <div
                      key={`${campaign.id}-partner-${idx}`}
                      className="inline-flex items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2"
                    >
                      {partner.logo_url ? (
                        <img
                          src={partner.logo_url}
                          alt={partner.name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 rounded-full border border-gray-200 bg-white object-cover shrink-0"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-red-100 text-xs font-bold text-[#A4161A] shrink-0">
                          {partner.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span className="text-sm font-semibold text-[#252525]">{partner.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm font-semibold text-[#252525]">{campaign.supporting_partners}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#F8F9FA] border border-gray-200 p-5">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-[#D62828]" />
              <div>
                <p className="text-xs text-gray-500">Total Participants</p>
                <p className="font-mono-num text-2xl font-bold text-[#252525]">{campaign.total_participants}</p>
              </div>
            </div>
            {campaign.campaign_results && (
              <p className="text-sm text-gray-700 pt-2 border-t border-gray-200">
                <strong>Results:</strong> {campaign.campaign_results}
              </p>
            )}
          </div>

          {campaign.gallery && campaign.gallery.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-gray-100">
              <h2 className="font-display text-xl font-bold text-[#252525]">Campaign Photo Gallery</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {campaign.gallery.map((item) => (
                  <figure key={item.id} className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                    <img
                      src={item.image_url}
                      alt={item.caption || campaign.title}
                      referrerPolicy="no-referrer"
                      className="h-56 w-full object-cover"
                    />
                    {item.caption && <figcaption className="p-3 text-xs text-gray-600">{item.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
