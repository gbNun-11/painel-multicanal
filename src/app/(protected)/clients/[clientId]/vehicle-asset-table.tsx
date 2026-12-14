"use client";

import type { RowSelectionState } from "@tanstack/react-table";
import { BikeIcon, CarFrontIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { loadClientVehicleAssets } from "@/src/actions/clients/load-client-vehicle-assets";
import { Button } from "@/src/components/ui/button";
import { DataTable } from "@/src/components/ui/data-table";
import type {
  ClientVehicleAssetPage,
  VehicleAssetGroup,
} from "@/src/data/clients/get-client-vehicle-assets";

import { createVehicleAssetColumns } from "./vehicle-asset-columns";

interface VehicleAssetTableProps {
  clientId: string;
  group: VehicleAssetGroup;
  title: string;
  initialPage: ClientVehicleAssetPage;
}

export default function VehicleAssetTable({
  clientId,
  group,
  title,
  initialPage,
}: VehicleAssetTableProps) {
  const [items, setItems] = useState(initialPage.items);
  const [total, setTotal] = useState(initialPage.total);
  const [nextOffset, setNextOffset] = useState(initialPage.nextOffset);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const columns = useMemo(() => createVehicleAssetColumns(clientId), [clientId]);
  const inFlight = useRef(false);
  const Icon = group === "MOTOS" ? BikeIcon : CarFrontIcon;

  async function loadMore() {
    if (nextOffset === null || inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(false);

    try {
      const page = await loadClientVehicleAssets(clientId, group, nextOffset);
      setItems((current) => {
        const ids = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !ids.has(item.id))];
      });
      if (page.total > 0) setTotal(page.total);
      setNextOffset(page.nextOffset);
    } catch {
      setError(true);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return (
    <section aria-label={title}>
      <DataTable
        columns={columns}
        data={items}
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        getRowId={(item) => item.id}
        headerContent={
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <Icon className="size-4 text-muted-foreground" />
              {title}
            </h3>
            <span className="text-sm text-muted-foreground">
              {total} {total === 1 ? "item" : "itens"}
            </span>
          </div>
        }
        footerContent={
          nextOffset !== null ? (
            <div className="flex flex-col items-center gap-2 px-4 py-4">
              <Button
                type="button"
                variant="outline"
                className="min-w-52"
                onClick={loadMore}
                disabled={loading}
              >
                {loading ? "Carregando..." : "Carregar mais resultados"}
              </Button>
              {error && (
                <p role="alert" className="text-xs text-destructive">
                  Não foi possível carregar os resultados. Tente novamente.
                </p>
              )}
            </div>
          ) : undefined
        }
      />
    </section>
  );
}
