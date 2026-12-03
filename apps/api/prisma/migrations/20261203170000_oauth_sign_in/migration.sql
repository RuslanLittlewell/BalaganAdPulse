ALTER TABLE "google_authorization" RENAME TO "oauth_sign_in";
ALTER TABLE "oauth_sign_in" RENAME CONSTRAINT "google_authorization_pkey" TO "oauth_sign_in_pkey";
ALTER TABLE "oauth_sign_in" RENAME CONSTRAINT "google_authorization_project_id_fkey" TO "oauth_sign_in_project_id_fkey";
ALTER INDEX "google_authorization_expires_at_idx" RENAME TO "oauth_sign_in_expires_at_idx";
ALTER INDEX "google_authorization_project_id_idx" RENAME TO "oauth_sign_in_project_id_idx";
ALTER TABLE "oauth_sign_in" RENAME COLUMN "encrypted_refresh_token" TO "encrypted_credential";
ALTER TABLE "oauth_sign_in" ADD COLUMN "provider" VARCHAR(16) NOT NULL DEFAULT 'GOOGLE';
