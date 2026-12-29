import type { SupportedLanguage } from "@/types";

export interface DiscoveryDictionary {
  pageTitle: string;
  pageSubtitle: string;
  navLink: string;
  privacyNotice: string;
  locationSummary: {
    activeCenterLabel: string;
    myProfileCenter: string;
    customCenter: string;
    noCenterSaved: string;
    changeLocation: string;
    useMyLocation: string;
    radiusLabel: string;
  };
  dialog: {
    title: string;
    subtitle: string;
    close: string;
    applyLocation: string;
    useProfilePin: string;
    stateLabel: string;
    districtLabel: string;
    talukLabel: string;
    villageLabel: string;
    anyOption: string;
    customRadiusLabel: string;
    mapHint: string;
    selectedPreview: string;
    orPickOnMap: string;
  };
  filters: {
    title: string;
    distancePresetLabel: string;
    workCategoriesLabel: string;
    availabilityLabel: string;
    allEligible: string;
    verifiedOnlyLabel: string;
    clearFilters: string;
  };
  views: {
    listView: string;
    mapView: string;
    splitView: string;
  };
  results: {
    countSingle: string;
    countPlural: string;
    approxDistanceAway: string;
    experienceYears: string;
    serviceRadius: string;
    preferredAreas: string;
    noWageListed: string;
    loading: string;
    emptyTitle: string;
    emptyBody: string;
    needsLocationTitle: string;
    needsLocationBody: string;
    goToProfileLocation: string;
    previousPage: string;
    nextPage: string;
    pageOf: string;
    selectedWorkerPreview: string;
    closePreview: string;
    approximatePinNote: string;
  };
  errors: Record<string, string>;
}

const en: DiscoveryDictionary = {
  pageTitle: "Discover Nearby Farm Labour",
  pageSubtitle:
    "Find verified agricultural workers around your farm or search any village, taluk, district, or map point.",
  navLink: "Find Labour",
  privacyNotice:
    "Privacy protection active: worker markers and distances are approximate (~0.5–1.6 km area). Private home GPS coordinates, phone numbers, and emails are never exposed.",
  locationSummary: {
    activeCenterLabel: "Search Center",
    myProfileCenter: "Your Saved Profile Location",
    customCenter: "Custom Search Location",
    noCenterSaved: "No search location selected yet",
    changeLocation: "Change Search Location",
    useMyLocation: "Reset to My Location",
    radiusLabel: "Radius",
  },
  dialog: {
    title: "Select Search Location & Radius",
    subtitle:
      "Search around another village, taluk, district, state, or click anywhere on the map.",
    close: "Close",
    applyLocation: "Search This Location",
    useProfilePin: "Use My Profile Location",
    stateLabel: "State",
    districtLabel: "District",
    talukLabel: "Taluk",
    villageLabel: "Village",
    anyOption: "Select...",
    customRadiusLabel: "Custom Radius (1–200 km)",
    mapHint: "Click the map to place a custom search center pin.",
    selectedPreview: "Selected Center",
    orPickOnMap: "Or click directly on the map below",
  },
  filters: {
    title: "Filter Labour",
    distancePresetLabel: "Search Radius",
    workCategoriesLabel: "Work Categories / Skills",
    availabilityLabel: "Availability",
    allEligible: "All Available & Seasonal",
    verifiedOnlyLabel: "Verified profiles only",
    clearFilters: "Reset Filters",
  },
  views: {
    listView: "List",
    mapView: "Map",
    splitView: "Split",
  },
  results: {
    countSingle: "1 worker found",
    countPlural: "workers found",
    approxDistanceAway: "away (approx.)",
    experienceYears: "yrs experience",
    serviceRadius: "Travels up to",
    preferredAreas: "Preferred areas",
    noWageListed: "Wage negotiable",
    loading: "Searching nearby labour profiles...",
    emptyTitle: "No matching labour profiles in this radius",
    emptyBody:
      "Try increasing the search radius, clearing category filters, or selecting a neighboring taluk/district.",
    needsLocationTitle: "Set a search center to discover nearby labour",
    needsLocationBody:
      "Save your farm location in your profile or choose a village, taluk, district, or map point right now.",
    goToProfileLocation: "Save My Profile Location",
    previousPage: "Previous",
    nextPage: "Next",
    pageOf: "Page",
    selectedWorkerPreview: "Approximate Worker Area Preview",
    closePreview: "Close",
    approximatePinNote: "Approximate public zone only",
  },
  errors: {
    incompleteCoordinates: "Both latitude and longitude are required.",
    invalidCoordinates: "Invalid search coordinates.",
    invalidSearchRadius: "Search radius must be between 1 and 200 km.",
    invalidAvailabilityFilter: "Invalid availability filter.",
  },
};

const kn: DiscoveryDictionary = {
  pageTitle: "ಹತ್ತಿರದ ಕೃಷಿ ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಿ",
  pageSubtitle:
    "ನಿಮ್ಮ ಜಮೀನಿನ ಹತ್ತಿರದ ಅಥವಾ ಬೇರೆ ಗ್ರಾಮ, ತಾಲೂಕು, ಜಿಲ್ಲೆಯ ಸುತ್ತಲಿನ ಕೃಷಿ ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಿ.",
  navLink: "ಕಾರ್ಮಿಕರ ಹುಡುಕಾಟ",
  privacyNotice:
    "ಗೌಪ್ಯತಾ ರಕ್ಷಣೆ ಸಕ್ರಿಯವಾಗಿದೆ: ಕಾರ್ಮಿಕರ ನಕ್ಷೆ ಗುರುತು ಮತ್ತು ದೂರವು ಅಂದಾಜು (~0.5–1.6 ಕಿ.ಮೀ.) ಮಾತ್ರ. ಖಾಸಗಿ ಮನೆಯ GPS, ಫೋನ್ ಮತ್ತು ಇಮೇಲ್ ಬಹಿರಂಗಪಡಿಸಲಾಗುವುದಿಲ್ಲ.",
  locationSummary: {
    activeCenterLabel: "ಹುಡುಕಾಟ ಕೇಂದ್ರ",
    myProfileCenter: "ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಸ್ಥಳ",
    customCenter: "ಆಯ್ಕೆಮಾಡಿದ ಕಸ್ಟಮ್ ಸ್ಥಳ",
    noCenterSaved: "ಇನ್ನೂ ಯಾವುದೇ ಹುಡುಕಾಟ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿಲ್ಲ",
    changeLocation: "ಹುಡುಕಾಟ ಸ್ಥಳ ಬದಲಾಯಿಸಿ",
    useMyLocation: "ನನ್ನ ಸ್ಥಳಕ್ಕೆ ಮರುಹೊಂದಿಸಿ",
    radiusLabel: "ವ್ಯಾಪ್ತಿ",
  },
  dialog: {
    title: "ಹುಡುಕಾಟ ಸ್ಥಳ ಮತ್ತು ವ್ಯಾಪ್ತಿ ಆಯ್ಕೆಮಾಡಿ",
    subtitle:
      "ಬೇರೆ ಗ್ರಾಮ, ತಾಲೂಕು, ಜಿಲ್ಲೆ, ರಾಜ್ಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ನಕ್ಷೆಯ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.",
    close: "ಮುಚ್ಚಿ",
    applyLocation: "ಈ ಸ್ಥಳದಲ್ಲಿ ಹುಡುಕಿ",
    useProfilePin: "ನನ್ನ ಪ್ರೊಫೈಲ್ ಸ್ಥಳ ಬಳಸಿ",
    stateLabel: "ರಾಜ್ಯ",
    districtLabel: "ಜಿಲ್ಲೆ",
    talukLabel: "ತಾಲೂಕು",
    villageLabel: "ಗ್ರಾಮ",
    anyOption: "ಆಯ್ಕೆಮಾಡಿ...",
    customRadiusLabel: "ಕಸ್ಟಮ್ ವ್ಯಾಪ್ತಿ (1–200 ಕಿ.ಮೀ.)",
    mapHint: "ಕಸ್ಟಮ್ ಹುಡುಕಾಟ ಕೇಂದ್ರವನ್ನು ಹೊಂದಿಸಲು ನಕ್ಷೆಯ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.",
    selectedPreview: "ಆಯ್ಕೆಮಾಡಿದ ಕೇಂದ್ರ",
    orPickOnMap: "ಅಥವಾ ಕೆಳಗಿನ ನಕ್ಷೆಯ ಮೇಲೆ ನೇರವಾಗಿ ಕ್ಲಿಕ್ ಮಾಡಿ",
  },
  filters: {
    title: "ಫಿಲ್ಟರ್‌ಗಳು",
    distancePresetLabel: "ಹುಡುಕಾಟ ವ್ಯಾಪ್ತಿ",
    workCategoriesLabel: "ಕೆಲಸದ ವಿಭಾಗಗಳು / ಕೌಶಲ್ಯಗಳು",
    availabilityLabel: "ಲಭ್ಯತೆ",
    allEligible: "ಎಲ್ಲಾ ಲಭ್ಯವಿರುವವರು",
    verifiedOnlyLabel: "ಪರಿಶೀಲಿತ ಪ್ರೊಫೈಲ್‌ಗಳು ಮಾತ್ರ",
    clearFilters: "ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ",
  },
  views: {
    listView: "ಪಟ್ಟಿ",
    mapView: "ನಕ್ಷೆ",
    splitView: "ಎರಡೂ",
  },
  results: {
    countSingle: "1 ಕಾರ್ಮಿಕರು ಸಿಕ್ಕಿದ್ದಾರೆ",
    countPlural: "ಕಾರ್ಮಿಕರು ಸಿಕ್ಕಿದ್ದಾರೆ",
    approxDistanceAway: "ದೂರದಲ್ಲಿ (ಅಂದಾಜು)",
    experienceYears: "ವರ್ಷಗಳ ಅನುಭವ",
    serviceRadius: "ಪ್ರಯಾಣ ವ್ಯಾಪ್ತಿ",
    preferredAreas: "ಆದ್ಯತೆಯ ಪ್ರದೇಶಗಳು",
    noWageListed: "ಕೂಲಿ ಮಾತುಕತೆಯ ಮೂಲಕ",
    loading: "ಹತ್ತಿರದ ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ...",
    emptyTitle: "ಈ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಹೊಂದಾಣಿಕೆಯಾಗುವ ಕಾರ್ಮಿಕರು ಕಂಡುಬಂದಿಲ್ಲ",
    emptyBody:
      "ಹುಡುಕಾಟ ವ್ಯಾಪ್ತಿಯನ್ನು ಹೆಚ್ಚಿಸಿ, ಫಿಲ್ಟರ್‌ಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ ಅಥವಾ ಹತ್ತಿರದ ತಾಲೂಕು/ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    needsLocationTitle: "ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಲು ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ",
    needsLocationBody:
      "ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಜಮೀನಿನ ಸ್ಥಳವನ್ನು ಉಳಿಸಿ ಅಥವಾ ಈಗಲೇ ಗ್ರಾಮ, ತಾಲೂಕು ಅಥವಾ ನಕ್ಷೆ ಪಿನ್ ಆಯ್ಕೆಮಾಡಿ.",
    goToProfileLocation: "ಪ್ರೊಫೈಲ್ ಸ್ಥಳ ಉಳಿಸಿ",
    previousPage: "ಹಿಂದಿನದು",
    nextPage: "ಮುಂದಿನದು",
    pageOf: "ಪುಟ",
    selectedWorkerPreview: "ಅಂದಾಜು ಕಾರ್ಮಿಕರ ಪ್ರದೇಶ ಪೂರ್ವವೀಕ್ಷಣೆ",
    closePreview: "ಮುಚ್ಚಿ",
    approximatePinNote: "ಅಂದಾಜು ಸಾರ್ವಜನಿಕ ವಲಯ ಮಾತ್ರ",
  },
  errors: {
    incompleteCoordinates: "ಅಕ್ಷಾಂಶ ಮತ್ತು ರೇಖಾಂಶ ಎರಡೂ ಅಗತ್ಯವಿದೆ.",
    invalidCoordinates: "ಅಮಾನ್ಯ ಹುಡುಕಾಟ ನಿರ್ದೇಶಾಂಕಗಳು.",
    invalidSearchRadius: "ಹುಡುಕಾಟ ವ್ಯಾಪ್ತಿ 1 ರಿಂದ 200 ಕಿ.ಮೀ. ಒಳಗಿರಬೇಕು.",
    invalidAvailabilityFilter: "ಅಮಾನ್ಯ ಲಭ್ಯತೆ ಫಿಲ್ಟರ್.",
  },
};

export const DISCOVERY_DICTIONARIES: Record<SupportedLanguage, DiscoveryDictionary> =
  {
    en,
    kn,
  };

export function getDiscoveryDictionary(
  lang: SupportedLanguage
): DiscoveryDictionary {
  return DISCOVERY_DICTIONARIES[lang] ?? DISCOVERY_DICTIONARIES.en;
}
