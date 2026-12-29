import type { BookingStatus, SupportedLanguage } from "@/types";
import type { BookingAction } from "@/lib/booking/validation";

export interface BookingDictionary {
  nav: {
    bookings: string;
  };
  statuses: Record<BookingStatus, string>;
  filters: {
    all: string;
    upcoming: string;
    active: string;
    completed: string;
    cancelled: string;
  };
  dashboard: {
    farmerTitle: string;
    farmerSubtitle: string;
    labourTitle: string;
    labourSubtitle: string;
    emptyTitle: string;
    emptyBody: string;
    viewWorkPosts: string;
    findWork: string;
    viewDetails: string;
    agreedWage: string;
    startDate: string;
    duration: string;
    workersCount: string;
    counterpartLabel: string;
    awaitingCounterpart: string;
    realtimeActiveLabel: string;
    refreshBtn: string;
  };
  detail: {
    backToBookings: string;
    viewWorkPost: string;
    bookingSummaryTitle: string;
    counterpartTitle: string;
    termsTitle: string;
    agreedTermsFallback: string;
    timestampsTitle: string;
    historyTitle: string;
    createdAt: string;
    farmerConfirmedAt: string;
    labourConfirmedAt: string;
    confirmedAt: string;
    startedAt: string;
    completedAt: string;
    cancelledAt: string;
    disputedAt: string;
    pendingLabel: string;
    cancellationReasonLabel: string;
    disputeReasonLabel: string;
    phoneUnlocked: string;
    phoneLockedNote: string;
    exactLocationUnlocked: string;
    approximateLocationNote: string;
    noEventsYet: string;
    actionsTitle: string;
    awaitingLabourConfirmHint: string;
    awaitingFarmerConfirmHint: string;
  };
  actions: Record<BookingAction, string>;
  dialogs: {
    cancelBtn: string;
    confirmSubmitBtn: string;
    reasonLabel: string;
    reasonPlaceholderCancel: string;
    reasonPlaceholderDispute: string;
    confirm: {
      title: string;
      body: string;
    };
    decline: {
      title: string;
      body: string;
    };
    start: {
      title: string;
      body: string;
    };
    complete: {
      title: string;
      body: string;
    };
    cancel: {
      title: string;
      body: string;
    };
    dispute: {
      title: string;
      body: string;
    };
    resolve_complete: {
      title: string;
      body: string;
    };
    resolve_cancel: {
      title: string;
      body: string;
    };
  };
  notifications: {
    title: string;
    unreadBadge: string;
    markAllRead: string;
    markRead: string;
    empty: string;
  };
  errors: Record<string, string>;
}

const en: BookingDictionary = {
  nav: {
    bookings: "Bookings",
  },
  statuses: {
    pending_confirmation: "Pending Confirmation",
    confirmed: "Confirmed",
    in_progress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    disputed: "Disputed",
  },
  filters: {
    all: "All",
    upcoming: "Upcoming",
    active: "Active",
    completed: "Completed",
    cancelled: "Cancelled",
  },
  dashboard: {
    farmerTitle: "Farmer Work Bookings",
    farmerSubtitle:
      "Track confirmed workers, start field work, mark completions, and review booking history.",
    labourTitle: "My Work Bookings",
    labourSubtitle:
      "Confirm or decline incoming farm bookings, view work terms, and track work progress.",
    emptyTitle: "No bookings in this view yet",
    emptyBody:
      "Accepted work applications automatically generate a booking awaiting confirmation.",
    viewWorkPosts: "Manage Work Posts",
    findWork: "Find Farm Work",
    viewDetails: "View Booking Details",
    agreedWage: "Agreed Wage",
    startDate: "Start Date",
    duration: "Duration",
    workersCount: "Workers",
    counterpartLabel: "With",
    awaitingCounterpart: "Awaiting worker confirmation",
    realtimeActiveLabel: "Live status sync enabled",
    refreshBtn: "Refresh",
  },
  detail: {
    backToBookings: "Back to Bookings",
    viewWorkPost: "View Work Post",
    bookingSummaryTitle: "Booking Terms & Schedule",
    counterpartTitle: "Counterpart Profile",
    termsTitle: "Agreed Work Terms",
    agreedTermsFallback: "Standard agricultural work terms from accepted post.",
    timestampsTitle: "Booking Milestones",
    historyTitle: "Status History & Audit Log",
    createdAt: "Created",
    farmerConfirmedAt: "Farmer Confirmed",
    labourConfirmedAt: "Worker Confirmed",
    confirmedAt: "Booking Confirmed",
    startedAt: "Work Started",
    completedAt: "Completed",
    cancelledAt: "Cancelled",
    disputedAt: "Disputed",
    pendingLabel: "Pending",
    cancellationReasonLabel: "Cancellation Reason",
    disputeReasonLabel: "Dispute Reason",
    phoneUnlocked: "Contact Number",
    phoneLockedNote:
      "Phone number unlocks once both parties confirm the booking.",
    exactLocationUnlocked: "Exact work location unlocked for confirmed participants",
    approximateLocationNote:
      "Approximate location shown until booking confirmation and exact location sharing are active.",
    noEventsYet: "No status events recorded yet.",
    actionsTitle: "Booking Actions",
    awaitingLabourConfirmHint:
      "You have confirmed this booking. Waiting for the labourer to confirm or decline.",
    awaitingFarmerConfirmHint:
      "Worker confirmed. Waiting for farmer confirmation.",
  },
  actions: {
    confirm: "Confirm Booking",
    decline: "Decline Booking",
    start: "Start Work",
    complete: "Mark Completed",
    cancel: "Cancel Booking",
    dispute: "Raise Dispute",
    resolve_complete: "Resolve as Completed",
    resolve_cancel: "Resolve as Cancelled",
  },
  dialogs: {
    cancelBtn: "Back",
    confirmSubmitBtn: "Confirm Action",
    reasonLabel: "Reason",
    reasonPlaceholderCancel:
      "Enter reason for cancelling or declining (minimum 5 characters)",
    reasonPlaceholderDispute:
      "Describe the issue clearly (minimum 10 characters)",
    confirm: {
      title: "Confirm Booking",
      body: "Confirm this farm work booking using the agreed wage, schedule, and work terms.",
    },
    decline: {
      title: "Decline Booking Offer",
      body: "Declining will cancel the booking and release your reserved worker slot back to the farmer.",
    },
    start: {
      title: "Start Booked Work",
      body: "Mark this confirmed booking as In Progress and notify the assigned worker.",
    },
    complete: {
      title: "Mark Work Completed",
      body: "Mark this work booking as Completed and notify the other party.",
    },
    cancel: {
      title: "Cancel Booking",
      body: "Please provide a clear reason. Cancelling before work begins frees the slot for the work post.",
    },
    dispute: {
      title: "Raise Booking Dispute",
      body: "Flagging a dispute locks unilateral completion/cancellation and notifies both participants.",
    },
    resolve_complete: {
      title: "Resolve Dispute as Completed",
      body: "Administrator action to finalize this disputed booking as Completed.",
    },
    resolve_cancel: {
      title: "Resolve Dispute as Cancelled",
      body: "Administrator action to close this disputed booking as Cancelled.",
    },
  },
  notifications: {
    title: "Booking Notifications",
    unreadBadge: "unread",
    markAllRead: "Mark all read",
    markRead: "Mark read",
    empty: "No booking notifications yet.",
  },
  errors: {
    bookingApplicationRequired: "Application ID is required.",
    invalidBookingWorkerCount: "Worker count must be between 1 and 500.",
    invalidBookingTerms: "Agreed terms must be 1,000 characters or fewer.",
    invalidBookingNotes: "Notes must be 500 characters or fewer.",
    invalidBookingAction: "Unsupported booking action.",
    cancellationReasonRequired:
      "Please provide a cancellation/decline reason (at least 5 characters).",
    disputeReasonRequired:
      "Please describe the dispute (at least 10 characters).",
    reasonTooLong: "Reason must be 500 characters or fewer.",
    invalidBookingStatus: "Invalid booking status.",
  },
};

const kn: BookingDictionary = {
  nav: {
    bookings: "ಬುಕಿಂಗ್‌ಗಳು",
  },
  statuses: {
    pending_confirmation: "ದೃಢೀಕರಣ ಬಾಕಿ ಇದೆ",
    confirmed: "ದೃಢಪಟ್ಟಿದೆ",
    in_progress: "ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ",
    completed: "ಪೂರ್ಣಗೊಂಡಿದೆ",
    cancelled: "ರದ್ದಾಗಿದೆ",
    disputed: "ವಿವಾದದಲ್ಲಿದೆ",
  },
  filters: {
    all: "ಎಲ್ಲಾ",
    upcoming: "ಮುಂಬರುವ",
    active: "ಸಕ್ರಿಯ",
    completed: "ಪೂರ್ಣಗೊಂಡ",
    cancelled: "ರದ್ದಾದ",
  },
  dashboard: {
    farmerTitle: "ರೈತ ಕೆಲಸದ ಬುಕಿಂಗ್‌ಗಳು",
    farmerSubtitle:
      "ದೃಢಪಟ್ಟ ಕಾರ್ಮಿಕರನ್ನು ಪರಿಶೀಲಿಸಿ, ಕೆಲಸ ಪ್ರಾರಂಭಿಸಿ, ಪೂರ್ಣಗೊಳಿಸಿ ಮತ್ತು ಇತಿಹಾಸ ನೋಡಿ.",
    labourTitle: "ನನ್ನ ಕೆಲಸದ ಬುಕಿಂಗ್‌ಗಳು",
    labourSubtitle:
      "ಬಂದಿರುವ ಕೆಲಸದ ಬುಕಿಂಗ್‌ಗಳನ್ನು ದೃಢೀಕರಿಸಿ ಅಥವಾ ನಿರಾಕರಿಸಿ, ನಿಯಮಗಳು ಮತ್ತು ಪ್ರಗತಿ ನೋಡಿ.",
    emptyTitle: "ಈ ವಿಭಾಗದಲ್ಲಿ ಇನ್ನೂ ಬುಕಿಂಗ್‌ಗಳಿಲ್ಲ",
    emptyBody:
      "ಸ್ವೀಕೃತ ಕೆಲಸದ ಅರ್ಜಿಗಳು ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯುತ್ತಿರುವ ಬುಕಿಂಗ್ ಅನ್ನು ರಚಿಸುತ್ತವೆ.",
    viewWorkPosts: "ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗಳು",
    findWork: "ಕೆಲಸ ಹುಡುಕಿ",
    viewDetails: "ಬುಕಿಂಗ್ ವಿವರ ನೋಡಿ",
    agreedWage: "ಒಪ್ಪಿದ ಕೂಲಿ",
    startDate: "ಪ್ರಾರಂಭ ದಿನಾಂಕ",
    duration: "ಅವಧಿ",
    workersCount: "ಕಾರ್ಮಿಕರು",
    counterpartLabel: "ಜೊತೆಗೆ",
    awaitingCounterpart: "ಕಾರ್ಮಿಕರ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ",
    realtimeActiveLabel: "ನೇರ ಸ್ಥಿತಿ ಸಿಂಕ್ ಸಕ್ರಿಯವಾಗಿದೆ",
    refreshBtn: "ರಿಫ್ರೆಶ್",
  },
  detail: {
    backToBookings: "ಬುಕಿಂಗ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
    viewWorkPost: "ಕೆಲಸದ ಪೋಸ್ಟ್ ನೋಡಿ",
    bookingSummaryTitle: "ಬುಕಿಂಗ್ ನಿಯಮಗಳು ಮತ್ತು ವೇಳಾಪಟ್ಟಿ",
    counterpartTitle: "ಸಹಭಾಗಿಯ ವಿವರಗಳು",
    termsTitle: "ಒಪ್ಪಿದ ಕೆಲಸದ ನಿಯಮಗಳು",
    agreedTermsFallback: "ಸ್ವೀಕೃತ ಕೆಲಸದ ಪೋಸ್ಟ್‌ನ ಪ್ರಕಾರ ನಿಯಮಗಳು.",
    timestampsTitle: "ಬುಕಿಂಗ್ ಹಂತಗಳು",
    historyTitle: "ಸ್ಥಿತಿ ಇತಿಹಾಸ",
    createdAt: "ರಚಿಸಲಾಗಿದೆ",
    farmerConfirmedAt: "ರೈತ ದೃಢಪಡಿಸಿದ ಸಮಯ",
    labourConfirmedAt: "ಕಾರ್ಮಿಕ ದೃಢಪಡಿಸಿದ ಸಮಯ",
    confirmedAt: "ದೃಢಪಟ್ಟ ಸಮಯ",
    startedAt: "ಕೆಲಸ ಪ್ರಾರಂಭ",
    completedAt: "ಪೂರ್ಣಗೊಂಡ ಸಮಯ",
    cancelledAt: "ರದ್ದಾದ ಸಮಯ",
    disputedAt: "ವಿವಾದ ಸಮಯ",
    pendingLabel: "ಬಾಕಿ ಇದೆ",
    cancellationReasonLabel: "ರದ್ದತಿ ಕಾರಣ",
    disputeReasonLabel: "ವಿವಾದದ ಕಾರಣ",
    phoneUnlocked: "ಸಂಪರ್ಕ ಸಂಖ್ಯೆ",
    phoneLockedNote:
      "ಬುಕಿಂಗ್ ದೃಢಪಟ್ಟ ನಂತರವೇ ಸಂಪರ್ಕ ಸಂಖ್ಯೆ ಕಾಣಿಸುತ್ತದೆ.",
    exactLocationUnlocked: "ದೃಢಪಟ್ಟ ಸಹಭಾಗಿಗಳಿಗೆ ನಿಖರ ಸ್ಥಳ ತೆರೆದಿದೆ",
    approximateLocationNote:
      "ಬುಕಿಂಗ್ ದೃಢಪಟ್ಟ ನಂತರ ಮಾತ್ರ ನಿಖರ ಸ್ಥಳ ಹಂಚಿಕೆಯಾಗುತ್ತದೆ.",
    noEventsYet: "ಇನ್ನೂ ಯಾವುದೇ ಸ್ಥಿತಿ ಬದಲಾವಣೆಗಳಿಲ್ಲ.",
    actionsTitle: "ಬುಕಿಂಗ್ ಕ್ರಿಯೆಗಳು",
    awaitingLabourConfirmHint:
      "ನೀವು ದೃಢಪಡಿಸಿದ್ದೀರಿ. ಕಾರ್ಮಿಕರು ದೃಢಪಡಿಸಲು ಅಥವಾ ನಿರಾಕರಿಸಲು ಕಾಯುತ್ತಿದೆ.",
    awaitingFarmerConfirmHint:
      "ಕಾರ್ಮಿಕರು ದೃಢಪಡಿಸಿದ್ದಾರೆ. ರೈತರ ದೃಢೀಕರಣಕ್ಕೆ ಕಾಯುತ್ತಿದೆ.",
  },
  actions: {
    confirm: "ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ",
    decline: "ಬುಕಿಂಗ್ ನಿರಾಕರಿಸಿ",
    start: "ಕೆಲಸ ಪ್ರಾರಂಭಿಸಿ",
    complete: "ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಿ",
    cancel: "ಬುಕಿಂಗ್ ರದ್ದುಮಾಡಿ",
    dispute: "ವಿವಾದ ದಾಖಲಿಸಿ",
    resolve_complete: "ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಇತ್ಯರ್ಥಗೊಳಿಸಿ",
    resolve_cancel: "ರದ್ದಾಗಿದೆ ಎಂದು ಇತ್ಯರ್ಥಗೊಳಿಸಿ",
  },
  dialogs: {
    cancelBtn: "ಹಿಂದೆ",
    confirmSubmitBtn: "ದೃಢಪಡಿಸಿ",
    reasonLabel: "ಕಾರಣ",
    reasonPlaceholderCancel: "ರದ್ದು/ನಿರಾಕರಿಸುವ ಕಾರಣ ನಮೂದಿಸಿ (ಕನಿಷ್ಠ 5 ಅಕ್ಷರ)",
    reasonPlaceholderDispute: "ಸಮಸ್ಯೆಯನ್ನು ವಿವರವಾಗಿ ಬರೆಯಿರಿ (ಕನಿಷ್ಠ 10 ಅಕ್ಷರ)",
    confirm: {
      title: "ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ",
      body: "ಒಪ್ಪಿದ ಕೂಲಿ, ದಿನಾಂಕ ಮತ್ತು ನಿಯಮಗಳೊಂದಿಗೆ ಈ ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ.",
    },
    decline: {
      title: "ಬುಕಿಂಗ್ ನಿರಾಕರಿಸಿ",
      body: "ನಿರಾಕರಿಸಿದರೆ ಬುಕಿಂಗ್ ರದ್ದಾಗುತ್ತದೆ ಮತ್ತು ಸ್ಥಾನವು ರೈತರಿಗೆ ಮರಳಿ ತೆರೆಯುತ್ತದೆ.",
    },
    start: {
      title: "ಕೆಲಸ ಪ್ರಾರಂಭಿಸಿ",
      body: "ಈ ಬುಕಿಂಗ್ ಅನ್ನು ನಡೆಯುತ್ತಿದೆ ಸ್ಥಿತಿಗೆ ಬದಲಿಸಿ ಕಾರ್ಮಿಕರಿಗೆ ತಿಳಿಸಿ.",
    },
    complete: {
      title: "ಕೆಲಸ ಪೂರ್ಣಗೊಂಡಿದೆ",
      body: "ಈ ಬುಕಿಂಗ್ ಅನ್ನು ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಿ.",
    },
    cancel: {
      title: "ಬುಕಿಂಗ್ ರದ್ದುಮಾಡಿ",
      body: "ದಯವಿಟ್ಟು ಸ್ಪಷ್ಟ ಕಾರಣ ನೀಡಿ.",
    },
    dispute: {
      title: "ವಿವಾದ ದಾಖಲಿಸಿ",
      body: "ವಿವಾದ ದಾಖಲಿಸಿದರೆ ಎರಡೂ ಪಕ್ಷಗಳಿಗೆ ಸೂಚನೆ ಹೋಗುತ್ತದೆ.",
    },
    resolve_complete: {
      title: "ವಿವಾದವನ್ನು ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಮುಗಿಸಿ",
      body: "ನಿರ್ವಾಹಕರಿಂದ ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಅಂತಿಮಗೊಳಿಸಿ.",
    },
    resolve_cancel: {
      title: "ವಿವಾದವನ್ನು ರದ್ದಾಗಿದೆ ಎಂದು ಮುಗಿಸಿ",
      body: "ನಿರ್ವಾಹಕರಿಂದ ರದ್ದಾಗಿದೆ ಎಂದು ಅಂತಿಮಗೊಳಿಸಿ.",
    },
  },
  notifications: {
    title: "ಬುಕಿಂಗ್ ಸೂಚನೆಗಳು",
    unreadBadge: "ಓದದಿರುವ",
    markAllRead: "ಎಲ್ಲಾ ಓದಿದೆ ಎಂದು ಗುರುತಿಸಿ",
    markRead: "ಓದಿದೆ",
    empty: "ಇನ್ನೂ ಯಾವುದೇ ಬುಕಿಂಗ್ ಸೂಚನೆಗಳಿಲ್ಲ.",
  },
  errors: {
    bookingApplicationRequired: "ಅರ್ಜಿ ಐಡಿ ಅಗತ್ಯವಿದೆ.",
    invalidBookingWorkerCount: "ಕಾರ್ಮಿಕರ ಸಂಖ್ಯೆ 1 ರಿಂದ 500 ಒಳಗಿರಬೇಕು.",
    invalidBookingTerms: "ನಿಯಮಗಳು 1,000 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidBookingNotes: "ಟಿಪ್ಪಣಿ 500 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidBookingAction: "ಅಮಾನ್ಯ ಬುಕಿಂಗ್ ಕ್ರಿಯೆ.",
    cancellationReasonRequired: "ರದ್ದತಿ ಅಥವಾ ನಿರಾಕರಣೆ ಕಾರಣ ನಮೂದಿಸಿ (ಕನಿಷ್ಠ 5 ಅಕ್ಷರ).",
    disputeReasonRequired: "ವಿವಾದದ ವಿವರ ನಮೂದಿಸಿ (ಕನಿಷ್ಠ 10 ಅಕ್ಷರ).",
    reasonTooLong: "ಕಾರಣ 500 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidBookingStatus: "ಅಮಾನ್ಯ ಬುಕಿಂಗ್ ಸ್ಥಿತಿ.",
  },
};

export const BOOKING_DICTIONARIES: Record<SupportedLanguage, BookingDictionary> = {
  en,
  kn,
};

export function getBookingDictionary(lang: SupportedLanguage): BookingDictionary {
  return BOOKING_DICTIONARIES[lang] ?? BOOKING_DICTIONARIES.en;
}
