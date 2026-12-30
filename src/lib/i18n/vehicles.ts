import type {
  SupportedLanguage,
  VehicleBookingStatus,
  VehicleCategory,
  VehicleListingStatus,
} from "@/types";
import type { VehicleBookingAction } from "@/lib/vehicles/validation";

export interface VehicleDictionary {
  nav: {
    myVehicles: string;
    ownerBookings: string;
    findVehicles: string;
    farmerRentals: string;
  };
  categories: Record<VehicleCategory, string>;
  listingStatuses: Record<VehicleListingStatus, string>;
  bookingStatuses: Record<VehicleBookingStatus, string>;
  actions: Record<VehicleBookingAction, string>;
  filters: {
    all: string;
    upcoming: string;
    active: string;
    completed: string;
    cancelled: string;
  };
  ownerDashboard: {
    title: string;
    subtitle: string;
    createButton: string;
    emptyTitle: string;
    emptyBody: string;
    editBtn: string;
    pauseBtn: string;
    activateBtn: string;
    deleteBtn: string;
    confirmDelete: string;
    verifiedBadge: string;
    unverifiedBadge: string;
    manageBookingsBtn: string;
  };
  form: {
    createTitle: string;
    createSubtitle: string;
    editTitle: string;
    editSubtitle: string;
    categoryLabel: string;
    titleLabel: string;
    titlePlaceholder: string;
    brandLabel: string;
    modelLabel: string;
    yearLabel: string;
    capacityLabel: string;
    capacityPlaceholder: string;
    descriptionLabel: string;
    rateAmountLabel: string;
    rateUnitLabel: string;
    minHoursLabel: string;
    includesOperator: string;
    includesFuel: string;
    availabilityLabel: string;
    listingStatusLabel: string;
    photosTitle: string;
    photosHint: string;
    uploadPhoto: string;
    docsTitle: string;
    docsHint: string;
    regNumberLabel: string;
    docTypeLabel: string;
    uploadDoc: string;
    privateDocsCount: string;
    saveDraft: string;
    publishNow: string;
    saveChanges: string;
    savedNotice: string;
    backToList: string;
  };
  discovery: {
    title: string;
    subtitle: string;
    categoryFilterLabel: string;
    allCategories: string;
    priceUnitFilterLabel: string;
    allPriceUnits: string;
    verifiedOnly: string;
    operatorIncluded: string;
    fuelIncluded: string;
    viewDetails: string;
    emptyTitle: string;
    emptyBody: string;
    privacyBanner: string;
  };
  detail: {
    backToDiscovery: string;
    backToOwnerList: string;
    ownerLabel: string;
    pricingLabel: string;
    specsLabel: string;
    minHoursLabel: string;
    yearLabel: string;
    regVerificationLabel: string;
    regVerified: string;
    regUnverified: string;
    requestTitle: string;
    requestSubtitle: string;
    startAtLabel: string;
    endAtLabel: string;
    amountOverrideLabel: string;
    notesLabel: string;
    submitRequest: string;
    requestSent: string;
    cannotBookOwn: string;
    unavailableNotice: string;
    exactLocationUnlocked: string;
    approximateAreaOnly: string;
  };
  bookings: {
    ownerTitle: string;
    ownerSubtitle: string;
    farmerTitle: string;
    farmerSubtitle: string;
    emptyTitle: string;
    emptyBody: string;
    viewDetails: string;
    openChat: string;
    startAt: string;
    endAt: string;
    agreedRate: string;
    termsTitle: string;
    historyTitle: string;
    phoneUnlocked: string;
    phoneLockedNote: string;
    cancellationReason: string;
    rejectionReason: string;
    disputeReason: string;
  };
  dialogs: {
    cancelBtn: string;
    confirmBtn: string;
    reasonLabel: string;
    reasonPlaceholderShort: string;
    reasonPlaceholderDispute: string;
  };
  errors: Record<string, string>;
}

const en: VehicleDictionary = {
  nav: {
    myVehicles: "My Vehicles",
    ownerBookings: "Rental Bookings",
    findVehicles: "Find Vehicles",
    farmerRentals: "Vehicle Rentals",
  },
  categories: {
    tractor: "Tractor",
    harvester: "Harvester",
    jcb_excavator: "JCB / Excavator",
    trailer: "Trailer",
    transport_vehicle: "Transport Vehicle",
    sprayer: "Sprayer",
    other_machinery: "Other Agricultural Machinery",
  },
  listingStatuses: {
    draft: "Draft",
    active: "Active",
    paused: "Paused",
    archived: "Archived",
  },
  bookingStatuses: {
    pending: "Pending",
    accepted: "Accepted",
    rejected: "Rejected",
    confirmed: "Confirmed",
    in_progress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    disputed: "Disputed",
  },
  actions: {
    accept: "Accept Request",
    reject: "Reject Request",
    confirm: "Confirm Rental",
    start: "Start Rental",
    complete: "Mark Completed",
    cancel: "Cancel Rental",
    dispute: "Raise Dispute",
    resolve_complete: "Resolve Completed",
    resolve_cancel: "Resolve Cancelled",
  },
  filters: {
    all: "All",
    upcoming: "Upcoming",
    active: "Active",
    completed: "Completed",
    cancelled: "Cancelled / Rejected",
  },
  ownerDashboard: {
    title: "My Agricultural Vehicles",
    subtitle:
      "Create and manage machinery listings, rental pricing, availability, and private registration docs.",
    createButton: "Add Vehicle Listing",
    emptyTitle: "No vehicles listed yet",
    emptyBody:
      "Publish a tractor, harvester, sprayer, or transport vehicle so nearby farmers can request rentals.",
    editBtn: "Edit",
    pauseBtn: "Pause",
    activateBtn: "Activate",
    deleteBtn: "Delete",
    confirmDelete: "Delete this vehicle listing permanently?",
    verifiedBadge: "Registration Verified",
    unverifiedBadge: "Registration Pending Verification",
    manageBookingsBtn: "Rental Requests & Bookings",
  },
  form: {
    createTitle: "Add Vehicle Listing",
    createSubtitle:
      "Add vehicle specs, operating radius, pricing, public photos, and optional private registration docs.",
    editTitle: "Edit Vehicle Listing",
    editSubtitle: "Update pricing, availability, operating location, or photos.",
    categoryLabel: "Vehicle Category",
    titleLabel: "Listing Title",
    titlePlaceholder: "e.g. Mahindra 575 DI Tractor with Rotavator",
    brandLabel: "Brand",
    modelLabel: "Model",
    yearLabel: "Manufacturing Year",
    capacityLabel: "Capacity & Specifications",
    capacityPlaceholder: "e.g. 47 HP, 4WD, 6-ft rotavator / 500L tank",
    descriptionLabel: "Description & Operating Terms",
    rateAmountLabel: "Rental Price (INR)",
    rateUnitLabel: "Pricing Type",
    minHoursLabel: "Minimum Rental Hours",
    includesOperator: "Includes trained driver / operator",
    includesFuel: "Includes fuel cost",
    availabilityLabel: "Availability Status",
    listingStatusLabel: "Listing Status",
    photosTitle: "Vehicle Photos (Max 6, private bucket with signed URLs)",
    photosHint: "JPEG, PNG, or WebP up to 5 MB each.",
    uploadPhoto: "Upload Photo",
    docsTitle: "Private Registration Documents (Admin Verification Only)",
    docsHint:
      "Stored in strict owner/admin-only private bucket. Never shown publicly to farmers.",
    regNumberLabel: "Registration Number (Optional)",
    docTypeLabel: "Document Type",
    uploadDoc: "Upload Private Document",
    privateDocsCount: "private documents stored safely",
    saveDraft: "Save as Draft",
    publishNow: "Publish Listing",
    saveChanges: "Save Changes",
    savedNotice: "Vehicle listing saved cleanly.",
    backToList: "Back to My Vehicles",
  },
  discovery: {
    title: "Find Agricultural Vehicles Nearby",
    subtitle:
      "Browse tractors, harvesters, JCBs, trailers, and sprayers around your village or search another region.",
    categoryFilterLabel: "Vehicle Category",
    allCategories: "All Categories",
    priceUnitFilterLabel: "Pricing Unit",
    allPriceUnits: "All Pricing Units",
    verifiedOnly: "Registration Verified Only",
    operatorIncluded: "With Operator",
    fuelIncluded: "Fuel Included",
    viewDetails: "View & Request Rental",
    emptyTitle: "No available vehicles matched your search",
    emptyBody: "Expand the radius, adjust filters, or pick a nearby town/district.",
    privacyBanner:
      "Owner private home coordinates and registration documents are never exposed publicly.",
  },
  detail: {
    backToDiscovery: "Back to Vehicle Discovery",
    backToOwnerList: "Back to My Vehicles",
    ownerLabel: "Listed by",
    pricingLabel: "Rental Pricing",
    specsLabel: "Capacity & Specifications",
    minHoursLabel: "Min Booking",
    yearLabel: "Year",
    regVerificationLabel: "Registration Status",
    regVerified: "Verified by Platform",
    regUnverified: "Not Verified Yet",
    requestTitle: "Request Vehicle Rental",
    requestSubtitle:
      "Overlapping confirmed time windows for this vehicle are automatically prevented.",
    startAtLabel: "Rental Start Date & Time",
    endAtLabel: "Rental End Date & Time",
    amountOverrideLabel: "Proposed Rental Amount (Optional INR)",
    notesLabel: "Field Instructions / Crop Notes",
    submitRequest: "Send Rental Request",
    requestSent: "Rental request sent cleanly. Open booking details to track or chat.",
    cannotBookOwn: "Owners cannot book their own vehicles.",
    unavailableNotice: "This vehicle is not accepting rental requests right now.",
    exactLocationUnlocked: "Exact operating location shared for active booking",
    approximateAreaOnly: "Approximate service zone shown for privacy.",
  },
  bookings: {
    ownerTitle: "Vehicle Owner Rental Bookings",
    ownerSubtitle: "Accept or reject incoming requests, start active rentals, and track history.",
    farmerTitle: "My Vehicle Rental Bookings",
    farmerSubtitle: "Confirm accepted machinery rentals, view agreed terms, and coordinate in chat.",
    emptyTitle: "No vehicle rental bookings found",
    emptyBody: "Farmer rental requests and owner responses appear here.",
    viewDetails: "Rental Details",
    openChat: "Open Rental Chat",
    startAt: "Start",
    endAt: "End",
    agreedRate: "Agreed Rental",
    termsTitle: "Agreed Rental Terms Snapshot",
    historyTitle: "Rental Audit Log",
    phoneUnlocked: "Phone Number",
    phoneLockedNote: "Phone unlocks after owner acceptance / confirmation.",
    cancellationReason: "Cancellation Reason",
    rejectionReason: "Rejection Reason",
    disputeReason: "Dispute Reason",
  },
  dialogs: {
    cancelBtn: "Back",
    confirmBtn: "Confirm",
    reasonLabel: "Reason",
    reasonPlaceholderShort: "Provide clear reason (minimum 5 characters)",
    reasonPlaceholderDispute: "Describe the issue (minimum 10 characters)",
  },
  errors: {
    invalidVehicleCategory: "Select a valid agricultural vehicle category.",
    invalidVehicleTitle: "Listing title must be between 4 and 140 characters.",
    invalidVehicleBrand: "Brand must be between 2 and 60 characters.",
    invalidVehicleModel: "Model must be between 1 and 80 characters.",
    invalidVehicleDescription: "Description must be 10 to 2,000 characters.",
    invalidManufacturingYear: "Manufacturing year must be between 1970 and 2035.",
    invalidRentalRateAmount: "Enter a valid positive rental rate.",
    invalidRentalRateUnit: "Select a valid rental pricing unit.",
    invalidMinRentalHours: "Minimum rental hours must be between 1 and 720.",
    vehicleLocationRequired: "Select the vehicle operating location on the map.",
    invalidVehiclePhotoType: "Upload JPEG, PNG, or WebP images only.",
    vehiclePhotoTooLarge: "Each photo must be 5 MB or smaller.",
    invalidPrivateDocType: "Upload JPEG, PNG, WebP, or PDF documents only.",
    privateDocTooLarge: "Private document must be 5 MB or smaller.",
    invalidStartDateTime: "Enter a valid start date and time.",
    invalidEndDateTime: "End date/time must be after start date/time.",
    reasonRequiredFive: "Please provide a reason (at least 5 characters).",
    disputeReasonRequired: "Please describe the dispute (at least 10 characters).",
  },
};

const kn: VehicleDictionary = {
  nav: {
    myVehicles: "ನನ್ನ ವಾಹನಗಳು",
    ownerBookings: "ವಾಹನ ಬುಕಿಂಗ್‌ಗಳು",
    findVehicles: "ವಾಹನ ಹುಡುಕಿ",
    farmerRentals: "ವಾಹನ ಬಾಡಿಗೆ",
  },
  categories: {
    tractor: "ಟ್ರ್ಯಾಕ್ಟರ್",
    harvester: "ಹಾರ್ವೆಸ್ಟರ್",
    jcb_excavator: "ಜೆಸಿಬಿ / ಅಗೆಯುವ ಯಂತ್ರ",
    trailer: "ಟ್ರೇಲರ್",
    transport_vehicle: "ಸಾಗಣೆ ವಾಹನ",
    sprayer: "ಸಿಂಪಡಣೆ ಯಂತ್ರ",
    other_machinery: "ಇತರೆ ಕೃಷಿ ಯಂತ್ರೋಪಕರಣ",
  },
  listingStatuses: {
    draft: "ಕರಡು",
    active: "ಸಕ್ರಿಯ",
    paused: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ",
    archived: "ಆರ್ಕೈವ್",
  },
  bookingStatuses: {
    pending: "ಬಾಕಿ ಇದೆ",
    accepted: "ಸ್ವೀಕರಿಸಲಾಗಿದೆ",
    rejected: "ತಿರಸ್ಕರಿಸಲಾಗಿದೆ",
    confirmed: "ದೃಢಪಟ್ಟಿದೆ",
    in_progress: "ನಡೆಯುತ್ತಿದೆ",
    completed: "ಪೂರ್ಣಗೊಂಡಿದೆ",
    cancelled: "ರದ್ದಾಗಿದೆ",
    disputed: "ವಿವಾದದಲ್ಲಿದೆ",
  },
  actions: {
    accept: "ವಿನಂತಿ ಸ್ವೀಕರಿಸಿ",
    reject: "ವಿನಂತಿ ತಿರಸ್ಕರಿಸಿ",
    confirm: "ಬಾಡಿಗೆ ದೃಢಪಡಿಸಿ",
    start: "ಬಾಡಿಗೆ ಪ್ರಾರಂಭಿಸಿ",
    complete: "ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಿ",
    cancel: "ಬಾಡಿಗೆ ರದ್ದುಮಾಡಿ",
    dispute: "ವಿವಾದ ದಾಖಲಿಸಿ",
    resolve_complete: "ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಮುಗಿಸಿ",
    resolve_cancel: "ರದ್ದಾಗಿದೆ ಎಂದು ಮುಗಿಸಿ",
  },
  filters: {
    all: "ಎಲ್ಲಾ",
    upcoming: "ಮುಂಬರುವ",
    active: "ಸಕ್ರಿಯ",
    completed: "ಪೂರ್ಣಗೊಂಡ",
    cancelled: "ರದ್ದಾದ / ತಿರಸ್ಕೃತ",
  },
  ownerDashboard: {
    title: "ನನ್ನ ಕೃಷಿ ವಾಹನಗಳು",
    subtitle:
      "ನಿಮ್ಮ ಟ್ರ್ಯಾಕ್ಟರ್ ಮತ್ತು ಯಂತ್ರೋಪಕರಣಗಳ ಪಟ್ಟಿ, ಬಾಡಿಗೆ ದರ ಮತ್ತು ಖಾಸಗಿ ದಾಖಲೆಗಳನ್ನು ನಿರ್ವಹಿಸಿ.",
    createButton: "ಹೊಸ ವಾಹನ ಸೇರಿಸಿ",
    emptyTitle: "ಇನ್ನೂ ಯಾವುದೇ ವಾಹನವನ್ನು ಸೇರಿಸಲಾಗಿಲ್ಲ",
    emptyBody: "ರೈತರು ಬಾಡಿಗೆಗೆ ಪಡೆಯಲು ನಿಮ್ಮ ಟ್ರ್ಯಾಕ್ಟರ್ ಅಥವಾ ಯಂತ್ರವನ್ನು ಪ್ರಕಟಿಸಿ.",
    editBtn: "ತಿದ್ದುಪಡಿ",
    pauseBtn: "ತಡೆಹಿಡಿ",
    activateBtn: "ಸಕ್ರಿಯಗೊಳಿಸಿ",
    deleteBtn: "ಅಳಿಸಿ",
    confirmDelete: "ಈ ವಾಹನದ ಪಟ್ಟಿಯನ್ನು ಅಳಿಸಬೇಕೇ?",
    verifiedBadge: "ನೋಂದಣಿ ಪರಿಶೀಲಿತ",
    unverifiedBadge: "ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ",
    manageBookingsBtn: "ಬಾಡಿಗೆ ವಿನಂತಿಗಳು",
  },
  form: {
    createTitle: "ವಾಹನ ಪಟ್ಟಿ ಸೇರಿಸಿ",
    createSubtitle: "ವಾಹನದ ವಿವರ, ಸೇವಾ ವ್ಯಾಪ್ತಿ, ಬಾಡಿಗೆ ದರ ಮತ್ತು ಚಿತ್ರಗಳನ್ನು ಸೇರಿಸಿ.",
    editTitle: "ವಾಹನ ಪಟ್ಟಿ ತಿದ್ದುಪಡಿ",
    editSubtitle: "ದರ, ಲಭ್ಯತೆ, ಸ್ಥಳ ಅಥವಾ ಚಿತ್ರಗಳನ್ನು ನವೀಕರಿಸಿ.",
    categoryLabel: "ವಾಹನದ ವರ್ಗ",
    titleLabel: "ಶೀರ್ಷಿಕೆ",
    titlePlaceholder: "ಉದಾ. ಮಹೀಂದ್ರಾ 575 DI ಟ್ರ್ಯಾಕ್ಟರ್ ಮತ್ತು ರೋಟಾವೇಟರ್",
    brandLabel: "ಬ್ರ್ಯಾಂಡ್",
    modelLabel: "ಮಾದರಿ",
    yearLabel: "ತಯಾರಿಕಾ ವರ್ಷ",
    capacityLabel: "ಸಾಮರ್ಥ್ಯ ಮತ್ತು ವಿವರ",
    capacityPlaceholder: "ಉದಾ. 47 HP, 4WD, 6-ಅಡಿ ರೋಟಾವೇಟರ್",
    descriptionLabel: "ವಿವರಣೆ ಮತ್ತು ನಿಯಮಗಳು",
    rateAmountLabel: "ಬಾಡಿಗೆ ಮೊತ್ತ (INR)",
    rateUnitLabel: "ದರ ವಿಧ",
    minHoursLabel: "ಕನಿಷ್ಠ ಗಂಟೆಗಳು",
    includesOperator: "ಚಾಲಕ / ಆಪರೇಟರ್ ಸೇರಿದೆ",
    includesFuel: "ಇಂಧನ ವೆಚ್ಚ ಸೇರಿದೆ",
    availabilityLabel: "ಲಭ್ಯತೆ ಸ್ಥಿತಿ",
    listingStatusLabel: "ಪಟ್ಟಿ ಸ್ಥಿತಿ",
    photosTitle: "ವಾಹನದ ಚಿತ್ರಗಳು (ಗರಿಷ್ಠ 6)",
    photosHint: "JPEG, PNG ಅಥವಾ WebP (ಗರಿಷ್ಠ 5 MB).",
    uploadPhoto: "ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    docsTitle: "ಖಾಸಗಿ ನೋಂದಣಿ ದಾಖಲೆಗಳು (ನಿರ್ವಾಹಕರಿಗೆ ಮಾತ್ರ)",
    docsHint: "ಸಾರ್ವಜನಿಕವಾಗಿ ರೈತರಿಗೆ ತೋರಿಸಲಾಗುವುದಿಲ್ಲ.",
    regNumberLabel: "ನೋಂದಣಿ ಸಂಖ್ಯೆ (ಐಚ್ಛಿಕ)",
    docTypeLabel: "ದಾಖಲೆ ವಿಧ",
    uploadDoc: "ಖಾಸಗಿ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    privateDocsCount: "ಖಾಸಗಿ ದಾಖಲೆಗಳು ಉಳಿಸಲಾಗಿದೆ",
    saveDraft: "ಕರಡು ಉಳಿಸಿ",
    publishNow: "ವಾಹನ ಪ್ರಕಟಿಸಿ",
    saveChanges: "ಬದಲಾವಣೆ ಉಳಿಸಿ",
    savedNotice: "ವಾಹನ ಮಾಹಿತಿ ಉಳಿಸಲಾಗಿದೆ.",
    backToList: "ನನ್ನ ವಾಹನಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
  },
  discovery: {
    title: "ಹತ್ತಿರದ ಕೃಷಿ ವಾಹನಗಳನ್ನು ಹುಡುಕಿ",
    subtitle: "ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್, ಜೆಸಿಬಿ ಮತ್ತು ಸಾಗಣೆ ವಾಹನಗಳನ್ನು ಹುಡುಕಿ.",
    categoryFilterLabel: "ವಾಹನ ವರ್ಗ",
    allCategories: "ಎಲ್ಲಾ ವರ್ಗಗಳು",
    priceUnitFilterLabel: "ದರ ವಿಧ",
    allPriceUnits: "ಎಲ್ಲಾ ದರಗಳು",
    verifiedOnly: "ಪರಿಶೀಲಿತ ವಾಹನಗಳು ಮಾತ್ರ",
    operatorIncluded: "ಚಾಲಕ ಲಭ್ಯ",
    fuelIncluded: "ಇಂಧನ ಸೇರಿದೆ",
    viewDetails: "ವಿವರ ನೋಡಿ ಮತ್ತು ಬುಕ್ ಮಾಡಿ",
    emptyTitle: "ಈ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಯಾವುದೇ ವಾಹನ ಕಂಡುಬಂದಿಲ್ಲ",
    emptyBody: "ವ್ಯಾಪ್ತಿಯನ್ನು ಹೆಚ್ಚಿಸಿ ಅಥವಾ ಫಿಲ್ಟರ್ ಬದಲಾಯಿಸಿ.",
    privacyBanner:
      "ಮಾಲೀಕರ ಖಾಸಗಿ ನಿಖರ GPS ಮತ್ತು ನೋಂದಣಿ ದಾಖಲೆಗಳನ್ನು ಗೌಪ್ಯವಾಗಿ ಇಡಲಾಗುತ್ತದೆ.",
  },
  detail: {
    backToDiscovery: "ವಾಹನ ಹುಡುಕಾಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",
    backToOwnerList: "ನನ್ನ ವಾಹನಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
    ownerLabel: "ಮಾಲೀಕರು",
    pricingLabel: "ಬಾಡಿಗೆ ದರ",
    specsLabel: "ಸಾಮರ್ಥ್ಯ ಮತ್ತು ವಿವರ",
    minHoursLabel: "ಕನಿಷ್ಠ ಬುಕಿಂಗ್",
    yearLabel: "ವರ್ಷ",
    regVerificationLabel: "ನೋಂದಣಿ ಸ್ಥಿತಿ",
    regVerified: "ಪರಿಶೀಲಿತವಾಗಿದೆ",
    regUnverified: "ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ",
    requestTitle: "ವಾಹನ ಬಾಡಿಗೆಗೆ ವಿನಂತಿಸಿ",
    requestSubtitle: "ಒಂದೇ ಸಮಯದಲ್ಲಿ ಎರಡು ದೃಢಪಟ್ಟ ಬುಕಿಂಗ್‌ಗಳನ್ನು ತಡೆಯಲಾಗುತ್ತದೆ.",
    startAtLabel: "ಪ್ರಾರಂಭ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ",
    endAtLabel: "ಮುಕ್ತಾಯ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ",
    amountOverrideLabel: "ಕೋರಿದ ಬಾಡಿಗೆ ಮೊತ್ತ (ಐಚ್ಛಿಕ)",
    notesLabel: "ಜಮೀನು ಮತ್ತು ಬೆಳೆ ವಿವರ",
    submitRequest: "ಬಾಡಿಗೆ ವಿನಂತಿ ಕಳುಹಿಸಿ",
    requestSent: "ಬಾಡಿಗೆ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ.",
    cannotBookOwn: "ಮಾಲೀಕರು ತಮ್ಮದೇ ವಾಹನ ಬುಕ್ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    unavailableNotice: "ಈ ವಾಹನ ಪ್ರಸ್ತುತ ಬಾಡಿಗೆಗೆ ಲಭ್ಯವಿಲ್ಲ.",
    exactLocationUnlocked: "ಸಕ್ರಿಯ ಬುಕಿಂಗ್‌ಗೆ ನಿಖರ ಸ್ಥಳ ಹಂಚಲಾಗಿದೆ",
    approximateAreaOnly: "ಗೌಪ್ಯತೆಗಾಗಿ ಅಂದಾಜು ಪ್ರದೇಶ ತೋರಿಸಲಾಗಿದೆ.",
  },
  bookings: {
    ownerTitle: "ವಾಹನ ಮಾಲೀಕರ ಬುಕಿಂಗ್‌ಗಳು",
    ownerSubtitle: "ವಿನಂತಿಗಳನ್ನು ಸ್ವೀಕರಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ ಮತ್ತು ಬಾಡಿಗೆ ನಿರ್ವಹಿಸಿ.",
    farmerTitle: "ನನ್ನ ವಾಹನ ಬಾಡಿಗೆ ಬುಕಿಂಗ್‌ಗಳು",
    farmerSubtitle: "ಸ್ವೀಕೃತ ವಾಹನ ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ ಮತ್ತು ಚಾಟ್ ಮೂಲಕ ಸಂಪರ್ಕಿಸಿ.",
    emptyTitle: "ಯಾವುದೇ ವಾಹನ ಬುಕಿಂಗ್‌ಗಳು ಕಂಡುಬಂದಿಲ್ಲ",
    emptyBody: "ರೈತರ ಬಾಡಿಗೆ ವಿನಂತಿಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.",
    viewDetails: "ವಿವರ ನೋಡಿ",
    openChat: "ಬಾಡಿಗೆ ಚಾಟ್ ತೆರೆಯಿರಿ",
    startAt: "ಪ್ರಾರಂಭ",
    endAt: "ಮುಕ್ತಾಯ",
    agreedRate: "ಒಪ್ಪಿದ ಬಾಡಿಗೆ",
    termsTitle: "ಒಪ್ಪಿದ ಬಾಡಿಗೆ ನಿಯಮಗಳು",
    historyTitle: "ಸ್ಥಿತಿ ಇತಿಹಾಸ",
    phoneUnlocked: "ಸಂಪರ್ಕ ಸಂಖ್ಯೆ",
    phoneLockedNote: "ಸ್ವೀಕಾರದ ನಂತರ ಮಾತ್ರ ಫೋನ್ ಸಂಖ್ಯೆ ಕಾಣಿಸುತ್ತದೆ.",
    cancellationReason: "ರದ್ದತಿ ಕಾರಣ",
    rejectionReason: "ತಿರಸ್ಕರಣೆ ಕಾರಣ",
    disputeReason: "ವಿವಾದ ಕಾರಣ",
  },
  dialogs: {
    cancelBtn: "ಹಿಂದೆ",
    confirmBtn: "ದೃಢಪಡಿಸಿ",
    reasonLabel: "ಕಾರಣ",
    reasonPlaceholderShort: "ಸ್ಪಷ್ಟ ಕಾರಣ ನೀಡಿ (ಕನಿಷ್ಠ 5 ಅಕ್ಷರ)",
    reasonPlaceholderDispute: "ವಿವಾದದ ವಿವರ ಬರೆಯಿರಿ (ಕನಿಷ್ಠ 10 ಅಕ್ಷರ)",
  },
  errors: {
    invalidVehicleCategory: "ಮಾನ್ಯವಾದ ವಾಹನ ವರ್ಗ ಆಯ್ಕೆಮಾಡಿ.",
    invalidVehicleTitle: "ಶೀರ್ಷಿಕೆ 4 ರಿಂದ 140 ಅಕ್ಷರಗಳ ಒಳಗಿರಬೇಕು.",
    invalidVehicleBrand: "ಬ್ರ್ಯಾಂಡ್ 2 ರಿಂದ 60 ಅಕ್ಷರಗಳ ಒಳಗಿರಬೇಕು.",
    invalidVehicleModel: "ಮಾದರಿ 1 ರಿಂದ 80 ಅಕ್ಷರಗಳ ಒಳಗಿರಬೇಕು.",
    invalidVehicleDescription: "ವಿವರಣೆ 10 ರಿಂದ 2,000 ಅಕ್ಷರಗಳ ಒಳಗಿರಬೇಕು.",
    invalidManufacturingYear: "ತಯಾರಿಕಾ ವರ್ಷ 1970 ರಿಂದ 2035 ಒಳಗಿರಬೇಕು.",
    invalidRentalRateAmount: "ಮಾನ್ಯವಾದ ಬಾಡಿಗೆ ಮೊತ್ತ ನಮೂದಿಸಿ.",
    invalidRentalRateUnit: "ಮಾನ್ಯ ದರ ವಿಧ ಆಯ್ಕೆಮಾಡಿ.",
    invalidMinRentalHours: "ಕನಿಷ್ಠ ಗಂಟೆಗಳು 1 ರಿಂದ 720 ಒಳಗಿರಬೇಕು.",
    vehicleLocationRequired: "ನಕ್ಷೆಯಲ್ಲಿ ವಾಹನದ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ.",
    invalidVehiclePhotoType: "JPEG, PNG ಅಥವಾ WebP ಚಿತ್ರ ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    vehiclePhotoTooLarge: "ಪ್ರತಿ ಚಿತ್ರ 5 MB ಅಥವಾ ಕಡಿಮೆ ಇರಬೇಕು.",
    invalidPrivateDocType: "JPEG, PNG, WebP ಅಥವಾ PDF ದಾಖಲೆ ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    privateDocTooLarge: "ದಾಖಲೆ 5 MB ಅಥವಾ ಕಡಿಮೆ ಇರಬೇಕು.",
    invalidStartDateTime: "ಮಾನ್ಯ ಪ್ರಾರಂಭ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ ನೀಡಿ.",
    invalidEndDateTime: "ಮುಕ್ತಾಯ ಸಮಯ ಪ್ರಾರಂಭ ಸಮಯದ ನಂತರವಿರಬೇಕು.",
    reasonRequiredFive: "ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 5 ಅಕ್ಷರಗಳ ಕಾರಣ ನೀಡಿ.",
    disputeReasonRequired: "ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 10 ಅಕ್ಷರಗಳ ವಿವಾದ ವಿವರ ನೀಡಿ.",
  },
};

export const VEHICLE_DICTIONARIES: Record<SupportedLanguage, VehicleDictionary> = {
  en,
  kn,
};

export function getVehicleDictionary(lang: SupportedLanguage): VehicleDictionary {
  return VEHICLE_DICTIONARIES[lang] ?? VEHICLE_DICTIONARIES.en;
}
