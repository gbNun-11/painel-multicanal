"use client";

import {
  BikeIcon,
  CarFrontIcon,
  ChevronRightIcon,
  HouseIcon,
  LaptopIcon,
  Layers3Icon,
  PawPrintIcon,
  SmartphoneIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/src/components/ui/badge";
import {
  isTabularAssetGroup,
  type TabularAssetGroup,
} from "@/src/constants/client-asset-groups";
import type {
  Client360Asset,
  ClientAssetGroup,
} from "@/src/data/clients/get-client-360-assets";
import type { ClientTabularAssetPage } from "@/src/data/clients/get-client-tabular-assets";

import ClientAssetTable from "./client-asset-table";

const sections: Array<{
  group: ClientAssetGroup;
  title: string;
  icon: typeof SmartphoneIcon;
}> = [
  { group: "CELULARES", title: "Celulares", icon: SmartphoneIcon },
  { group: "VEICULOS", title: "Veículos", icon: CarFrontIcon },
  { group: "MOTOS", title: "Motos", icon: BikeIcon },
  { group: "BIKES", title: "Bikes", icon: BikeIcon },
  { group: "PORTATEIS", title: "Portáteis", icon: LaptopIcon },
  { group: "IMOVEIS", title: "Imóveis", icon: HouseIcon },
  { group: "PETS", title: "Pets", icon: PawPrintIcon },
  { group: "OUTROS", title: "Outros bens", icon: Layers3Icon },
];

const moneyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const formatMoney = (value: string | null) =>
  value === null ? "—" : moneyFormatter.format(Number(value));

const formatDateOnly = (value: string | null) =>
  value ? value.split("-").reverse().join("/") : null;

const formatStatus = (value: string) => {
  const lower = value.replaceAll("_", " ").toLocaleLowerCase("pt-BR");
  return lower.charAt(0).toLocaleUpperCase("pt-BR") + lower.slice(1);
};

interface ClientAssetSectionsProps {
  clientId: string;
  assets: Client360Asset[];
  assetPages: Record<TabularAssetGroup, ClientTabularAssetPage>;
  canEdit: boolean;
}

export default function ClientAssetSections({
  clientId,
  assets,
  assetPages,
  canEdit,
}: ClientAssetSectionsProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (
    assets.length === 0 &&
    Object.values(assetPages).every((page) => !page.items.length)
  )
    return null;

  return (
    <div className="mt-4 space-y-4" aria-label="Itens vinculados ao cliente">
      <h2 className="text-base font-semibold">Itens vinculados ao cliente</h2>

      {sections.map(({ group, title, icon: Icon }) => {
        if (isTabularAssetGroup(group)) {
          const initialPage = assetPages[group];
          if (!initialPage.items.length) return null;
          return (
            <ClientAssetTable
              key={`${clientId}:${group}`}
              clientId={clientId}
              group={group}
              title={title}
              initialPage={initialPage}
              canEdit={canEdit}
              selectedId={selectedId}
              onSelectionChange={setSelectedId}
            />
          );
        }

        const items = assets.filter((asset) => asset.group === group);

        if (items.length === 0) return null;

        return (
          <section key={group} className="rounded-lg border bg-card p-5">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <Icon className="size-4 text-muted-foreground" />
                {title}
              </h3>

              <span className="text-sm text-muted-foreground">
                {items.length} {items.length === 1 ? "item" : "itens"}
              </span>
            </div>

            <div className="divide-y border-t">
              {items.map((asset) => {
                const proposal = asset.latestProposal;
                const startsOn = formatDateOnly(proposal?.startsOn ?? null);
                const endsOn = formatDateOnly(proposal?.endsOn ?? null);
                const validity =
                  startsOn && endsOn
                    ? `${startsOn} a ${endsOn}`
                    : startsOn
                      ? `Início: ${startsOn}`
                      : endsOn
                        ? `Fim: ${endsOn}`
                        : null;

                return (
                  <Link
                    key={asset.id}
                    href={`/clients/${clientId}/assets/${asset.id}`}
                    aria-label={`Ver detalhes de ${asset.name}`}
                    className="relative grid gap-4 px-3 py-4 pr-8 text-sm transition-colors hover:bg-accent/40 focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] xl:items-center"
                  >
                    <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold leading-snug">
                          {asset.name}
                        </p>

                        {asset.description && (
                          <p className="text-xs text-muted-foreground">
                            {asset.description}
                          </p>
                        )}
                      </div>

                      <div
                        className="grid shrink-0 grid-cols-3 gap-3 text-center"
                        aria-label="Totais vinculados ao item"
                      >
                        {[
                          { label: "Propostas", count: asset.proposalCount },
                          { label: "Apólices", count: asset.policyCount },
                          { label: "Endossos", count: asset.endorsementCount },
                        ].map(({ label, count }) => (
                          <div key={label} className="space-y-1">
                            <p className="text-xs text-muted-foreground">
                              {label}
                            </p>
                            <p className="font-semibold tabular-nums">
                              {count}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1 xl:text-center">
                      <p className="text-xs text-muted-foreground">
                        Última proposta
                      </p>
                      <p className="font-medium">
                        {proposal
                          ? (proposal.number ?? "Sem número")
                          : "Nenhuma proposta vinculada"}
                      </p>
                      {validity && (
                        <p className="text-xs text-muted-foreground">
                          Vigência: {validity}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1 xl:text-center">
                      <p className="text-xs text-muted-foreground">
                        Prêmio total
                      </p>
                      <p className="font-semibold tabular-nums">
                        {formatMoney(proposal?.grossPremium ?? null)}
                      </p>
                      {proposal && (
                        <p className="text-xs text-muted-foreground">
                          {formatStatus(proposal.status)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center sm:justify-end xl:justify-self-end">
                      <Badge
                        variant={asset.insured ? "default" : "secondary"}
                        className="whitespace-nowrap"
                      >
                        {asset.insured ? "Segurado" : "Sem apólice vigente"}
                      </Badge>
                    </div>

                    <ChevronRightIcon
                      className="absolute right-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
