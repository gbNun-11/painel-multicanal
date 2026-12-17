"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { ChevronRightIcon, ExternalLinkIcon, ShieldCheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Badge } from "@/src/components/ui/badge";
import { DataTable, type DataTablePaginationMeta } from "@/src/components/ui/data-table";
import type { DataTableFeatures } from "@/src/components/ui/data-table-features";
import { ToneStatusBadge } from "@/src/components/ui/status-badge";
import { getInsuranceStatus } from "@/src/constants/insurance-status";
import type { AssetProposalRow } from "@/src/data/clients/get-client-asset-proposals";

function GoalfyLink({ url, label }: { url: string | null; label: string }) {
  const [logoFailed, setLogoFailed] = useState(false);
  if (!url) return <span className="text-muted-foreground">—</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={label}
      className="inline-flex h-8 items-center gap-2 rounded-md border bg-background px-2.5 text-xs font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
      {!logoFailed && (
        <Image src="/goalfy.svg" alt="" width={20} height={20} unoptimized
          className="size-5 object-contain" onError={() => setLogoFailed(true)} />
      )}
      Abrir card
      <ExternalLinkIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
    </a>
  );
}

export default function AssetProposalsTable({ clientId, assetId, items, pagination }: {
  clientId: string; assetId: string; items: AssetProposalRow[]; pagination: DataTablePaginationMeta;
}) {
  const router = useRouter();
  const base = `/clients/${clientId}/assets/${assetId}/proposals`;
  const columns = useMemo<ColumnDef<DataTableFeatures, AssetProposalRow>[]>(() => [
    { accessorKey: "proposalNumber", header: "Nº Proposta", cell: ({ row }) => <span className="tabular-nums">{row.original.proposalNumber ?? "—"}</span> },
    { accessorKey: "policyNumber", header: "Nº Apólice", cell: ({ row }) => <span className="tabular-nums">{row.original.policyNumber ?? "—"}</span> },
    { id: "status", header: () => <span className="block text-center">Status</span>, cell: ({ row }) => {
      const status = getInsuranceStatus(row.original.proposalStatus, row.original.policyStatus);
      return <div className="flex justify-center"><ToneStatusBadge tone={status.tone}>{status.label}</ToneStatusBadge></div>;
    } },
    { id: "commercial", header: () => <span className="block text-center">Card Comercial</span>, cell: ({ row }) => <div className="flex justify-center"><GoalfyLink url={row.original.commercialUrl} label="Abrir card comercial no Goalfy em nova aba" /></div> },
    { id: "administrative", header: () => <span className="block text-center">Card Administrativo</span>, cell: ({ row }) => <div className="flex justify-center"><GoalfyLink url={row.original.administrativeUrl} label="Abrir card administrativo no Goalfy em nova aba" /></div> },
    { id: "actions", header: () => <span className="sr-only">Detalhes</span>, cell: ({ row }) => (
      <Link href={`${base}/${row.original.id}`} aria-label={`Ver proposta ${row.original.proposalNumber ?? ""}`}
        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        <ChevronRightIcon className="size-4" aria-hidden="true" />
      </Link>
    ) },
  ], [base]);
  return (
    <DataTable
      columns={columns} data={items} pagination={pagination} getRowId={(row) => row.id}
      onRowClick={(row) => router.push(`${base}/${row.id}`)}
      tableClassName="table-fixed min-w-[850px]"
      colGroup={<colgroup><col /><col /><col className="w-52" /><col className="w-44" /><col className="w-44" /><col className="w-12" /></colgroup>}
      emptyMessage="Nenhuma proposta vinculada a este item."
      headerContent={<div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <h2 className="flex items-center gap-2 text-base font-semibold"><ShieldCheckIcon className="size-4 text-muted-foreground" />Propostas e apólices</h2>
        <Badge variant="outline" className="text-muted-foreground tabular-nums">{pagination.total} {pagination.total === 1 ? "registro" : "registros"}</Badge>
      </div>}
    />
  );
}
