import { useEffect, useState } from 'react';
import { MapPin, MessageCircle, Navigation, PhoneCall, Search } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { lbcApi } from '@/src/services/api';
import { getGoogleMapsDirectionUrl, getTelHref, getWhatsAppUrl, sanitizeDisplayPhone } from '@/src/lib/utils';
import type { AmbulanceService } from '@/src/types/lbc';

export function AmbulancesPage() {
  const [ambulances, setAmbulances] = useState<AmbulanceService[]>([]);
  const [contactPhone, setContactPhone] = useState('+977 970-9030500');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ provinceId: '', districtId: '', municipalityId: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [ambRes, hpRes] = await Promise.all([
        lbcApi.getAmbulances({
          province_id: loc.provinceId,
          district_id: loc.districtId,
          municipality_id: loc.municipalityId,
          q,
        }),
        lbcApi.getHomepageData().catch(() => null),
      ]);
      setAmbulances(ambRes.ambulances);
      if (hpRes?.site_settings?.contact?.phone) {
        setContactPhone(sanitizeDisplayPhone(hpRes.site_settings.contact.phone));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.provinceId, loc.districtId, loc.municipalityId]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      {/* Prominent Direct Contact Banner (no 102 hotline) */}
      <div className="rounded-2xl bg-[#A4161A] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-red-200">24/7 Emergency Support</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Emergency Ambulance Directory
          </h1>
          <p className="text-base text-red-100">
            Locate ambulance providers with direct Call, WhatsApp, and Google Maps directions.
          </p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
          <p className="font-mono-num text-lg font-extrabold text-white">{contactPhone}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={getTelHref(contactPhone)}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#A4161A] hover:bg-red-50 transition-colors"
            >
              <PhoneCall className="h-4 w-4" />
              Call Now
            </a>
            <a
              href={getWhatsAppUrl(contactPhone, 'Hello Laxmi Blood Connect, I need urgent ambulance support.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Search service or provider name..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
              />
            </div>
            <Button onClick={load}>Filter Ambulances</Button>
          </div>
          <LocationSelector
            allowAll
            provinceId={loc.provinceId}
            districtId={loc.districtId}
            municipalityId={loc.municipalityId}
            onChange={(next) => setLoc({ provinceId: next.provinceId, districtId: next.districtId, municipalityId: next.municipalityId })}
          />
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : ambulances.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-base text-gray-600">
            No ambulances match the selected location filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ambulances.map((amb) => {
            const safePhone = sanitizeDisplayPhone(amb.contact_number, contactPhone);
            const directionUrl = getGoogleMapsDirectionUrl({
              google_maps_url: amb.google_maps_url,
              latitude: amb.latitude,
              longitude: amb.longitude,
              name: amb.service_name,
              address: amb.address,
            });
            return (
              <Card key={amb.id}>
                <CardContent className="pt-6 space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-gray-500">{amb.provider_name}</p>
                      <h2 className="font-display text-lg font-bold text-[#252525] mt-0.5">{amb.service_name}</h2>
                    </div>
                    <StatusTag status={amb.availability_status} />
                  </div>

                  <p className="text-sm text-gray-600 flex items-start gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-[#D62828] mt-0.5" />
                    <span>{amb.address}</span>
                  </p>

                  {amb.service_details && <p className="text-sm text-gray-600">{amb.service_details}</p>}

                  <div className="pt-3 border-t border-gray-100 space-y-2.5">
                    <p className="font-mono-num text-sm font-bold text-[#252525]">{safePhone}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={getTelHref(safePhone)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62828] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A4161A]"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        Call
                      </a>
                      <a
                        href={getWhatsAppUrl(safePhone, `Hello ${amb.service_name}, I need ambulance assistance.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                      <a
                        href={directionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#026AA7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005587]"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Directions
                      </a>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
