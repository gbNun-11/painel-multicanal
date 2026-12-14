export type InsuranceStatusTone = "yellow" | "red" | "green" | "neutral";

export interface InsuranceStatus {
  label: string;
  tone: InsuranceStatusTone;
}

const normalize = (value: string | null) =>
  (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const awaiting: InsuranceStatus = { label: "Aguardando Apólice", tone: "yellow" };
const canceledProposal: InsuranceStatus = { label: "Proposta Cancelada", tone: "red" };
const refused: InsuranceStatus = { label: "Proposta Recusada", tone: "red" };
const pending: InsuranceStatus = { label: "Pendência na Emissão", tone: "yellow" };
const issued: InsuranceStatus = { label: "Apólice Emitida", tone: "green" };
const canceledPolicy: InsuranceStatus = { label: "Apólice Cancelada", tone: "red" };
const unknown: InsuranceStatus = { label: "—", tone: "neutral" };

const policyStatuses: Record<string, InsuranceStatus> = {
  cancelada: canceledPolicy,
  cancelado: canceledPolicy,
  apolice_cancelada: canceledPolicy,
  emitida: issued,
  emitido: issued,
  ativa: issued,
  ativo: issued,
  vigente: issued,
  apolice_emitida: issued,
  pendencia_na_emissao: pending,
  pendencia_emissao: pending,
  pendente: pending,
  em_emissao: awaiting,
};

const proposalStatuses: Record<string, InsuranceStatus> = {
  em_analise: awaiting,
  aguardando_apolice: awaiting,
  ag_apolice: awaiting,
  aguardando_emissao: awaiting,
  em_emissao: awaiting,
  aprovada: awaiting,
  aceito: awaiting,
  aceita: awaiting,
  cancelada: canceledProposal,
  cancelado: canceledProposal,
  proposta_cancelada: canceledProposal,
  recusada: refused,
  recusado: refused,
  proposta_recusada: refused,
  rejeitada: refused,
  rejeitado: refused,
  pendencia_na_emissao: pending,
  pendencia_emissao: pending,
  pendente: pending,
  pendencia: pending,
};

export function getInsuranceStatus(
  proposalStatus: string | null,
  policyStatus: string | null,
): InsuranceStatus {
  const policy = normalize(policyStatus);
  const proposal = normalize(proposalStatus);
  // A real policy takes priority over the status of its own proposal.
  // An unrecognized policy state must not be reported as awaiting issuance.
  if (policy) return Object.hasOwn(policyStatuses, policy) ? policyStatuses[policy] : unknown;
  return Object.hasOwn(proposalStatuses, proposal) ? proposalStatuses[proposal] : unknown;
}
