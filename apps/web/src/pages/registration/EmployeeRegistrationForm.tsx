import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button, TextField } from "@/shared/ui/index.js";
import { ApiError, hasTelegramHandle, isEmail } from "@/shared/lib/index.js";
import { t } from "@/shared/config/index.js";
import { useAuth } from "@/features/auth/index.js";
import { AvatarStep, NO_AVATAR, type ChosenAvatar } from "./AvatarStep.js";
import { KnownEmail } from "./KnownEmail.js";
import { RegistrationSent } from "./RegistrationSent.js";
import { MIN_PASSWORD, optional, stashAvatar } from "./registration.js";

interface Values {
  name: string;
  email: string;
  password: string;
  confirmation: string;
  phone: string;
  telegram: string;
}

export interface EmployeeRegistrationFormProps {
  code: string;
  knownEmail?: string | null;
}

export function EmployeeRegistrationForm({ code, knownEmail = null }: EmployeeRegistrationFormProps) {
  const { register: join } = useAuth();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<ChosenAvatar>(NO_AVATAR);
  const [failure, setFailure] = useState<string | null>(null);

  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } =
    useForm<Values>({
      defaultValues: {
        name: "", email: "", password: "", confirmation: "", phone: "", telegram: "",
      },
    });

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      const email = knownEmail ?? values.email.trim();
      await join({
        name: values.name.trim(),
        email,
        password: values.password,
        inviteCode: code,
        phone: optional(values.phone),
        telegram: values.telegram.trim(),
      });
      await stashAvatar(email, avatar);
      setSentTo(email);
    } catch (error) {
      setFailure(error instanceof ApiError
          ? (error.status === 409 ? t("auth.email.taken") : error.message)
          : t("state.error.title"));
    }
  });

  if (sentTo != null) return <RegistrationSent email={sentTo} />;

  return (
    <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)} noValidate>
      {failure != null && (
        <p role="alert" className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
          {failure}
        </p>
      )}

      <TextField
        label={t("auth.name.label")}
        autoComplete="name"
        error={errors.name?.message}
        {...register("name", {
          validate: (value) => Boolean(value.trim()) || t("auth.name.required"),
        })}
      />
      {knownEmail ? (
        <KnownEmail email={knownEmail} />
      ) : (
        <TextField
          label={t("auth.email.label")}
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register("email", {
            validate: (value) => isEmail(value.trim()) || t("auth.email.invalid"),
          })}
        />
      )}
      <TextField
        label={t("auth.password.label")}
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register("password", {
          required: t("registration.password.required"),
          minLength: { value: MIN_PASSWORD, message: t("auth.password.tooShort") },
        })}
      />
      <TextField
        label={t("registration.password.confirm")}
        type="password"
        autoComplete="new-password"
        error={errors.confirmation?.message}
        {...register("confirmation", {
          required: t("registration.password.confirmRequired"),
          validate: (value) =>
            value === getValues("password") || t("registration.password.mismatch"),
        })}
      />

      <TextField label={t("contacts.phone")} autoComplete="tel" {...register("phone")} />
      <TextField
        label={t("contacts.telegram")}
        error={errors.telegram?.message}
        {...register("telegram", { validate: (value) => hasTelegramHandle(value) || t("contacts.telegram.required") })}
      />

      <AvatarStep value={avatar} onChange={setAvatar} />

      <Button type="submit" className="h-9" disabled={isSubmitting}>{t("registration.submit")}</Button>
    </form>
  );
}
