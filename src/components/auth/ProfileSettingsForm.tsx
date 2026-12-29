import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import type { SupportedLanguage, UserProfile } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { validateProfileUpdateInput } from "@/lib/auth/validation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import LocationPickerMap, {
  type LocationPickerValue,
} from "@/components/map/LocationPickerMap";

export interface ProfileSettingsFormProps {
  profile: UserProfile;
  initialLanguage?: SupportedLanguage;
  onLanguageChange?: (next: SupportedLanguage) => void;
  onProfileUpdated?: (updated: UserProfile) => void;
}

export default function ProfileSettingsForm({
  profile,
  initialLanguage = "en",
  onLanguageChange,
  onProfileUpdated,
}: ProfileSettingsFormProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [stateName, setStateName] = useState(profile.state ?? "");
  const [district, setDistrict] = useState(profile.district ?? "");
  const [taluk, setTaluk] = useState(profile.taluk ?? "");
  const [village, setVillage] = useState(profile.village ?? "");
  const [location, setLocation] = useState<LocationPickerValue>({
    latitude: profile.latitude ?? null,
    longitude: profile.longitude ?? null,
    locationLabel: profile.location_label ?? "",
    serviceRadiusKm: profile.service_radius_km ?? 15,
    shareExactLocation: profile.share_exact_location ?? false,
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setLanguage(initialLanguage);
  }, [initialLanguage]);

  const dict = getAuthDictionary(language);
  const profileDict = getProfileDictionary(language);
  const roleCopy = dict.roles[profile.role];

  const handleLanguageSwitch = (next: SupportedLanguage) => {
    setLanguage(next);
    onLanguageChange?.(next);
  };

  const mapErrorMessage = (code: string) =>
    dict.errors[code] ?? profileDict.errors[code] ?? code;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSaved(false);

    const validation = validateProfileUpdateInput({
      fullName,
      phone,
      preferredLanguage: language,
      state: stateName,
      district,
      taluk,
      village,
      latitude: location.latitude,
      longitude: location.longitude,
      locationLabel: location.locationLabel,
      shareExactLocation: location.shareExactLocation,
      serviceRadiusKm: location.serviceRadiusKm,
    });

    if (!validation.success || !validation.data) {
      const mapped: Record<string, string> = {};
      for (const [k, code] of Object.entries(validation.errors)) {
        mapped[k] = mapErrorMessage(code);
      }
      setFieldErrors(mapped);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        profile?: UserProfile;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!response.ok) {
        if (payload.errors) {
          const mapped: Record<string, string> = {};
          for (const [k, code] of Object.entries(payload.errors)) {
            mapped[k] = mapErrorMessage(code);
          }
          setFieldErrors(mapped);
        } else {
          setServerError(payload.error ?? dict.errors.unexpected);
        }
        return;
      }

      setSaved(true);
      if (payload.profile) {
        onProfileUpdated?.(payload.profile);
      } else {
        onProfileUpdated?.({
          ...profile,
          full_name: validation.data.fullName,
          phone: validation.data.phone ?? null,
          preferred_language: validation.data.preferredLanguage,
          state: validation.data.state ?? null,
          district: validation.data.district ?? null,
          taluk: validation.data.taluk ?? null,
          village: validation.data.village ?? null,
          latitude: validation.data.latitude,
          longitude: validation.data.longitude,
          location_label: validation.data.locationLabel ?? null,
          share_exact_location: validation.data.shareExactLocation,
          service_radius_km: validation.data.serviceRadiusKm,
        });
      }
    } catch {
      setServerError(dict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="mx-auto w-full shadow-sm">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-2xl">{dict.pages.profileTitle}</CardTitle>
            <CardDescription>{dict.pages.profileSubtitle}</CardDescription>
          </div>
          <Badge variant="secondary">{roleCopy.label}</Badge>
        </div>

        <Alert>
          <ShieldAlert className="size-4" />
          <AlertDescription>{dict.pages.roleLockedNote}</AlertDescription>
        </Alert>
      </CardHeader>

      <CardContent className="space-y-5">
        {serverError ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        ) : null}

        {saved ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{dict.notices.profileSaved}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="profile-fullname">{dict.fields.fullName}</Label>
              <Input
                id="profile-fullname"
                name="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.fullName)}
              />
              {fieldErrors.fullName ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.fullName}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-phone">{profileDict.common.phone}</Label>
              <Input
                id="profile-phone"
                name="phone"
                type="tel"
                placeholder={dict.fields.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.phone)}
              />
              {fieldErrors.phone ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.phone}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>{dict.fields.preferredLanguage}</Label>
              <div className="pt-0.5">
                <LanguageToggle
                  language={language}
                  onChange={handleLanguageSwitch}
                  persistCookie={false}
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-state">{profileDict.common.state}</Label>
              <Input
                id="profile-state"
                name="state"
                placeholder={profileDict.common.statePlaceholder}
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.state)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-district">{dict.fields.district}</Label>
              <Input
                id="profile-district"
                name="district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-taluk">{dict.fields.taluk}</Label>
              <Input
                id="profile-taluk"
                name="taluk"
                value={taluk}
                onChange={(e) => setTaluk(e.target.value)}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-village">{dict.fields.village}</Label>
              <Input
                id="profile-village"
                name="village"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>

          <LocationPickerMap
            value={location}
            onChange={setLocation}
            language={language}
            disabled={isLoading}
            error={fieldErrors.location ?? fieldErrors.serviceRadiusKm}
          />

          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {dict.actions.savingProfile}
              </>
            ) : (
              dict.actions.saveProfile
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
