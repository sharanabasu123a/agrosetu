import { KeyRound, ShieldAlert } from "lucide-react";
import type { SupportedLanguage, UserProfile } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import LanguageToggle from "@/components/auth/LanguageToggle";
import LogoutButton from "@/components/auth/LogoutButton";

export interface AccountSettingsCardProps {
  profile: UserProfile;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
}

export default function AccountSettingsCard({
  profile,
  language,
  onLanguageChange,
}: AccountSettingsCardProps) {
  const authDict = getAuthDictionary(language);
  const dict = getProfileDictionary(language);
  const roleCopy = authDict.roles[profile.role];

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle>{dict.account.title}</CardTitle>
        <CardDescription>{dict.account.subtitle}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <Alert>
          <ShieldAlert className="size-4" />
          <AlertTitle className="flex items-center gap-2">
            {dict.account.rolePolicyTitle}
            <Badge variant="secondary">{roleCopy.label}</Badge>
          </AlertTitle>
          <AlertDescription>{authDict.pages.roleLockedNote}</AlertDescription>
        </Alert>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium">{authDict.fields.preferredLanguage}</p>
            <p className="text-xs text-muted-foreground">
              {authDict.languageLabel}
            </p>
          </div>
          <LanguageToggle language={language} onChange={onLanguageChange} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium">{dict.account.changePassword}</p>
            <p className="text-xs text-muted-foreground">
              {dict.account.changePasswordDesc}
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <a href="/forgot-password">
              <KeyRound className="size-3.5" />
              {dict.account.goToResetPassword}
            </a>
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium">{authDict.actions.signOut}</p>
            <p className="text-xs text-muted-foreground">
              {dict.account.signOutDesc}
            </p>
          </div>
          <LogoutButton language={language} variant="outline" size="sm" />
        </div>
      </CardContent>
    </Card>
  );
}
