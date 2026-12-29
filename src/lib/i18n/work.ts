import type {
  BookingStatus,
  SupportedLanguage,
  WorkApplicationStatus,
  WorkDurationUnit,
  WorkPostStatus,
  WorkWageType,
} from "@/types";

export interface WorkDictionary {
  nav: {
    farmerWork: string;
    findWork: string;
    myApplications: string;
  };
  statuses: Record<WorkPostStatus, string>;
  applicationStatuses: Record<WorkApplicationStatus, string>;
  bookingStatuses: Record<BookingStatus, string>;
  wageTypes: Record<WorkWageType, string>;
  durationUnits: Record<WorkDurationUnit, string>;
  farmerDashboard: {
    title: string;
    subtitle: string;
    createButton: string;
    filterAll: string;
    emptyTitle: string;
    emptyBody: string;
    workersFilled: string;
    editPost: string;
    manageApplications: string;
    deleteDraft: string;
    closePost: string;
    pausePost: string;
    publishPost: string;
    markInProgress: string;
    markCompleted: string;
    confirmDelete: string;
  };
  form: {
    createTitle: string;
    createSubtitle: string;
    editTitle: string;
    editSubtitle: string;
    titleLabel: string;
    titlePlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    categoryLabel: string;
    requiredWorkersLabel: string;
    startDateLabel: string;
    durationValueLabel: string;
    durationUnitLabel: string;
    wageTypeLabel: string;
    wageAmountLabel: string;
    stateLabel: string;
    districtLabel: string;
    talukLabel: string;
    villageLabel: string;
    foodProvided: string;
    accommodationProvided: string;
    foodNotesLabel: string;
    foodNotesPlaceholder: string;
    imagesTitle: string;
    imagesHint: string;
    uploadImage: string;
    uploadingImage: string;
    removeImage: string;
    statusLabel: string;
    saveDraft: string;
    publishNow: string;
    saveChanges: string;
    saving: string;
    savedNotice: string;
    backToList: string;
  };
  applicationsManager: {
    title: string;
    subtitle: string;
    capacityLabel: string;
    capacityFullWarning: string;
    emptyTitle: string;
    emptyBody: string;
    accept: string;
    reject: string;
    cancelDecision: string;
    createBooking: string;
    bookingCreatedBadge: string;
    decisionNoteLabel: string;
    decisionNotePlaceholder: string;
    coverNoteLabel: string;
    proposedWageLabel: string;
    skillsLabel: string;
    experienceLabel: string;
    availabilityLabel: string;
    contactUnlockedLabel: string;
    backToPosts: string;
  };
  labourDiscovery: {
    title: string;
    subtitle: string;
    wageTypeFilterLabel: string;
    allWageTypes: string;
    workersNeeded: string;
    spotsLeft: string;
    foodBadge: string;
    stayBadge: string;
    viewDetails: string;
    appliedBadge: string;
    emptyTitle: string;
    emptyBody: string;
    privacyBanner: string;
  };
  workDetail: {
    backToDiscovery: string;
    postedBy: string;
    scheduleAndPay: string;
    startDate: string;
    duration: string;
    wage: string;
    workersRequired: string;
    foodAndStay: string;
    foodYes: string;
    foodNo: string;
    stayYes: string;
    stayNo: string;
    locationTitle: string;
    exactLocationUnlocked: string;
    approximateLocationOnly: string;
    applyTitle: string;
    applySubtitle: string;
    coverNoteLabel: string;
    coverNotePlaceholder: string;
    wageOverrideLabel: string;
    submitApplication: string;
    submittingApplication: string;
    applicationSubmitted: string;
    currentApplicationTitle: string;
    withdrawButton: string;
    withdrawing: string;
    withdrawnSuccess: string;
    capacityReachedNotice: string;
    cannotApplyOwnPost: string;
  };
  myApplications: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    browseWorkBtn: string;
    viewWorkBtn: string;
    withdrawBtn: string;
    bookingConfirmedPrefix: string;
    appliedOn: string;
    decisionNotePrefix: string;
  };
  errors: Record<string, string>;
}

const en: WorkDictionary = {
  nav: {
    farmerWork: "My Work Posts",
    findWork: "Find Work",
    myApplications: "My Applications",
  },
  statuses: {
    draft: "Draft",
    published: "Published",
    paused: "Paused",
    filled: "Filled",
    in_progress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    expired: "Expired",
  },
  applicationStatuses: {
    pending: "Pending",
    accepted: "Accepted",
    rejected: "Rejected",
    withdrawn: "Withdrawn",
  },
  bookingStatuses: {
    pending_confirmation: "Pending Confirmation",
    confirmed: "Booking Confirmed",
    in_progress: "Work In Progress",
    completed: "Booking Completed",
    cancelled: "Booking Cancelled",
    disputed: "Booking Disputed",
  },
  wageTypes: {
    daily: "Daily",
    hourly: "Hourly",
    fixed: "Fixed",
  },
  durationUnits: {
    hours: "Hours",
    days: "Days",
    weeks: "Weeks",
  },
  farmerDashboard: {
    title: "Farmer Work Management",
    subtitle: "Create work posts, manage worker capacity, and review labour applications.",
    createButton: "Create Work Post",
    filterAll: "All Statuses",
    emptyTitle: "No work posts created yet",
    emptyBody:
      "Post a farm work requirement to connect with nearby agricultural workers.",
    workersFilled: "workers accepted",
    editPost: "Edit Post",
    manageApplications: "Manage Applications",
    deleteDraft: "Delete Draft",
    closePost: "Cancel / Close",
    pausePost: "Pause",
    publishPost: "Publish",
    markInProgress: "Start Work",
    markCompleted: "Mark Completed",
    confirmDelete: "Delete this draft work post?",
  },
  form: {
    createTitle: "Create Farm Work Post",
    createSubtitle:
      "Specify required workers, wage terms, food/accommodation details, and work location.",
    editTitle: "Edit Work Post",
    editSubtitle:
      "Update work details, manage images, or adjust post status.",
    titleLabel: "Work Title",
    titlePlaceholder: "e.g. Paddy Transplanting for 5 Acres",
    descriptionLabel: "Work Description & Instructions",
    descriptionPlaceholder:
      "Describe crop stage, tools provided, reporting time, and field tasks.",
    categoryLabel: "Work Category",
    requiredWorkersLabel: "Required Workers",
    startDateLabel: "Work Start Date",
    durationValueLabel: "Expected Duration",
    durationUnitLabel: "Duration Unit",
    wageTypeLabel: "Wage Type",
    wageAmountLabel: "Wage Amount (INR)",
    stateLabel: "State",
    districtLabel: "District",
    talukLabel: "Taluk",
    villageLabel: "Village",
    foodProvided: "Food / meals provided",
    accommodationProvided: "Accommodation / stay provided",
    foodNotesLabel: "Food & Accommodation Details",
    foodNotesPlaceholder: "e.g. Lunch and tea provided on site; shared room available.",
    imagesTitle: "Work Site Images (Optional)",
    imagesHint: "JPEG, PNG, or WebP up to 5 MB each (maximum 5 images).",
    uploadImage: "Upload Image",
    uploadingImage: "Uploading...",
    removeImage: "Remove",
    statusLabel: "Work Post Status",
    saveDraft: "Save as Draft",
    publishNow: "Publish Work Post",
    saveChanges: "Save Changes",
    saving: "Saving...",
    savedNotice: "Work post saved successfully.",
    backToList: "Back to My Work Posts",
  },
  applicationsManager: {
    title: "Application Management",
    subtitle:
      "Review applicant profiles, skills, and availability; accept workers within capacity and create confirmed bookings.",
    capacityLabel: "Worker Capacity",
    capacityFullWarning:
      "Capacity filled: you cannot accept additional workers unless you cancel a prior acceptance or increase required workers.",
    emptyTitle: "No applications received yet",
    emptyBody:
      "Once your work post is published, nearby workers will be able to apply.",
    accept: "Accept",
    reject: "Reject",
    cancelDecision: "Cancel Acceptance",
    createBooking: "Create Booking",
    bookingCreatedBadge: "Booking Created",
    decisionNoteLabel: "Optional Note to Worker",
    decisionNotePlaceholder: "Reporting instructions or reason for decision",
    coverNoteLabel: "Applicant Note",
    proposedWageLabel: "Proposed Wage",
    skillsLabel: "Skills",
    experienceLabel: "Experience",
    availabilityLabel: "Availability",
    contactUnlockedLabel: "Contact Phone",
    backToPosts: "Back to Work Posts",
  },
  labourDiscovery: {
    title: "Find Farm Work Nearby",
    subtitle:
      "Discover published agricultural work posts around your location or search another village, taluk, or district.",
    wageTypeFilterLabel: "Wage Type",
    allWageTypes: "All Wage Types",
    workersNeeded: "workers needed",
    spotsLeft: "spots open",
    foodBadge: "Food Provided",
    stayBadge: "Stay Provided",
    viewDetails: "View Details & Apply",
    appliedBadge: "Applied",
    emptyTitle: "No open work posts found in this radius",
    emptyBody:
      "Try expanding the radius, clearing category or wage filters, or picking another search location.",
    privacyBanner:
      "Farmer exact GPS coordinates are protected until your application is accepted and location sharing is permitted.",
  },
  workDetail: {
    backToDiscovery: "Back to Work Discovery",
    postedBy: "Posted by",
    scheduleAndPay: "Schedule & Wage",
    startDate: "Start Date",
    duration: "Expected Duration",
    wage: "Wage",
    workersRequired: "Workers Filled",
    foodAndStay: "Food & Accommodation",
    foodYes: "Meals provided",
    foodNo: "Meals not provided",
    stayYes: "Accommodation provided",
    stayNo: "Accommodation not provided",
    locationTitle: "Work Location",
    exactLocationUnlocked: "Exact farm location shared with accepted worker",
    approximateLocationOnly:
      "Approximate public area shown; exact pin stays private until accepted.",
    applyTitle: "Apply for This Work",
    applySubtitle:
      "Submit your application cleanly. Duplicate applications for the same post are blocked.",
    coverNoteLabel: "Message to Farmer (Optional)",
    coverNotePlaceholder:
      "Share your relevant experience, availability, or team size.",
    wageOverrideLabel: "Expected Wage (Optional INR)",
    submitApplication: "Submit Application",
    submittingApplication: "Submitting...",
    applicationSubmitted: "Application submitted successfully.",
    currentApplicationTitle: "Your Application Status",
    withdrawButton: "Withdraw Application",
    withdrawing: "Withdrawing...",
    withdrawnSuccess: "Application withdrawn.",
    capacityReachedNotice: "All worker slots for this post are currently filled.",
    cannotApplyOwnPost: "Farmers cannot apply to their own work posts.",
  },
  myApplications: {
    title: "My Work Applications",
    subtitle: "Track application decisions, confirmed work bookings, and withdraw pending requests.",
    emptyTitle: "You have not applied to any work posts yet",
    emptyBody: "Browse nearby farm work opportunities and apply to get started.",
    browseWorkBtn: "Browse Nearby Work",
    viewWorkBtn: "View Work Post",
    withdrawBtn: "Withdraw",
    bookingConfirmedPrefix: "Booking",
    appliedOn: "Applied",
    decisionNotePrefix: "Farmer note",
  },
  errors: {
    invalidWorkTitle: "Work title must be between 4 and 140 characters.",
    invalidWorkDescription: "Description must be between 10 and 2,000 characters.",
    invalidWorkCategory: "Select a valid work category.",
    invalidRequiredWorkers: "Required workers must be between 1 and 500.",
    invalidStartDate: "Enter a valid start date (YYYY-MM-DD).",
    invalidDurationValue: "Expected duration must be between 1 and 365.",
    invalidDurationUnit: "Select hours, days, or weeks.",
    invalidWageType: "Select Daily, Hourly, or Fixed wage type.",
    invalidWageAmount: "Enter a valid wage amount greater than 0.",
    workLocationRequired: "Select the work location on the map.",
    invalidFoodNotes: "Food/accommodation notes must be 500 characters or fewer.",
    invalidWorkStatus: "Invalid work post status or transition.",
    invalidCoverNote: "Application note must be 1,000 characters or fewer.",
    invalidDecisionStatus: "Invalid application decision.",
    invalidDecisionNote: "Decision note must be 500 characters or fewer.",
    invalidWorkImageType: "Upload a valid JPEG, PNG, or WebP image.",
    workImageTooLarge: "Each work image must be 5 MB or smaller.",
  },
};

const kn: WorkDictionary = {
  nav: {
    farmerWork: "ನನ್ನ ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗಳು",
    findWork: "ಕೆಲಸ ಹುಡುಕಿ",
    myApplications: "ನನ್ನ ಅರ್ಜಿಗಳು",
  },
  statuses: {
    draft: "ಕರಡು",
    published: "ಪ್ರಕಟಿತ",
    paused: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ",
    filled: "ತುಂಬಿದೆ",
    in_progress: "ನಡೆಯುತ್ತಿದೆ",
    completed: "ಪೂರ್ಣಗೊಂಡಿದೆ",
    cancelled: "ರದ್ದುಗೊಂಡಿದೆ",
    expired: "ಅವಧಿ ಮುಗಿದಿದೆ",
  },
  applicationStatuses: {
    pending: "ಬಾಕಿ ಇದೆ",
    accepted: "ಸ್ವೀಕರಿಸಲಾಗಿದೆ",
    rejected: "ತಿರಸ್ಕರಿಸಲಾಗಿದೆ",
    withdrawn: "ಹಿಂಪಡೆಯಲಾಗಿದೆ",
  },
  bookingStatuses: {
    pending_confirmation: "ದೃಢೀಕರಣ ಬಾಕಿ ಇದೆ",
    confirmed: "ಬುಕಿಂಗ್ ದೃಢಪಟ್ಟಿದೆ",
    in_progress: "ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ",
    completed: "ಬುಕಿಂಗ್ ಪೂರ್ಣಗೊಂಡಿದೆ",
    cancelled: "ಬುಕಿಂಗ್ ರದ್ದಾಗಿದೆ",
    disputed: "ಬುಕಿಂಗ್ ವಿವಾದದಲ್ಲಿದೆ",
  },
  wageTypes: {
    daily: "ದಿನಗೂಲಿ",
    hourly: "ಗಂಟೆ ಕೂಲಿ",
    fixed: "ನಿಗದಿತ ಮೊತ್ತ",
  },
  durationUnits: {
    hours: "ಗಂಟೆಗಳು",
    days: "ದಿನಗಳು",
    weeks: "ವಾರಗಳು",
  },
  farmerDashboard: {
    title: "ರೈತ ಕೆಲಸದ ನಿರ್ವಹಣೆ",
    subtitle: "ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗಳನ್ನು ರಚಿಸಿ, ಕಾರ್ಮಿಕರ ಮಿತಿಯನ್ನು ನಿರ್ವಹಿಸಿ ಮತ್ತು ಅರ್ಜಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.",
    createButton: "ಹೊಸ ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಿ",
    filterAll: "ಎಲ್ಲಾ ಸ್ಥಿತಿಗಳು",
    emptyTitle: "ಇನ್ನೂ ಯಾವುದೇ ಕೆಲಸದ ಪೋಸ್ಟ್ ರಚಿಸಲಾಗಿಲ್ಲ",
    emptyBody: "ಹತ್ತಿರದ ಕೃಷಿ ಕಾರ್ಮಿಕರನ್ನು ತಲುಪಲು ಹೊಸ ಕೆಲಸದ ಅಗತ್ಯವನ್ನು ಪೋಸ್ಟ್ ಮಾಡಿ.",
    workersFilled: "ಕಾರ್ಮಿಕರು ಸ್ವೀಕೃತ",
    editPost: "ತಿದ್ದುಪಡಿ ಮಾಡಿ",
    manageApplications: "ಅರ್ಜಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ",
    deleteDraft: "ಕರಡು ಅಳಿಸಿ",
    closePost: "ರದ್ದುಮಾಡಿ / ಮುಚ್ಚಿ",
    pausePost: "ತಡೆಹಿಡಿ",
    publishPost: "ಪ್ರಕಟಿಸಿ",
    markInProgress: "ಕೆಲಸ ಪ್ರಾರಂಭಿಸಿ",
    markCompleted: "ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಿ",
    confirmDelete: "ಈ ಕರಡು ಕೆಲಸದ ಪೋಸ್ಟ್ ಅನ್ನು ಅಳಿಸಬೇಕೇ?",
  },
  form: {
    createTitle: "ಕೃಷಿ ಕೆಲಸದ ಪೋಸ್ಟ್ ರಚಿಸಿ",
    createSubtitle: "ಬೇಕಾದ ಕಾರ್ಮಿಕರು, ಕೂಲಿ, ಊಟ/ವಸತಿ ಮತ್ತು ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ.",
    editTitle: "ಕೆಲಸದ ಪೋಸ್ಟ್ ತಿದ್ದುಪಡಿ",
    editSubtitle: "ಕೆಲಸದ ವಿವರಗಳು, ಚಿತ್ರಗಳು ಅಥವಾ ಸ್ಥಿತಿಯನ್ನು ನವೀಕರಿಸಿ.",
    titleLabel: "ಕೆಲಸದ ಶೀರ್ಷಿಕೆ",
    titlePlaceholder: "ಉದಾ. 5 ಎಕರೆ ಭತ್ತ ನಾಟಿ ಕೆಲಸ",
    descriptionLabel: "ಕೆಲಸದ ವಿವರಣೆ ಮತ್ತು ಸೂಚನೆಗಳು",
    descriptionPlaceholder: "ಬೆಳೆ ಹಂತ, ಸಲಕರಣೆಗಳು, ಸಮಯ ಮತ್ತು ಜಮೀನು ಕೆಲಸದ ವಿವರ ಬರೆಯಿರಿ.",
    categoryLabel: "ಕೆಲಸದ ವಿಭಾಗ",
    requiredWorkersLabel: "ಬೇಕಾದ ಕಾರ್ಮಿಕರ ಸಂಖ್ಯೆ",
    startDateLabel: "ಕೆಲಸ ಪ್ರಾರಂಭ ದಿನಾಂಕ",
    durationValueLabel: "ಅಂದಾಜು ಅವಧಿ",
    durationUnitLabel: "ಅವಧಿಯ ಘಟಕ",
    wageTypeLabel: "ಕೂಲಿ ವಿಧ",
    wageAmountLabel: "ಕೂಲಿ ಮೊತ್ತ (INR)",
    stateLabel: "ರಾಜ್ಯ",
    districtLabel: "ಜಿಲ್ಲೆ",
    talukLabel: "ತಾಲೂಕು",
    villageLabel: "ಗ್ರಾಮ",
    foodProvided: "ಊಟ / ಆಹಾರ ಒದಗಿಸಲಾಗುತ್ತದೆ",
    accommodationProvided: "ವಸತಿ ಸೌಲಭ್ಯ ಒದಗಿಸಲಾಗುತ್ತದೆ",
    foodNotesLabel: "ಊಟ ಮತ್ತು ವಸತಿ ವಿವರ",
    foodNotesPlaceholder: "ಉದಾ. ಮಧ್ಯಾಹ್ನದ ಊಟ ಮತ್ತು ಚಹಾ ನೀಡಲಾಗುತ್ತದೆ.",
    imagesTitle: "ಕೆಲಸದ ಸ್ಥಳದ ಚಿತ್ರಗಳು (ಐಚ್ಛಿಕ)",
    imagesHint: "JPEG, PNG ಅಥವಾ WebP (ಪ್ರತಿ ಚಿತ್ರ ಗರಿಷ್ಠ 5 MB, ಒಟ್ಟು 5 ಚಿತ್ರಗಳು).",
    uploadImage: "ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    uploadingImage: "ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ...",
    removeImage: "ತೆಗೆದುಹಾಕಿ",
    statusLabel: "ಕೆಲಸದ ಪೋಸ್ಟ್ ಸ್ಥಿತಿ",
    saveDraft: "ಕರಡು ಆಗಿ ಉಳಿಸಿ",
    publishNow: "ಕೆಲಸ ಪ್ರಕಟಿಸಿ",
    saveChanges: "ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಿ",
    saving: "ಉಳಿಸಲಾಗುತ್ತಿದೆ...",
    savedNotice: "ಕೆಲಸದ ಪೋಸ್ಟ್ ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ.",
    backToList: "ನನ್ನ ಪೋಸ್ಟ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
  },
  applicationsManager: {
    title: "ಅರ್ಜಿ ನಿರ್ವಹಣೆ",
    subtitle: "ಅರ್ಜಿದಾರರ ಕೌಶಲ್ಯ, ಅನುಭವ ಮತ್ತು ಲಭ್ಯತೆ ಪರಿಶೀಲಿಸಿ ಸ್ವೀಕರಿಸಿ ಹಾಗೂ ಬುಕಿಂಗ್ ರಚಿಸಿ.",
    capacityLabel: "ಕಾರ್ಮಿಕರ ಸಾಮರ್ಥ್ಯ",
    capacityFullWarning:
      "ಸಾಮರ್ಥ್ಯ ತುಂಬಿದೆ: ಮತ್ತೊಬ್ಬರನ್ನು ಸ್ವೀಕರಿಸಲು ಹಿಂದಿನ ಸ್ವೀಕಾರ ರದ್ದುಮಾಡಿ ಅಥವಾ ಅಗತ್ಯ ಸಂಖ್ಯೆ ಹೆಚ್ಚಿಸಿ.",
    emptyTitle: "ಇನ್ನೂ ಯಾವುದೇ ಅರ್ಜಿಗಳು ಬಂದಿಲ್ಲ",
    emptyBody: "ನಿಮ್ಮ ಪೋಸ್ಟ್ ಪ್ರಕಟವಾದ ನಂತರ ಹತ್ತಿರದ ಕಾರ್ಮಿಕರು ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು.",
    accept: "ಸ್ವೀಕರಿಸಿ",
    reject: "ತಿರಸ್ಕರಿಸಿ",
    cancelDecision: "ಸ್ವೀಕಾರ ರದ್ದುಮಾಡಿ",
    createBooking: "ಬುಕಿಂಗ್ ರಚಿಸಿ",
    bookingCreatedBadge: "ಬುಕಿಂಗ್ ರಚಿಸಲಾಗಿದೆ",
    decisionNoteLabel: "ಕಾರ್ಮಿಕರಿಗೆ ಸೂಚನೆ (ಐಚ್ಛಿಕ)",
    decisionNotePlaceholder: "ವರದಿ ಸಮಯ ಅಥವಾ ನಿರ್ಧಾರದ ಕಾರಣ",
    coverNoteLabel: "ಅರ್ಜಿದಾರರ ಸಂದೇಶ",
    proposedWageLabel: "ಕೋರಿದ ಕೂಲಿ",
    skillsLabel: "ಕೌಶಲ್ಯಗಳು",
    experienceLabel: "ಅನುಭವ",
    availabilityLabel: "ಲಭ್ಯತೆ",
    contactUnlockedLabel: "ಸಂಪರ್ಕ ಸಂಖ್ಯೆ",
    backToPosts: "ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
  },
  labourDiscovery: {
    title: "ಹತ್ತಿರದ ಕೃಷಿ ಕೆಲಸ ಹುಡುಕಿ",
    subtitle: "ನಿಮ್ಮ ಸ್ಥಳದ ಸುತ್ತಮುತ್ತಲಿನ ಅಥವಾ ಬೇರೆ ಗ್ರಾಮ/ತಾಲೂಕಿನ ಪ್ರಕಟಿತ ಕೃಷಿ ಕೆಲಸಗಳನ್ನು ಹುಡುಕಿ.",
    wageTypeFilterLabel: "ಕೂಲಿ ವಿಧ",
    allWageTypes: "ಎಲ್ಲಾ ಕೂಲಿ ವಿಧಗಳು",
    workersNeeded: "ಕಾರ್ಮಿಕರು ಬೇಕು",
    spotsLeft: "ಸ್ಥಾನಗಳು ಖಾಲಿ",
    foodBadge: "ಊಟ ಲಭ್ಯ",
    stayBadge: "ವಸತಿ ಲಭ್ಯ",
    viewDetails: "ವಿವರ ನೋಡಿ ಮತ್ತು ಅರ್ಜಿ ಸಲ್ಲಿಸಿ",
    appliedBadge: "ಅರ್ಜಿ ಸಲ್ಲಿಸಲಾಗಿದೆ",
    emptyTitle: "ಈ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಯಾವುದೇ ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗಳು ಕಂಡುಬಂದಿಲ್ಲ",
    emptyBody: "ವ್ಯಾಪ್ತಿಯನ್ನು ಹೆಚ್ಚಿಸಿ, ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ ಅಥವಾ ಬೇರೆ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ.",
    privacyBanner:
      "ನಿಮ್ಮ ಅರ್ಜಿ ಸ್ವೀಕೃತವಾಗುವವರೆಗೆ ರೈತರ ನಿಖರ GPS ಸ್ಥಳವನ್ನು ಗೌಪ್ಯವಾಗಿ ಇಡಲಾಗುತ್ತದೆ.",
  },
  workDetail: {
    backToDiscovery: "ಕೆಲಸ ಹುಡುಕಾಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",
    postedBy: "ಪೋಸ್ಟ್ ಮಾಡಿದವರು",
    scheduleAndPay: "ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ಕೂಲಿ",
    startDate: "ಪ್ರಾರಂಭ ದಿನಾಂಕ",
    duration: "ಅಂದಾಜು ಅವಧಿ",
    wage: "ಕೂಲಿ",
    workersRequired: "ಕಾರ್ಮಿಕರ ಭರ್ತಿ",
    foodAndStay: "ಊಟ ಮತ್ತು ವಸತಿ",
    foodYes: "ಊಟ ಒದಗಿಸಲಾಗುತ್ತದೆ",
    foodNo: "ಊಟ ಒದಗಿಸಲಾಗುವುದಿಲ್ಲ",
    stayYes: "ವಸತಿ ಒದಗಿಸಲಾಗುತ್ತದೆ",
    stayNo: "ವಸತಿ ಒದಗಿಸಲಾಗುವುದಿಲ್ಲ",
    locationTitle: "ಕೆಲಸದ ಸ್ಥಳ",
    exactLocationUnlocked: "ಸ್ವೀಕೃತ ಕಾರ್ಮಿಕರಿಗೆ ನಿಖರ ಸ್ಥಳ ಹಂಚಲಾಗಿದೆ",
    approximateLocationOnly: "ಅಂದಾಜು ಸಾರ್ವಜನಿಕ ಪ್ರದೇಶ ತೋರಿಸಲಾಗಿದೆ; ಸ್ವೀಕಾರದವರೆಗೆ ನಿಖರ ಪಿನ್ ಖಾಸಗಿಯಾಗಿರುತ್ತದೆ.",
    applyTitle: "ಈ ಕೆಲಸಕ್ಕೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ",
    applySubtitle: "ಒಂದೇ ಪೋಸ್ಟ್‌ಗೆ ನಕಲಿ ಅರ್ಜಿಗಳನ್ನು ತಡೆಯಲಾಗುತ್ತದೆ.",
    coverNoteLabel: "ರೈತರಿಗೆ ಸಂದೇಶ (ಐಚ್ಛಿಕ)",
    coverNotePlaceholder: "ನಿಮ್ಮ ಅನುಭವ ಮತ್ತು ಲಭ್ಯತೆಯನ್ನು ತಿಳಿಸಿ.",
    wageOverrideLabel: "ನಿರೀಕ್ಷಿತ ಕೂಲಿ (ಐಚ್ಛಿಕ INR)",
    submitApplication: "ಅರ್ಜಿ ಸಲ್ಲಿಸಿ",
    submittingApplication: "ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ...",
    applicationSubmitted: "ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಸಲ್ಲಿಸಲಾಗಿದೆ.",
    currentApplicationTitle: "ನಿಮ್ಮ ಅರ್ಜಿಯ ಸ್ಥಿತಿ",
    withdrawButton: "ಅರ್ಜಿ ಹಿಂಪಡೆಯಿರಿ",
    withdrawing: "ಹಿಂಪಡೆಯಲಾಗುತ್ತಿದೆ...",
    withdrawnSuccess: "ಅರ್ಜಿಯನ್ನು ಹಿಂಪಡೆಯಲಾಗಿದೆ.",
    capacityReachedNotice: "ಈ ಪೋಸ್ಟ್‌ನ ಎಲ್ಲಾ ಕಾರ್ಮಿಕ ಸ್ಥಾನಗಳು ತುಂಬಿವೆ.",
    cannotApplyOwnPost: "ರೈತರು ತಮ್ಮದೇ ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
  },
  myApplications: {
    title: "ನನ್ನ ಕೆಲಸದ ಅರ್ಜಿಗಳು",
    subtitle: "ನಿಮ್ಮ ಅರ್ಜಿ ಸ್ಥಿತಿಗಳು, ದೃಢಪಟ್ಟ ಬುಕಿಂಗ್‌ಗಳು ಮತ್ತು ಬಾಕಿ ಅರ್ಜಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ.",
    emptyTitle: "ನೀವು ಇನ್ನೂ ಯಾವುದೇ ಕೆಲಸಕ್ಕೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿಲ್ಲ",
    emptyBody: "ಹತ್ತಿರದ ಕೃಷಿ ಕೆಲಸಗಳನ್ನು ಹುಡುಕಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.",
    browseWorkBtn: "ಕೆಲಸ ಹುಡುಕಿ",
    viewWorkBtn: "ಕೆಲಸದ ವಿವರ ನೋಡಿ",
    withdrawBtn: "ಹಿಂಪಡೆಯಿರಿ",
    bookingConfirmedPrefix: "ಬುಕಿಂಗ್",
    appliedOn: "ಅರ್ಜಿ ದಿನಾಂಕ",
    decisionNotePrefix: "ರೈತರ ಸೂಚನೆ",
  },
  errors: {
    invalidWorkTitle: "ಕೆಲಸದ ಶೀರ್ಷಿಕೆ 4 ರಿಂದ 140 ಅಕ್ಷರಗಳ ಒಳಗಿರಬೇಕು.",
    invalidWorkDescription: "ವಿವರಣೆ 10 ರಿಂದ 2,000 ಅಕ್ಷರಗಳ ಒಳಗಿರಬೇಕು.",
    invalidWorkCategory: "ಮಾನ್ಯವಾದ ಕೆಲಸದ ವಿಭಾಗ ಆಯ್ಕೆಮಾಡಿ.",
    invalidRequiredWorkers: "ಕಾರ್ಮಿಕರ ಸಂಖ್ಯೆ 1 ರಿಂದ 500 ಒಳಗಿರಬೇಕು.",
    invalidStartDate: "ಮಾನ್ಯ ಪ್ರಾರಂಭ ದಿನಾಂಕ ನಮೂದಿಸಿ (YYYY-MM-DD).",
    invalidDurationValue: "ಅವಧಿ 1 ರಿಂದ 365 ಒಳಗಿರಬೇಕು.",
    invalidDurationUnit: "ಗಂಟೆ, ದಿನ ಅಥವಾ ವಾರ ಆಯ್ಕೆಮಾಡಿ.",
    invalidWageType: "ದಿನಗೂಲಿ, ಗಂಟೆ ಕೂಲಿ ಅಥವಾ ನಿಗದಿತ ಮೊತ್ತ ಆಯ್ಕೆಮಾಡಿ.",
    invalidWageAmount: "0 ಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಮಾನ್ಯ ಕೂಲಿ ಮೊತ್ತ ನಮೂದಿಸಿ.",
    workLocationRequired: "ನಕ್ಷೆಯಲ್ಲಿ ಕೆಲಸದ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    invalidFoodNotes: "ಊಟ/ವಸತಿ ಟಿಪ್ಪಣಿ 500 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidWorkStatus: "ಅಮಾನ್ಯ ಕೆಲಸದ ಪೋಸ್ಟ್ ಸ್ಥಿತಿ.",
    invalidCoverNote: "ಅರ್ಜಿ ಸಂದೇಶ 1,000 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidDecisionStatus: "ಅಮಾನ್ಯ ಅರ್ಜಿ ನಿರ್ಧಾರ.",
    invalidDecisionNote: "ನಿರ್ಧಾರ ಟಿಪ್ಪಣಿ 500 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidWorkImageType: "JPEG, PNG ಅಥವಾ WebP ಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    workImageTooLarge: "ಪ್ರತಿ ಕೆಲಸದ ಚಿತ್ರ 5 MB ಅಥವಾ ಕಡಿಮೆ ಇರಬೇಕು.",
  },
};

export const WORK_DICTIONARIES: Record<SupportedLanguage, WorkDictionary> = {
  en,
  kn,
};

export function getWorkDictionary(lang: SupportedLanguage): WorkDictionary {
  return WORK_DICTIONARIES[lang] ?? WORK_DICTIONARIES.en;
}
