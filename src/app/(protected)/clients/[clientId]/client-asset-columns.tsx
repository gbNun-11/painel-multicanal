"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Checkbox } from "@/src/components/ui/checkbox";
import type { DataTableFeatures } from "@/src/components/ui/data-table-features";
import { ToneStatusBadge } from "@/src/components/ui/status-badge";
import { getInsuranceStatus } from "@/src/constants/insurance-status";
import type { ClientTabularAsset } from "@/src/data/clients/get-client-tabular-assets";

const moneyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export const createClientAssetColumns = (
  clientId: string,
  nameHeader: string,
  canEdit: boolean,
  selectedId: string | null,
  onSelectionChange: (id: string | null) => void,
): ColumnDef<DataTableFeatures, ClientTabularAsset>[] => {
  const columns: ColumnDef<DataTableFeatures, ClientTabularAsset>[] = [
    {
      accessorKey: "proposalNumber",
      header: "N° Proposta",
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">
          {row.original.proposalNumber ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "name",
      header: nameHeader,
      cell: ({ row }) => (
        <div className="min-w-0 truncate font-medium" title={row.original.name}>
          {row.original.name}
        </div>
      ),
    },
    {
      accessorKey: "grossPremium",
      header: "Prêmio Total",
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">
          {row.original.grossPremium === null
            ? "—"
            : moneyFormatter.format(Number(row.original.grossPremium))}
        </span>
      ),
    },
    {
      id: "status",
      header: () => <span className="block text-center">Status</span>,
      cell: ({ row }) => {
        const status = getInsuranceStatus(
          row.original.proposalStatus,
          row.original.policyStatus,
        );
        return (
          <div className="flex items-center justify-center">
            <ToneStatusBadge tone={status.tone}>{status.label}</ToneStatusBadge>
          </div>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: "proposalCount",
      header: () => <span className="block text-center">Proposta</span>,
      cell: ({ row }) => (
        <span className="block text-center tabular-nums">
          {row.original.proposalCount}
        </span>
      ),
    },
    {
      accessorKey: "policyCount",
      header: () => <span className="block text-center">Apólice</span>,
      cell: ({ row }) => (
        <span className="block text-center tabular-nums">
          {row.original.policyCount}
        </span>
      ),
    },
    {
      accessorKey: "endorsementCount",
      header: () => <span className="block text-center">Endossos</span>,
      cell: ({ row }) => (
        <span className="block text-center tabular-nums">
          {row.original.endorsementCount}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Detalhes</span>,
      cell: ({ row }) => (
        <Link
          href={`/clients/${clientId}/assets/${row.original.id}`}
          aria-label={`Ver detalhes de ${row.original.name}`}
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ChevronRightIcon className="size-4" aria-hidden="true" />
        </Link>
      ),
      enableSorting: false,
      enableHiding: false,
    },
  ];

  if (canEdit) {
    columns.unshift({
      id: "select",
      header: () => <span className="sr-only">Selecionar para edição</span>,
      cell: ({ row }) => (
        <span data-no-row-click className="inline-flex">
          <Checkbox
            checked={selectedId === row.original.id}
            onCheckedChange={(checked) =>
              onSelectionChange(checked ? row.original.id : null)
            }
            aria-label={`Selecionar ${row.original.name} para edição`}
          />
        </span>
      ),
      enableSorting: false,
      enableHiding: false,
    });
  }

  return columns;
};
