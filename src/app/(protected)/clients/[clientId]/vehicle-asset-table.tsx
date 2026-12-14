"use client";

import { BikeIcon, CarFrontIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { loadClientVehicleAssets } from "@/src/actions/clients/load-client-vehicle-assets";
import { Button } from "@/src/components/ui/button";
import type {
  ClientVehicleAssetPage,
  VehicleAssetGroup,
} from "@/src/data/clients/get-client-vehicle-assets";

import { getVehicleStatus, type VehicleStatusTone } from "./vehicle-status";

const moneyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const statusClasses: Record<VehicleStatusTone, string> = {
  yellow: "bg-yellow-100 text-yellow-900",
  red: "bg-red-100 text-red-900",
  green: "bg-green-100 text-green-900",
  neutral: "bg-muted text-muted-foreground",
};

const cell = "border-r border-border px-3 py-3 text-center align-middle last:border-r-0";
const heading = "border-r border-border px-3 py-3 text-center align-middle font-medium whitespace-nowrap last:border-r-0";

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
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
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
    <section className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <Icon className="size-4 text-muted-foreground" />
          {title}
        </h3>
        <span className="text-sm text-muted-foreground">
          {total} {total === 1 ? "item" : "itens"}
        </span>
      </div>

      <div className="overflow-x-auto border-y">
        <table aria-label={title} className="w-full min-w-[920px] border-collapse text-sm">
          <thead className="border-b bg-muted/30">
            <tr>
              <th scope="col" className={`${heading} w-12`}>
                <span className="sr-only">Selecionar</span>
              </th>
              <th scope="col" className={heading}>N° Proposta</th>
              <th scope="col" className={`${heading} min-w-48`}>Nome do Veículo</th>
              <th scope="col" className={heading}>Prêmio Total</th>
              <th scope="col" className={`${heading} min-w-48`}>Status</th>
              <th scope="col" className={heading}>Proposta</th>
              <th scope="col" className={heading}>Apólice</th>
              <th scope="col" className={heading}>Endossos</th>
              <th scope="col" className={`${heading} w-12`}>
                <span className="sr-only">Detalhes</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((item) => {
              const status = getVehicleStatus(item.proposalStatus, item.policyStatus);
              const isSelected = selected.has(item.id);

              return (
                <tr
                  key={item.id}
                  className={`transition-colors hover:bg-muted/40 ${isSelected ? "bg-muted/40" : ""}`}
                >
                  <td className={cell}>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${item.name} - ${item.proposalNumber ?? "sem proposta"}`}
                      checked={isSelected}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setSelected((current) => {
                          const next = new Set(current);
                          if (checked) next.add(item.id);
                          else next.delete(item.id);
                          return next;
                        });
                      }}
                      className="size-4 cursor-pointer align-middle accent-primary focus-visible:outline-2 focus-visible:outline-ring"
                    />
                  </td>
                  <td className={`${cell} whitespace-nowrap tabular-nums`}>{item.proposalNumber ?? "—"}</td>
                  <td className={`${cell} font-medium`}>{item.name}</td>
                  <td className={`${cell} whitespace-nowrap tabular-nums`}>
                    {item.grossPremium === null ? "—" : moneyFormatter.format(Number(item.grossPremium))}
                  </td>
                  <td className={cell}>
                    <span className={`inline-flex min-h-7 items-center justify-center gap-2 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${statusClasses[status.tone]}`}>
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />
                      {status.label}
                    </span>
                  </td>
                  <td className={`${cell} tabular-nums`}>{item.proposalCount}</td>
                  <td className={`${cell} tabular-nums`}>{item.policyCount}</td>
                  <td className={`${cell} tabular-nums`}>{item.endorsementCount}</td>
                  <td className={cell}>
                    <Link
                      href={`/clients/${clientId}/assets/${item.id}`}
                      aria-label={`Ver detalhes de ${item.name}`}
                      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <ChevronRightIcon className="size-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {nextOffset !== null && (
        <div className="flex flex-col items-center gap-2 px-4 py-4">
          <Button
            type="button"
            variant="outline"
            size="lg"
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
      )}
    </section>
  );
}
