export type SignInPurpose = "ADS" | "SEARCH_CONSOLE" | "SITE_ANALYTICS";

export interface SignInRecord {
  readonly id: string;
  readonly projectId: string;
  readonly userId: string;
  readonly integrationId: string | null;
  readonly purpose: SignInPurpose;
  readonly encryptedCredential: string | null;
}

export interface SignIns {
  open(data: { projectId: string; userId: string; integrationId: string | null; purpose: SignInPurpose }, now: Date, expiresAt: Date): Promise<SignInRecord>;
  read(id: string, now: Date): Promise<SignInRecord | null>;
  grant(id: string, encryptedCredential: string, now: Date, expiresAt: Date): Promise<boolean>;
  close(id: string): Promise<void>;
}
