export interface RegionFields {
  province: string;
  city: string;
  district: string;
  subDistrict: string;
  hamlet: string;
  street: string;
}

export function hasAnyRegionDetail(region: RegionFields): boolean {
  return Boolean(region.district || region.subDistrict || region.hamlet || region.street);
}

export function parseSavedAddressIntoRegion(raw: string, current: RegionFields): RegionFields {
  const cleaned = raw.replace(/,?\s*Kab\.?\s*Banyuwangi.*$/i, '').trim();
  if (!cleaned) return current;
  const next = { ...current };
  const streetParts: string[] = [];

  for (const seg of cleaned.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (/^Kec\.\s*/i.test(seg) && !next.district) {
      next.district = seg.replace(/^Kec\.\s*/i, '').trim();
    } else if (/^Kel\.?\/Desa\s*/i.test(seg) && !next.subDistrict) {
      next.subDistrict = seg.replace(/^Kel\.?\/Desa\s*/i, '').trim();
    } else if (/^Dusun\s+/i.test(seg) && !next.hamlet) {
      next.hamlet = seg.replace(/^Dusun\s+/i, '').trim();
    } else {
      streetParts.push(seg);
    }
  }

  if (streetParts.length > 0 && !next.street) {
    next.street = streetParts.join(', ');
  }
  return next;
}
