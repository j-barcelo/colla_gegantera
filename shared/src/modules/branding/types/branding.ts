export interface BrandingConfig {
  colla_name: string;
  primary_color: string;
  logo_url: string | null;
  tokens?: Record<string, string>;
}

export interface UpdateBrandingPayload {
  colla_name: string;
  primary_color: string;
  colla_logo?: File | null;
  remove_logo?: boolean;
}
