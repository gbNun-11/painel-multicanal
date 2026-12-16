import {
  ArrowLeftIcon,
  ClipboardListIcon,
  FileTextIcon,
  HistoryIcon,
  ShieldCheckIcon,
} from "lucide-react";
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
import { getClientAssetDetail } from "@/src/data/clients/get-client-asset-detail";
import { formatDate as formatTimestampDate, formatDateTime } from "@/src/utils/date-formatters";

interface ClientAssetDetailPageProps {
  params: Promise<{ clientId: string; assetId: string }>;
}

const present = (value: string | number | null | undefined) =>
  value === null || value === undefined || String(value).trim() === ""
    ? "Não informado"
    : String(value);

const formatDate = (value: string | null) =>
  value ? value.slice(0, 10).split("-").reverse().join("/") : "Não informado";

const formatMoney = (value: string | null) =>
  value === null
    ? "Não informado"
    : new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(Number(value));

const detailText = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value :
    typeof value === "number" && Number.isFinite(value) ? String(value) : null;

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="wrap-break-word text-sm font-medium">{value}</dd>
    </div>
  );
}

export default async function ClientAssetDetailPage({
  params,
}: ClientAssetDetailPageProps) {
  const { clientId, assetId } = await params;

  if (
    !z.uuid().safeParse(clientId).success ||
    !z.uuid().safeParse(assetId).success
  ) {
    notFound();
  }

  const detail = await getClientAssetDetail(clientId, assetId);

  if (!detail) notFound();

  return (
    <PageContainer>
      <PageHeader>
        <PageHeaderContent>
          <Link
            href={"/clients/" + clientId}
            className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" />
            Voltar ao Cliente 360
          </Link>

          <PageTitle>{detail.name}</PageTitle>
          <PageDescription>
            Detalhes do item, propostas e apólices vinculadas ao cliente.
          </PageDescription>
        </PageHeaderContent>
      </PageHeader>

      <PageContent>
        <section className="rounded-lg border bg-card p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <ClipboardListIcon className="size-4 text-muted-foreground" />
              Dados do item
            </h2>
            <Badge
              variant={detail.summary?.insured ? "default" : "secondary"}
            >
              {detail.summary?.insured
                ? "Segurado"
                : "Sem apólice vigente cadastrada"}
            </Badge>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {detail.fields.map((field) => (
              <Detail
                key={field.label}
                label={field.label}
                value={field.value}
              />
            ))}
          </dl>
        </section>

        <section className="mt-4 rounded-lg border bg-card p-5">
          <h2 className="mb-5 flex items-center gap-2 font-semibold">
            <ShieldCheckIcon className="size-4 text-muted-foreground" />
            Propostas e apólices
          </h2>

          {detail.proposals.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Não há propostas ou apólices vinculadas a este item.
            </p>
          ) : (
            <div className="space-y-4">
              {detail.proposals.map((proposal) => {
                const coverages = detail.proposalCoverages.filter(
                  (coverage) => coverage.proposalId === proposal.id,
                );

                const participants = detail.participants.filter(
                  (participant) => participant.proposalId === proposal.id,
                );
                const productDetails = proposal.productDetails;
                const commission = detailText(productDetails?.negotiatedCommissionPercent);

                const policyCoverages = detail.policyCoverages.filter(
                  (coverage) => coverage.policyId === proposal.policyId,
                );

                return (
                  <article key={proposal.id} className="rounded-lg border p-4">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-medium">
                        Proposta {present(proposal.proposalNumber)}
                      </h3>
                      <Badge variant="outline">{proposal.status}</Badge>
                    </div>

                    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Detail label="Orçamento" value={present(proposal.quoteNumber)} />
                      <Detail label="Plano" value={present(proposal.planName)} />
                      <Detail label="Seguradora contratada" value={present(proposal.contractedInsurerName)} />
                      <Detail label="SUSEP da contratação" value={present(proposal.contractedSusepCode)} />
                      <Detail label="Envio da proposta" value={formatTimestampDate(proposal.requestedAt)} />
                      <Detail label="Classe de bônus" value={present(proposal.bonusClass)} />
                      <Detail
                        label="Operação"
                        value={present(proposal.operationType)}
                      />
                      <Detail
                        label="Início da vigência"
                        value={formatDate(proposal.startsOn)}
                      />
                      <Detail
                        label="Fim da vigência"
                        value={formatDate(proposal.endsOn)}
                      />
                      <Detail
                        label="Prêmio total"
                        value={formatMoney(proposal.grossPremium)}
                      />
                      <Detail
                        label="Prêmio líquido"
                        value={formatMoney(proposal.netPremium)}
                      />
                      <Detail
                        label="Pagamento"
                        value={present(proposal.paymentMethod)}
                      />
                      <Detail
                        label="Parcelas"
                        value={present(proposal.paymentInstallments)}
                      />
                      <Detail label="Comissão negociada" value={commission === null ? "Não informado" : `${commission.replace(/%$/, "")}%`} />
                      {detailText(productDetails?.region) && <Detail label="Região" value={present(detailText(productDetails?.region))} />}
                      {detailText(productDetails?.validityDescription) && <Detail label="Descrição da vigência" value={present(detailText(productDetails?.validityDescription))} />}
                      {detailText(productDetails?.observations) && <Detail label="Observações da proposta" value={present(detailText(productDetails?.observations))} />}
                      {proposal.statusReason && (
                        <Detail
                          label="Motivo do status"
                          value={proposal.statusReason}
                        />
                      )}
                    </dl>

                    {participants.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <h4 className="mb-3 text-sm font-semibold">Participantes</h4>
                        <div className="space-y-3">
                          {participants.map((participant) => (
                            <dl key={participant.id} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                              <Detail label="Papel" value={participant.role === "condutor_principal" ? "Condutor principal" : participant.role} />
                              <Detail label="Nome" value={present(participant.name)} />
                              <Detail label="Documento" value={present(participant.document)} />
                              <Detail label="Nascimento" value={formatDate(detailText(participant.details?.birthDate))} />
                            </dl>
                          ))}
                        </div>
                      </div>
                    )}

                    {coverages.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <h4 className="mb-3 text-sm font-semibold">
                          Coberturas da proposta
                        </h4>
                        <div className="space-y-2">
                          {coverages.map((coverage, index) => (
                            <div
                              key={index}
                              className="grid gap-2 rounded-md border p-3 text-xs sm:grid-cols-2 lg:grid-cols-4"
                            >
                              <Detail label={detailText(coverage.extraDetails?.group) ?? "Cobertura"} value={coverage.description} />
                              <Detail label="Limite" value={detailText(coverage.extraDetails?.limitDescription) ?? formatMoney(coverage.insuredLimit)} />
                              <Detail label="Franquia" value={detailText(coverage.extraDetails?.deductibleDescription) ?? formatMoney(coverage.deductible)} />
                              <Detail label="Prêmio" value={formatMoney(coverage.premium)} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {proposal.policyId && (
                      <div className="mt-4 rounded-md bg-muted/50 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-semibold">
                            Apólice {present(proposal.policyNumber)}
                          </h4>
                          <Badge variant="outline">
                            {present(proposal.policyStatus)}
                          </Badge>
                        </div>
                        <dl className="grid gap-3 sm:grid-cols-3">
                          <Detail
                            label="Início"
                            value={formatDate(proposal.policyStartsOn)}
                          />
                          <Detail
                            label="Fim"
                            value={formatDate(proposal.policyEndsOn)}
                          />
                          <Detail
                            label="Prêmio total"
                            value={formatMoney(proposal.policyGrossPremium)}
                          />
                        </dl>
                        {policyCoverages.length > 0 && (
                          <div className="mt-3 space-y-1 text-sm">
                            <p className="font-medium">Coberturas da apólice</p>
                            {policyCoverages.map((coverage, index) => (
                              <p key={index} className="text-muted-foreground">
                                {coverage.description} · Limite:{" "}
                                {formatMoney(coverage.insuredLimit)}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {detail.documents.length > 0 && (
          <section className="mt-4 rounded-lg border bg-card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <FileTextIcon className="size-4 text-muted-foreground" />
              Documentos registrados
            </h2>
            <div className="space-y-2">
              {detail.documents.map((document) => (
                <div key={document.id} className="text-sm">
                  <span className="font-medium">{document.name}</span>
                  <span className="ml-2 text-muted-foreground">
                    {document.kind}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Visualização de arquivos será habilitada quando o armazenamento
              de documentos estiver integrado ao painel.
            </p>
          </section>
        )}

        {detail.statusHistory.length > 0 && (
          <section className="mt-4 rounded-lg border bg-card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <HistoryIcon className="size-4 text-muted-foreground" />
              Histórico de propostas
            </h2>
            <div className="space-y-3">
              {detail.statusHistory.map((event, index) => (
                <div key={index} className="text-sm">
                  <p className="font-medium">
                    {present(event.fromStatus)} → {event.toStatus}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(event.occurredAt)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </PageContent>
    </PageContainer>
  );
}
