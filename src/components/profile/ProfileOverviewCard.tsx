import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import type { RoleSpecificProfile, SupportedLanguage, UserProfile } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { calculateProfileCompletion } from "@/lib/profile/completion";
import { validateAvatarFileMetadata } from "@/lib/profile/validation";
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

export interface ProfileOverviewCardProps {
  profile: UserProfile;
  roleProfile: RoleSpecificProfile;
  initialAvatarSignedUrl: string | null;
  language: SupportedLanguage;
  onProfileChange: (next: UserProfile) => void;
}

export default function ProfileOverviewCard({
  profile,
  roleProfile,
  initialAvatarSignedUrl,
  language,
  onProfileChange,
}: ProfileOverviewCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialAvatarSignedUrl
  );
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const authDict = getAuthDictionary(language);
  const profileDict = getProfileDictionary(language);
  const roleCopy = authDict.roles[profile.role];
  const completion = calculateProfileCompletion(profile, roleProfile);

  const createdDate = new Date(profile.created_at).toLocaleDateString(
    language === "kn" ? "kn-IN" : "en-IN",
    { year: "numeric", month: "short", day: "numeric" }
  );

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setNotice(null);

    const validation = validateAvatarFileMetadata({
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!validation.success) {
      const code = validation.errors.avatar ?? "invalidAvatarType";
      setError(profileDict.errors[code] ?? code);
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("avatar", file);

      const response = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        avatarPath?: string;
        signedUrl?: string | null;
        error?: string;
        errorCode?: string;
      };

      if (!response.ok) {
        setError(
          payload.errorCode
            ? profileDict.errors[payload.errorCode] ??
                authDict.errors[payload.errorCode] ??
                authDict.errors.unexpected
            : payload.error ?? authDict.errors.unexpected
        );
        return;
      }

      setAvatarUrl(payload.signedUrl ?? null);
      onProfileChange({
        ...profile,
        avatar_url: payload.avatarPath ?? profile.avatar_url,
      });
      setNotice(profileDict.notices.avatarUpdated);
    } catch {
      setError(authDict.errors.unexpected);
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setError(null);
    setNotice(null);
    setIsUploading(true);
    try {
      const response = await fetch("/api/profile/avatar", {
        method: "DELETE",
      });
      if (!response.ok) {
        setError(authDict.errors.unexpected);
        return;
      }
      setAvatarUrl(null);
      onProfileChange({ ...profile, avatar_url: null });
      setNotice(profileDict.notices.avatarRemoved);
    } catch {
      setError(authDict.errors.unexpected);
    } finally {
      setIsUploading(false);
    }
  };

  const locationSummary = [
    profile.village,
    profile.taluk,
    profile.district,
    profile.state,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Card className="shadow-sm">
      <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary text-secondary-foreground">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={profile.full_name}
                className="size-full object-cover"
              />
            ) : (
              <User className="size-8 text-muted-foreground" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-xl">{profile.full_name}</CardTitle>
              <Badge variant="default">{roleCopy.label}</Badge>
              <Badge
                variant={profile.role_verified ? "secondary" : "outline"}
                className="gap-1"
              >
                {profile.role_verified ? (
                  <ShieldCheck className="size-3.5 text-primary" />
                ) : (
                  <ShieldAlert className="size-3.5 text-muted-foreground" />
                )}
                {profile.role_verified
                  ? profileDict.common.verified
                  : profileDict.common.unverified}
              </Badge>
            </div>
            <CardDescription>{profileDict.common.photoHint}</CardDescription>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label={profileDict.common.uploadPhoto}
                onChange={handleFileSelected}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    {profileDict.common.uploadingPhoto}
                  </>
                ) : (
                  <>
                    <Camera className="size-3.5" />
                    {profileDict.common.uploadPhoto}
                  </>
                )}
              </Button>
              {profile.avatar_url ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isUploading}
                  onClick={() => void handleRemoveAvatar()}
                >
                  <Trash2 className="size-3.5" />
                  {profileDict.common.removePhoto}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {notice ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="size-3.5" />
              {profileDict.common.phone}
            </p>
            <p className="mt-1 font-medium">
              {profile.phone ?? profileDict.common.notProvided}
            </p>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail className="size-3.5" />
              {profileDict.common.email}
            </p>
            <p className="mt-1 truncate font-medium">
              {profile.email ?? profileDict.common.notProvided}
            </p>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" />
              {authDict.fields.district}
            </p>
            <p className="mt-1 font-medium">
              {locationSummary || profileDict.common.notProvided}
            </p>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="size-3.5" />
              {profileDict.common.memberSince}
            </p>
            <p className="mt-1 font-medium">{createdDate}</p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-4">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-foreground">
              {profileDict.common.completionTitle}
            </span>
            <span className="font-semibold text-primary">
              {completion.percentage}% ({completion.completedCount}/
              {completion.totalCount})
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={completion.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={profileDict.common.completionTitle}
            className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${completion.percentage}%` }}
            />
          </div>

          {completion.missingItems.length === 0 ? (
            <p className="text-xs text-primary">
              {profileDict.common.completionComplete}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {profileDict.common.completionMissingPrefix}{" "}
              </span>
              {completion.missingItems
                .map((key) => profileDict.completionItems[key])
                .join(" · ")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
