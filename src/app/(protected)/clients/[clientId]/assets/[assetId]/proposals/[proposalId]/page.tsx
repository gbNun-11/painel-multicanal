import {
  ArrowLeftIcon,
  FileTextIcon,
  HistoryIcon,
  ShieldCheckIcon,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageHeaderContent,
  PageTitle,
} from "@/src/components/ui/page-container";
import { getInsuranceStatus, type InsuranceStatusTone } from "@/src/constants/insurance-status";
import { getClientAssetDetail } from "@/src/data/clients/get-client-asset-detail";
import { formatDate as formatTimestampDate, formatDateTime } from "@/src/utils/date-formatters";

interface ClientProposalDetailPageProps {
  params: Promise<{ clientId: string; assetId: string; proposalId: string }>;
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

const formatYesNo = (value: unknown) =>
  value === true ? "Sim" : value === false ? "Não" : "Não informado";

const statusColors: Record<InsuranceStatusTone, string> = {
  yellow: "bg-yellow-500", red: "bg-red-500",
  green: "bg-green-500", neutral: "bg-muted-foreground",
};

function ProposalStatus({ proposal, policy }: { proposal: string | null; policy: string | null }) {
  const status = getInsuranceStatus(proposal, policy);
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${statusColors[status.tone]}`} />
      {status.label}
    </span>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="wrap-break-word text-xs font-medium">{value}</dd>
    </div>
  );
}

export default async function ClientProposalDetailPage({
  params,
}: ClientProposalDetailPageProps) {
  const { clientId, assetId, proposalId } = await params;

  if (
    !z.uuid().safeParse(clientId).success ||
    !z.uuid().safeParse(assetId).success ||
    !z.uuid().safeParse(proposalId).success
  ) {
    notFound();
  }

  const detail = await getClientAssetDetail(clientId, assetId, proposalId);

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

          <PageTitle>Proposta {present(detail.proposals[0].proposalNumber)}</PageTitle>
          <PageDescription>{detail.name}</PageDescription>
        </PageHeaderContent>
      </PageHeader>

      <PageContent>
        <section>
          <h2 className="mb-5 flex items-center gap-2 text-sm font-semibold">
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
                const isCellphone = proposal.product === "CELULAR";
                const isPending = proposal.status === "pendencia_na_emissao" && !proposal.policyId;
                const rawReasons = productDetails?.pendingReasons;
                const pendingReasons = isPending && Array.isArray(rawReasons)
                  ? rawReasons.filter((reason): reason is string => typeof reason === "string" && !!reason.trim())
                  : [];
                const pendingObservations = isPending ? detailText(productDetails?.pendingObservations) : null;
                const commission = detailText(productDetails?.negotiatedCommissionPercent);

                const policyCoverages = detail.policyCoverages.filter(
                  (coverage) => coverage.policyId === proposal.policyId,
                );

                return (
                  <article key={proposal.id} className="rounded-lg border bg-card p-4 sm:p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-medium">
                        Proposta {present(proposal.proposalNumber)}
                      </h3>
                      <ProposalStatus proposal={proposal.status} policy={proposal.policyStatus} />
                    </div>

                    {isPending && (pendingReasons.length > 0 || pendingObservations) && (
                      <div className="mb-4 border-b pb-4">
                        <h4 className="mb-3 text-sm font-semibold">Motivos da pendência</h4>
                        <ul className="space-y-2 text-xs">
                          {pendingReasons.map((reason) => (
                            <li key={reason} className="flex items-start gap-2">
                              <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-yellow-500" />
                              <span className="wrap-break-word">{reason}</span>
                            </li>
                          ))}
                        </ul>
                        {pendingObservations && (
                          <p className="mt-3 whitespace-pre-wrap wrap-break-word text-xs text-muted-foreground">
                            {pendingObservations}
                          </p>
                        )}
                      </div>
                    )}

                    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Detail label="Seguradora contratada" value={present(detailText(productDetails?.contractedInsurerName) ?? proposal.contractedInsurerName)} />
                      <Detail label="SUSEP da contratação" value={present(detailText(productDetails?.contractedSusepCode) ?? proposal.contractedSusepCode)} />
                      <Detail label="Plano" value={present(proposal.planName)} />
                      <Detail label="Envio da proposta" value={formatTimestampDate(proposal.requestedAt)} />
                      <Detail label="Início da vigência" value={formatDate(proposal.startsOn)} />
                      <Detail label="Fim da vigência" value={formatDate(proposal.endsOn)} />
                      <Detail label="Prêmio total" value={formatMoney(proposal.grossPremium)} />
                      <Detail label="Prêmio líquido" value={formatMoney(proposal.netPremium)} />
                      <Detail label="Comissão negociada" value={commission === null ? "Não informado" : `${commission.replace(/%$/, "")}%`} />
                      {!isCellphone && <Detail label="Classe de bônus" value={present(proposal.bonusClass)} />}
                      <Detail label="Parcelas" value={present(proposal.paymentInstallments)} />
                      <Detail label="Região" value={present(detailText(productDetails?.region))} />
                      <Detail label="Orçamento" value={present(proposal.quoteNumber)} />
                      <Detail label="Operação" value={present(proposal.operationType)} />
                      <Detail label="Pagamento" value={present(proposal.paymentMethod)} />
                      {detailText(productDetails?.validityDescription) && <Detail label="Descrição da vigência" value={present(detailText(productDetails?.validityDescription))} />}
                      {detailText(productDetails?.observations) && <Detail label="Observações da proposta" value={present(detailText(productDetails?.observations))} />}
                      {proposal.statusReason && !(isPending && pendingReasons.length > 0) && (
                        <Detail
                          label="Motivo do status"
                          value={proposal.statusReason}
                        />
                      )}
                    </dl>

                    {isCellphone && (
                      <div className="mt-4 border-t pt-4">
                        <h4 className="mb-3 text-sm font-semibold">Dados do celular</h4>
                        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          <Detail label="Idade do aparelho" value={present(detailText(productDetails?.deviceAge))} />
                          <Detail label="Número segurado" value={present(detailText(productDetails?.insuredPhone))} />
                          <Detail label="Possui outro seguro?" value={formatYesNo(productDetails?.hasOtherInsurance)} />
                          {detailText(productDetails?.usagePurpose) && <Detail label="Finalidade de uso" value={present(detailText(productDetails?.usagePurpose))} />}
                        </dl>
                      </div>
                    )}

                    {participants.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <h4 className="mb-3 text-sm font-semibold">Participantes</h4>
                        <div className="space-y-3">
                          {participants.map((participant) => (
                            <dl key={participant.id} className="grid gap-3 sm:grid-cols-2">
                              <Detail label="Papel" value={participant.role === "condutor_principal" ? "Condutor principal" : participant.role === "usuario_aparelho" ? "Usuário do aparelho" : participant.role} />
                              <Detail label="Nome" value={present(participant.name)} />
                              <Detail label="Documento" value={present(participant.document)} />
                              {participant.role === "usuario_aparelho"
                                ? <Detail label="Maior de 18 anos?" value={formatYesNo(participant.details?.adult)} />
                                : <Detail label="Nascimento" value={formatDate(detailText(participant.details?.birthDate))} />}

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
                        <div className="overflow-x-auto rounded-md border">
                          <table className="w-full min-w-[580px] text-left text-xs">
                            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                              <tr>
                                <th scope="col" className="px-3 py-2 font-medium">Cobertura</th>
                                <th scope="col" className="px-3 py-2 font-medium">Limite</th>
                                <th scope="col" className="px-3 py-2 font-medium">{isCellphone ? "Participação obrigatória" : "Franquia"}</th>
                                <th scope="col" className="px-3 py-2 text-right font-medium">Prêmio</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {coverages.map((coverage) => (
                                <tr key={coverage.id}>
                                  <td className="px-3 py-3">
                                    <div className="font-medium">{coverage.description}</div>
                                    {detailText(coverage.extraDetails?.group) && <div className="text-xs text-muted-foreground">{detailText(coverage.extraDetails?.group)}</div>}
                                  </td>
                                  <td className="px-3 py-3">{detailText(coverage.extraDetails?.limitDescription) ?? formatMoney(coverage.insuredLimit)}</td>
                                  <td className="px-3 py-3">{detailText(coverage.extraDetails?.deductibleDescription) ?? formatMoney(coverage.deductible)}</td>
                                  <td className="px-3 py-3 text-right tabular-nums">{formatMoney(coverage.premium)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {proposal.policyId && (
                      <div className="mt-4 rounded-md bg-muted/50 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-semibold">
                            Apólice {present(proposal.policyNumber)}
                          </h4>
                          <ProposalStatus proposal={null} policy={proposal.policyStatus} />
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
                          <div className="mt-3 space-y-1 text-xs">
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
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <FileTextIcon className="size-4 text-muted-foreground" />
              Documentos registrados
            </h2>
            <div className="space-y-2">
              {detail.documents.map((document) => (
                <div key={document.id} className="text-xs">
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
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <HistoryIcon className="size-4 text-muted-foreground" />
              Histórico de propostas
            </h2>
            <div className="space-y-3">
              {detail.statusHistory.map((event, index) => (
                <div key={index} className="text-xs">
                  <p className="font-medium">
                    {present(event.fromStatus)} → {event.toStatus}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(event.occurredAt)}
                  </p>
                  {event.toStatus === "pendencia_na_emissao" && event.reason && (
                    <p className="mt-1 whitespace-pre-wrap wrap-break-word text-xs text-muted-foreground">{event.reason}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </PageContent>
    </PageContainer>
  );
}
