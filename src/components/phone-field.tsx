import { Phone } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBrazilLocalPhone, formatNationalPhone, PHONE_COUNTRIES, phoneCountry } from "@/lib/phone";

/** Country, area code and number. `national` holds only the digits after the country code. */
export function PhoneField({
  id,
  country,
  national,
  onChange,
  error,
}: {
  id: string;
  country: string;
  national: string;
  onChange: (country: string, national: string) => void;
  error?: string | null;
}) {
  const selected = phoneCountry(country);
  const area = country === "BR" ? national.slice(0, 2) : "";
  const local = country === "BR" ? national.slice(2) : national;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Telefone (WhatsApp) <span className="text-rubric" aria-hidden="true">*</span></Label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_76px_minmax(0,1.2fr)]">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={`${id}-country`} className="text-xs">País</Label>
          <select id={`${id}-country`} value={country} onChange={(e) => onChange(e.target.value, "")} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm shadow-sm focus:outline-hidden focus:ring-1 focus:ring-ring sm:px-3">
            {PHONE_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.flag} {item.name}</option>)}
          </select>
        </div>
        <div className="min-w-0 space-y-1">
          <span className="block text-xs font-medium">Código</span>
          <div className="flex h-10 items-center justify-center rounded-md border border-input bg-muted/50 px-3 text-sm font-semibold text-muted-foreground" aria-label={`Código internacional +${selected.dial}`}>+{selected.dial}</div>
        </div>
        {country === "BR" ? (
          <>
            <div className="min-w-0 space-y-1">
              <Label htmlFor={`${id}-ddd`} className="text-xs">DDD</Label>
              <Input id={`${id}-ddd`} className="h-10 w-full" value={area} onChange={(e) => onChange(country, e.target.value.replace(/\D/g, "").slice(0, 2) + local)} placeholder="43" maxLength={2} inputMode="numeric" required aria-invalid={Boolean(error)} />
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor={id} className="text-xs">Número</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden="true" />
                <Input id={id} className="h-10 pl-9" value={formatBrazilLocalPhone(local)} onChange={(e) => onChange(country, area + e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="99999-9999" maxLength={10} inputMode="tel" autoComplete="tel-national" required aria-invalid={Boolean(error)} />
              </div>
            </div>
          </>
        ) : (
          <div className="col-span-2 min-w-0 space-y-1 sm:col-span-2">
            <Label htmlFor={id} className="text-xs">Número com código de área</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden="true" />
              <Input id={id} className="h-10 pl-9" value={formatNationalPhone(national, country)} onChange={(e) => onChange(country, e.target.value.replace(/\D/g, "").slice(0, 14))} placeholder="Número de telefone" maxLength={24} inputMode="tel" autoComplete="tel-national" required aria-invalid={Boolean(error)} />
            </div>
          </div>
        )}
      </div>
      {error
        ? <p role="alert" className="text-xs font-medium text-destructive">{error}</p>
        : <p className="text-xs text-muted-foreground">Obrigatório. É por ele que vocês combinam a entrega e a devolução dos livros.</p>}
    </div>
  );
}
