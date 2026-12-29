import type { SignupRole, SupportedLanguage, UserRole } from "@/types";

export interface RoleCopy {
  label: string;
  shortDesc: string;
  dashboardTitle: string;
  dashboardSubtitle: string;
}

export interface AuthDictionary {
  brandName: string;
  languageLabel: string;
  languages: Record<SupportedLanguage, string>;
  nav: {
    home: string;
    signIn: string;
    register: string;
    dashboard: string;
    profile: string;
    signOut: string;
  };
  roles: Record<UserRole, RoleCopy>;
  roleSectionTitle: string;
  roleSectionHint: string;
  tabs: {
    emailPassword: string;
    phoneOtp: string;
  };
  fields: {
    fullName: string;
    fullNamePlaceholder: string;
    email: string;
    emailPlaceholder: string;
    phone: string;
    phoneOptional: string;
    phonePlaceholder: string;
    district: string;
    districtPlaceholder: string;
    taluk: string;
    village: string;
    preferredLanguage: string;
    password: string;
    passwordPlaceholder: string;
    confirmPassword: string;
    otpCode: string;
    otpPlaceholder: string;
  };
  actions: {
    signIn: string;
    signingIn: string;
    createAccount: string;
    creatingAccount: string;
    sendOtp: string;
    sendingOtp: string;
    verifyOtp: string;
    verifyingOtp: string;
    forgotPassword: string;
    sendResetLink: string;
    sendingResetLink: string;
    updatePassword: string;
    updatingPassword: string;
    saveProfile: string;
    savingProfile: string;
    signOut: string;
    backHome: string;
    goToDashboard: string;
  };
  pages: {
    loginTitle: string;
    loginSubtitle: string;
    noAccountPrompt: string;
    registerLink: string;
    registerTitle: string;
    registerSubtitle: string;
    haveAccountPrompt: string;
    loginLink: string;
    forgotTitle: string;
    forgotSubtitle: string;
    resetTitle: string;
    resetSubtitle: string;
    profileTitle: string;
    profileSubtitle: string;
    roleLockedNote: string;
    unauthorizedTitle: string;
    unauthorizedDesc: string;
  };
  notices: {
    supabaseMissingTitle: string;
    supabaseMissingBody: string;
    registerConfirmEmail: string;
    otpSent: string;
    resetLinkSent: string;
    passwordUpdated: string;
    profileSaved: string;
    signedOut: string;
  };
  errors: Record<string, string>;
}

const en: AuthDictionary = {
  brandName: "Agro Setu",
  languageLabel: "Language",
  languages: {
    en: "English",
    kn: "ಕನ್ನಡ",
  },
  nav: {
    home: "Home",
    signIn: "Sign In",
    register: "Register",
    dashboard: "Dashboard",
    profile: "Profile",
    signOut: "Sign Out",
  },
  roles: {
    farmer: {
      label: "Farmer",
      shortDesc: "Book tractors, sprayers, harvesters, and skilled farm workers.",
      dashboardTitle: "Farmer Workspace",
      dashboardSubtitle: "Manage field schedules, machinery discovery, and service bookings.",
    },
    labour: {
      label: "Labour",
      shortDesc: "Offer seasonal farm labour, harvesting, and crop-care services.",
      dashboardTitle: "Farm Labour Workspace",
      dashboardSubtitle: "Manage work availability, district coverage, and incoming job requests.",
    },
    vehicle_owner: {
      label: "Vehicle Owner",
      shortDesc: "List tractors, tillers, drones, and transport vehicles for hire.",
      dashboardTitle: "Vehicle Owner Workspace",
      dashboardSubtitle: "Manage fleet readiness, service zones, and equipment hire requests.",
    },
    admin: {
      label: "Administrator",
      shortDesc: "Platform governance and account verification.",
      dashboardTitle: "Admin Workspace",
      dashboardSubtitle: "Review verified accounts and operational health.",
    },
  },
  roleSectionTitle: "Select Your Account Role",
  roleSectionHint: "Role is verified and locked by database security policies after registration.",
  tabs: {
    emailPassword: "Email & Password",
    phoneOtp: "Phone OTP",
  },
  fields: {
    fullName: "Full Name",
    fullNamePlaceholder: "e.g. Basavaraj Patil",
    email: "Email Address",
    emailPlaceholder: "farmer@example.com",
    phone: "Mobile Number",
    phoneOptional: "Mobile Number (Optional)",
    phonePlaceholder: "+91 9876543210",
    district: "District",
    districtPlaceholder: "e.g. Mandya, Belagavi, Mysuru",
    taluk: "Taluk",
    village: "Village / Hobli",
    preferredLanguage: "Preferred Language",
    password: "Password",
    passwordPlaceholder: "At least 8 chars with letters & numbers",
    confirmPassword: "Confirm Password",
    otpCode: "6-Digit Verification OTP",
    otpPlaceholder: "123456",
  },
  actions: {
    signIn: "Sign In",
    signingIn: "Signing in...",
    createAccount: "Create Account",
    creatingAccount: "Creating account...",
    sendOtp: "Send OTP",
    sendingOtp: "Sending OTP...",
    verifyOtp: "Verify & Sign In",
    verifyingOtp: "Verifying...",
    forgotPassword: "Forgot password?",
    sendResetLink: "Send Reset Link",
    sendingResetLink: "Sending reset link...",
    updatePassword: "Update Password",
    updatingPassword: "Updating password...",
    saveProfile: "Save Profile",
    savingProfile: "Saving...",
    signOut: "Sign Out",
    backHome: "Back to Home",
    goToDashboard: "Go to My Dashboard",
  },
  pages: {
    loginTitle: "Sign in to Agro Setu",
    loginSubtitle: "Access your Farmer, Labour, or Vehicle Owner workspace securely.",
    noAccountPrompt: "New to Agro Setu?",
    registerLink: "Create an account",
    registerTitle: "Create your Agro Setu account",
    registerSubtitle: "Choose your role and register with email or mobile OTP.",
    haveAccountPrompt: "Already registered?",
    loginLink: "Sign in",
    forgotTitle: "Reset your password",
    forgotSubtitle: "Enter your registered email address to receive a password recovery link.",
    resetTitle: "Choose a new password",
    resetSubtitle: "Set a strong password for your Agro Setu account.",
    profileTitle: "Account Profile & Preferences",
    profileSubtitle: "Update your contact details, district, and preferred language.",
    roleLockedNote:
      "Your account role is enforced by PostgreSQL Row Level Security and cannot be self-changed.",
    unauthorizedTitle: "Access Restricted",
    unauthorizedDesc:
      "Your account role does not have permission to open this workspace.",
  },
  notices: {
    supabaseMissingTitle: "Supabase Credentials Required",
    supabaseMissingBody:
      "Authentication requires PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY in your .env file. Fake or mock logins are disabled.",
    registerConfirmEmail:
      "Registration submitted. Please check your email inbox to confirm your account before signing in.",
    otpSent: "A 6-digit verification code has been sent to your mobile number.",
    resetLinkSent:
      "If an account exists for that email, a password reset link has been sent.",
    passwordUpdated: "Your password has been updated successfully.",
    profileSaved: "Your profile changes have been saved.",
    signedOut: "You have been signed out.",
  },
  errors: {
    invalidFullName: "Enter a valid full name (2 to 120 characters).",
    invalidEmail: "Enter a valid email address.",
    invalidPhone: "Enter a valid 10-digit Indian mobile number or E.164 format (+91...).",
    invalidDistrict: "District must be 80 characters or fewer.",
    invalidTaluk: "Taluk must be 80 characters or fewer.",
    invalidVillage: "Village must be 120 characters or fewer.",
    invalidRole: "Choose Farmer, Labour, or Vehicle Owner.",
    passwordTooShort: "Password must be at least 8 characters.",
    passwordTooLong: "Password must be 72 characters or fewer.",
    passwordWeak: "Password must include at least one letter and one number.",
    passwordRequired: "Enter your password.",
    passwordMismatch: "Passwords do not match.",
    invalidOtp: "Enter the 6-digit numeric OTP.",
    supabaseNotConfigured:
      "Supabase environment variables are missing. Configure .env before authenticating.",
    unexpected: "Authentication request failed. Please try again.",
  },
};

const kn: AuthDictionary = {
  brandName: "ಅಗ್ರೋ ಸೇತು",
  languageLabel: "ಭಾಷೆ",
  languages: {
    en: "English",
    kn: "ಕನ್ನಡ",
  },
  nav: {
    home: "ಮುಖಪುಟ",
    signIn: "ಲಾಗಿನ್",
    register: "ನೋಂದಣಿ",
    dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    profile: "ಪ್ರೊಫೈಲ್",
    signOut: "ಲಾಗ್ ಔಟ್",
  },
  roles: {
    farmer: {
      label: "ರೈತ",
      shortDesc: "ಟ್ರ್ಯಾಕ್ಟರ್, ಸ್ಪ್ರೇಯರ್, ಹಾರ್ವೆಸ್ಟರ್ ಮತ್ತು ಕೃಷಿ ಕಾರ್ಮಿಕರನ್ನು ಬುಕ್ ಮಾಡಿ.",
      dashboardTitle: "ರೈತ ಕಾರ್ಯಕ್ಷೇತ್ರ",
      dashboardSubtitle: "ಜಮೀನು ವೇಳಾಪಟ್ಟಿ, ಯಂತ್ರೋಪಕರಣ ಹುಡುಕಾಟ ಮತ್ತು ಬುಕಿಂಗ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸಿ.",
    },
    labour: {
      label: "ಕಾರ್ಮಿಕ",
      shortDesc: "ಕೃಷಿ ಕೆಲಸ, ಕೊಯ್ಲು ಮತ್ತು ಬೆಳೆ ನಿರ್ವಹಣೆ ಸೇವೆಗಳನ್ನು ಒದಗಿಸಿ.",
      dashboardTitle: "ಕೃಷಿ ಕಾರ್ಮಿಕ ಕಾರ್ಯಕ್ಷೇತ್ರ",
      dashboardSubtitle: "ಕೆಲಸದ ಲಭ್ಯತೆ, ಜಿಲ್ಲಾ ವ್ಯಾಪ್ತಿ ಮತ್ತು ಕೆಲಸದ ವಿನಂತಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ.",
    },
    vehicle_owner: {
      label: "ವಾಹನ ಮಾಲೀಕ",
      shortDesc: "ಟ್ರ್ಯಾಕ್ಟರ್, ಟಿಲ್ಲರ್, ಡ್ರೋನ್ ಮತ್ತು ಸಾಗಣೆ ವಾಹನಗಳನ್ನು ಬಾಡಿಗೆಗೆ ನೀಡಿ.",
      dashboardTitle: "ವಾಹನ ಮಾಲೀಕ ಕಾರ್ಯಕ್ಷೇತ್ರ",
      dashboardSubtitle: "ವಾಹನ ಸಿದ್ಧತೆ, ಸೇವಾ ವಲಯಗಳು ಮತ್ತು ಬಾಡಿಗೆ ವಿನಂತಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ.",
    },
    admin: {
      label: "ನಿರ್ವಾಹಕ",
      shortDesc: "ವೇದಿಕೆ ನಿರ್ವಹಣೆ ಮತ್ತು ಖಾತೆ ಪರಿಶೀಲನೆ.",
      dashboardTitle: "ನಿರ್ವಾಹಕ ಕಾರ್ಯಕ್ಷೇತ್ರ",
      dashboardSubtitle: "ಪರಿಶೀಲಿತ ಖಾತೆಗಳು ಮತ್ತು ಸೇವಾ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
    },
  },
  roleSectionTitle: "ನಿಮ್ಮ ಖಾತೆಯ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ",
  roleSectionHint: "ನೋಂದಣಿಯ ನಂತರ ಪಾತ್ರವನ್ನು ಡೇಟಾಬೇಸ್ ಭದ್ರತಾ ನೀತಿಗಳಿಂದ ರಕ್ಷಿಸಲಾಗುತ್ತದೆ.",
  tabs: {
    emailPassword: "ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್",
    phoneOtp: "ಫೋನ್ OTP",
  },
  fields: {
    fullName: "ಪೂರ್ಣ ಹೆಸರು",
    fullNamePlaceholder: "ಉದಾ. ಬಸವರಾಜ್ ಪಾಟೀಲ್",
    email: "ಇಮೇಲ್ ವಿಳಾಸ",
    emailPlaceholder: "farmer@example.com",
    phone: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
    phoneOptional: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (ಐಚ್ಛಿಕ)",
    phonePlaceholder: "+91 9876543210",
    district: "ಜಿಲ್ಲೆ",
    districtPlaceholder: "ಉದಾ. ಮಂಡ್ಯ, ಬೆಳಗಾವಿ, ಮೈಸೂರು",
    taluk: "ತಾಲೂಕು",
    village: "ಗ್ರಾಮ / ಹೋಬಳಿ",
    preferredLanguage: "ಆದ್ಯತೆಯ ಭಾಷೆ",
    password: "ಪಾಸ್‌ವರ್ಡ್",
    passwordPlaceholder: "ಅಕ್ಷರಗಳು ಮತ್ತು ಅಂಕೆಗಳೊಂದಿಗೆ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳು",
    confirmPassword: "ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ",
    otpCode: "6-ಅಂಕಿಯ ಪರಿಶೀಲನಾ OTP",
    otpPlaceholder: "123456",
  },
  actions: {
    signIn: "ಲಾಗಿನ್ ಮಾಡಿ",
    signingIn: "ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...",
    createAccount: "ಖಾತೆ ತೆರೆಯಿರಿ",
    creatingAccount: "ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...",
    sendOtp: "OTP ಕಳುಹಿಸಿ",
    sendingOtp: "OTP ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
    verifyOtp: "ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಲಾಗಿನ್ ಮಾಡಿ",
    verifyingOtp: "ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...",
    forgotPassword: "ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿದ್ದೀರಾ?",
    sendResetLink: "ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಕಳುಹಿಸಿ",
    sendingResetLink: "ಲಿಂಕ್ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
    updatePassword: "ಪಾಸ್‌ವರ್ಡ್ ನವೀಕರಿಸಿ",
    updatingPassword: "ನವೀಕರಿಸಲಾಗುತ್ತಿದೆ...",
    saveProfile: "ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ",
    savingProfile: "ಉಳಿಸಲಾಗುತ್ತಿದೆ...",
    signOut: "ಲಾಗ್ ಔಟ್",
    backHome: "ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",
    goToDashboard: "ನನ್ನ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹೋಗಿ",
  },
  pages: {
    loginTitle: "ಅಗ್ರೋ ಸೇತುಗೆ ಲಾಗಿನ್ ಆಗಿ",
    loginSubtitle: "ನಿಮ್ಮ ರೈತ, ಕಾರ್ಮಿಕ ಅಥವಾ ವಾಹನ ಮಾಲೀಕ ಕಾರ್ಯಕ್ಷೇತ್ರವನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಪ್ರವೇಶಿಸಿ.",
    noAccountPrompt: "ಅಗ್ರೋ ಸೇತುಗೆ ಹೊಸಬರೇ?",
    registerLink: "ಹೊಸ ಖಾತೆ ತೆರೆಯಿರಿ",
    registerTitle: "ಅಗ್ರೋ ಸೇತು ಖಾತೆಯನ್ನು ರಚಿಸಿ",
    registerSubtitle: "ನಿಮ್ಮ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಇಮೇಲ್ ಅಥವಾ ಫೋನ್ OTP ಮೂಲಕ ನೋಂದಾಯಿಸಿ.",
    haveAccountPrompt: "ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?",
    loginLink: "ಲಾಗಿನ್ ಮಾಡಿ",
    forgotTitle: "ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ",
    forgotSubtitle: "ಪಾಸ್‌ವರ್ಡ್ ಮರುಪಡೆಯುವ ಲಿಂಕ್ ಪಡೆಯಲು ನಿಮ್ಮ ನೋಂದಾಯಿತ ಇಮೇಲ್ ನಮೂದಿಸಿ.",
    resetTitle: "ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಹೊಂದಿಸಿ",
    resetSubtitle: "ನಿಮ್ಮ ಅಗ್ರೋ ಸೇತು ಖಾತೆಗೆ ಬಲವಾದ ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.",
    profileTitle: "ಖಾತೆ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಆದ್ಯತೆಗಳು",
    profileSubtitle: "ನಿಮ್ಮ ಸಂಪರ್ಕ ವಿವರಗಳು, ಜಿಲ್ಲೆ ಮತ್ತು ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ನವೀಕರಿಸಿ.",
    roleLockedNote:
      "ನಿಮ್ಮ ಖಾತೆಯ ಪಾತ್ರವು PostgreSQL Row Level Security ಮೂಲಕ ರಕ್ಷಿಸಲ್ಪಟ್ಟಿದೆ ಮತ್ತು ಸ್ವತಃ ಬದಲಾಯಿಸಲಾಗುವುದಿಲ್ಲ.",
    unauthorizedTitle: "ಪ್ರವೇಶ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ",
    unauthorizedDesc:
      "ಈ ಕಾರ್ಯಕ್ಷೇತ್ರವನ್ನು ತೆರೆಯಲು ನಿಮ್ಮ ಖಾತೆಯ ಪಾತ್ರಕ್ಕೆ ಅನುಮತಿ ಇಲ್ಲ.",
  },
  notices: {
    supabaseMissingTitle: "Supabase ವಿವರಗಳು ಅಗತ್ಯವಿದೆ",
    supabaseMissingBody:
      "ದೃಢೀಕರಣಕ್ಕಾಗಿ .env ಫೈಲ್‌ನಲ್ಲಿ PUBLIC_SUPABASE_URL ಮತ್ತು PUBLIC_SUPABASE_ANON_KEY ಅಗತ್ಯವಿದೆ. ನಕಲಿ ಲಾಗಿನ್ ಅನುಮತಿಸಲಾಗುವುದಿಲ್ಲ.",
    registerConfirmEmail:
      "ನೋಂದಣಿ ಸಲ್ಲಿಸಲಾಗಿದೆ. ಲಾಗಿನ್ ಮಾಡುವ ಮೊದಲು ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಮೇಲ್ ಇನ್‌ಬಾಕ್ಸ್ ಪರಿಶೀಲಿಸಿ ಖಾತೆಯನ್ನು ದೃಢೀಕರಿಸಿ.",
    otpSent: "ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ 6-ಅಂಕಿಯ ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ.",
    resetLinkSent:
      "ಆ ಇಮೇಲ್‌ಗೆ ಖಾತೆ ಇದ್ದರೆ, ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಕಳುಹಿಸಲಾಗಿದೆ.",
    passwordUpdated: "ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ಅನ್ನು ಯಶಸ್ವಿಯಾಗಿ ನವೀಕರಿಸಲಾಗಿದೆ.",
    profileSaved: "ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ.",
    signedOut: "ನೀವು ಲಾಗ್ ಔಟ್ ಆಗಿದ್ದೀರಿ.",
  },
  errors: {
    invalidFullName: "ಮಾನ್ಯವಾದ ಪೂರ್ಣ ಹೆಸರನ್ನು ನಮೂದಿಸಿ (2 ರಿಂದ 120 ಅಕ್ಷರಗಳು).",
    invalidEmail: "ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.",
    invalidPhone: "ಮಾನ್ಯವಾದ 10-ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಅಥವಾ +91 ಸ್ವರೂಪವನ್ನು ನಮೂದಿಸಿ.",
    invalidDistrict: "ಜಿಲ್ಲೆಯ ಹೆಸರು 80 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidTaluk: "ತಾಲೂಕು 80 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidVillage: "ಗ್ರಾಮ 120 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidRole: "ರೈತ, ಕಾರ್ಮಿಕ ಅಥವಾ ವಾಹನ ಮಾಲೀಕ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    passwordTooShort: "ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು.",
    passwordTooLong: "ಪಾಸ್‌ವರ್ಡ್ 72 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    passwordWeak: "ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ ಒಂದು ಅಕ್ಷರ ಮತ್ತು ಒಂದು ಅಂಕಿಯನ್ನು ಹೊಂದಿರಬೇಕು.",
    passwordRequired: "ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.",
    passwordMismatch: "ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ.",
    invalidOtp: "6-ಅಂಕಿಯ OTP ಕೋಡ್ ನಮೂದಿಸಿ.",
    supabaseNotConfigured:
      "Supabase ಪರಿಸರ ವೇರಿಯಬಲ್‌ಗಳು ಕಾಣೆಯಾಗಿವೆ. ದಯವಿಟ್ಟು .env ಕಾನ್ಫಿಗರ್ ಮಾಡಿ.",
    unexpected: "ದೃಢೀಕರಣ ವಿನಂತಿ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
  },
};

export const AUTH_DICTIONARIES: Record<SupportedLanguage, AuthDictionary> = {
  en,
  kn,
};

export function getAuthDictionary(lang: SupportedLanguage): AuthDictionary {
  return AUTH_DICTIONARIES[lang] ?? AUTH_DICTIONARIES.en;
}

export const PUBLIC_SIGNUP_ROLE_ORDER: readonly SignupRole[] = [
  "farmer",
  "labour",
  "vehicle_owner",
] as const;
