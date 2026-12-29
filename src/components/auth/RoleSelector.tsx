import { Sprout, Tractor, Users } from "lucide-react";
import type { SignupRole, SupportedLanguage } from "@/types";
import { getAuthDictionary, PUBLIC_SIGNUP_ROLE_ORDER } from "@/lib/i18n/auth";
import { cn } from "@/lib/utils";

export interface RoleSelectorProps {
  value: SignupRole;
  onChange: (role: SignupRole) => void;
  language: SupportedLanguage;
  disabled?: boolean;
  error?: string;
}

const ROLE_ICONS: Record<SignupRole, typeof Sprout> = {
  farmer: Sprout,
  labour: Users,
  vehicle_owner: Tractor,
};

export default function RoleSelector({
  value,
  onChange,
  language,
  disabled = false,
  error,
}: RoleSelectorProps) {
  const dict = getAuthDictionary(language);

  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-sm font-medium text-foreground">
        {dict.roleSectionTitle}
      </legend>
      <p className="text-xs text-muted-foreground">{dict.roleSectionHint}</p>

      <div
        role="radiogroup"
        aria-label={dict.roleSectionTitle}
        className="grid gap-3 sm:grid-cols-3"
      >
        {PUBLIC_SIGNUP_ROLE_ORDER.map((roleKey) => {
          const Icon = ROLE_ICONS[roleKey];
          const roleCopy = dict.roles[roleKey];
          const selected = value === roleKey;

          return (
            <button
              key={roleKey}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={roleCopy.label}
              aria-describedby={`role-desc-${roleKey}`}
              disabled={disabled}
              onClick={() => onChange(roleKey)}
              className={cn(
                "flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "border-primary bg-primary/8 ring-1 ring-primary"
                  : "border-border bg-card hover:border-primary/40 hover:bg-muted/40"
              )}
            >
              <span
                className={cn(
                  "inline-flex size-8 items-center justify-center rounded-lg",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground"
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                {roleCopy.label}
              </span>
              <span
                id={`role-desc-${roleKey}`}
                className="text-xs leading-relaxed text-muted-foreground"
              >
                {roleCopy.shortDesc}
              </span>
            </button>
          );
        })}
      </div>

      {error ? (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
