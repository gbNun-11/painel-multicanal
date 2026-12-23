export const INSURER_IDS = {
  PORTO: "f42d9fe2-2d89-4de7-a5d7-e24e569d9594",
  SUHAI: "ee58ddad-b26e-4195-baaf-14c9964836f9",
  ZAION: "c6b3ac53-0847-4dcc-a356-a8f886332b81",
} as const;

// Local insurer artwork; insurers without a registered logo use a neutral icon.
export const INSURER_LOGOS: Readonly<Partial<Record<string, string>>> = {
  [INSURER_IDS.PORTO]: "/porto.svg",
  [INSURER_IDS.SUHAI]: "/suhai.svg",
  [INSURER_IDS.ZAION]: "/zaion.svg",
};
