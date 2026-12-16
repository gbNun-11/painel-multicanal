import {
  BriefcaseBusinessIcon,
  ContactRoundIcon,
  HistoryIcon,
  MapPinIcon,
} from "lucide-react";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageHeaderContent,
  PageTitle,
} from "@/src/components/ui/page-container";
import {
  type TabularAssetGroup,
  tabularAssetGroups,
} from "@/src/constants/client-asset-groups";
import { getClient360 } from "@/src/data/clients/get-client-360";
import { getClient360Assets } from "@/src/data/clients/get-client-360-assets";
import {
  type ClientTabularAssetPage,
  getClientTabularAssets,
} from "@/src/data/clients/get-client-tabular-assets";
import { PAGE_ACCESS, requirePageAccess } from "@/src/lib/require-page-access";
import { formatDateTime } from "@/src/utils/date-formatters";
import { formatDocument, formatPhone } from "@/src/utils/formatters";
import { parsePageSearchParam } from "@/src/utils/search-params";

import ClientAssetSections from "./asset-sections";
import BackToOrigin from "./back-to-origin";
import ClientOpportunitiesTable from "./client-opportunities-table";

interface Client360PageProps {
  params: Promise<{ clientId: string }>;
  searchParams: Promise<{
    page?: string | string[];
  }>;
}

const formatDateOnly = (date: string | null): string =>
  date ? date.split("-").reverse().join("/") : "Não informado";

const formatMoney = (value: string | null): string =>
  value === null
    ? "Não informado"
    : new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(Number(value));

const present = (value: string | null | undefined): string =>
  value?.trim() || "Não informado";

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>

      <dd className="wrap-break-word text-xs font-medium">{value}</dd>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof ContactRoundIcon;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>
          <h2 className="flex items-center gap-2">
            <Icon className="size-4 text-muted-foreground" />
            {title}
          </h2>
        </CardTitle>
      </CardHeader>

      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default async function Client360Page({
  params,
  searchParams,
}: Client360PageProps) {
  const accessUser = await requirePageAccess(PAGE_ACCESS.administrative);
  const canEdit = accessUser.role === "admin";
  const { clientId } = await params;
  const query = await searchParams;

  const page = parsePageSearchParam(query.page);

  const { client, opportunities, pagination, latestPortoOpportunity } =
    await getClient360({
      clientId,
      page,
    });

  if (page !== pagination.page) {
    redirect(`/clients/${client.id}?page=${pagination.page}`);
  }

  const [assets, entries] = await Promise.all([
    getClient360Assets(clientId, { onlyNonTabular: true }),
    Promise.all(
      tabularAssetGroups.map(
        async (group) =>
          [group, await getClientTabularAssets(clientId, group)] as const,
      ),
    ),
  ]);
  const assetPages = Object.fromEntries(entries) as Record<
    TabularAssetGroup,
    ClientTabularAssetPage
  >;

  const fullAddress = [
    client.address,
    client.addressNumber,
    client.addressComplement,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <PageContainer>
      <PageHeader>
        <PageHeaderContent>
          <div className="mb-3">
            <BackToOrigin />
          </div>

          <PageTitle>{client.name}</PageTitle>

          <PageDescription>
            Cliente 360 · {formatDocument(client.document)} · {pagination.total}{" "}
            {pagination.total === 1 ? "oportunidade" : "oportunidades"}
          </PageDescription>
        </PageHeaderContent>
      </PageHeader>

      <PageContent>
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="Dados cadastrais" icon={ContactRoundIcon}>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail label="Nome" value={client.name} />

              <Detail
                label="CPF/CNPJ"
                value={formatDocument(client.document)}
              />

              <Detail label="Tipo de pessoa" value={client.personType} />

              <Detail
                label="Nascimento"
                value={formatDateOnly(client.birthDate)}
              />

              <Detail
                label="País de nascimento"
                value={present(client.birthCountry)}
              />

              <Detail label="Sexo" value={present(client.sex)} />

              <Detail label="Profissão" value={present(client.profession)} />

              <Detail
                label="Telefone"
                value={
                  client.phone ? formatPhone(client.phone) : "Não informado"
                }
              />

              <Detail label="E-mail" value={present(client.email)} />
            </dl>
          </Section>

          <Section title="Endereço" icon={MapPinIcon}>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail
                label="Logradouro"
                value={fullAddress || "Não informado"}
              />

              <Detail label="Bairro" value={present(client.neighborhood)} />

              <Detail label="Cidade" value={present(client.city)} />

              <Detail label="UF" value={present(client.state)} />

              <Detail label="CEP" value={present(client.zipCode)} />
            </dl>
          </Section>

          <Section title="Dados complementares" icon={BriefcaseBusinessIcon}>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail
                label="Faixa de renda mensal"
                value={present(client.monthlyIncomeRange)}
              />

              <Detail
                label="Atividade econômica"
                value={present(client.economicActivity)}
              />

              <Detail
                label="Tipo de empresa"
                value={present(client.companyType)}
              />

              <Detail
                label="Patrimônio líquido"
                value={formatMoney(client.netWorth)}
              />

              <Detail
                label="Receita operacional bruta anual"
                value={formatMoney(client.annualGrossOperatingRevenue)}
              />
            </dl>
          </Section>

          <Section title="Horários de Sincronismo" icon={HistoryIcon}>
            <dl className="grid grid-cols-2 gap-3">
              <Detail
                label="Criado no Painel"
                value={formatDateTime(client.createdAt)}
              />

              <Detail
                label="Última atualização"
                value={formatDateTime(client.updatedAt)}
              />

              <Detail
                label="Chegada Porto"
                value={formatDateTime(
                  latestPortoOpportunity?.sourceCreatedAt ?? null,
                )}
              />

              <Detail
                label="Distribuído em"
                value={formatDateTime(
                  latestPortoOpportunity?.assignedAt ?? null,
                )}
              />
            </dl>
          </Section>
        </div>

        <ClientOpportunitiesTable
          opportunities={opportunities}
          pagination={pagination}
        />

        <ClientAssetSections
          clientId={client.id}
          assets={assets}
          assetPages={assetPages}
          canEdit={canEdit}
        />
      </PageContent>
    </PageContainer>
  );
}
