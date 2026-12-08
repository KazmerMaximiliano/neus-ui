import { type CSSProperties, useEffect, useState } from "react";
import { searchPixabayPhotos } from "../../services/pixabay";
import type { MediaPlaceholderPreview, MediaPlaceholderProps } from "./MediaPlaceholder.types";
import { claimPhoto, releasePhotos } from "./MediaPlaceholder.utils";
import "./MediaPlaceholder.styles.css";

const join = (...names: (string | undefined)[]) => names.filter(Boolean).join(" ");

/**
 * A sized frame that stands in for a picture not taken yet and says what it will show. With a
 * Pixabay key it previews a matching stock photo over the frame once the photo has loaded, never
 * one another frame already shows; a cut-out preview replaces the frame with the subject alone.
 */
export const MediaPlaceholder = ({
  label,
  ratio = "4 / 3",
  query,
  pixabayKey,
  cutout = false,
  lang,
  className,
  style,
  labelClassName,
  labelStyle,
  imageClassName,
  imageStyle,
  creditClassName,
  creditStyle,
  ...props
}: MediaPlaceholderProps) => {
  const search = query ?? label;
  const request = [pixabayKey, search, lang, ratio, cutout].join("\n");
  const [preview, setPreview] = useState<MediaPlaceholderPreview>();
  const [loadedSrc, setLoadedSrc] = useState<string>();

  useEffect(() => {
    if (!pixabayKey) return;
    let active = true;
    const owner = {};
    searchPixabayPhotos({
      key: pixabayKey,
      query: search,
      ratio,
      lang: lang || document.documentElement.lang,
      transparent: cutout,
    }).then(
      (photos) => {
        const photo = active && claimPhoto(owner, photos);
        if (photo) setPreview({ request, photo });
      },
      // A failed search leaves the placeholder; the browser's network panel shows why.
      () => {},
    );
    return () => {
      active = false;
      releasePhotos(owner);
    };
  }, [pixabayKey, search, lang, ratio, cutout, request]);

  const photo = preview?.request === request ? preview.photo : undefined;
  const loaded = photo !== undefined && loadedSrc === photo.src;

  return (
    <div
      {...props}
      lang={lang}
      role="img"
      aria-label={label}
      data-cutout={cutout || undefined}
      data-loaded={loaded || undefined}
      className={join("media-placeholder", className)}
      style={{ "--media-placeholder-ratio": ratio, ...style } as CSSProperties}
    >
      <span aria-hidden className={join("media-placeholder__label", labelClassName)} style={labelStyle}>
        {label}
      </span>
      {photo && (
        <img
          alt=""
          src={photo.src}
          data-loaded={loaded}
          className={join("media-placeholder__image", imageClassName)}
          style={imageStyle}
          onLoad={() => setLoadedSrc(photo.src)}
        />
      )}
      {loaded && (
        <span aria-hidden className={join("media-placeholder__credit", creditClassName)} style={creditStyle}>
          Pixabay · {photo.credit}
        </span>
      )}
    </div>
  );
};
