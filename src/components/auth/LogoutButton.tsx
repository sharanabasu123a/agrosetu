import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { Button } from "@/components/ui/button";

export interface LogoutButtonProps {
  language?: SupportedLanguage;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm" | "lg";
}

export default function LogoutButton({
  language = "en",
  variant = "outline",
  size = "sm",
}: LogoutButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const dict = getAuthDictionary(language);

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });
      const payload = (await response.json()) as { redirectTo?: string };
      if (typeof window !== "undefined") {
        window.location.assign(payload.redirectTo ?? "/login");
      }
    } catch {
      if (typeof window !== "undefined") {
        window.location.assign("/login");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={isLoading}
      onClick={() => void handleLogout()}
    >
      {isLoading ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <LogOut className="size-3.5" />
      )}
      {dict.actions.signOut}
    </Button>
  );
}
