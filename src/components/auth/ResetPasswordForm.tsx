import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { validateResetPasswordInput } from "@/lib/auth/validation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import LanguageToggle from "@/components/auth/LanguageToggle";

export interface ResetPasswordFormProps {
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
}

export default function ResetPasswordForm({
  initialLanguage = "en",
  supabaseConfigured,
}: ResetPasswordFormProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const dict = getAuthDictionary(language);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccess(false);

    const validation = validateResetPasswordInput({ password, confirmPassword });
    if (!validation.success || !validation.data) {
      const mapped: Record<string, string> = {};
      for (const [k, code] of Object.entries(validation.errors)) {
        mapped[k] = dict.errors[code] ?? code;
      }
      setFieldErrors(mapped);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        errorCode?: string;
        redirectTo?: string;
      };

      if (!response.ok) {
        setServerError(
          payload.errorCode
            ? dict.errors[payload.errorCode] ?? dict.errors.unexpected
            : payload.error ?? dict.errors.unexpected
        );
        return;
      }

      setSuccess(true);
      if (payload.redirectTo && typeof window !== "undefined") {
        window.location.assign(payload.redirectTo);
      }
    } catch {
      setServerError(dict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="mx-auto w-full max-w-md shadow-sm">
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-2xl">{dict.pages.resetTitle}</CardTitle>
            <CardDescription>{dict.pages.resetSubtitle}</CardDescription>
          </div>
          <LanguageToggle language={language} onChange={setLanguage} />
        </div>

        {!supabaseConfigured ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>{dict.notices.supabaseMissingTitle}</AlertTitle>
            <AlertDescription>{dict.notices.supabaseMissingBody}</AlertDescription>
          </Alert>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        {serverError ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        ) : null}

        {success ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{dict.notices.passwordUpdated}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">{dict.fields.password}</Label>
            <Input
              id="reset-password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder={dict.fields.passwordPlaceholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={!supabaseConfigured || isLoading}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "reset-password-err" : undefined}
            />
            {fieldErrors.password ? (
              <p id="reset-password-err" className="text-xs text-destructive" role="alert">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm-password">{dict.fields.confirmPassword}</Label>
            <Input
              id="reset-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder={dict.fields.passwordPlaceholder}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={!supabaseConfigured || isLoading}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? "reset-confirm-password-err" : undefined
              }
            />
            {fieldErrors.confirmPassword ? (
              <p
                id="reset-confirm-password-err"
                className="text-xs text-destructive"
                role="alert"
              >
                {fieldErrors.confirmPassword}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!supabaseConfigured || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {dict.actions.updatingPassword}
              </>
            ) : (
              dict.actions.updatePassword
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
