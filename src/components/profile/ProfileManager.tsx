import { useState } from "react";
import { Briefcase, MapPin, Settings, UserCheck } from "lucide-react";
import type {
  FarmerProfile,
  LabourProfile,
  RoleSpecificProfile,
  SupportedLanguage,
  UserProfile,
  VehicleOwnerProfile,
} from "@/types";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getRoleHomePath } from "@/lib/auth/roles";
import { getAuthDictionary } from "@/lib/i18n/auth";
import ProfileOverviewCard from "@/components/profile/ProfileOverviewCard";
import ProfileSettingsForm from "@/components/auth/ProfileSettingsForm";
import FarmerProfileForm from "@/components/profile/FarmerProfileForm";
import LabourProfileForm from "@/components/profile/LabourProfileForm";
import VehicleOwnerProfileForm from "@/components/profile/VehicleOwnerProfileForm";
import AccountSettingsCard from "@/components/profile/AccountSettingsCard";
import UserVerificationCard from "@/components/profile/UserVerificationCard";
import LanguageToggle from "@/components/auth/LanguageToggle";
import { cn } from "@/lib/utils";

export type ProfileTabKey =
  | "common"
  | "role"
  | "account";

export interface ProfileManagerProps {
  initialProfile: UserProfile;
  initialRoleProfile: RoleSpecificProfile;
  initialAvatarSignedUrl: string | null;
  initialLanguage?: SupportedLanguage;
}

export default function ProfileManager({
  initialProfile,
  initialRoleProfile,
  initialAvatarSignedUrl,
  initialLanguage = "en",
}: ProfileManagerProps) {
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [roleProfile, setRoleProfile] =
    useState<RoleSpecificProfile>(initialRoleProfile);
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [activeTab, setActiveTab] = useState<ProfileTabKey>("common");

  const authDict = getAuthDictionary(language);
  const profileDict = getProfileDictionary(language);
  const dashboardUrl = getRoleHomePath(profile.role);

  const tabs: { key: ProfileTabKey; label: string; icon: typeof MapPin }[] = [
    {
      key: "common",
      label: profileDict.sections.commonAndLocation,
      icon: MapPin,
    },
    ...(profile.role !== "admin"
      ? [
          {
            key: "role" as const,
            label: profileDict.sections.roleDetails,
            icon: Briefcase,
          },
        ]
      : []),
    {
      key: "account",
      label: profileDict.sections.accountSettings,
      icon: Settings,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <UserCheck className="size-4 text-primary" />
          <a href={dashboardUrl} className="font-medium text-primary hover:underline">
            {authDict.actions.goToDashboard}
          </a>
        </div>
        <LanguageToggle language={language} onChange={setLanguage} />
      </div>

      <ProfileOverviewCard
        profile={profile}
        roleProfile={roleProfile}
        initialAvatarSignedUrl={initialAvatarSignedUrl}
        language={language}
        onProfileChange={setProfile}
      />

      <div
        role="tablist"
        aria-label="Profile sections"
        className="flex flex-wrap gap-2 rounded-xl border border-border bg-muted/40 p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer sm:flex-none",
                selected
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "common" ? (
        <ProfileSettingsForm
          profile={profile}
          initialLanguage={language}
          onLanguageChange={setLanguage}
          onProfileUpdated={setProfile}
        />
      ) : null}

      {activeTab === "role" && profile.role === "farmer" ? (
        <FarmerProfileForm
          initialData={roleProfile as FarmerProfile | null}
          language={language}
          onSaved={setRoleProfile}
        />
      ) : null}

      {activeTab === "role" && profile.role === "labour" ? (
        <LabourProfileForm
          initialData={roleProfile as LabourProfile | null}
          roleVerified={profile.role_verified}
          language={language}
          onSaved={setRoleProfile}
        />
      ) : null}

      {activeTab === "role" && profile.role === "vehicle_owner" ? (
        <VehicleOwnerProfileForm
          initialData={roleProfile as VehicleOwnerProfile | null}
          language={language}
          onSaved={setRoleProfile}
        />
      ) : null}

      {activeTab === "account" ? (
        <div className="space-y-6">
          <UserVerificationCard profile={profile} language={language} />
          <AccountSettingsCard
            profile={profile}
            language={language}
            onLanguageChange={setLanguage}
          />
        </div>
      ) : null}
    </div>
  );
}
