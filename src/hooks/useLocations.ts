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

function mergeById<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of base) map.set(item.id, item);
  for (const item of extra) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    } else {
      map.set(item.id, { ...map.get(item.id)!, ...item });
    }
  }
  return Array.from(map.values());
}

function getDefaultWardCount(municipalityType?: string): number {
  const t = String(municipalityType || '').toLowerCase();
  if (t.includes('sub-metropolitan')) return 20;
  if (t.includes('metropolitan')) return 32;
  if (t.includes('rural')) return 10;
  return 15;
}

export function useLocations() {
  const [provinces, setProvinces] = useState<Province[]>(() => BUNDLED.provinces);
  const [districts, setDistricts] = useState<District[]>(() => BUNDLED.districts);
  const [municipalities, setMunicipalities] = useState<Municipality[]>(() => BUNDLED.municipalities);
  const [wards, setWards] = useState<Ward[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const data = await lbcApi.getLocations();
      if (data.provinces?.length) {
        setProvinces(mergeById(BUNDLED.provinces, data.provinces));
      }
      if (data.districts?.length) {
        setDistricts(mergeById(BUNDLED.districts, data.districts));
      }
      if (data.municipalities?.length) {
        setMunicipalities(mergeById(BUNDLED.municipalities, data.municipalities));
      }
      if (data.wards?.length) {
        setWards(data.wards);
      }
    } catch {
      // Keep bundled official Nepal administrative dataset available offline/on transient error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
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
