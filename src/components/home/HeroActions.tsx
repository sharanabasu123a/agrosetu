import { useState } from "react";
import { CalendarCheck, LogIn, MapPin, ShieldCheck, Sprout, UserPlus } from "lucide-react";
import type { SignupRole } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface HeroActionsProps {
  supabaseConfigured: boolean;
  isAuthenticated?: boolean;
  dashboardPath?: string;
}

const ROLE_ORDER: readonly SignupRole[] = ["farmer", "labour", "vehicle_owner"];

const ROLE_PREVIEWS: Record<
  SignupRole,
  { label: string; summary: string }
> = {
  farmer: {
    label: "Farmer",
    summary:
      "Farmer workflow preview: discover nearby tractors, harvesters, drones, and schedule field bookings.",
  },
  labour: {
    label: "Labour",
    summary:
      "Labour workflow preview: publish seasonal availability, harvest skills, and accept local field work.",
  },
  vehicle_owner: {
    label: "Vehicle Owner",
    summary:
      "Vehicle Owner workflow preview: manage machinery availability, service zones, and incoming bookings.",
  },
};

export default function HeroActions({
  supabaseConfigured,
  isAuthenticated = false,
  dashboardPath = "/dashboard",
}: HeroActionsProps) {
  const [roleIndex, setRoleIndex] = useState(0);
  const currentRole = ROLE_ORDER[roleIndex] ?? "farmer";
  const preview = ROLE_PREVIEWS[currentRole];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="gap-1.5">
          <Sprout className="size-3.5" />
          Agro Setu Workspace Ready
        </Badge>
        <Badge variant={supabaseConfigured ? "default" : "outline"} className="gap-1.5">
          <ShieldCheck className="size-3.5" />
          {supabaseConfigured ? "Supabase Client Ready" : "Configure .env for Supabase"}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {isAuthenticated ? (
          <Button asChild size="lg">
            <a href={dashboardPath}>
              <ShieldCheck className="size-4" />
              Open Workspace Dashboard
            </a>
          </Button>
        ) : (
          <>
            <Button asChild size="lg">
              <a href="/register">
                <UserPlus className="size-4" />
                Get Started
              </a>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href="/login">
                <LogIn className="size-4" />
                Sign In
              </a>
            </Button>
          </>
        )}

        <Button asChild variant="outline" size="lg">
          <a href="#map-preview">
            <MapPin className="size-4" />
            Explore Coverage Map
          </a>
        </Button>

        <Button
          type="button"
          variant={currentRole === "farmer" ? "secondary" : "outline"}
          size="lg"
          onClick={() => setRoleIndex((prev) => (prev + 1) % ROLE_ORDER.length)}
        >
          <CalendarCheck className="size-4" />
          Role View: {preview.label}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">{preview.summary}</p>
    </div>
  );
}
