/**
 * TypeScript contracts matching Health Track backend v1 auth & identity endpoints.
 */

export interface TokenPairResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface UserMeResponse {
  id: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface AccountDeletionResponse {
  status: string;
  deleted_at: string;
  purge_after: string;
}

export interface GoogleLoginUrlResponse {
  authorization_url: string;
  state: string;
}
