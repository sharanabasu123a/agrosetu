import { Languages } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { cn } from "@/lib/utils";

export interface LanguageToggleProps {
  language: SupportedLanguage;
  onChange?: (nextLang: SupportedLanguage) => void;
  persistCookie?: boolean;
  reloadOnChange?: boolean;
  className?: string;
}

export default function LanguageToggle({
  language,
  onChange,
  persistCookie = true,
  reloadOnChange = false,
  className,
}: LanguageToggleProps) {
  const selectLanguage = async (nextLang: SupportedLanguage) => {
    if (nextLang === language) return;

    onChange?.(nextLang);

    if (persistCookie) {
      try {
        await fetch("/api/i18n/language", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang: nextLang }),
        });
      } catch {
        // Non-blocking cookie sync
      }
    }

    if (reloadOnChange && typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <div
      role="group"
      aria-label="Language selector"
      className={cn(
        "inline-flex items-center rounded-lg border border-border bg-muted/60 p-0.5 text-xs",
        className
      )}
    >
      <span className="hidden items-center px-2 text-muted-foreground sm:inline-flex">
        <Languages className="size-3.5" aria-hidden="true" />
      </span>
      <button
        type="button"
        aria-pressed={language === "en"}
        onClick={() => void selectLanguage("en")}
        className={cn(
          "rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer",
          language === "en"
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        English
      </button>
      <button
        type="button"
        aria-pressed={language === "kn"}
        onClick={() => void selectLanguage("kn")}
        className={cn(
          "rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer",
          language === "kn"
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        ಕನ್ನಡ
      </button>
    </div>
  );
}
