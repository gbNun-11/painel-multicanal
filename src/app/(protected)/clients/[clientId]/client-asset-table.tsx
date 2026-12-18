"use client";

import type { RowSelectionState } from "@tanstack/react-table";
import {
  BikeIcon,
  CarFrontIcon,
  HouseIcon,
  LaptopIcon,
  SettingsIcon,
  SmartphoneIcon,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { loadClientTabularAssets } from "@/src/actions/clients/load-client-tabular-assets";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { DataTable } from "@/src/components/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import {
  assetTableLabels,
  type TabularAssetGroup,
} from "@/src/constants/client-asset-groups";
import type { ClientTabularAssetPage } from "@/src/data/clients/get-client-tabular-assets";

import { createClientAssetColumns } from "./client-asset-columns";

const groupIcons = {
  CELULARES: SmartphoneIcon,
  VEICULOS: CarFrontIcon,
  MOTOS: BikeIcon,
  BIKES: BikeIcon,
  PORTATEIS: LaptopIcon,
  IMOVEIS: HouseIcon,
} satisfies Record<TabularAssetGroup, typeof CarFrontIcon>;

interface ClientAssetTableProps {
  clientId: string;
  group: TabularAssetGroup;
  title: string;
  initialPage: ClientTabularAssetPage;
  canEdit: boolean;
  selectedId: string | null;
  onSelectionChange: (id: string | null) => void;
}

export default function ClientAssetTable({
  clientId,
  group,
  title,
  initialPage,
  canEdit,
  selectedId,
  onSelectionChange,
}: ClientAssetTableProps) {
  const [items, setItems] = useState(initialPage.items);
  const [total, setTotal] = useState(initialPage.total);
  const [nextOffset, setNextOffset] = useState(initialPage.nextOffset);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const selectedItem = canEdit
    ? items.find((item) => item.id === selectedId)
    : undefined;
  const rowSelection = useMemo<RowSelectionState>(
    () => (selectedItem ? { [selectedItem.id]: true } : {}),
    [selectedItem],
  );
  const isVehicle = group === "VEICULOS" || group === "MOTOS";
  const isCellphone = group === "CELULARES";
  const columns = useMemo(
    () =>
      createClientAssetColumns(
        clientId,
        assetTableLabels[group],
        isVehicle,
        isCellphone,
        canEdit,
        selectedId,
        onSelectionChange,
      ),
    [clientId, group, isVehicle, isCellphone, canEdit, selectedId, onSelectionChange],
  );
  const inFlight = useRef(false);
  const Icon = groupIcons[group];

  async function loadMore() {
    if (nextOffset === null || inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(false);

    try {
      const page = await loadClientTabularAssets(clientId, group, nextOffset);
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
        getRowId={(item) => item.id}
        tableClassName={
          isVehicle || isCellphone ? "table-fixed min-w-[900px]" : "table-fixed min-w-[650px]"
        }
        colGroup={
          <colgroup>
            {canEdit && <col className="w-12" />}
            {/* The name/model/identification takes all remaining width. */}
            <col />
            {isCellphone && <col className="w-48" />}
            {isVehicle && <col className="w-32" />}
            {isVehicle && <col className="w-37.5" />}
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-12" />
          </colgroup>
        }
        headerContent={
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Icon className="size-4 text-muted-foreground" />
              {title}
            </h3>
            <div className="flex shrink-0 items-center gap-2">
              {canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={!selectedItem}
                  onClick={() => setEditOpen(true)}
                >
                  <SettingsIcon aria-hidden="true" />
                  Editar
                </Button>
              )}
              <Badge
                variant="outline"
                className="text-muted-foreground tabular-nums"
              >
                {total} {total === 1 ? "item" : "itens"}
              </Badge>
            </div>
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
      {canEdit && selectedItem && (
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar cadastro</DialogTitle>
              <DialogDescription>
                O formulário de edição será disponibilizado na próxima etapa.
                Nenhum dado será alterado por enquanto.
              </DialogDescription>
            </DialogHeader>
            <dl className="space-y-2">
              <div>
                <dt className="text-muted-foreground">
                  {assetTableLabels[group]}
                </dt>
                <dd className="font-medium">{selectedItem.name}</dd>
              </div>
              {isVehicle && (
                <>
                  <div>
                    <dt className="text-muted-foreground">Placa</dt>
                    <dd className="font-medium">{selectedItem.plate ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Ano do modelo</dt>
                    <dd className="font-medium">{selectedItem.modelYear ?? "—"}</dd>
                  </div>
                </>
              )}
            </dl>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
              >
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
