import { useEffect, useMemo, useState } from 'react';
import { MapPin, PhoneCall, Search } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { lbcApi } from '@/src/services/api';
import { getTelHref, PRIMARY_PHONE, sanitizeDisplayPhone, SECONDARY_PHONE } from '@/src/lib/utils';
import type { AmbulanceService } from '@/src/types/lbc';

export function AmbulancesPage() {
  const [ambulances, setAmbulances] = useState<AmbulanceService[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ provinceId: '', districtId: '', municipalityId: '' });

  const load = async () => {
    setLoading(true);
    try {
      const ambRes = await lbcApi.getAmbulances({
        province_id: loc.provinceId,
        district_id: loc.districtId,
        municipality_id: loc.municipalityId,
      });
      setAmbulances(ambRes.ambulances);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.provinceId, loc.districtId, loc.municipalityId]);

  const filteredAmbulances = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return ambulances;
    return ambulances.filter((a) =>
      [
        a.service_name,
        a.provider_name,
        a.contact_number,
        a.address,
        a.district_name,
        a.municipality_name,
        a.province_name,
        a.service_details,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle))
    );
  }, [ambulances, q]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      {/* Prominent Direct Contact Banner */}
      <div className="rounded-2xl bg-[#A4161A] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-red-200">24/7 Emergency Support</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Emergency Ambulance Directory
          </h1>
          <p className="text-base text-red-100">
            Search verified ambulance services and call directly for urgent dispatch.
          </p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
          <div className="sm:text-right">
            <p className="font-mono-num text-lg font-extrabold text-white">{PRIMARY_PHONE}</p>
            <p className="font-mono-num text-xs text-red-100/90">Secondary: {SECONDARY_PHONE}</p>
          </div>
          <a
            href={getTelHref(PRIMARY_PHONE)}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#A4161A] hover:bg-red-50 transition-colors"
          >
            <PhoneCall className="h-4 w-4" />
            Call Now
          </a>
        </div>
      </div>

      {/* Filters & Search */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Search ambulance name, provider, phone, or area..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
              />
            </div>
            <Button type="button" onClick={load}>
              <Search className="h-4 w-4" />
              Search
            </Button>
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
      ) : filteredAmbulances.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-base text-gray-600">
            No ambulances match your search or location filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAmbulances.map((amb) => {
            const safePhone = sanitizeDisplayPhone(amb.contact_number, PRIMARY_PHONE);
            const locationLabel = [amb.municipality_name, amb.district_name, amb.province_name]
              .filter(Boolean)
              .join(', ');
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

                  {(locationLabel || amb.address) && (
                    <p className="text-sm text-gray-600 flex items-start gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-[#D62828] mt-0.5" />
                      <span>{locationLabel || amb.address}</span>
                    </p>
                  )}

                  {amb.service_details && <p className="text-sm text-gray-600">{amb.service_details}</p>}

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                    <p className="font-mono-num text-sm font-bold text-[#252525]">{safePhone}</p>
                    <a
                      href={getTelHref(safePhone)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A4161A] shrink-0"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      Call
                    </a>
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
