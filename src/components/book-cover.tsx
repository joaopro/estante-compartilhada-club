import { useState } from "react";

import { hiResCover } from "@/lib/cover-quality";
import { cn } from "@/lib/utils";

const SPINES = [
  "bg-spine-1 text-primary-foreground",
  "bg-spine-2 text-primary-foreground",
  "bg-spine-3 text-primary-foreground",
  "bg-spine-4 text-foreground",
  "bg-spine-5 text-primary-foreground",
] as const;

function spineFor(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) % 997;
  return SPINES[hash % SPINES.length] ?? SPINES[0];
}

function BookCoverContent({
  title,
  coverUrl,
  className,
}: {
  title: string;
  coverUrl: string | null;
  className?: string;
}) {
  const [hiFailed, setHiFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const showImage = coverUrl && !failed;
  const src = coverUrl ? (hiFailed ? coverUrl : hiResCover(coverUrl)) : "";

  return (
    <div
      className={cn(
        "book-cover relative aspect-[2/3] w-full overflow-hidden rounded-sm bg-muted shadow-book",
        !showImage && spineFor(title),
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            // Some catalogues return a 1px placeholder when the large size is missing.
            if (!hiFailed && e.currentTarget.naturalWidth < 10) { setHiFailed(true); return; }
            setLoaded(true);
          }}
          onError={() => (hiFailed || src === coverUrl ? setFailed(true) : setHiFailed(true))}
          className={cn("size-full object-cover transition-[opacity,transform,clip-path] duration-300 [transition-timing-function:cubic-bezier(.22,1,.36,1)]", loaded ? "opacity-100 scale-100 [clip-path:inset(0)]" : "opacity-0 scale-[1.04] [clip-path:inset(0_0_12%_0)]") }
        />
      ) : (
        <div className="flex size-full flex-col justify-between border-l-4 border-foreground/15 p-3">
          <span className="line-clamp-5 font-display text-sm leading-snug font-semibold">
            {title}
          </span>
          <span className="h-px w-8 bg-current opacity-50" />
        </div>
      )}
    </div>
  );
}

/** A different URL remounts loading state, so an earlier failure never hides a new cover. */
export function BookCover(props: { title: string; coverUrl: string | null; className?: string }) {
  return <BookCoverContent key={`${props.title}:${props.coverUrl ?? ""}`} {...props} />;
}
