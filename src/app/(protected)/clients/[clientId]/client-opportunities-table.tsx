"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Building2Icon, LayersIcon } from "lucide-react";
import Image from "next/image";

import { Badge } from "@/src/components/ui/badge";
import {
  DataTable,
  type DataTablePaginationMeta,
} from "@/src/components/ui/data-table";
import type { DataTableFeatures } from "@/src/components/ui/data-table-features";
import { INSURER_LOGOS } from "@/src/constants/insurers";
import type { getClient360 } from "@/src/data/clients/get-client-360";
import { formatDateTime } from "@/src/utils/date-formatters";

type OpportunityRow = Awaited<ReturnType<typeof getClient360>>["opportunities"][number];

interface ClientOpportunitiesTableProps {
  opportunities: OpportunityRow[];
  pagination: DataTablePaginationMeta;
}

const present = (value: string | null | undefined) =>
  value?.trim() || "Não informado";

const formatStatus = (value: string) =>
  value.replaceAll("_", " ").replace(/^./, (first) => first.toUpperCase());

const columns: ColumnDef<DataTableFeatures, OpportunityRow>[] = [
  {
    id: "insurer",
    header: () => <span className="block pl-8">Seguradora / SUSEP</span>,
    cell: ({ row }) => {
      const opportunity = row.original;
      const logo = INSURER_LOGOS[opportunity.insurerId];

      return (
        <div className="flex items-center gap-2">
          {logo ? (
            <div className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-sm border bg-white p-px">
              <Image
                src={logo}
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-full object-contain"
              />
            </div>
          ) : (
            <div className="flex size-6 shrink-0 items-center justify-center rounded-sm border bg-muted/40 text-muted-foreground">
              <Building2Icon className="size-3.5" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 space-y-1 text-xs leading-4">
            <div className="whitespace-normal wrap-break-word font-medium">
              {opportunity.insurerName}
            </div>
            <div className="text-muted-foreground">
              SUSEP: {opportunity.susepCode}
            </div>
          </div>
        </div>
      );
    },
  },
  {
    id: "product",
    header: "Produto / Subcategoria",
    cell: ({ row }) => {
      const opportunity = row.original;
      return (
        <div className="space-y-1 text-xs leading-4 whitespace-normal wrap-break-word">
          <div className="font-medium">{opportunity.product}</div>
          <div className="text-muted-foreground">
            {present(opportunity.productSubcategory)}
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "propensity",
    header: () => <span className="block text-center">Propensão</span>,
    cell: ({ row }) => (
      <div className="text-center whitespace-normal wrap-break-word">
        {present(row.original.propensity)}
      </div>
    ),
  },
  {
    accessorKey: "distributionStatus",
    header: () => <span className="block text-center">Distribuição</span>,
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Badge variant="secondary">
          {formatStatus(row.original.distributionStatus)}
        </Badge>
      </div>
    ),
  },
  {
    accessorKey: "salesStatus",
    header: () => <span className="block text-center">Comercial</span>,
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Badge variant="outline">{formatStatus(row.original.salesStatus)}</Badge>
      </div>
    ),
  },
  {
    id: "salesperson",
    header: () => <span className="block text-center">Responsável</span>,
    cell: ({ row }) => {
      const opportunity = row.original;
      return (
        <div className="space-y-1 text-center text-xs leading-4">
          <div className="whitespace-normal wrap-break-word font-medium">
            {present(opportunity.salespersonName)}
          </div>
          <div className="text-muted-foreground">
            {opportunity.assignedAt
              ? `Atribuído: ${formatDateTime(opportunity.assignedAt)}`
              : "Não atribuído"}
          </div>
        </div>
      );
    },
  },
  {
    id: "arrival",
    header: () => <span className="block text-center">Chegada</span>,
    cell: ({ row }) => (
      <div className="text-center tabular-nums">
        {formatDateTime(row.original.sourceCreatedAt ?? row.original.createdAt)}
      </div>
    ),
  },
];

export default function ClientOpportunitiesTable({
  opportunities,
  pagination,
}: ClientOpportunitiesTableProps) {
  return (
    <section className="min-w-0" aria-label="Oportunidades">
      <DataTable
        columns={columns}
        data={opportunities}
        getRowId={(opportunity) => opportunity.id}
        pagination={pagination.totalPages > 1 ? pagination : undefined}
        emptyMessage="Nenhuma oportunidade vinculada a este cliente."
        tableClassName="table-fixed min-w-[1120px] [&_th]:px-3 [&_tbody_td]:px-3 [&_tbody_td]:py-2"
        colGroup={
          <colgroup>
            <col />
            <col className="w-48" />
            <col className="w-28" />
            <col className="w-28" />
            <col className="w-32" />
            <col className="w-48" />
            <col className="w-36" />
          </colgroup>
        }
        headerContent={
          <div className="flex min-h-13 items-center justify-between gap-2 px-5 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <LayersIcon className="size-4 text-muted-foreground" />
              Oportunidades
            </h2>
            <Badge variant="outline" className="text-muted-foreground tabular-nums">
              {pagination.total} {pagination.total === 1 ? "registro" : "registros"}
            </Badge>
          </div>
        }
      />
    </section>
  );
}
