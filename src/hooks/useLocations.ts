import { useEffect, useMemo, useState } from 'react';
import nepalLocationsRaw from '@/src/constants/nepalLocations.json';
import { lbcApi } from '@/src/services/api';
import type { District, Municipality, Province, Ward } from '@/src/types/lbc';

interface BundledLocations {
  provinces: Province[];
  districts: District[];
  municipalities: Municipality[];
}

const BUNDLED = nepalLocationsRaw as BundledLocations;

const PROVINCE_ORDER = new Map<string, number>([
  ['P1', 1],
  ['P2', 2],
  ['P3', 3],
  ['P4', 4],
  ['P5', 5],
  ['P6', 6],
  ['P7', 7],
]);

function normalizeProvinceKey(p: Pick<Province, 'code' | 'name'>): string {
  const code = String(p.code || '').trim().toUpperCase();
  if (PROVINCE_ORDER.has(code)) return code;
  const n = String(p.name || '')
    .toLowerCase()
    .replace(/\b(province|pradesh)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
  if (n.includes('koshi') || n === '1') return 'P1';
  if (n.includes('madhesh') || n.includes('madesh') || n === '2') return 'P2';
  if (n.includes('bagmati') || n === '3') return 'P3';
  if (n.includes('gandaki') || n === '4') return 'P4';
  if (n.includes('lumbini') || n === '5') return 'P5';
  if (n.includes('karnali') || n === '6') return 'P6';
  if (n.includes('sudur') || n === '7') return 'P7';
  return n;
}

function normalizeName(value: string): string {
  return String(value || '')
    .toLowerCase()
    .replace(/\b(sub-metropolitan|sub metropolitan|metropolitan|rural municipality|municipality|city|gaupalika|nagarpalika)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function mergeLocations(
  remoteProvinces: Province[] = [],
  remoteDistricts: District[] = [],
  remoteMunicipalities: Municipality[] = [],
  remoteWards: Ward[] = []
) {
  // 1. Canonicalize Provinces strictly to 7 unique entries (P1..P7), adopting Supabase UUIDs when present
  const provinceByKey = new Map<string, Province>();
  const provinceIdRemap = new Map<string, string>(); // old id (bundled or extra remote) -> canonical id

  // Start with bundled canonical provinces (guaranteed all 7)
  for (const p of BUNDLED.provinces) {
    const key = normalizeProvinceKey(p);
    provinceByKey.set(key, { ...p, code: key, is_active: true });
    provinceIdRemap.set(p.id, p.id);
  }

  // Merge remote provinces by normalized key (no duplicates!)
  for (const rp of remoteProvinces) {
    const key = normalizeProvinceKey(rp);
    const existing = provinceByKey.get(key);
    if (existing) {
      // Adopt the real DB ID so foreign keys & filters match Supabase rows
      provinceIdRemap.set(existing.id, rp.id);
      provinceIdRemap.set(rp.id, rp.id);
      provinceByKey.set(key, {
        ...existing,
        ...rp,
        id: rp.id,
        code: key,
        name: rp.name || existing.name,
        is_active: true,
      });
    } else {
      provinceByKey.set(key, rp);
      provinceIdRemap.set(rp.id, rp.id);
    }
  }

  const provinces = Array.from(provinceByKey.values()).sort((a, b) => {
    const oa = PROVINCE_ORDER.get(a.code) ?? 99;
    const ob = PROVINCE_ORDER.get(b.code) ?? 99;
    if (oa !== ob) return oa - ob;
    return a.name.localeCompare(b.name);
  });

  // 2. Canonicalize Districts (all 77 Nepal districts + any remote additions), remapped to canonical province IDs
  const districtByKey = new Map<string, District>(); // `${canonicalProvinceId}::${normalizedName}` -> District
  const districtIdRemap = new Map<string, string>();

  for (const d of BUNDLED.districts) {
    const canonicalProvId = provinceIdRemap.get(d.province_id) || d.province_id;
    const key = `${canonicalProvId}::${normalizeName(d.name)}`;
    districtByKey.set(key, { ...d, province_id: canonicalProvId });
    districtIdRemap.set(d.id, d.id);
  }

  for (const rd of remoteDistricts) {
    const canonicalProvId = provinceIdRemap.get(rd.province_id) || rd.province_id;
    const key = `${canonicalProvId}::${normalizeName(rd.name)}`;
    const existing = districtByKey.get(key);
    if (existing) {
      districtIdRemap.set(existing.id, rd.id);
      districtIdRemap.set(rd.id, rd.id);
      districtByKey.set(key, {
        ...existing,
        ...rd,
        id: rd.id,
        province_id: canonicalProvId,
        name: existing.name || rd.name,
      });
    } else {
      districtByKey.set(key, { ...rd, province_id: canonicalProvId });
      districtIdRemap.set(rd.id, rd.id);
    }
  }

  const districts = Array.from(districtByKey.values()).sort((a, b) => a.name.localeCompare(b.name));

  // 3. Canonicalize Municipalities (all 753 Nepal local levels + any remote additions), remapped to canonical district IDs
  const munByKey = new Map<string, Municipality>(); // `${canonicalDistrictId}::${normalizedFull}` -> Municipality
  const munIdRemap = new Map<string, string>();

  const makeMunKey = (districtId: string, name: string) =>
    `${districtId}::${String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const makeMunLooseKey = (districtId: string, name: string) =>
    `${districtId}::${normalizeName(name)}`;

  const munLooseIndex = new Map<string, string>(); // looseKey -> exactKey

  for (const m of BUNDLED.municipalities) {
    const canonicalDistId = districtIdRemap.get(m.district_id) || m.district_id;
    const exactKey = makeMunKey(canonicalDistId, m.name);
    const looseKey = makeMunLooseKey(canonicalDistId, m.name);
    munByKey.set(exactKey, { ...m, district_id: canonicalDistId });
    munIdRemap.set(m.id, m.id);
    if (!munLooseIndex.has(looseKey)) munLooseIndex.set(looseKey, exactKey);
  }

  for (const rm of remoteMunicipalities) {
    const canonicalDistId = districtIdRemap.get(rm.district_id) || rm.district_id;
    const exactKey = makeMunKey(canonicalDistId, rm.name);
    const looseKey = makeMunLooseKey(canonicalDistId, rm.name);
    const matchedKey = munByKey.has(exactKey)
      ? exactKey
      : munLooseIndex.get(looseKey);
    const existing = matchedKey ? munByKey.get(matchedKey) : undefined;
    if (existing && matchedKey) {
      munIdRemap.set(existing.id, rm.id);
      munIdRemap.set(rm.id, rm.id);
      munByKey.set(matchedKey, {
        ...existing,
        ...rm,
        id: rm.id,
        district_id: canonicalDistId,
        name: existing.name || rm.name,
      });
    } else {
      munByKey.set(exactKey, { ...rm, district_id: canonicalDistId });
      munIdRemap.set(rm.id, rm.id);
      if (!munLooseIndex.has(looseKey)) munLooseIndex.set(looseKey, exactKey);
    }
  }

  const municipalities = Array.from(munByKey.values()).sort((a, b) => a.name.localeCompare(b.name));

  // 4. Remap remote wards to canonical municipality IDs
  const wards = remoteWards.map((w) => ({
    ...w,
    municipality_id: munIdRemap.get(w.municipality_id) || w.municipality_id,
  }));

  return { provinces, districts, municipalities, wards };
}

function getDefaultWardCount(municipalityType?: string): number {
  const t = String(municipalityType || '').toLowerCase();
  if (t.includes('sub-metropolitan')) return 20;
  if (t.includes('metropolitan')) return 32;
  if (t.includes('rural')) return 10;
  return 15;
}

const INITIAL_MERGED = mergeLocations();
let cachedMerged = INITIAL_MERGED;
let cachedMergedAt = 0;
let inflightLocations: Promise<typeof INITIAL_MERGED> | null = null;
const LOCATIONS_TTL_MS = 10 * 60 * 1000;

async function fetchAndMergeLocations(): Promise<typeof INITIAL_MERGED> {
  if (inflightLocations) return inflightLocations;
  inflightLocations = lbcApi
    .getLocations()
    .then((data) => {
      const merged = mergeLocations(
        data.provinces || [],
        data.districts || [],
        data.municipalities || [],
        data.wards || []
      );
      cachedMerged = merged;
      cachedMergedAt = Date.now();
      return merged;
    })
    .finally(() => {
      inflightLocations = null;
    });
  return inflightLocations;
}

export function useLocations() {
  const [provinces, setProvinces] = useState<Province[]>(() => cachedMerged.provinces);
  const [districts, setDistricts] = useState<District[]>(() => cachedMerged.districts);
  const [municipalities, setMunicipalities] = useState<Municipality[]>(() => cachedMerged.municipalities);
  const [wards, setWards] = useState<Ward[]>(() => cachedMerged.wards);
  const [loading, setLoading] = useState(false);

  const reload = async (force = false) => {
    if (!force && cachedMergedAt > 0 && Date.now() - cachedMergedAt < LOCATIONS_TTL_MS) {
      setProvinces(cachedMerged.provinces);
      setDistricts(cachedMerged.districts);
      setMunicipalities(cachedMerged.municipalities);
      setWards(cachedMerged.wards);
      return;
    }
    setLoading(true);
    try {
      const merged = await fetchAndMergeLocations();
      setProvinces(merged.provinces);
      setDistricts(merged.districts);
      setMunicipalities(merged.municipalities);
      setWards(merged.wards);
    } catch {
      // Keep bundled complete Nepal administrative dataset available offline/on transient error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload(false);
  }, []);

  const municipalityById = useMemo(() => {
    const map = new Map<string, Municipality>();
    for (const m of municipalities) map.set(m.id, m);
    return map;
  }, [municipalities]);

  const getDistrictsForProvince = (provinceId?: string) =>
    provinceId
      ? districts
          .filter((d) => d.province_id === provinceId)
          .sort((a, b) => a.name.localeCompare(b.name))
      : [];

  const getMunicipalitiesForDistrict = (districtId?: string) =>
    districtId
      ? municipalities
          .filter((m) => m.district_id === districtId)
          .sort((a, b) => a.name.localeCompare(b.name))
      : [];

  const getWardsForMunicipality = (municipalityId?: string): Ward[] => {
    if (!municipalityId) return [];
    const serverWards = wards.filter((w) => w.municipality_id === municipalityId);
    const mun = municipalityById.get(municipalityId);
    const count = getDefaultWardCount(mun?.municipality_type);
    if (serverWards.length >= count) {
      return [...serverWards].sort((a, b) => a.ward_number - b.ward_number);
    }
    const existingByNum = new Map<number, Ward>();
    for (const w of serverWards) existingByNum.set(w.ward_number, w);
    const list: Ward[] = [];
    for (let n = 1; n <= count; n += 1) {
      list.push(
        existingByNum.get(n) || {
          id: `ward-${municipalityId}-${n}`,
          municipality_id: municipalityId,
          ward_number: n,
          name: `Ward ${n}`,
          is_active: true,
        }
      );
    }
    for (const w of serverWards) {
      if (w.ward_number > count) list.push(w);
    }
    return list;
  };

  return {
    provinces,
    districts,
    municipalities,
    wards,
    loading,
    reload,
    getDistrictsForProvince,
    getMunicipalitiesForDistrict,
    getWardsForMunicipality,
  };
}
