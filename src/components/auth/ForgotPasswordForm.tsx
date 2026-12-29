import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { validateForgotPasswordInput } from "@/lib/auth/validation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import LanguageToggle from "@/components/auth/LanguageToggle";

export interface ForgotPasswordFormProps {
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
}

export default function ForgotPasswordForm({
  initialLanguage = "en",
  supabaseConfigured,
}: ForgotPasswordFormProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const dict = getAuthDictionary(language);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSubmitted(false);

    const validation = validateForgotPasswordInput({ email });
    if (!validation.success || !validation.data) {
      const code = validation.errors.email ?? "invalidEmail";
      setFieldError(dict.errors[code] ?? code);
      return;
    }

    setFieldError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const payload = (await response.json()) as {
        error?: string;
        errorCode?: string;
      };

      if (!response.ok) {
        setServerError(
          payload.errorCode
            ? dict.errors[payload.errorCode] ?? dict.errors.unexpected
            : payload.error ?? dict.errors.unexpected
        );
        return;
      }

      setSubmitted(true);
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
            <CardTitle className="text-2xl">{dict.pages.forgotTitle}</CardTitle>
            <CardDescription>{dict.pages.forgotSubtitle}</CardDescription>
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

        {submitted ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{dict.notices.resetLinkSent}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">{dict.fields.email}</Label>
            <Input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={dict.fields.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={!supabaseConfigured || isLoading}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? "forgot-email-err" : undefined}
            />
            {fieldError ? (
              <p id="forgot-email-err" className="text-xs text-destructive" role="alert">
                {fieldError}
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
                {dict.actions.sendingResetLink}
              </>
            ) : (
              dict.actions.sendResetLink
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border/70 pt-5 text-sm text-muted-foreground">
        <a href="/login" className="font-medium text-primary hover:underline">
          {dict.pages.loginLink}
        </a>
      </CardFooter>
    </Card>
  );
}
