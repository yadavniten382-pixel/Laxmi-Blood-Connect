import { useEffect, useMemo, useState } from 'react';
import { Clock, Globe, MapPin, Navigation, Phone, Search, MessageCircle, X } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { useLocations } from '@/src/hooks/useLocations';
import { lbcApi } from '@/src/services/api';
import { getGoogleMapsDirectionUrl, getTelHref, getWhatsAppUrl, isSafeHttpUrl } from '@/src/lib/utils';
import type { MedicalFacility } from '@/src/types/lbc';

export function HospitalsPage() {
  const { provinces, districts, municipalities } = useLocations();
  const [facilities, setFacilities] = useState<MedicalFacility[]>([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<'' | 'hospital' | 'blood_bank' | 'red_cross'>('');
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ provinceId: '', districtId: '', municipalityId: '' });

  const selectedLocationMeta = useMemo(() => {
    const prov = provinces.find((p) => p.id === loc.provinceId);
    const dist = districts.find((d) => d.id === loc.districtId);
    const mun = municipalities.find((m) => m.id === loc.municipalityId);
    return {
      province_code: prov?.code || '',
      province_name: prov?.name || '',
      district_name: dist?.name || '',
      municipality_name: mun?.name || '',
    };
  }, [provinces, districts, municipalities, loc.provinceId, loc.districtId, loc.municipalityId]);

  const load = async (searchQuery = q) => {
    setLoading(true);
    try {
      const res = await lbcApi.getFacilities({
        kind,
        province_id: loc.provinceId,
        district_id: loc.districtId,
        municipality_id: loc.municipalityId,
        province_code: selectedLocationMeta.province_code,
        province_name: selectedLocationMeta.province_name,
        district_name: selectedLocationMeta.district_name,
        municipality_name: selectedLocationMeta.municipality_name,
        q: searchQuery.trim(),
      });
      setFacilities(res.facilities);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load(q);
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, loc.provinceId, loc.districtId, loc.municipalityId, selectedLocationMeta.province_code, selectedLocationMeta.district_name, selectedLocationMeta.municipality_name, q]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#252525]">
            Hospitals, Blood Banks &amp; Red Cross Directory
          </h1>
          <p className="text-base text-gray-600 mt-1">
            Verified public hospitals, blood transfusion centers, and Nepal Red Cross Society chapters across all 7 provinces with direct Google Maps links.
          </p>
        </div>

        {/* Interactive Segmented Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-gray-200/70 rounded-lg self-start">
          {[
            { id: '', label: 'All Facilities' },
            { id: 'hospital', label: 'Hospitals' },
            { id: 'blood_bank', label: 'Blood Banks' },
            { id: 'red_cross', label: 'Red Cross' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKind(tab.id as '' | 'hospital' | 'blood_bank' | 'red_cross')}
              className={`px-3.5 py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                kind === tab.id ? 'bg-white text-[#252525] shadow-sm' : 'text-gray-600 hover:text-[#252525]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
              <Input
                className="pl-9 pr-9"
                placeholder="Search hospital or blood bank by name, address, or service..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load(q)}
              />
              {q && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQ('')}
                  className="absolute right-2.5 top-2.5 rounded p-0.5 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button onClick={() => load(q)}>Search Directory</Button>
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

      {!loading && facilities.length > 0 && (
        <p className="text-sm font-medium text-gray-600">
          Showing <strong className="font-mono-num text-[#252525]">{facilities.length}</strong> verified{' '}
          {kind === 'hospital'
            ? 'hospitals'
            : kind === 'blood_bank'
            ? 'blood banks & Red Cross centers'
            : kind === 'red_cross'
            ? 'Nepal Red Cross Society centers'
            : 'facilities across Nepal'}
        </p>
      )}

      {/* Facility Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="h-48 rounded-xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : facilities.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-base text-gray-600">
            No hospitals, blood banks, or Red Cross centers match the selected location filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {facilities.map((fac) => {
            const directionUrl = getGoogleMapsDirectionUrl({
              google_maps_url: fac.google_maps_url,
              latitude: fac.latitude,
              longitude: fac.longitude,
              name: fac.name,
              address: fac.full_address,
            });
            return (
              <Card key={fac.id}>
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#D62828]">
                        {/red\s*cross|\bnrcs\b/i.test(`${fac.name} ${fac.facility_type}`)
                          ? 'Red Cross'
                          : fac.kind === 'blood_bank'
                          ? 'Blood Bank'
                          : 'Hospital'}{' '}
                        · {fac.facility_type}
                      </p>
                      <h2 className="font-display text-xl font-bold text-[#252525] mt-1">{fac.name}</h2>
                    </div>
                  </div>

                  <div className="text-sm text-gray-700 space-y-1.5">
                    <p className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-[#D62828] mt-0.5" />
                      <span>{fac.full_address}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="h-4 w-4 shrink-0 text-gray-400" />
                      <span>{fac.opening_hours} · Tel: <strong className="font-mono-num">{fac.contact_number}</strong></span>
                    </p>
                  </div>

                  {fac.services && fac.services.length > 0 && (
                    <p className="text-sm text-gray-600">
                      <span className="font-medium text-gray-800">Services:</span> {fac.services.join(' · ')}
                    </p>
                  )}

                  <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2.5">
                    <a
                      href={directionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#026AA7] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#005587] transition-colors"
                    >
                      <Navigation className="h-4 w-4" />
                      Get Direction (Google Maps)
                    </a>
                    <a
                      href={getTelHref(fac.contact_number)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62828] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#A4161A] transition-colors"
                    >
                      <Phone className="h-4 w-4" />
                      Call
                    </a>
                    <a
                      href={getWhatsAppUrl(fac.contact_number, `Hello ${fac.name}, I found your contact on Laxmi Blood Connect.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                    {fac.website && isSafeHttpUrl(fac.website) && (
                      <a
                        href={fac.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-[#D62828] hover:underline ml-auto"
                      >
                        <Globe className="h-4 w-4" />
                        Website
                      </a>
                    )}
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
