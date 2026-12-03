import { useState } from "react";
import { useForm } from "react-hook-form";
import { Step, Stepper, TextField } from "@/shared/ui/index.js";
import { ApiError, hasTelegramHandle, isEmail } from "@/shared/lib/index.js";
import { t } from "@/shared/config/index.js";
import { useAuth } from "@/features/auth/index.js";
import { AvatarStep, NO_AVATAR, type ChosenAvatar } from "./AvatarStep.js";
import { KnownEmail } from "./KnownEmail.js";
import { RegistrationSent } from "./RegistrationSent.js";
import { MIN_PASSWORD, optional, stashAvatar } from "./registration.js";

interface AccountValues {
  name: string;
  email: string;
  password: string;
  confirmation: string;
  organization: string;
  phone: string;
  telegram: string;
  website: string;
}

interface ProjectValues {
  projectName: string;
}

export interface ClientRegistrationFormProps {
  code: string;
  knownEmail?: string | null;
}

export function ClientRegistrationForm({
  code,
  knownEmail = null,
}: ClientRegistrationFormProps) {
  const { register: join } = useAuth();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<ChosenAvatar>(NO_AVATAR);
  const [failure, setFailure] = useState<string | null>(null);

  const account = useForm<AccountValues>({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmation: "",
      organization: "",
      phone: "",
      telegram: "",
      website: "",
    },
  });
  const project = useForm<ProjectValues>({
    defaultValues: {
      projectName: "",
    },
  });

  async function create(): Promise<boolean> {
    if (!(await project.trigger())) return false;
    const contact = account.getValues();
    const values = project.getValues();
    const email = knownEmail ?? contact.email.trim();
    setFailure(null);
    try {
      await join({
        name: contact.name.trim(),
        email,
        password: contact.password,
        inviteCode: code,
        phone: optional(contact.phone),
        telegram: contact.telegram.trim(),
        client: {
          name: contact.name.trim(),
          organization: optional(contact.organization),
          phone: optional(contact.phone),
          telegram: contact.telegram.trim(),
          website: optional(contact.website),
          email,
        },
        project: {
          name: values.projectName.trim(),
        },
      });
      await stashAvatar(email, avatar);
      setSentTo(email);
      return false;
    } catch (error) {
      setFailure(
        error instanceof ApiError
          ? (error.status === 409 ? t("auth.email.taken") : error.message)
          : t("state.error.title"),
      );
      return false;
    }
  }

  if (sentTo != null) return <RegistrationSent email={sentTo} />;

  return (
    <div className="flex flex-col gap-3">
      {failure != null && (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-2 text-sm text-destructive"
        >
          {failure}
        </p>
      )}

      <Stepper
        onBeforeNext={(from) => (from === 1 ? account.trigger() : create())}
        stepAriaLabel={(n) => `${t("stepper.step")} ${n}`}
        backButtonText={t("registration.back")}
        nextButtonText={t("registration.next")}
        completeButtonText={t("action.create")}
      >
        <Step>
          <div
            data-testid="registration-account-columns"
            className="grid gap-5 sm:grid-cols-2"
          >
            <div
              className="flex flex-col gap-3"
              data-testid="registration-account-column"
            >
              <TextField
                label={t("auth.name.label")}
                autoComplete="name"
                error={account.formState.errors.name?.message}
                {...account.register("name", {
                  validate: (value) =>
                    Boolean(value.trim()) || t("auth.name.required"),
                })}
              />
              {knownEmail ? (
                <KnownEmail email={knownEmail} />
              ) : (
                <TextField
                  label={t("auth.email.label")}
                  type="email"
                  autoComplete="username"
                  error={account.formState.errors.email?.message}
                  {...account.register("email", {
                    validate: (value) =>
                      isEmail(value.trim()) || t("auth.email.invalid"),
                  })}
                />
              )}
              <TextField
                label={t("auth.password.label")}
                type="password"
                autoComplete="new-password"
                error={account.formState.errors.password?.message}
                {...account.register("password", {
                  required: t("registration.password.required"),
                  minLength: {
                    value: MIN_PASSWORD,
                    message: t("auth.password.tooShort"),
                  },
                })}
              />
              <TextField
                label={t("registration.password.confirm")}
                type="password"
                autoComplete="new-password"
                error={account.formState.errors.confirmation?.message}
                {...account.register("confirmation", {
                  required: t("registration.password.confirmRequired"),
                  validate: (value) =>
                    value === account.getValues("password") ||
                    t("registration.password.mismatch"),
                })}
              />

              <AvatarStep value={avatar} onChange={setAvatar} />
            </div>

            <div
              data-testid="registration-contact-column"
              className="flex flex-col gap-3 sm:border-l sm:border-border sm:pl-5"
            >
              <TextField
                label={t("contacts.organization")}
                error={account.formState.errors.organization?.message}
                {...account.register("organization", {
                  validate: (value) =>
                    Boolean(value.trim()) ||
                    t("registration.organization.required"),
                })}
              />
              <TextField
                label={t("contacts.phone")}
                {...account.register("phone")}
              />
              <TextField
                label={t("contacts.telegram")}
                error={account.formState.errors.telegram?.message}
                {...account.register("telegram", { validate: (value) => hasTelegramHandle(value) || t("contacts.telegram.required") })}
              />
              <TextField
                label={t("contacts.website")}
                {...account.register("website")}
              />
            </div>
          </div>
        </Step>

        <Step>
          <div className="flex flex-col gap-3">
            <TextField
              label={t("registration.project.name")}
              error={project.formState.errors.projectName?.message}
              {...project.register("projectName", {
                validate: (value) =>
                  Boolean(value.trim()) || t("project.name.required"),
              })}
            />
          </div>
        </Step>
      </Stepper>
    </div>
  );
}
