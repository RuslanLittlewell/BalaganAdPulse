import { Link } from "react-router-dom";
import { t } from "@/shared/config/index.js";

export function RegistrationSent({ email }: { email: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="text-sm text-muted-foreground">
        {t("registration.sent").replace("{email}", email)}
      </p>
      <Link
        to="/login"
        className="self-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {t("auth.backToLogin")}
      </Link>
    </div>
  );
}
