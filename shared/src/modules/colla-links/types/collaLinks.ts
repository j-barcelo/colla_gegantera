export interface TrustedColla {
  id: number;
  name: string;
  api_url: string;
  logo_url: string | null;
  primary_color?: string | null;
  can_send: boolean;
  can_receive: boolean;
  last_synced_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TrustedCollaPreview {
  name: string;
  api_url: string;
  logo_url: string | null;
  primary_color: string | null;
}

export interface TrustedCollaInvitation {
  code: string;
  formatted_code: string;
  expires_at: string;
  api_url: string;
}
