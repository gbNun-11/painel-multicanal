"use server";

import { getClientVehicleAssets } from "@/src/data/clients/get-client-vehicle-assets";
import type { VehicleAssetGroup } from "@/src/data/clients/get-client-vehicle-assets";

export async function loadClientVehicleAssets(
  clientId: string,
  group: VehicleAssetGroup,
  offset: number,
) {
  return getClientVehicleAssets(clientId, group, offset);
}
