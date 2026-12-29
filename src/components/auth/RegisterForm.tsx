import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Mail, Phone } from "lucide-react";
import type { SignupRole, SupportedLanguage } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import {
  validateEmailRegisterInput,
  validatePhoneOtpVerifyInput,
  validatePhoneRegisterInput,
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
import RoleSelector from "@/components/auth/RoleSelector";
import { cn } from "@/lib/utils";

export interface RegisterFormProps {
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
}

export default function RegisterForm({
  initialLanguage = "en",
  supabaseConfigured,
}: RegisterFormProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [role, setRole] = useState<SignupRole>("farmer");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [otpSentPhone, setOtpSentPhone] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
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

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const validation = validateEmailRegisterInput({
      fullName,
      email,
      phone,
      district,
      password,
      confirmPassword,
      role,
      preferredLanguage: language,
    });

    if (!validation.success || !validation.data) {
      setFieldErrors(translateErrors(validation.errors));
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "email",
          ...validation.data,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        errorCode?: string;
        errors?: Record<string, string>;
        requiresEmailConfirmation?: boolean;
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

      if (payload.requiresEmailConfirmation) {
        setSuccessMessage(dict.notices.registerConfirmEmail);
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

  const handlePhoneOtpSend = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const validation = validatePhoneRegisterInput({
      fullName,
      phone,
      district,
      role,
      preferredLanguage: language,
    });

    if (!validation.success || !validation.data) {
      setFieldErrors(translateErrors(validation.errors));
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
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

  const handlePhoneOtpVerify = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const targetPhone = otpSentPhone ?? phone;
    const validation = validatePhoneOtpVerifyInput({
      phone: targetPhone,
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
        body: JSON.stringify(validation.data),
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
    <Card className="mx-auto w-full max-w-2xl shadow-sm">
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-2xl">{dict.pages.registerTitle}</CardTitle>
            <CardDescription>{dict.pages.registerSubtitle}</CardDescription>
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
          aria-label="Registration method"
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

      <CardContent className="space-y-6">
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

        <RoleSelector
          value={role}
          onChange={setRole}
          language={language}
          disabled={!supabaseConfigured || isLoading || Boolean(otpSentPhone)}
          error={fieldErrors.role}
        />

        {mode === "email" ? (
          <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-fullname">{dict.fields.fullName}</Label>
                <Input
                  id="reg-fullname"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder={dict.fields.fullNamePlaceholder}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  aria-describedby={fieldErrors.fullName ? "reg-fullname-err" : undefined}
                />
                {fieldErrors.fullName ? (
                  <p id="reg-fullname-err" className="text-xs text-destructive" role="alert">
                    {fieldErrors.fullName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-district">{dict.fields.district}</Label>
                <Input
                  id="reg-district"
                  name="district"
                  type="text"
                  placeholder={dict.fields.districtPlaceholder}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                  aria-invalid={Boolean(fieldErrors.district)}
                  aria-describedby={fieldErrors.district ? "reg-district-err" : undefined}
                />
                {fieldErrors.district ? (
                  <p id="reg-district-err" className="text-xs text-destructive" role="alert">
                    {fieldErrors.district}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-email">{dict.fields.email}</Label>
                <Input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder={dict.fields.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "reg-email-err" : undefined}
                />
                {fieldErrors.email ? (
                  <p id="reg-email-err" className="text-xs text-destructive" role="alert">
                    {fieldErrors.email}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-phone">{dict.fields.phoneOptional}</Label>
                <Input
                  id="reg-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder={dict.fields.phonePlaceholder}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "reg-phone-err" : undefined}
                />
                {fieldErrors.phone ? (
                  <p id="reg-phone-err" className="text-xs text-destructive" role="alert">
                    {fieldErrors.phone}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-password">{dict.fields.password}</Label>
                <Input
                  id="reg-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder={dict.fields.passwordPlaceholder}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "reg-password-err" : undefined}
                />
                {fieldErrors.password ? (
                  <p id="reg-password-err" className="text-xs text-destructive" role="alert">
                    {fieldErrors.password}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-confirm-password">{dict.fields.confirmPassword}</Label>
                <Input
                  id="reg-confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder={dict.fields.passwordPlaceholder}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword ? "reg-confirm-password-err" : undefined
                  }
                />
                {fieldErrors.confirmPassword ? (
                  <p
                    id="reg-confirm-password-err"
                    className="text-xs text-destructive"
                    role="alert"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                ) : null}
              </div>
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
                  {dict.actions.creatingAccount}
                </>
              ) : (
                dict.actions.createAccount
              )}
            </Button>
          </form>
        ) : otpSentPhone ? (
          <form onSubmit={handlePhoneOtpVerify} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reg-otp-code">{dict.fields.otpCode}</Label>
              <Input
                id="reg-otp-code"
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
                aria-describedby={fieldErrors.token ? "reg-otp-err" : undefined}
              />
              {fieldErrors.token ? (
                <p id="reg-otp-err" className="text-xs text-destructive" role="alert">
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
          <form onSubmit={handlePhoneOtpSend} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-phone-fullname">{dict.fields.fullName}</Label>
                <Input
                  id="reg-phone-fullname"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder={dict.fields.fullNamePlaceholder}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  aria-describedby={
                    fieldErrors.fullName ? "reg-phone-fullname-err" : undefined
                  }
                />
                {fieldErrors.fullName ? (
                  <p
                    id="reg-phone-fullname-err"
                    className="text-xs text-destructive"
                    role="alert"
                  >
                    {fieldErrors.fullName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-phone-district">{dict.fields.district}</Label>
                <Input
                  id="reg-phone-district"
                  name="district"
                  type="text"
                  placeholder={dict.fields.districtPlaceholder}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  disabled={!supabaseConfigured || isLoading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-phone-number">{dict.fields.phone}</Label>
              <Input
                id="reg-phone-number"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder={dict.fields.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "reg-phone-number-err" : undefined}
              />
              {fieldErrors.phone ? (
                <p id="reg-phone-number-err" className="text-xs text-destructive" role="alert">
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
          {dict.pages.haveAccountPrompt}{" "}
          <a href="/login" className="font-medium text-primary hover:underline">
            {dict.pages.loginLink}
          </a>
        </span>
      </CardFooter>
    </Card>
  );
}
