import { SelectField } from '@/src/components/ui/input';
import { useLocations } from '@/src/hooks/useLocations';

interface LocationSelectorProps {
  provinceId: string;
  districtId: string;
  municipalityId: string;
  wardId?: string;
  includeWard?: boolean;
  onChange: (next: {
    provinceId: string;
    districtId: string;
    municipalityId: string;
    wardId?: string;
  }) => void;
  allowAll?: boolean;
}

export function LocationSelector({
  provinceId,
  districtId,
  municipalityId,
  wardId = '',
  includeWard = false,
  onChange,
  allowAll = false,
}: LocationSelectorProps) {
  const {
    provinces,
    getDistrictsForProvince,
    getMunicipalitiesForDistrict,
    getWardsForMunicipality,
  } = useLocations();

  const districts = getDistrictsForProvince(provinceId);
  const municipalities = getMunicipalitiesForDistrict(districtId);
  const wards = getWardsForMunicipality(municipalityId);

  return (
    <div className={`grid gap-3 ${includeWard ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-700">Province</label>
        <SelectField
          value={provinceId}
          onChange={(e) =>
            onChange({
              provinceId: e.target.value,
              districtId: '',
              municipalityId: '',
              wardId: '',
            })
          }
        >
          <option value="">{allowAll ? 'All Provinces' : 'Select Province'}</option>
          {provinces.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-gray-700">District</label>
        <SelectField
          value={districtId}
          disabled={!provinceId}
          onChange={(e) =>
            onChange({
              provinceId,
              districtId: e.target.value,
              municipalityId: '',
              wardId: '',
            })
          }
        >
          <option value="">{allowAll ? 'All Districts' : 'Select District'}</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </SelectField>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-gray-700">Local Municipality</label>
        <SelectField
          value={municipalityId}
          disabled={!districtId}
          onChange={(e) =>
            onChange({
              provinceId,
              districtId,
              municipalityId: e.target.value,
              wardId: '',
            })
          }
        >
          <option value="">
            {allowAll ? 'All Municipalities' : districtId ? `Select Local Level (${municipalities.length})` : 'Select District First'}
          </option>
          {municipalities.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </SelectField>
      </div>

      {includeWard && (
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">Ward</label>
          <SelectField
            value={wardId}
            disabled={!municipalityId}
            onChange={(e) =>
              onChange({
                provinceId,
                districtId,
                municipalityId,
                wardId: e.target.value,
              })
            }
          >
            <option value="">{allowAll ? 'All Wards' : 'Select Ward'}</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </SelectField>
        </div>
      )}
    </div>
  );
}
