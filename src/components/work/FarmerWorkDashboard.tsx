import { useState } from "react";
import {
  AlertCircle,
  Calendar,
  IndianRupee,
  MapPin,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import type { SupportedLanguage, WorkPostRow, WorkPostStatus } from "@/types";
import { WORK_POST_STATUSES } from "@/lib/work/validation";
import { getWorkDictionary } from "@/lib/i18n/work";
import { getProfileDictionary } from "@/lib/i18n/profile";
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
import LanguageToggle from "@/components/auth/LanguageToggle";

export interface FarmerWorkDashboardProps {
  initialPosts: WorkPostRow[];
  initialLanguage?: SupportedLanguage;
}

export default function FarmerWorkDashboard({
  initialPosts,
  initialLanguage = "en",
}: FarmerWorkDashboardProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [posts, setPosts] = useState<WorkPostRow[]>(initialPosts);
  const [statusFilter, setStatusFilter] = useState<WorkPostStatus | "all">(
    "all"
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dict = getWorkDictionary(language);
  const profileDict = getProfileDictionary(language);

  const filteredPosts =
    statusFilter === "all"
      ? posts
      : posts.filter((post) => post.status === statusFilter);

  const updatePostStatus = async (
    postId: string,
    nextStatus: WorkPostStatus
  ) => {
    setError(null);
    setBusyId(postId);
    try {
      const res = await fetch(`/api/work-posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOnly: true, status: nextStatus }),
      });
      const json = (await res.json()) as {
        post?: WorkPostRow;
        error?: string;
      };
      if (!res.ok || !json.post) {
        setError(json.error ?? "Unable to update work post status.");
        return;
      }
      setPosts((prev) =>
        prev.map((item) => (item.id === postId ? (json.post as WorkPostRow) : item))
      );
    } catch {
      setError("Failed to update work post.");
    } finally {
      setBusyId(null);
    }
  };

  const deleteDraft = async (postId: string) => {
    setError(null);
    setBusyId(postId);
    try {
      const res = await fetch(`/api/work-posts/${postId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to delete draft.");
        return;
      }
      setPosts((prev) => prev.filter((item) => item.id !== postId));
    } catch {
      setError("Failed to delete draft.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {dict.farmerDashboard.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.farmerDashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button asChild>
            <a href="/farmer/work/new">
              <Plus className="size-4" />
              {dict.farmerDashboard.createButton}
            </a>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={
            statusFilter === "all"
              ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground cursor-pointer"
              : "rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent cursor-pointer"
          }
        >
          {dict.farmerDashboard.filterAll} ({posts.length})
        </button>
        {WORK_POST_STATUSES.map((st) => {
          const count = posts.filter((p) => p.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={
                statusFilter === st
                  ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground cursor-pointer"
                  : "rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent cursor-pointer"
              }
            >
              {dict.statuses[st]} ({count})
            </button>
          );
        })}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {filteredPosts.length === 0 ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{dict.farmerDashboard.emptyTitle}</CardTitle>
            <CardDescription>{dict.farmerDashboard.emptyBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <a href="/farmer/work/new">
                <Plus className="size-4" />
                {dict.farmerDashboard.createButton}
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredPosts.map((post) => {
            const area = [post.village, post.taluk, post.district]
              .filter(Boolean)
              .join(", ");
            const busy = busyId === post.id;

            return (
              <Card key={post.id} className="shadow-xs">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">{post.title}</CardTitle>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="size-3.5 text-primary" />
                        {area || `${post.latitude.toFixed(2)}, ${post.longitude.toFixed(2)}`}
                      </p>
                    </div>
                    <Badge
                      variant={
                        post.status === "published"
                          ? "default"
                          : post.status === "cancelled" || post.status === "expired"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {dict.statuses[post.status]}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-sm">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="outline">
                      {profileDict.labour.categoryLabels[post.work_category] ??
                        post.work_category}
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <Users className="size-3" />
                      {post.accepted_workers_count}/{post.required_workers}{" "}
                      {dict.farmerDashboard.workersFilled}
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <Calendar className="size-3" />
                      {post.start_date}
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <IndianRupee className="size-3" />
                      {post.wage_amount} ({dict.wageTypes[post.wage_type]})
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button asChild size="sm">
                      <a href={`/farmer/work/${post.id}/applications`}>
                        {dict.farmerDashboard.manageApplications}
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <a href={`/farmer/work/${post.id}/edit`}>
                        {dict.farmerDashboard.editPost}
                      </a>
                    </Button>

                    {post.status === "draft" || post.status === "paused" ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => void updatePostStatus(post.id, "published")}
                      >
                        {dict.farmerDashboard.publishPost}
                      </Button>
                    ) : null}

                    {post.status === "published" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void updatePostStatus(post.id, "paused")}
                      >
                        {dict.farmerDashboard.pausePost}
                      </Button>
                    ) : null}

                    {post.status === "published" || post.status === "filled" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void updatePostStatus(post.id, "in_progress")
                        }
                      >
                        {dict.farmerDashboard.markInProgress}
                      </Button>
                    ) : null}

                    {post.status === "in_progress" ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => void updatePostStatus(post.id, "completed")}
                      >
                        {dict.farmerDashboard.markCompleted}
                      </Button>
                    ) : null}

                    {post.status !== "completed" &&
                    post.status !== "cancelled" &&
                    post.status !== "expired" &&
                    post.status !== "draft" ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void updatePostStatus(post.id, "cancelled")}
                      >
                        {dict.farmerDashboard.closePost}
                      </Button>
                    ) : null}

                    {post.status === "draft" && post.accepted_workers_count === 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void deleteDraft(post.id)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                        {dict.farmerDashboard.deleteDraft}
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
