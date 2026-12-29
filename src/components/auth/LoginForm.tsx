import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Mail, Phone } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import {
  validateEmailLoginInput,
  validatePhoneOtpRequestInput,
  validatePhoneOtpVerifyInput,
} from "@/lib/auth/validation";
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
import { cn } from "@/lib/utils";

export interface LoginFormProps {
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
  nextPath?: string | null;
  initialError?: string | null;
}

export default function LoginForm({
  initialLanguage = "en",
  supabaseConfigured,
  nextPath = null,
  initialError = null,
}: LoginFormProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [mode, setMode] = useState<"email" | "phone">("email");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [otpSentPhone, setOtpSentPhone] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(initialError);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const dict = getAuthDictionary(language);

  const translateErrors = (errors: Record<string, string>): Record<string, string> => {
    const mapped: Record<string, string> = {};
    for (const [field, code] of Object.entries(errors)) {
      mapped[field] = dict.errors[code] ?? code;
    }
    return mapped;
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const validation = validateEmailLoginInput({ email, password });
    if (!validation.success || !validation.data) {
      setFieldErrors(translateErrors(validation.errors));
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "email",
          ...validation.data,
          next: nextPath,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        errorCode?: string;
        errors?: Record<string, string>;
        redirectTo?: string;
      };

      if (!response.ok) {
        if (payload.errors) {
          setFieldErrors(translateErrors(payload.errors));
        } else {
          setServerError(
            payload.errorCode
              ? dict.errors[payload.errorCode] ?? dict.errors.unexpected
              : payload.error ?? dict.errors.unexpected
          );
        }
        return;
      }

      if (payload.redirectTo && typeof window !== "undefined") {
        window.location.assign(payload.redirectTo);
      }
    } catch {
      setServerError(dict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const validation = validatePhoneOtpRequestInput({ phone });
    if (!validation.success || !validation.data) {
      setFieldErrors(translateErrors(validation.errors));
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "phone",
          ...validation.data,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        phone?: string;
        error?: string;
        errorCode?: string;
        errors?: Record<string, string>;
      };

      if (!response.ok) {
        if (payload.errors) {
          setFieldErrors(translateErrors(payload.errors));
        } else {
          setServerError(
            payload.errorCode
              ? dict.errors[payload.errorCode] ?? dict.errors.unexpected
              : payload.error ?? dict.errors.unexpected
          );
        }
        return;
      }

      setOtpSentPhone(payload.phone ?? validation.data.phone);
      setSuccessMessage(dict.notices.otpSent);
    } catch {
      setServerError(dict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const validation = validatePhoneOtpVerifyInput({
      phone: otpSentPhone ?? phone,
      token: otpToken,
    });

    if (!validation.success || !validation.data) {
      setFieldErrors(translateErrors(validation.errors));
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...validation.data,
          next: nextPath,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        errorCode?: string;
        errors?: Record<string, string>;
        redirectTo?: string;
      };

      if (!response.ok) {
        if (payload.errors) {
          setFieldErrors(translateErrors(payload.errors));
        } else {
          setServerError(
            payload.errorCode
              ? dict.errors[payload.errorCode] ?? dict.errors.unexpected
              : payload.error ?? dict.errors.unexpected
          );
        }
        return;
      }

      if (payload.redirectTo && typeof window !== "undefined") {
        window.location.assign(payload.redirectTo);
      }
    } catch {
      setServerError(dict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = (nextMode: "email" | "phone") => {
    setMode(nextMode);
    setFieldErrors({});
    setServerError(null);
    setSuccessMessage(null);
  };

  return (
    <Card className="mx-auto w-full max-w-md shadow-sm">
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-2xl">{dict.pages.loginTitle}</CardTitle>
            <CardDescription>{dict.pages.loginSubtitle}</CardDescription>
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

        <div
          role="tablist"
          aria-label="Login method"
          className="grid grid-cols-2 rounded-lg border border-border bg-muted/60 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "email"}
            onClick={() => switchMode("email")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer",
              mode === "email"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Mail className="size-4" aria-hidden="true" />
            {dict.tabs.emailPassword}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "phone"}
            onClick={() => switchMode("phone")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer",
              mode === "phone"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Phone className="size-4" aria-hidden="true" />
            {dict.tabs.phoneOtp}
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {serverError ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        ) : null}

        {successMessage ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        ) : null}

        {mode === "email" ? (
          <form onSubmit={handleEmailLogin} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">{dict.fields.email}</Label>
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder={dict.fields.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "login-email-err" : undefined}
              />
              {fieldErrors.email ? (
                <p id="login-email-err" className="text-xs text-destructive" role="alert">
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="login-password">{dict.fields.password}</Label>
                <a
                  href="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {dict.actions.forgotPassword}
                </a>
              </div>
              <Input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "login-password-err" : undefined}
              />
              {fieldErrors.password ? (
                <p id="login-password-err" className="text-xs text-destructive" role="alert">
                  {fieldErrors.password}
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
                  {dict.actions.signingIn}
                </>
              ) : (
                dict.actions.signIn
              )}
            </Button>
          </form>
        ) : otpSentPhone ? (
          <form onSubmit={handleVerifyPhoneOtp} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-otp-code">{dict.fields.otpCode}</Label>
              <Input
                id="login-otp-code"
                name="token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder={dict.fields.otpPlaceholder}
                value={otpToken}
                onChange={(e) => setOtpToken(e.target.value)}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.token)}
                aria-describedby={fieldErrors.token ? "login-otp-err" : undefined}
              />
              {fieldErrors.token ? (
                <p id="login-otp-err" className="text-xs text-destructive" role="alert">
                  {fieldErrors.token}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="submit"
                size="lg"
                className="flex-1"
                disabled={!supabaseConfigured || isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {dict.actions.verifyingOtp}
                  </>
                ) : (
                  dict.actions.verifyOtp
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isLoading}
                onClick={() => {
                  setOtpSentPhone(null);
                  setOtpToken("");
                  setSuccessMessage(null);
                }}
              >
                {dict.actions.sendOtp}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSendPhoneOtp} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-phone">{dict.fields.phone}</Label>
              <Input
                id="login-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder={dict.fields.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "login-phone-err" : undefined}
              />
              {fieldErrors.phone ? (
                <p id="login-phone-err" className="text-xs text-destructive" role="alert">
                  {fieldErrors.phone}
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
                  {dict.actions.sendingOtp}
                </>
              ) : (
                dict.actions.sendOtp
              )}
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="justify-center border-t border-border/70 pt-5 text-sm text-muted-foreground">
        <span>
          {dict.pages.noAccountPrompt}{" "}
          <a href="/register" className="font-medium text-primary hover:underline">
            {dict.pages.registerLink}
          </a>
        </span>
      </CardFooter>
    </Card>
  );
}
