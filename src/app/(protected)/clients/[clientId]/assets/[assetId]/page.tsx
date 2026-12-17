import { ArrowLeftIcon, ClipboardListIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Badge } from "@/src/components/ui/badge";
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageHeaderContent,
  PageTitle,
} from "@/src/components/ui/page-container";
import { getClientAssetInfo } from "@/src/data/clients/get-client-asset-detail";
import { getClientAssetProposals } from "@/src/data/clients/get-client-asset-proposals";

import AssetProposalsTable from "./asset-proposals-table";

interface ClientAssetDetailPageProps {
  params: Promise<{ clientId: string; assetId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}

export default async function ClientAssetDetailPage({ params, searchParams }: ClientAssetDetailPageProps) {
  const { clientId, assetId } = await params;
  if (!z.uuid().safeParse(clientId).success || !z.uuid().safeParse(assetId).success) notFound();
  const item = await getClientAssetInfo(clientId, assetId);
  if (!item) notFound();
  const query = await searchParams;
  const result = await getClientAssetProposals(clientId, assetId, Number(query.page ?? 1));
  return (
    <PageContainer>
      <PageHeader>
        <PageHeaderContent>
          <Link href={`/clients/${clientId}`} className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeftIcon className="size-4" />
            Voltar ao Cliente 360
          </Link>
          <PageTitle>{item.name}</PageTitle>
          <PageDescription>Detalhes do item e contratações vinculadas.</PageDescription>
        </PageHeaderContent>
      </PageHeader>
      <PageContent>
        <section className="rounded-lg border bg-card p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><ClipboardListIcon className="size-4 text-muted-foreground" />Dados do item</h2>
            <Badge variant={result.insured ? "default" : "secondary"}>
              {result.insured ? "Segurado" : "Sem apólice vigente cadastrada"}
            </Badge>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {item.fields.map((field) => (
              <div key={field.label} className="min-w-0 space-y-0.5">
                <dt className="text-xs text-muted-foreground">{field.label}</dt>
                <dd className="wrap-break-word text-xs font-medium">{field.value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="mt-4">
          <AssetProposalsTable clientId={clientId} assetId={assetId} items={result.items} pagination={result.pagination} />
        </section>
      </PageContent>
    </PageContainer>
  );
}
