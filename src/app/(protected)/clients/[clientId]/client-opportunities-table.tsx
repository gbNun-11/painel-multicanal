"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { LayersIcon } from "lucide-react";

import { Badge } from "@/src/components/ui/badge";
import {
  DataTable,
  type DataTablePaginationMeta,
} from "@/src/components/ui/data-table";
import type { DataTableFeatures } from "@/src/components/ui/data-table-features";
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
    header: "Seguradora / Empresa",
    cell: ({ row }) => {
      const opportunity = row.original;
      return (
        <div className="space-y-0.5">
          <div className="font-medium">{opportunity.insurerName}</div>
          <div className="text-muted-foreground">{opportunity.enterpriseName}</div>
          <div className="text-muted-foreground">SUSEP: {opportunity.susepCode}</div>
        </div>
      );
    },
  },
  {
    id: "product",
    header: "Produto / Origem",
    cell: ({ row }) => {
      const opportunity = row.original;
      return (
        <div className="space-y-0.5">
          <div className="font-medium">{opportunity.product}</div>
          <div className="text-muted-foreground">
            {opportunity.externalSource} · {present(opportunity.productSubcategory)}
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "propensity",
    header: "Propensão",
    cell: ({ row }) => present(row.original.propensity),
  },
  {
    accessorKey: "distributionStatus",
    header: "Distribuição",
    cell: ({ row }) => (
      <Badge variant="secondary">
        {formatStatus(row.original.distributionStatus)}
      </Badge>
    ),
  },
  {
    accessorKey: "salesStatus",
    header: "Comercial",
    cell: ({ row }) => (
      <Badge variant="outline">{formatStatus(row.original.salesStatus)}</Badge>
    ),
  },
  {
    id: "salesperson",
    header: "Responsável",
    cell: ({ row }) => {
      const opportunity = row.original;
      return (
        <div className="space-y-0.5">
          <div>{present(opportunity.salespersonName)}</div>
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
    header: "Chegada",
    cell: ({ row }) =>
      formatDateTime(row.original.sourceCreatedAt ?? row.original.createdAt),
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
        headerContent={
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-medium">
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
