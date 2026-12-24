// IMEI is stored as text, preserving leading zeros.
export function isValidImei(value: string) {
  if (!/^\d{15}$/.test(value) || /^0+$/.test(value)) return false;
  return [...value].reduce((sum, digit, index) => {
    const n = Number(digit) * (index % 2 === 1 ? 2 : 1);
    return sum + (n > 9 ? n - 9 : n);
  }, 0) % 10 === 0;
}

export function isCellphoneEquipmentType(value: string | null | undefined) {
  return /CELULAR|SMARTPHONE|TELEFONE|IPHONE/i.test(value ?? "");
}

type EquipmentIdentity = {
  id: string;
  kind: string;
  equipment_type: string | null;
  serial_number: string | null;
};

type IdentityResolution =
  | { action: "create" }
  | { action: "reuse"; id: string }
  | { action: "conflict"; code: string };

const normalizedSerial = (value: string | null) =>
  value?.replace(/[\s.-]/g, "") || null;

// Caller locks the client and only passes assets belonging to that client.
// Missing IMEI cannot match other proposals by label or phone.
// A revision may enrich its own linked asset, but must not move it to another asset.
export function resolveCellphoneAsset(
  incomingImei: string | null,
  linked: readonly EquipmentIdentity[],
  matches: readonly EquipmentIdentity[],
): IdentityResolution {
  if (linked.length > 1 || matches.length > 1)
    return { action: "conflict", code: "celular_ambiguo" };
  const previous = linked[0];
  const match = matches[0];
  const isPhone = (asset: EquipmentIdentity) =>
    asset.kind === "EQUIPMENT" && isCellphoneEquipmentType(asset.equipment_type);
  if ((previous && !isPhone(previous)) || (match && !isPhone(match)))
    return { action: "conflict", code: "identidade_celular_incompativel" };
  if (previous) {
    const registered = normalizedSerial(previous.serial_number);
    if ((incomingImei && registered && incomingImei !== registered) ||
      (match && match.id !== previous.id))
      return { action: "conflict", code: "identidade_celular_incompativel" };
    return { action: "reuse", id: previous.id };
  }
  if (incomingImei && match) return { action: "reuse", id: match.id };
  return { action: "create" };
}
