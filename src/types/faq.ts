/**
 * The optional button under a FAQ split's intro (`FaqSplitSection`), shared
 * by the grant page's FAQ section and the custom-page FAQ block. Nullable:
 * the Strapi preview passes unset fields as null.
 */
export interface FaqCtaProps {
  ctaText?: string | null
  ctaLink?: string | null
  /** Opens the CTA in a new tab and shows the external icon. */
  ctaExternal?: boolean | null
  /** Marks the CTA a download and shows the download icon. */
  ctaDocument?: boolean | null
}
