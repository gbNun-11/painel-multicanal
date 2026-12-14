"use server";

import { getClientTabularAssets } from "@/src/data/clients/get-client-tabular-assets";
import type { TabularAssetGroup } from "@/src/constants/client-asset-groups";

export async function loadClientTabularAssets(
  clientId: string,
  group: TabularAssetGroup,
  offset: number,
) {
  return getClientTabularAssets(clientId, group, offset);
}
