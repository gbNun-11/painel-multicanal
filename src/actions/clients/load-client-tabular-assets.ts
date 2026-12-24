"use server";

import type { TabularAssetGroup } from "@/src/constants/client-asset-groups";
import { getClientTabularAssets } from "@/src/data/clients/get-client-tabular-assets";

export async function loadClientTabularAssets(
  clientId: string,
  group: TabularAssetGroup,
  offset: number,
) {
  return getClientTabularAssets(clientId, group, offset);
}
