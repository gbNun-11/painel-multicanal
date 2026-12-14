export const tabularAssetGroups = [
  "CELULARES",
  "VEICULOS",
  "MOTOS",
  "BIKES",
  "PORTATEIS",
  "IMOVEIS",
] as const;

export type TabularAssetGroup = (typeof tabularAssetGroups)[number];

export const assetTableLabels: Record<TabularAssetGroup, string> = {
  CELULARES: "Nome do Aparelho",
  VEICULOS: "Nome do Veículo",
  MOTOS: "Nome do Veículo",
  BIKES: "Modelo da Bike",
  PORTATEIS: "Modelo do Item",
  IMOVEIS: "Identificação",
};

export function isTabularAssetGroup(group: string): group is TabularAssetGroup {
  return tabularAssetGroups.some((value) => value === group);
}
