import {
  BikeIcon,
  CarFrontIcon,
  ChevronRightIcon,
  HouseIcon,
  Layers3Icon,
  LaptopIcon,
  PawPrintIcon,
  SmartphoneIcon,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/src/components/ui/badge";
import type {
  Client360Asset,
  ClientAssetGroup,
} from "@/src/data/clients/get-client-360-assets";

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

const formatStatus = (value: string) =>
  value
    .replaceAll("_", " ")
    .replace(/^./, (first) => first.toUpperCase());

interface ClientAssetSectionsProps {
  clientId: string;
  assets: Client360Asset[];
}

export default function ClientAssetSections({
  clientId,
  assets,
}: ClientAssetSectionsProps) {
  if (assets.length === 0) return null;

  return (
    <div className="mt-4 space-y-4" aria-label="Itens vinculados ao cliente">
      {sections.map(({ group, title, icon: Icon }) => {
        const items = assets.filter((asset) => asset.group === group);

        if (items.length === 0) return null;

        return (
          <section key={group} className="rounded-lg border bg-card p-5">
            <div className="flex items-center justify-between gap-3 pb-4">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Icon className="size-4 text-muted-foreground" />
                {title}
              </h2>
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
                    className="grid gap-x-6 gap-y-4 py-4 transition-colors hover:bg-accent/40 focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring sm:grid-cols-2 xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,1.6fr)_minmax(0,1fr)_1rem] xl:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-muted-foreground">Item</p>
                      <p className="text-sm font-semibold leading-snug">
                        {asset.name}
                      </p>
                      {asset.description && (
                        <p className="text-xs text-muted-foreground">
                          {asset.description}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 space-y-2">
                      <p className="text-xs text-muted-foreground">Seguro</p>
                      <Badge
                        variant={asset.insured ? "default" : "secondary"}
                        className="whitespace-normal text-left"
                      >
                        {asset.insured
                          ? "Segurado"
                          : "Sem apólice vigente"}
                      </Badge>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-muted-foreground">
                        Última proposta
                      </p>
                      <p className="text-sm font-medium">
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

                    <div className="min-w-0 space-y-1 sm:text-right">
                      <p className="text-xs text-muted-foreground">
                        Prêmio total
                      </p>
                      <p className="text-sm font-semibold tabular-nums">
                        {formatMoney(proposal?.grossPremium ?? null)}
                      </p>
                      {proposal && (
                        <p className="text-xs text-muted-foreground">
                          {formatStatus(proposal.status)}
                        </p>
                      )}
                    </div>

                    <ChevronRightIcon
                      className="hidden size-4 text-muted-foreground xl:block"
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
