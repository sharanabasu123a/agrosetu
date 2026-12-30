import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type { Database, SupportedLanguage, UserProfile } from "@/types";
import { getAdminDictionary } from "@/lib/i18n/admin";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type VerificationRow =
  Database["public"]["Tables"]["verification_requests"]["Row"];

export interface UserVerificationCardProps {
  profile: UserProfile;
  language: SupportedLanguage;
}

export default function UserVerificationCard({
  profile,
  language,
}: UserVerificationCardProps) {
  const [latestRequest, setLatestRequest] = useState<VerificationRow | null>(null);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getAdminDictionary(language);

  useEffect(() => {
    let active = true;
    const loadLatest = async () => {
      try {
        const res = await fetch("/api/profile/verification");
        if (!res.ok) return;
        const payload = (await res.json()) as {
          ok?: boolean;
          request?: VerificationRow | null;
        };
        if (active && payload.request) {
          setLatestRequest(payload.request);
        }
      } catch {
        // Offline or Supabase unconfigured; ignore quietly
      }
    };
    void loadLatest();
    return () => {
      active = false;
    };
  }, []);

  if (profile.role === "admin") return null;

  const handleFilesChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []).slice(0, 4);
    setFiles(picked);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("submissionNotes", notes.trim());
      for (const file of files) {
        formData.append("documents", file);
      }

      const res = await fetch("/api/profile/verification", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        request?: VerificationRow;
        error?: string;
      };
      if (!res.ok || !payload.request) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setLatestRequest(payload.request);
        setNotice(dict.verifications.userSubmitSuccess);
        setFiles([]);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck className="size-5 text-primary" />
          <span>{dict.verifications.userSubmitTitle}</span>
        </CardTitle>
        <CardDescription>{dict.verifications.userSubmitSubtitle}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {latestRequest ? (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {dict.verifications.userLatestStatus}
              </span>
              <Badge
                variant={
                  latestRequest.status === "approved"
                    ? "default"
                    : latestRequest.status === "rejected"
                    ? "destructive"
                    : "secondary"
                }
              >
                {dict.verifications.statuses[latestRequest.status]}
              </Badge>
            </div>
            {latestRequest.decision_reason ? (
              <p className="text-xs text-foreground">
                {latestRequest.decision_reason}
              </p>
            ) : null}
          </div>
        ) : null}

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

        {!profile.role_verified ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="verif-notes">
                {dict.verifications.userSubmitNotesLabel}
              </Label>
              <Textarea
                id="verif-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={dict.verifications.userSubmitNotesPlaceholder}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verif-docs">
                {dict.verifications.userSubmitUploadLabel}
              </Label>
              <input
                id="verif-docs"
                type="file"
                multiple
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleFilesChange}
                className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium"
              />
            </div>

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{dict.verifications.userSubmitting}</span>
                </>
              ) : (
                <>
                  <Upload className="size-4" />
                  <span>{dict.verifications.userSubmitButton}</span>
                </>
              )}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
