import { cn } from "@/lib/utils";

// The multicolor SVG is generated from the original PNG by GitHub Actions.
const BRAND_IMAGE = "/Imagem%20do%20ChatGPT%2010%20de%20dez.%20de%202026%2C%2023_54_28.webp";

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src={BRAND_IMAGE}
      onError={(event) => {
        const image = event.currentTarget;
        if (image.dataset.fallbackApplied) return;
        image.dataset.fallbackApplied = "true";
        image.src = "/Imagem%20do%20ChatGPT%2010%20de%20dez.%20de%202026%2C%2023_54_28.png";
      }}
      alt="Emblema da Estante Compartilhada"
      className={cn("size-10 shrink-0 object-contain", className)}
      width={64}
      height={64}
      decoding="async"
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="size-11 sm:size-12" />
      <span className="flex min-w-[7.4rem] flex-col items-center justify-center text-center leading-none">
        <span className="font-brand text-[1.45rem] font-bold leading-none tracking-[0.04em] text-primary sm:text-[1.6rem]">Estante</span>
        <span className="mt-[3px] font-sans text-[.62rem] font-bold uppercase leading-tight tracking-[0.2em] text-rubric sm:text-[.7rem]">Compartilhada</span>
      </span>
    </span>
  );
}
