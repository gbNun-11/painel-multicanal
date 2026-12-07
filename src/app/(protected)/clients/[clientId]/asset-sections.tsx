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
    <div className="mt-4 space-y-4">
      <h2 className="text-lg font-semibold">Itens vinculados ao cliente</h2>

      {sections.map(({ group, title, icon: Icon }) => {
        const items = assets.filter((asset) => asset.group === group);

        if (items.length === 0) return null;

        return (
          <section key={group} className="rounded-lg border bg-card p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-semibold">
                <Icon className="size-4 text-muted-foreground" />
                {title}
              </h3>
              <span className="text-xs text-muted-foreground">
                {items.length} {items.length === 1 ? "item" : "itens"}
              </span>
            </div>

            <div className="divide-y">
              {items.map((asset) => (
                <Link
                  key={asset.id}
                  href={"/clients/" + clientId + "/assets/" + asset.id}
                  className="flex items-center justify-between gap-3 rounded-md px-2 py-3 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-medium">{asset.name}</div>
                    {asset.description && (
                      <p className="text-xs text-muted-foreground">
                        {asset.description}
                      </p>
                    )}
                    <Badge variant={asset.insured ? "default" : "secondary"}>
                      {asset.insured
                        ? "Segurado"
                        : "Sem apólice vigente cadastrada"}
                    </Badge>
                  </div>
                  <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
