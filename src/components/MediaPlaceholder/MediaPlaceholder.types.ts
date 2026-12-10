import type { ComponentPropsWithRef, CSSProperties } from "react";
import type { DesignSystemId } from "../../design-systems";
import type { PhotoSource, StockPhoto } from "../../services/photos";

export type MediaPlaceholderProps = Omit<ComponentPropsWithRef<"div">, "children"> & {
  /** What the real picture will show, for example "The subject at work, as the real photo will show it". */
  readonly label: string;
  /** CSS aspect ratio of the frame. */
  readonly ratio?: string;
  /**
   * Words for the preview search, in the page's language; defaults to the label. The services
   * match every word, so two or three find more than a sentence.
   */
  readonly query?: string;
  /**
   * Stock photo service that previews a matching photo while the page is designed: Pixabay and
   * Unsplash need `photoKey`, Openverse none. Defaults to Pixabay when a key is given.
   */
  readonly photoSource?: PhotoSource;
  /** The service's API key. It is visible in the browser: pass it in development only. */
  readonly photoKey?: string;
  /** Pixabay API key: the same as `photoSource="pixabay"` with `photoKey`. */
  readonly pixabayKey?: string;
  /**
   * Previews a picture with a transparent background (a person, animal or object cut out of its
   * photo) whole and without the frame, so the page can set it over a shape or let it overlap.
   * Only Pixabay finds them; with another service the frame stays a placeholder.
   */
  readonly cutout?: boolean;
  readonly labelClassName?: string;
  readonly labelStyle?: CSSProperties;
  readonly imageClassName?: string;
  readonly imageStyle?: CSSProperties;
  readonly creditClassName?: string;
  readonly creditStyle?: CSSProperties;
};

/** The photo found for one request; a request with other props makes it stale. */
export type MediaPlaceholderPreview = { request: string; photo: StockPhoto };

export type MediaPlaceholderStoryArgs = MediaPlaceholderProps & { readonly designSystem: DesignSystemId };
