export interface PageHead {
  title: string;
  description: string;
  path: string | null;
  image: string | null;
  type: 'website' | 'product';
  indexable: boolean;
  jsonLd: Record<string, unknown> | null;
}
