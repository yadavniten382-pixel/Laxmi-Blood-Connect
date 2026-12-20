import type { MedicalFacility } from '@/src/types/lbc';
import rawFacilities from './verifiedNepalFacilities.json';

export interface VerifiedFacilitySeed extends MedicalFacility {
  province_code: string;
}

export const VERIFIED_NEPAL_HOSPITALS: VerifiedFacilitySeed[] =
  rawFacilities.hospitals as VerifiedFacilitySeed[];

export const VERIFIED_NEPAL_BLOOD_BANKS_AND_REDCROSS: VerifiedFacilitySeed[] =
  rawFacilities.blood_banks as VerifiedFacilitySeed[];

export const ALL_VERIFIED_NEPAL_FACILITIES: VerifiedFacilitySeed[] = [
  ...VERIFIED_NEPAL_HOSPITALS,
  ...VERIFIED_NEPAL_BLOOD_BANKS_AND_REDCROSS,
];
