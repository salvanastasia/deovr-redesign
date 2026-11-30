import type { CSSProperties } from "react";
import { avatarSlugs, videoAvatarSource } from "../avatars";
import { initials } from "../format";
import { posterSources } from "../media";
import type { Program } from "../data";

/** Responsive poster: WebP srcset + JPEG fallback, fixed 5:3 box (no layout shift), lazy by default. */
export function Poster({
  program,
  sizes,
  className,
  eager = false,
  style,
  onLoad,
}: {
  program: Program;
  /** CSS width the poster renders at, e.g. "(max-width: 720px) 100vw, 25vw" */
  sizes: string;
  className?: string;
  eager?: boolean;
  style?: CSSProperties;
  /** fires once the image is decoded, also when it was already cached */
  onLoad?: () => void;
}) {
  const s = posterSources(program.id);
  return (
    <picture>
      {s.webp ? <source type="image/webp" srcSet={s.webp} sizes={sizes} /> : null}
      <img
        className={className}
        style={style}
        src={s.src}
        alt=""
        width={420}
        height={252}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={eager ? "high" : "auto"}
        onLoad={onLoad}
        ref={(el) => {
          if (el?.complete && el.naturalWidth && onLoad) onLoad();
        }}
      />
    </picture>
  );
}

/** Channel avatar: the real image when we have it, initials otherwise. */
export function Avatar({ slug, name, editorial = false }: { slug: string; name: string; editorial?: boolean }) {
  const src = (editorial ? videoAvatarSource(slug) : undefined)
    ?? (avatarSlugs.has(slug) ? `/avatars/${slug}.webp` : undefined);
  if (src) {
    return <img src={src} alt="" width={36} height={36} loading="lazy" decoding="async" />;
  }
  return <>{initials(name)}</>;
}
