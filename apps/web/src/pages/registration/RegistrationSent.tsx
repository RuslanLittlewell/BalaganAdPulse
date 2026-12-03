import { Link } from "react-router-dom";
import { Button } from "@/shared/ui/index.js";
import { t } from "@/shared/config/index.js";

export function RegistrationSent({ email }: { email: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="text-sm text-muted-foreground">
        {t("registration.sent").replace("{email}", email)}
      </p>
      <Button asChild className="h-9">
        <Link to="/login">{t("auth.backToLogin")}</Link>
      </Button>
    </div>
  );
}
