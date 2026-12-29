import type {
  IrrigationType,
  LabourAvailabilityStatus,
  PreferredContactMethod,
  RentalRateUnit,
  SupportedLanguage,
  VehicleAvailabilityStatus,
  WageUnit,
} from "@/types";
import type { CompletionItemKey } from "@/lib/profile/completion";

export interface ProfileDictionary {
  sections: {
    overview: string;
    commonAndLocation: string;
    roleDetails: string;
    accountSettings: string;
  };
  common: {
    photoTitle: string;
    photoHint: string;
    uploadPhoto: string;
    uploadingPhoto: string;
    removePhoto: string;
    state: string;
    statePlaceholder: string;
    phone: string;
    email: string;
    notProvided: string;
    memberSince: string;
    verificationStatus: string;
    verified: string;
    unverified: string;
    completionTitle: string;
    completionComplete: string;
    completionMissingPrefix: string;
  };
  completionItems: Record<CompletionItemKey, string>;
  location: {
    title: string;
    subtitle: string;
    useCurrentLocation: string;
    clearPin: string;
    locationLabel: string;
    locationLabelPlaceholder: string;
    serviceRadiusKm: string;
    coordinatesLabel: string;
    noPinSelected: string;
    privacyToggleLabel: string;
    privacyPrivateNotice: string;
    privacyPublicNotice: string;
    geolocationUnsupported: string;
    geolocationDenied: string;
    mapFallbackTitle: string;
  };
  farmer: {
    title: string;
    subtitle: string;
    farmName: string;
    farmNamePlaceholder: string;
    farmSizeAcres: string;
    irrigationType: string;
    irrigationSelectPlaceholder: string;
    irrigationOptions: Record<IrrigationType, string>;
    crops: string;
    cropsPlaceholder: string;
    cropsHint: string;
    farmLocationNotes: string;
    farmLocationPlaceholder: string;
    labourNeeded: string;
    labourRequirements: string;
    labourRequirementsPlaceholder: string;
    preferredContactMethod: string;
    contactMethods: Record<PreferredContactMethod, string>;
    preferredContactHours: string;
    contactHoursPlaceholder: string;
    saveButton: string;
  };
  labour: {
    title: string;
    subtitle: string;
    workCategories: string;
    categoryLabels: Record<string, string>;
    skills: string;
    skillsPlaceholder: string;
    experienceYears: string;
    availabilityStatus: string;
    availabilityLabels: Record<LabourAvailabilityStatus, string>;
    availableDays: string;
    availableDaysPlaceholder: string;
    preferredWorkLocations: string;
    preferredWorkLocationsPlaceholder: string;
    expectedWageAmount: string;
    expectedWageUnit: string;
    wageUnits: Record<WageUnit, string>;
    workDescription: string;
    workDescriptionPlaceholder: string;
    verificationLabel: string;
    saveButton: string;
  };
  vehicleOwner: {
    title: string;
    subtitle: string;
    businessName: string;
    businessNamePlaceholder: string;
    vehicleCategories: string;
    categoryLabels: Record<string, string>;
    vehicleDetailsTitle: string;
    addVehicle: string;
    removeVehicle: string;
    vehicleName: string;
    vehicleNamePlaceholder: string;
    vehicleCategory: string;
    modelYear: string;
    registrationNumber: string;
    capacityNotes: string;
    serviceLocations: string;
    serviceLocationsPlaceholder: string;
    availabilityStatus: string;
    availabilityLabels: Record<VehicleAvailabilityStatus, string>;
    rentalRateAmount: string;
    rentalRateUnit: string;
    rentalUnits: Record<RentalRateUnit, string>;
    includesOperator: string;
    includesFuel: string;
    rentalNotes: string;
    rentalNotesPlaceholder: string;
    saveButton: string;
  };
  account: {
    title: string;
    subtitle: string;
    changePassword: string;
    changePasswordDesc: string;
    goToResetPassword: string;
    signOutDesc: string;
    rolePolicyTitle: string;
  };
  notices: {
    roleProfileSaved: string;
    avatarUpdated: string;
    avatarRemoved: string;
  };
  errors: Record<string, string>;
}

const en: ProfileDictionary = {
  sections: {
    overview: "Overview",
    commonAndLocation: "Profile & Location",
    roleDetails: "Role Details",
    accountSettings: "Account Settings",
  },
  common: {
    photoTitle: "Profile Photo",
    photoHint: "JPEG, PNG, or WebP up to 2 MB. Stored privately in Supabase Storage.",
    uploadPhoto: "Upload Photo",
    uploadingPhoto: "Uploading...",
    removePhoto: "Remove",
    state: "State",
    statePlaceholder: "e.g. Karnataka",
    phone: "Phone Number",
    email: "Email Address",
    notProvided: "Not provided",
    memberSince: "Account Created",
    verificationStatus: "Verification Status",
    verified: "Verified Account",
    unverified: "Pending Verification",
    completionTitle: "Profile Completion",
    completionComplete: "Your profile is complete and ready for discovery.",
    completionMissingPrefix: "Recommended next:",
  },
  completionItems: {
    fullName: "Full name",
    contact: "Phone or email contact",
    avatar: "Profile photo",
    address: "State, district, taluk & village",
    mapLocation: "Map location pin",
    farmerDetails: "Farm details or crops",
    farmerContact: "Labour requirement notes",
    labourCategories: "Work categories",
    labourLocations: "Preferred work locations",
    labourWage: "Expected wage & work description",
    vehicleCategories: "Vehicle categories",
    vehicleFleet: "At least one vehicle entry",
    vehicleLocations: "Service locations",
    vehicleRate: "Rental rate information",
  },
  location: {
    title: "Service & Farm Location (MapLibre GL JS)",
    subtitle:
      "Click the map or drag the marker to set your coordinates. Precise GPS coordinates remain private unless you explicitly enable sharing.",
    useCurrentLocation: "Use Current Location",
    clearPin: "Clear Pin",
    locationLabel: "Area / Landmark Label",
    locationLabelPlaceholder: "e.g. Near Mandya Sugar Mill Cross",
    serviceRadiusKm: "Service / Search Radius (km)",
    coordinatesLabel: "Saved Coordinates",
    noPinSelected: "No map pin saved yet",
    privacyToggleLabel:
      "Allow verified Agro Setu connections to see exact map coordinates",
    privacyPrivateNotice:
      "Private by default: only your district, taluk, and service radius are shared; exact latitude/longitude stays hidden.",
    privacyPublicNotice:
      "Permission enabled: exact pin coordinates may be shared with authorized Agro Setu service workflows.",
    geolocationUnsupported: "Browser geolocation is not available in this device.",
    geolocationDenied:
      "Unable to access device location. Click directly on the map instead.",
    mapFallbackTitle: "Interactive Map Preview Unavailable",
  },
  farmer: {
    title: "Farmer Profile",
    subtitle: "Share farm size, crop patterns, labour needs, and preferred contact settings.",
    farmName: "Farm / Estate Name (Optional)",
    farmNamePlaceholder: "e.g. Cauvery Organic Farm",
    farmSizeAcres: "Farm Area (Acres)",
    irrigationType: "Irrigation Type",
    irrigationSelectPlaceholder: "Select irrigation type",
    irrigationOptions: {
      rainfed: "Rainfed",
      borewell: "Borewell",
      canal: "Canal",
      drip: "Drip Irrigation",
      sprinkler: "Sprinkler",
      mixed: "Mixed",
    },
    crops: "Crops Grown (Optional, comma-separated)",
    cropsPlaceholder: "e.g. Paddy, Sugarcane, Ragi, Coconut",
    cropsHint: "Separate multiple crops with commas.",
    farmLocationNotes: "Farm Access & Landmark Notes",
    farmLocationPlaceholder: "Approach road width, gate directions, etc.",
    labourNeeded: "Currently looking for farm labour",
    labourRequirements: "Labour Requirements",
    labourRequirementsPlaceholder: "Number of workers, season, and tasks needed",
    preferredContactMethod: "Preferred Contact Method",
    contactMethods: {
      phone: "Phone Call",
      whatsapp: "WhatsApp",
      in_app: "In-App (Upcoming)",
    },
    preferredContactHours: "Preferred Contact Hours",
    contactHoursPlaceholder: "e.g. 7:00 AM - 7:00 PM",
    saveButton: "Save Farmer Profile",
  },
  labour: {
    title: "Labour Profile",
    subtitle: "Highlight your agricultural skills, availability, expected wages, and work areas.",
    workCategories: "Work Categories (Select at least one)",
    categoryLabels: {
      ploughing: "Ploughing & Land Prep",
      sowing: "Sowing & Seeding",
      transplanting: "Transplanting",
      weeding: "Weeding",
      spraying: "Crop Spraying",
      irrigation: "Irrigation Management",
      harvesting: "Harvesting",
      threshing: "Threshing",
      loading: "Loading & Handling",
    },
    skills: "Additional Skills (comma-separated)",
    skillsPlaceholder: "e.g. Paddy transplanting, Pruning, Sprayer handling",
    experienceYears: "Experience (Years)",
    availabilityStatus: "Current Availability",
    availabilityLabels: {
      available: "Available Now",
      busy: "Currently Busy",
      seasonal: "Seasonal Availability",
      unavailable: "Unavailable",
    },
    availableDays: "Preferred Work Days (comma-separated)",
    availableDaysPlaceholder: "e.g. Mon, Tue, Wed, Thu, Fri, Sat",
    preferredWorkLocations: "Preferred Work Locations (comma-separated)",
    preferredWorkLocationsPlaceholder: "e.g. Mandya, Maddur, Malavalli",
    expectedWageAmount: "Expected Wage (INR)",
    expectedWageUnit: "Wage Basis",
    wageUnits: {
      per_day: "Per Day",
      per_hour: "Per Hour",
      per_acre: "Per Acre",
      contract: "Contract / Lump Sum",
    },
    workDescription: "Work Description",
    workDescriptionPlaceholder:
      "Describe the crops and farm tasks you handle best.",
    verificationLabel: "Labour Verification Status",
    saveButton: "Save Labour Profile",
  },
  vehicleOwner: {
    title: "Vehicle Owner Profile",
    subtitle: "Manage machinery categories, fleet details, service areas, and rental terms.",
    businessName: "Fleet / Business Name (Optional)",
    businessNamePlaceholder: "e.g. Sri Basaveshwara Agro Rentals",
    vehicleCategories: "Vehicle Categories (Select at least one)",
    categoryLabels: {
      tractor: "Tractor",
      harvester: "Combine Harvester",
      rotavator: "Rotavator",
      power_tiller: "Power Tiller",
      sprayer_drone: "Agri Sprayer Drone",
      seed_drill: "Seed Drill",
      mini_truck: "Agri Mini Truck",
      water_tanker: "Water Tanker",
    },
    vehicleDetailsTitle: "Vehicle Fleet Details",
    addVehicle: "Add Vehicle",
    removeVehicle: "Remove",
    vehicleName: "Vehicle Model / Name",
    vehicleNamePlaceholder: "e.g. Mahindra 575 DI XP Plus",
    vehicleCategory: "Category",
    modelYear: "Model Year",
    registrationNumber: "Registration No. (Optional)",
    capacityNotes: "HP / Attachment Notes",
    serviceLocations: "Service Locations (comma-separated)",
    serviceLocationsPlaceholder: "e.g. Belagavi, Gokak, Bailhongal",
    availabilityStatus: "Fleet Availability",
    availabilityLabels: {
      available: "Available for Hire",
      booked: "Currently Booked",
      maintenance: "Under Maintenance",
      unavailable: "Unavailable",
    },
    rentalRateAmount: "Standard Rental Rate (INR)",
    rentalRateUnit: "Rate Unit",
    rentalUnits: {
      per_hour: "Per Hour",
      per_day: "Per Day",
      per_acre: "Per Acre",
      per_trip: "Per Trip",
    },
    includesOperator: "Operator / driver included in rate",
    includesFuel: "Fuel included in rate",
    rentalNotes: "Rental Terms & Equipment Notes",
    rentalNotesPlaceholder: "Minimum hours, attachments included, deposit terms, etc.",
    saveButton: "Save Vehicle Owner Profile",
  },
  account: {
    title: "Account & Security Settings",
    subtitle: "Manage authentication credentials, session security, and role integrity.",
    changePassword: "Password Management",
    changePasswordDesc:
      "Request a verified email recovery link to update your password securely.",
    goToResetPassword: "Reset / Change Password",
    signOutDesc: "End your authenticated SSR session across this browser.",
    rolePolicyTitle: "Role Security Enforcement",
  },
  notices: {
    roleProfileSaved: "Role-specific profile saved successfully.",
    avatarUpdated: "Profile photo updated successfully.",
    avatarRemoved: "Profile photo removed.",
  },
  errors: {
    invalidState: "State must be 80 characters or fewer.",
    invalidLocationLabel: "Location label must be 160 characters or fewer.",
    invalidCoordinates: "Enter valid latitude (-90 to 90) and longitude (-180 to 180).",
    incompleteCoordinates: "Both latitude and longitude are required when saving a pin.",
    invalidServiceRadius: "Service radius must be between 1 and 250 km.",
    invalidFarmName: "Farm name must be 120 characters or fewer.",
    invalidFarmSize: "Enter a valid farm size in acres (greater than 0 up to 50,000).",
    invalidIrrigationType: "Select a valid irrigation type.",
    invalidFarmLocationNotes: "Farm location notes must be 300 characters or fewer.",
    invalidLabourRequirements: "Labour requirements must be 500 characters or fewer.",
    invalidContactMethod: "Select a valid contact method.",
    invalidContactHours: "Preferred contact hours must be 80 characters or fewer.",
    workCategoryRequired: "Select at least one agricultural work category.",
    invalidExperienceYears: "Experience years must be between 0 and 70.",
    invalidAvailabilityStatus: "Select a valid availability status.",
    invalidWageAmount: "Enter a valid wage amount between 1 and 100,000 INR.",
    invalidWageUnit: "Select a valid wage basis.",
    invalidWorkDescription: "Work description must be 800 characters or fewer.",
    invalidBusinessName: "Business name must be 120 characters or fewer.",
    vehicleCategoryRequired: "Select at least one vehicle category.",
    invalidRentalRate: "Enter a valid rental rate between 1 and 500,000 INR.",
    invalidRentalRateUnit: "Select a valid rental rate unit.",
    invalidRentalNotes: "Rental notes must be 800 characters or fewer.",
    invalidAvatarType: "Upload a valid JPEG, PNG, or WebP image.",
    avatarTooLarge: "Profile photo must be 2 MB or smaller.",
  },
};

const kn: ProfileDictionary = {
  sections: {
    overview: "ಸಾರಾಂಶ",
    commonAndLocation: "ಪ್ರೊಫೈಲ್ ಮತ್ತು ಸ್ಥಳ",
    roleDetails: "ಪಾತ್ರದ ವಿವರಗಳು",
    accountSettings: "ಖಾತೆ ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
  },
  common: {
    photoTitle: "ಪ್ರೊಫೈಲ್ ಫೋಟೋ",
    photoHint: "JPEG, PNG ಅಥವಾ WebP (ಗರಿಷ್ಠ 2 MB). Supabase Storage ನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ.",
    uploadPhoto: "ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    uploadingPhoto: "ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ...",
    removePhoto: "ತೆಗೆದುಹಾಕಿ",
    state: "ರಾಜ್ಯ",
    statePlaceholder: "ಉದಾ. ಕರ್ನಾಟಕ",
    phone: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
    email: "ಇಮೇಲ್ ವಿಳಾಸ",
    notProvided: "ನೀಡಲಾಗಿಲ್ಲ",
    memberSince: "ಖಾತೆ ರಚಿಸಿದ ದಿನಾಂಕ",
    verificationStatus: "ಪರಿಶೀಲನಾ ಸ್ಥಿತಿ",
    verified: "ಪರಿಶೀಲಿತ ಖಾತೆ",
    unverified: "ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ",
    completionTitle: "ಪ್ರೊಫೈಲ್ ಪೂರ್ಣತೆ",
    completionComplete: "ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಸಂಪೂರ್ಣವಾಗಿದೆ ಮತ್ತು ಸೇವೆಗೆ ಸಿದ್ಧವಾಗಿದೆ.",
    completionMissingPrefix: "ಮುಂದೆ ಸೇರಿಸಿ:",
  },
  completionItems: {
    fullName: "ಪೂರ್ಣ ಹೆಸರು",
    contact: "ಫೋನ್ ಅಥವಾ ಇಮೇಲ್",
    avatar: "ಪ್ರೊಫೈಲ್ ಫೋಟೋ",
    address: "ರಾಜ್ಯ, ಜಿಲ್ಲೆ, ತಾಲೂಕು ಮತ್ತು ಗ್ರಾಮ",
    mapLocation: "ನಕ್ಷೆ ಸ್ಥಳ ಪಿನ್",
    farmerDetails: "ಜಮೀನು ಅಥವಾ ಬೆಳೆ ವಿವರ",
    farmerContact: "ಕಾರ್ಮಿಕ ಅಗತ್ಯತೆಯ ವಿವರ",
    labourCategories: "ಕೆಲಸದ ವಿಭಾಗಗಳು",
    labourLocations: "ಕೆಲಸದ ಆದ್ಯತೆಯ ಸ್ಥಳಗಳು",
    labourWage: "ನಿರೀಕ್ಷಿತ ಕೂಲಿ ಮತ್ತು ಕೆಲಸದ ವಿವರಣೆ",
    vehicleCategories: "ವಾಹನ ವಿಭಾಗಗಳು",
    vehicleFleet: "ಕನಿಷ್ಠ ಒಂದು ವಾಹನ ವಿವರ",
    vehicleLocations: "ಸೇವಾ ಸ್ಥಳಗಳು",
    vehicleRate: "ಬಾಡಿಗೆ ದರದ ಮಾಹಿತಿ",
  },
  location: {
    title: "ಸೇವಾ ಮತ್ತು ಜಮೀನು ಸ್ಥಳ (MapLibre GL JS)",
    subtitle:
      "ನಿಮ್ಮ ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ಹೊಂದಿಸಲು ನಕ್ಷೆಯ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ಪಿನ್ ಅನ್ನು ಎಳೆಯಿರಿ. ಅನುಮತಿ ನೀಡದ ಹೊರತು ನಿಖರವಾದ GPS ಸ್ಥಳವನ್ನು ಖಾಸಗಿಯಾಗಿ ಇರಿಸಲಾಗುತ್ತದೆ.",
    useCurrentLocation: "ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ",
    clearPin: "ಪಿನ್ ತೆರವುಗೊಳಿಸಿ",
    locationLabel: "ಪ್ರದೇಶ / ಗುರುತು",
    locationLabelPlaceholder: "ಉದಾ. ಮಂಡ್ಯ ಸಕ್ಕರೆ ಕಾರ್ಖಾನೆ ಹತ್ತಿರ",
    serviceRadiusKm: "ಸೇವಾ ವ್ಯಾಪ್ತಿ (ಕಿ.ಮೀ.)",
    coordinatesLabel: "ಉಳಿಸಿದ ನಿರ್ದೇಶಾಂಕಗಳು",
    noPinSelected: "ಯಾವುದೇ ನಕ್ಷೆ ಪಿನ್ ಉಳಿಸಲಾಗಿಲ್ಲ",
    privacyToggleLabel:
      "ಅನುಮೋದಿತ ಅಗ್ರೋ ಸೇತು ಸಂಪರ್ಕಗಳಿಗೆ ನಿಖರವಾದ ನಕ್ಷೆ ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ತೋರಿಸಿ",
    privacyPrivateNotice:
      "ಡೀಫಾಲ್ಟ್ ಆಗಿ ಖಾಸಗಿ: ನಿಮ್ಮ ಜಿಲ್ಲೆ, ತಾಲೂಕು ಮತ್ತು ಸೇವಾ ವ್ಯಾಪ್ತಿ ಮಾತ್ರ ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತದೆ; ನಿಖರ ಅಕ್ಷಾಂಶ/ರೇಖಾಂಶ ಗೌಪ್ಯವಾಗಿರುತ್ತದೆ.",
    privacyPublicNotice:
      "ಅನುಮತಿ ಸಕ್ರಿಯವಾಗಿದೆ: ಅಧಿಕೃತ ಅಗ್ರೋ ಸೇತು ಸೇವಾ ಪ್ರಕ್ರಿಯೆಗಳಿಗೆ ನಿಖರ ಪಿನ್ ಸ್ಥಳವನ್ನು ಹಂಚಿಕೊಳ್ಳಬಹುದು.",
    geolocationUnsupported: "ಈ ಸಾಧನದಲ್ಲಿ ಬ್ರೌಸರ್ ಸ್ಥಳ ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ.",
    geolocationDenied:
      "ಸಾಧನದ ಸ್ಥಳವನ್ನು ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಬದಲಾಗಿ ನಕ್ಷೆಯ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.",
    mapFallbackTitle: "ಸಂವಾದಾತ್ಮಕ ನಕ್ಷೆ ಪೂರ್ವವೀಕ್ಷಣೆ ಲಭ್ಯವಿಲ್ಲ",
  },
  farmer: {
    title: "ರೈತ ಪ್ರೊಫೈಲ್",
    subtitle: "ಜಮೀನು ವಿಸ್ತೀರ್ಣ, ಬೆಳೆಗಳು, ಕಾರ್ಮಿಕರ ಅಗತ್ಯತೆ ಮತ್ತು ಸಂಪರ್ಕ ಆದ್ಯತೆಗಳನ್ನು ಸೇರಿಸಿ.",
    farmName: "ಜಮೀನು / ತೋಟದ ಹೆಸರು (ಐಚ್ಛಿಕ)",
    farmNamePlaceholder: "ಉದಾ. ಕಾವೇರಿ ಸಾವಯವ ಕೃಷಿ ಜಮೀನು",
    farmSizeAcres: "ಜಮೀನು ವಿಸ್ತೀರ್ಣ (ಎಕರೆ)",
    irrigationType: "ನೀರಾವರಿ ವಿಧಾನ",
    irrigationSelectPlaceholder: "ನೀರಾವರಿ ವಿಧಾನ ಆಯ್ಕೆಮಾಡಿ",
    irrigationOptions: {
      rainfed: "ಮಳೆ ಆಧಾರಿತ",
      borewell: "ಬೋರ್‌ವೆಲ್",
      canal: "ಕಾಲುವೆ",
      drip: "ಹನಿ ನೀರಾವರಿ",
      sprinkler: "ತುಂತುರು ನೀರಾವರಿ",
      mixed: "ಮಿಶ್ರ",
    },
    crops: "ಬೆಳೆಯುವ ಬೆಳೆಗಳು (ಐಚ್ಛಿಕ, ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ)",
    cropsPlaceholder: "ಉದಾ. ಭತ್ತ, ಕಬ್ಬು, ರಾಗಿ, ತೆಂಗು",
    cropsHint: "ಹಲವು ಬೆಳೆಗಳನ್ನು ಅಲ್ಪವಿರಾಮ (,) ಬಳಸಿ ಬರೆಯಿರಿ.",
    farmLocationNotes: "ಜಮೀನು ಪ್ರವೇಶ ಮತ್ತು ಗುರುತು ಮಾಹಿತಿ",
    farmLocationPlaceholder: "ರಸ್ತೆ ಅಗಲ, ಗೇಟ್ ದಿಕ್ಕು ಇತ್ಯಾದಿ.",
    labourNeeded: "ಪ್ರಸ್ತುತ ಕೃಷಿ ಕಾರ್ಮಿಕರ ಅಗತ್ಯವಿದೆ",
    labourRequirements: "ಕಾರ್ಮಿಕರ ಅಗತ್ಯತೆ ವಿವರ",
    labourRequirementsPlaceholder: "ಬೇಕಾದ ಕಾರ್ಮಿಕರ ಸಂಖ್ಯೆ, ಋತು ಮತ್ತು ಕೆಲಸ",
    preferredContactMethod: "ಆದ್ಯತೆಯ ಸಂಪರ್ಕ ವಿಧಾನ",
    contactMethods: {
      phone: "ಫೋನ್ ಕರೆ",
      whatsapp: "WhatsApp",
      in_app: "ಅಪ್ಲಿಕೇಶನ್ ಸಂದೇಶ (ಶೀಘ್ರದಲ್ಲಿ)",
    },
    preferredContactHours: "ಸಂಪರ್ಕಿಸಲು ಉತ್ತಮ ಸಮಯ",
    contactHoursPlaceholder: "ಉದಾ. ಬೆಳಗ್ಗೆ 7:00 - ಸಂಜೆ 7:00",
    saveButton: "ರೈತ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ",
  },
  labour: {
    title: "ಕಾರ್ಮಿಕ ಪ್ರೊಫೈಲ್",
    subtitle: "ನಿಮ್ಮ ಕೃಷಿ ಕೌಶಲ್ಯಗಳು, ಲಭ್ಯತೆ, ನಿರೀಕ್ಷಿತ ಕೂಲಿ ಮತ್ತು ಕೆಲಸದ ಪ್ರದೇಶಗಳನ್ನು ತಿಳಿಸಿ.",
    workCategories: "ಕೆಲಸದ ವಿಭಾಗಗಳು (ಕನಿಷ್ಠ ಒಂದು ಆಯ್ಕೆಮಾಡಿ)",
    categoryLabels: {
      ploughing: "ಉಳುಮೆ ಮತ್ತು ಭೂಮಿ ಸಿದ್ಧತೆ",
      sowing: "ಬಿತ್ತನೆ",
      transplanting: "ನಾಟಿ ಕೆಲಸ",
      weeding: "ಕಳೆ ಕೀಳುವಿಕೆ",
      spraying: "ಔಷಧ ಸಿಂಪಡಣೆ",
      irrigation: "ನೀರಾವರಿ ನಿರ್ವಹಣೆ",
      harvesting: "ಕೊಯ್ಲು",
      threshing: "ಒಕ್ಕಣೆ",
      loading: "ಲೋಡಿಂಗ್ ಮತ್ತು ಸಾಗಣೆ",
    },
    skills: "ಹೆಚ್ಚುವರಿ ಕೌಶಲ್ಯಗಳು (ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ)",
    skillsPlaceholder: "ಉದಾ. ಭತ್ತ ನಾಟಿ, ಕತ್ತರಿಸುವಿಕೆ, ಸ್ಪ್ರೇಯರ್ ನಿರ್ವಹಣೆ",
    experienceYears: "ಅನುಭವ (ವರ್ಷಗಳು)",
    availabilityStatus: "ಪ್ರಸ್ತುತ ಲಭ್ಯತೆ",
    availabilityLabels: {
      available: "ಈಗ ಲಭ್ಯವಿದೆ",
      busy: "ಪ್ರಸ್ತುತ ಕಾರ್ಯನಿರತ",
      seasonal: "ಋತುಮಾನದ ಲಭ್ಯತೆ",
      unavailable: "ಲಭ್ಯವಿಲ್ಲ",
    },
    availableDays: "ಲಭ್ಯವಿರುವ ದಿನಗಳು (ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ)",
    availableDaysPlaceholder: "ಉದಾ. ಸೋಮ, ಮಂಗಳ, ಬುಧ, ಗುರು, ಶುಕ್ರ, ಶನಿ",
    preferredWorkLocations: "ಕೆಲಸದ ಆದ್ಯತೆಯ ಸ್ಥಳಗಳು (ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ)",
    preferredWorkLocationsPlaceholder: "ಉದಾ. ಮಂಡ್ಯ, ಮದ್ದೂರು, ಮಳವಳ್ಳಿ",
    expectedWageAmount: "ನಿರೀಕ್ಷಿತ ಕೂಲಿ (INR)",
    expectedWageUnit: "ಕೂಲಿ ಆಧಾರ",
    wageUnits: {
      per_day: "ಪ್ರತಿ ದಿನಕ್ಕೆ",
      per_hour: "ಪ್ರತಿ ಗಂಟೆಗೆ",
      per_acre: "ಪ್ರತಿ ಎಕರೆಗೆ",
      contract: "ಗುತ್ತಿಗೆ / ಒಟ್ಟು ಮೊತ್ತ",
    },
    workDescription: "ಕೆಲಸದ ವಿವರಣೆ",
    workDescriptionPlaceholder: "ನೀವು ಉತ್ತಮವಾಗಿ ನಿರ್ವಹಿಸುವ ಬೆಳೆಗಳು ಮತ್ತು ಕೃಷಿ ಕೆಲಸಗಳನ್ನು ವಿವರಿಸಿ.",
    verificationLabel: "ಕಾರ್ಮಿಕ ಪರಿಶೀಲನಾ ಸ್ಥಿತಿ",
    saveButton: "ಕಾರ್ಮಿಕ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ",
  },
  vehicleOwner: {
    title: "ವಾಹನ ಮಾಲೀಕ ಪ್ರೊಫೈಲ್",
    subtitle: "ಯಂತ್ರೋಪಕರಣ ವಿಭಾಗಗಳು, ವಾಹನ ವಿವರಗಳು, ಸೇವಾ ಸ್ಥಳಗಳು ಮತ್ತು ಬಾಡಿಗೆ ನಿಯಮಗಳನ್ನು ನಿರ್ವಹಿಸಿ.",
    businessName: "ವ್ಯಾಪಾರ / ಫ್ಲೀಟ್ ಹೆಸರು (ಐಚ್ಛಿಕ)",
    businessNamePlaceholder: "ಉದಾ. ಶ್ರೀ ಬಸವೇಶ್ವರ ಅಗ್ರೋ ರೆಂಟಲ್ಸ್",
    vehicleCategories: "ವಾಹನ ವಿಭಾಗಗಳು (ಕನಿಷ್ಠ ಒಂದು ಆಯ್ಕೆಮಾಡಿ)",
    categoryLabels: {
      tractor: "ಟ್ರ್ಯಾಕ್ಟರ್",
      harvester: "ಕಂಬೈನ್ ಹಾರ್ವೆಸ್ಟರ್",
      rotavator: "ರೋಟಾವೇಟರ್",
      power_tiller: "ಪವರ್ ಟಿಲ್ಲರ್",
      sprayer_drone: "ಕೃಷಿ ಸ್ಪ್ರೇಯರ್ ಡ್ರೋನ್",
      seed_drill: "ಸೀಡ್ ಡ್ರಿಲ್",
      mini_truck: "ಕೃಷಿ ಮಿನಿ ಟ್ರಕ್",
      water_tanker: "ನೀರಿನ ಟ್ಯಾಂಕರ್",
    },
    vehicleDetailsTitle: "ವಾಹನ ವಿವರಗಳು",
    addVehicle: "ವಾಹನ ಸೇರಿಸಿ",
    removeVehicle: "ತೆಗೆದುಹಾಕಿ",
    vehicleName: "ವಾಹನದ ಮಾದರಿ / ಹೆಸರು",
    vehicleNamePlaceholder: "ಉದಾ. Mahindra 575 DI XP Plus",
    vehicleCategory: "ವಿಭಾಗ",
    modelYear: "ಮಾದರಿ ವರ್ಷ",
    registrationNumber: "ನೋಂದಣಿ ಸಂಖ್ಯೆ (ಐಚ್ಛಿಕ)",
    capacityNotes: "HP / ಸಲಕರಣೆ ವಿವರ",
    serviceLocations: "ಸೇವಾ ಸ್ಥಳಗಳು (ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ)",
    serviceLocationsPlaceholder: "ಉದಾ. ಬೆಳಗಾವಿ, ಗೋಕಾಕ್, ಬೈಲಹೊಂಗಲ",
    availabilityStatus: "ವಾಹನ ಲಭ್ಯತೆ",
    availabilityLabels: {
      available: "ಬಾಡಿಗೆಗೆ ಲಭ್ಯವಿದೆ",
      booked: "ಬುಕ್ ಆಗಿದೆ",
      maintenance: "ದುರಸ್ತಿಯಲ್ಲಿದೆ",
      unavailable: "ಲಭ್ಯವಿಲ್ಲ",
    },
    rentalRateAmount: "ಪ್ರಮಾಣಿತ ಬಾಡಿಗೆ ದರ (INR)",
    rentalRateUnit: "ದರದ ಘಟಕ",
    rentalUnits: {
      per_hour: "ಪ್ರತಿ ಗಂಟೆಗೆ",
      per_day: "ಪ್ರತಿ ದಿನಕ್ಕೆ",
      per_acre: "ಪ್ರತಿ ಎಕರೆಗೆ",
      per_trip: "ಪ್ರತಿ ಟ್ರಿಪ್‌ಗೆ",
    },
    includesOperator: "ದರದಲ್ಲಿ ಚಾಲಕ / ಆಪರೇಟರ್ ಸೇರಿದ್ದಾರೆ",
    includesFuel: "ದರದಲ್ಲಿ ಇಂಧನ ಸೇರಿದೆ",
    rentalNotes: "ಬಾಡಿಗೆ ನಿಯಮಗಳು ಮತ್ತು ಸಲಕರಣೆ ಮಾಹಿತಿ",
    rentalNotesPlaceholder: "ಕನಿಷ್ಠ ಗಂಟೆಗಳು, ಒಳಗೊಂಡ ಸಲಕರಣೆಗಳು ಇತ್ಯಾದಿ.",
    saveButton: "ವಾಹನ ಮಾಲೀಕ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ",
  },
  account: {
    title: "ಖಾತೆ ಮತ್ತು ಭದ್ರತಾ ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
    subtitle: "ಪಾಸ್‌ವರ್ಡ್, ಸೆಷನ್ ಭದ್ರತೆ ಮತ್ತು ಪಾತ್ರದ ರಕ್ಷಣೆಯನ್ನು ನಿರ್ವಹಿಸಿ.",
    changePassword: "ಪಾಸ್‌ವರ್ಡ್ ನಿರ್ವಹಣೆ",
    changePasswordDesc:
      "ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ಅನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ನವೀಕರಿಸಲು ಇಮೇಲ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಪಡೆಯಿರಿ.",
    goToResetPassword: "ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ",
    signOutDesc: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಪ್ರಮಾಣೀಕೃತ SSR ಸೆಷನ್ ಅನ್ನು ಕೊನೆಗೊಳಿಸಿ.",
    rolePolicyTitle: "ಪಾತ್ರ ಭದ್ರತಾ ನಿಯಮ",
  },
  notices: {
    roleProfileSaved: "ಪಾತ್ರ-ಆಧಾರಿತ ಪ್ರೊಫೈಲ್ ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ.",
    avatarUpdated: "ಪ್ರೊಫೈಲ್ ಫೋಟೋ ನವೀಕರಿಸಲಾಗಿದೆ.",
    avatarRemoved: "ಪ್ರೊಫೈಲ್ ಫೋಟೋ ತೆಗೆದುಹಾಕಲಾಗಿದೆ.",
  },
  errors: {
    invalidState: "ರಾಜ್ಯದ ಹೆಸರು 80 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidLocationLabel: "ಸ್ಥಳದ ಗುರುತು 160 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidCoordinates: "ಮಾನ್ಯವಾದ ಅಕ್ಷಾಂಶ (-90 ರಿಂದ 90) ಮತ್ತು ರೇಖಾಂಶ (-180 ರಿಂದ 180) ನಮೂದಿಸಿ.",
    incompleteCoordinates: "ಪಿನ್ ಉಳಿಸಲು ಅಕ್ಷಾಂಶ ಮತ್ತು ರೇಖಾಂಶ ಎರಡೂ ಅಗತ್ಯವಿದೆ.",
    invalidServiceRadius: "ಸೇವಾ ವ್ಯಾಪ್ತಿ 1 ರಿಂದ 250 ಕಿ.ಮೀ. ಒಳಗಿರಬೇಕು.",
    invalidFarmName: "ಜಮೀನಿನ ಹೆಸರು 120 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidFarmSize: "0 ಕ್ಕಿಂತ ಹೆಚ್ಚು ಮತ್ತು 50,000 ಒಳಗಿನ ಮಾನ್ಯ ಎಕರೆ ವಿಸ್ತೀರ್ಣ ನಮೂದಿಸಿ.",
    invalidIrrigationType: "ಮಾನ್ಯ ನೀರಾವರಿ ವಿಧಾನ ಆಯ್ಕೆಮಾಡಿ.",
    invalidFarmLocationNotes: "ಜಮೀನು ಸ್ಥಳದ ಮಾಹಿತಿ 300 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidLabourRequirements: "ಕಾರ್ಮಿಕ ಅಗತ್ಯತೆ ವಿವರ 500 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidContactMethod: "ಮಾನ್ಯ ಸಂಪರ್ಕ ವಿಧಾನ ಆಯ್ಕೆಮಾಡಿ.",
    invalidContactHours: "ಸಂಪರ್ಕ ಸಮಯ 80 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    workCategoryRequired: "ಕನಿಷ್ಠ ಒಂದು ಕೃಷಿ ಕೆಲಸದ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    invalidExperienceYears: "ಅನುಭವದ ವರ್ಷಗಳು 0 ರಿಂದ 70 ರ ಒಳಗಿರಬೇಕು.",
    invalidAvailabilityStatus: "ಮಾನ್ಯ ಲಭ್ಯತೆ ಸ್ಥಿತಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    invalidWageAmount: "1 ರಿಂದ 100,000 INR ಒಳಗಿನ ಮಾನ್ಯ ಕೂಲಿ ಮೊತ್ತ ನಮೂದಿಸಿ.",
    invalidWageUnit: "ಮಾನ್ಯ ಕೂಲಿ ಘಟಕ ಆಯ್ಕೆಮಾಡಿ.",
    invalidWorkDescription: "ಕೆಲಸದ ವಿವರಣೆ 800 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidBusinessName: "ವ್ಯಾಪಾರದ ಹೆಸರು 120 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    vehicleCategoryRequired: "ಕನಿಷ್ಠ ಒಂದು ವಾಹನ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    invalidRentalRate: "1 ರಿಂದ 500,000 INR ಒಳಗಿನ ಮಾನ್ಯ ಬಾಡಿಗೆ ದರ ನಮೂದಿಸಿ.",
    invalidRentalRateUnit: "ಮಾನ್ಯ ಬಾಡಿಗೆ ಘಟಕ ಆಯ್ಕೆಮಾಡಿ.",
    invalidRentalNotes: "ಬಾಡಿಗೆ ಟಿಪ್ಪಣಿ 800 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidAvatarType: "JPEG, PNG ಅಥವಾ WebP ಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    avatarTooLarge: "ಪ್ರೊಫೈಲ್ ಫೋಟೋ 2 MB ಅಥವಾ ಕಡಿಮೆ ಇರಬೇಕು.",
  },
};

export const PROFILE_DICTIONARIES: Record<SupportedLanguage, ProfileDictionary> = {
  en,
  kn,
};

export function getProfileDictionary(lang: SupportedLanguage): ProfileDictionary {
  return PROFILE_DICTIONARIES[lang] ?? PROFILE_DICTIONARIES.en;
}
