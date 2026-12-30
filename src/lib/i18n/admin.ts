import type {
  AdminAuditActionType,
  ChatReportStatus,
  FraudAlertStatus,
  FraudSignalSeverity,
  FraudSignalType,
  SupportedLanguage,
  VehicleDocReviewStatus,
  VerificationRequestStatus,
} from "@/types";

export interface AdminDictionary {
  nav: {
    overview: string;
    users: string;
    verifications: string;
    vehicles: string;
    reports: string;
    disputes: string;
    fraudAlerts: string;
    auditLogs: string;
  };
  overview: {
    title: string;
    subtitle: string;
    totalUsers: string;
    suspendedUsers: string;
    pendingVerifications: string;
    pendingVehicleDocs: string;
    activeWorkPosts: string;
    activeVehicles: string;
    openReports: string;
    openDisputes: string;
    openFraudAlerts: string;
    usersByRoleTitle: string;
    workBookingsTitle: string;
    vehicleBookingsTitle: string;
    emptyConfigureHint: string;
    quickLinksTitle: string;
    totalLabel: string;
    disputedLabel: string;
    completedLabel: string;
    inProgressLabel: string;
    cancelledLabel: string;
    pendingLabel: string;
  };
  users: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allRoles: string;
    allStatuses: string;
    activeOnly: string;
    suspendedOnly: string;
    suspendAction: string;
    restoreAction: string;
    reasonPrompt: string;
    reasonPlaceholder: string;
    verifiedBadge: string;
    unverifiedBadge: string;
    suspendedBadge: string;
    activeBadge: string;
    selfProtectHint: string;
    reportsCount: string;
    fraudCount: string;
    empty: string;
  };
  verifications: {
    title: string;
    subtitle: string;
    filterAll: string;
    approve: string;
    reject: string;
    requestInfo: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    internalNotesLabel: string;
    internalNotesPlaceholder: string;
    userNotes: string;
    submittedDocs: string;
    viewDoc: string;
    noDocsAttached: string;
    statuses: Record<VerificationRequestStatus, string>;
    userSubmitTitle: string;
    userSubmitSubtitle: string;
    userSubmitNotesLabel: string;
    userSubmitNotesPlaceholder: string;
    userSubmitUploadLabel: string;
    userSubmitButton: string;
    userSubmitting: string;
    userSubmitSuccess: string;
    userLatestStatus: string;
    empty: string;
  };
  vehicles: {
    title: string;
    subtitle: string;
    filterAll: string;
    viewSignedDoc: string;
    signedDocNotice: string;
    signedDocExpiresNotice: string;
    approveDoc: string;
    rejectDoc: string;
    needsInfoDoc: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    registrationNumber: string;
    docType: string;
    vehicleRegistered: string;
    vehicleUnverified: string;
    docStatuses: Record<VehicleDocReviewStatus, string>;
    empty: string;
  };
  reports: {
    title: string;
    subtitle: string;
    filterAll: string;
    reporter: string;
    reportedUser: string;
    reason: string;
    details: string;
    evidenceTitle: string;
    evidenceImmutabilityNote: string;
    moderationNotes: string;
    moderationNotesPlaceholder: string;
    accountActionLabel: string;
    accountActions: {
      none: string;
      warned: string;
      suspend_reported: string;
      restore_reported: string;
    };
    markReviewed: string;
    resolveReport: string;
    dismissReport: string;
    statuses: Record<ChatReportStatus, string>;
    empty: string;
  };
  disputes: {
    title: string;
    subtitle: string;
    allKinds: string;
    workKind: string;
    vehicleKind: string;
    farmerLabel: string;
    counterpartLabel: string;
    agreedLabel: string;
    disputeReasonLabel: string;
    resolutionReasonLabel: string;
    resolutionReasonPlaceholder: string;
    resolveComplete: string;
    resolveCancel: string;
    empty: string;
  };
  fraud: {
    title: string;
    subtitle: string;
    scanNow: string;
    scanning: string;
    scanSuccessPrefix: string;
    humanReviewNotice: string;
    filterAll: string;
    notesLabel: string;
    notesPlaceholder: string;
    markReviewed: string;
    dismissFalsePositive: string;
    resolveAlert: string;
    evidenceLabel: string;
    signals: Record<FraudSignalType, string>;
    severities: Record<FraudSignalSeverity, string>;
    statuses: Record<FraudAlertStatus, string>;
    empty: string;
  };
  audit: {
    title: string;
    subtitle: string;
    appendOnlyNote: string;
    filterAll: string;
    adminColumn: string;
    actionColumn: string;
    entityColumn: string;
    targetUserColumn: string;
    decisionReasonColumn: string;
    timestampColumn: string;
    actions: Record<AdminAuditActionType, string>;
    empty: string;
  };
  common: {
    refresh: string;
    loading: string;
    save: string;
    cancel: string;
    confirm: string;
    close: string;
    actionFailed: string;
    actionSuccess: string;
  };
}

const en: AdminDictionary = {
  nav: {
    overview: "Admin Overview",
    users: "Users & Accounts",
    verifications: "User Verifications",
    vehicles: "Vehicle Docs",
    reports: "Chat Reports",
    disputes: "Booking Disputes",
    fraudAlerts: "Fraud Signals",
    auditLogs: "Audit Logs",
  },
  overview: {
    title: "Admin Moderation & Safety Center",
    subtitle: "Live oversight across users, verification queues, vehicle compliance, chat safety, disputes, and fraud protection.",
    totalUsers: "Total Registered Users",
    suspendedUsers: "Suspended Accounts",
    pendingVerifications: "Pending Verifications",
    pendingVehicleDocs: "Pending Vehicle Docs",
    activeWorkPosts: "Active Work Posts",
    activeVehicles: "Published Vehicles",
    openReports: "Open Chat Reports",
    openDisputes: "Open Booking Disputes",
    openFraudAlerts: "Open Fraud Signals",
    usersByRoleTitle: "Accounts by Role",
    workBookingsTitle: "Work Booking Operations",
    vehicleBookingsTitle: "Vehicle Rental Operations",
    emptyConfigureHint: "Connect Supabase environment variables and run Phase 8 migration to inspect live database metrics.",
    quickLinksTitle: "Moderation Queues",
    totalLabel: "Total",
    disputedLabel: "Disputed",
    completedLabel: "Completed",
    inProgressLabel: "In Progress",
    cancelledLabel: "Cancelled",
    pendingLabel: "Pending / Confirmation",
  },
  users: {
    title: "User Directory & Account Controls",
    subtitle: "Inspect registered Farmer, Labour, and Vehicle Owner accounts and apply reversible suspension actions with full audit trails.",
    searchPlaceholder: "Search by name, email, or district...",
    allRoles: "All Roles",
    allStatuses: "All Account States",
    activeOnly: "Active Accounts",
    suspendedOnly: "Suspended Accounts",
    suspendAction: "Suspend Account",
    restoreAction: "Restore Account",
    reasonPrompt: "Enter reason for account moderation",
    reasonPlaceholder: "Explain why this account is being suspended or restored (min 3 characters)...",
    verifiedBadge: "Verified",
    unverifiedBadge: "Unverified",
    suspendedBadge: "Suspended",
    activeBadge: "Active",
    selfProtectHint: "Admin accounts cannot be self-suspended or disabled here.",
    reportsCount: "Open Reports",
    fraudCount: "Fraud Signals",
    empty: "No matching accounts found.",
  },
  verifications: {
    title: "Profile Verification Review Queue",
    subtitle: "Review identity/role verification requests submitted by Farmers, Labourers, and Vehicle Owners. Document upload alone never grants verified status.",
    filterAll: "All Statuses",
    approve: "Approve Verification",
    reject: "Reject",
    requestInfo: "Request More Info",
    reasonLabel: "Decision / Clarification Reason",
    reasonPlaceholder: "Provide a clear reason visible to the applicant (required for Reject or More Info)...",
    internalNotesLabel: "Internal Moderator Notes",
    internalNotesPlaceholder: "Optional notes stored only for authorized admins...",
    userNotes: "Applicant Notes",
    submittedDocs: "Submitted Private Documents",
    viewDoc: "Open Short-Lived Signed Preview",
    noDocsAttached: "No documents attached with this request.",
    statuses: {
      pending: "Pending Review",
      needs_info: "More Info Requested",
      approved: "Approved",
      rejected: "Rejected",
    },
    userSubmitTitle: "Account Verification Request",
    userSubmitSubtitle: "Submit verification notes and optional supporting ID/work documents. An authorized admin reviews every request manually.",
    userSubmitNotesLabel: "Verification Details",
    userSubmitNotesPlaceholder: "Share village panchayat, farm/machinery affiliation, or work credentials...",
    userSubmitUploadLabel: "Upload Private Verification Document (PDF/JPG/PNG, max 5 MB)",
    userSubmitButton: "Submit for Admin Review",
    userSubmitting: "Submitting request...",
    userSubmitSuccess: "Verification request submitted for admin review. Verified badge activates only after approval.",
    userLatestStatus: "Latest verification request status",
    empty: "No verification requests in this queue.",
  },
  vehicles: {
    title: "Vehicle Document Moderation",
    subtitle: "Review private RC, insurance, and permit files using short-lived signed URLs. Every document view and decision is permanently logged.",
    filterAll: "All Review States",
    viewSignedDoc: "View Private Document (Audited 5m URL)",
    signedDocNotice: "Access logged in append-only audit trail.",
    signedDocExpiresNotice: "Short-lived signed preview expires in 5 minutes.",
    approveDoc: "Approve Document",
    rejectDoc: "Reject",
    needsInfoDoc: "Request Re-upload",
    reasonLabel: "Review Reason / Feedback",
    reasonPlaceholder: "Specify reason if rejecting or requesting clearer RC/insurance photo...",
    registrationNumber: "Registration No.",
    docType: "Document Type",
    vehicleRegistered: "RC Verified",
    vehicleUnverified: "RC Unverified",
    docStatuses: {
      pending: "Pending Review",
      needs_info: "Re-upload Needed",
      approved: "Approved",
      rejected: "Rejected",
    },
    empty: "No vehicle documents queued for review.",
  },
  reports: {
    title: "Chat Safety Reports Queue",
    subtitle: "Investigate participant chat reports alongside immutable evidence snapshots preserved at report submission.",
    filterAll: "All Reports",
    reporter: "Reporter",
    reportedUser: "Reported Account",
    reason: "Reason Code",
    details: "Reporter Statement",
    evidenceTitle: "Preserved Evidence Snapshot (Immutable)",
    evidenceImmutabilityNote: "Original evidence snapshots are database-locked and cannot be edited by moderators.",
    moderationNotes: "Moderation Notes / Decision Reason",
    moderationNotesPlaceholder: "Document findings and reason before resolving or dismissing...",
    accountActionLabel: "Account Action",
    accountActions: {
      none: "Report Decision Only",
      warned: "Send Safety Warning",
      suspend_reported: "Suspend Reported User",
      restore_reported: "Restore Reported User",
    },
    markReviewed: "Mark Under Review",
    resolveReport: "Resolve Report",
    dismissReport: "Dismiss Report",
    statuses: {
      open: "Open",
      reviewed: "Under Review",
      resolved: "Resolved",
      dismissed: "Dismissed",
    },
    empty: "No chat reports matching this filter.",
  },
  disputes: {
    title: "Booking Dispute Resolution",
    subtitle: "Resolve disputed Work Bookings and Vehicle Rentals using existing server-enforced transition rules with full audit logging.",
    allKinds: "All Disputes",
    workKind: "Work Booking",
    vehicleKind: "Vehicle Rental",
    farmerLabel: "Farmer",
    counterpartLabel: "Counterpart",
    agreedLabel: "Agreed Terms",
    disputeReasonLabel: "Raised Dispute Reason",
    resolutionReasonLabel: "Admin Resolution Decision Reason",
    resolutionReasonPlaceholder: "Explain how evidence supports completing or cancelling this booking (min 3 chars)...",
    resolveComplete: "Resolve as Completed",
    resolveCancel: "Resolve as Cancelled",
    empty: "No open disputed bookings right now.",
  },
  fraud: {
    title: "Rule-Based Fraud Signals",
    subtitle: "Transparent anomaly signals generated from database activity rules. Signals require human admin verification and never auto-ban accounts.",
    scanNow: "Run Rule Scan Now",
    scanning: "Scanning rules...",
    scanSuccessPrefix: "Fraud rule scan completed. New alerts raised:",
    humanReviewNotice: "Advisory signals only: verify evidence and dismiss false positives or apply targeted user moderation manually.",
    filterAll: "All Alert States",
    notesLabel: "Review / False-Positive Explanation",
    notesPlaceholder: "Enter findings or why this signal was dismissed or resolved...",
    markReviewed: "Mark Reviewed",
    dismissFalsePositive: "Dismiss False Positive",
    resolveAlert: "Mark Resolved",
    evidenceLabel: "Rule Metrics Snapshot",
    signals: {
      repeated_account_pattern: "Repeated Unverified Account Pattern",
      excessive_cancellations: "High Booking Cancellation Frequency",
      multiple_reports_against_user: "Multiple Chat Reports on Account",
      suspicious_messaging_burst: "Messaging Burst / Multiple Blocks",
      repeated_failed_verifications: "Repeated Verification Rejections",
      duplicated_vehicle_listings: "Duplicated Vehicle / RC Pattern",
    },
    severities: {
      low: "Low",
      medium: "Medium",
      high: "High",
    },
    statuses: {
      open: "Open Signal",
      reviewed: "Reviewed",
      dismissed_false_positive: "Dismissed (False Positive)",
      resolved: "Resolved",
    },
    empty: "No fraud signals match the current filter.",
  },
  audit: {
    title: "Immutable Admin Audit Trail",
    subtitle: "Append-only moderation ledger capturing verification reviews, document access, chat moderation, dispute resolution, and fraud actions.",
    appendOnlyNote: "Protected by database triggers and RLS: audit entries cannot be edited or deleted.",
    filterAll: "All Audit Events",
    adminColumn: "Administrator",
    actionColumn: "Action",
    entityColumn: "Entity",
    targetUserColumn: "Target Account",
    decisionReasonColumn: "Decision & Reason",
    timestampColumn: "Timestamp",
    actions: {
      user_verified: "User Verified",
      user_verification_rejected: "Verification Rejected",
      user_verification_needs_info: "Verification Info Requested",
      user_suspended: "User Suspended",
      user_restored: "User Restored",
      vehicle_doc_viewed: "Private Vehicle Doc Viewed",
      vehicle_doc_approved: "Vehicle Doc Approved",
      vehicle_doc_rejected: "Vehicle Doc Rejected",
      vehicle_doc_needs_info: "Vehicle Doc Info Requested",
      chat_report_reviewed: "Chat Report Reviewed",
      chat_report_resolved: "Chat Report Resolved",
      chat_report_dismissed: "Chat Report Dismissed",
      work_dispute_resolved: "Work Dispute Resolved",
      vehicle_dispute_resolved: "Vehicle Dispute Resolved",
      fraud_scan_run: "Fraud Rule Scan Executed",
      fraud_alert_reviewed: "Fraud Signal Reviewed",
      fraud_alert_dismissed: "Fraud Signal Dismissed (FP)",
      fraud_alert_resolved: "Fraud Signal Resolved",
    },
    empty: "No audit records recorded yet.",
  },
  common: {
    refresh: "Refresh",
    loading: "Loading moderation data...",
    save: "Save",
    cancel: "Cancel",
    confirm: "Confirm",
    close: "Close",
    actionFailed: "Action could not be completed.",
    actionSuccess: "Action recorded successfully.",
  },
};

const kn: AdminDictionary = {
  nav: {
    overview: "ಆಡಳಿತ ಸಾರಾಂಶ",
    users: "ಬಳಕೆದಾರರು",
    verifications: "ಪ್ರೊಫೈಲ್ ಪರಿಶೀಲನೆ",
    vehicles: "ವಾಹನ ದಾಖಲೆಗಳು",
    reports: "ಚಾಟ್ ದೂರುಗಳು",
    disputes: "ಬುಕಿಂಗ್ ವಿವಾದಗಳು",
    fraudAlerts: "ವಂಚನೆ ಸೂಚನೆಗಳು",
    auditLogs: "ಆಡಿಟ್ ದಾಖಲೆಗಳು",
  },
  overview: {
    title: "ಆಡಳಿತ ಮತ್ತು ಸುರಕ್ಷತಾ ಕೇಂದ್ರ",
    subtitle: "ಬಳಕೆದಾರರು, ಪರಿಶೀಲನೆ ಸರತಿ, ವಾಹನ ದಾಖಲೆಗಳು, ಚಾಟ್ ಸುರಕ್ಷತೆ, ವಿವಾದಗಳು ಮತ್ತು ವಂಚನೆ ಎಚ್ಚರಿಕೆಗಳ ನೈಜ ಮೇಲ್ವಿಚಾರಣೆ.",
    totalUsers: "ಒಟ್ಟು ನೋಂದಾಯಿತ ಬಳಕೆದಾರರು",
    suspendedUsers: "ತಡೆಹಿಡಿದ ಖಾತೆಗಳು",
    pendingVerifications: "ಬಾಕಿ ಪರಿಶೀಲನೆಗಳು",
    pendingVehicleDocs: "ಬಾಕಿ ವಾಹನ ದಾಖಲೆಗಳು",
    activeWorkPosts: "ಸಕ್ರಿಯ ಕೆಲಸದ ಪೋಸ್ಟ್‌ಗಳು",
    activeVehicles: "ಪ್ರಕಟಿತ ವಾಹನಗಳು",
    openReports: "ತೆರೆದ ಚಾಟ್ ದೂರುಗಳು",
    openDisputes: "ತೆರೆದ ಬುಕಿಂಗ್ ವಿವಾದಗಳು",
    openFraudAlerts: "ತೆರೆದ ವಂಚನೆ ಸೂಚನೆಗಳು",
    usersByRoleTitle: "ಪಾತ್ರದ ಪ್ರಕಾರ ಖಾತೆಗಳು",
    workBookingsTitle: "ಕೆಲಸದ ಬುಕಿಂಗ್ ಸ್ಥಿತಿಗತಿ",
    vehicleBookingsTitle: "ವಾಹನ ಬಾಡಿಗೆ ಬುಕಿಂಗ್ ಸ್ಥಿತಿಗತಿ",
    emptyConfigureHint: "ನೇರ ಡೇಟಾಬೇಸ್ ಅಂಕಿಅಂಶಗಳನ್ನು ನೋಡಲು Supabase ಪರಿಸರ ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಮತ್ತು ಹಂತ 8 ಮೈಗ್ರೇಶನ್ ಅನ್ವಯಿಸಿ.",
    quickLinksTitle: "ಪರಿಶೀಲನಾ ವಿಭಾಗಗಳು",
    totalLabel: "ಒಟ್ಟು",
    disputedLabel: "ವಿವಾದಿತ",
    completedLabel: "ಪೂರ್ಣಗೊಂಡ",
    inProgressLabel: "ಪ್ರಗತಿಯಲ್ಲಿ",
    cancelledLabel: "ರದ್ದಾದ",
    pendingLabel: "ಬಾಕಿ / ದೃಢೀಕರಣ",
  },
  users: {
    title: "ಬಳಕೆದಾರರ ಪಟ್ಟಿ ಮತ್ತು ಖಾತೆ ನಿಯಂತ್ರಣ",
    subtitle: "ರೈತ, ಕಾರ್ಮಿಕ ಮತ್ತು ವಾಹನ ಮಾಲೀಕ ಖಾತೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಹಾಗೂ ಆಡಿಟ್ ದಾಖಲೆಯೊಂದಿಗೆ ಅಮಾನತು ಅಥವಾ ಪುನಃಸ್ಥಾಪನೆ ಮಾಡಿ.",
    searchPlaceholder: "ಹೆಸರು, ಇಮೇಲ್ ಅಥವಾ ಜಿಲ್ಲೆಯಿಂದ ಹುಡುಕಿ...",
    allRoles: "ಎಲ್ಲಾ ಪಾತ್ರಗಳು",
    allStatuses: "ಎಲ್ಲಾ ಖಾತೆ ಸ್ಥಿತಿಗಳು",
    activeOnly: "ಸಕ್ರಿಯ ಖಾತೆಗಳು",
    suspendedOnly: "ತಡೆಹಿಡಿದ ಖಾತೆಗಳು",
    suspendAction: "ಖಾತೆ ಅಮಾನತುಗೊಳಿಸಿ",
    restoreAction: "ಖಾತೆ ಪುನಃಸ್ಥಾಪಿಸಿ",
    reasonPrompt: "ಖಾತೆ ಕ್ರಮಕ್ಕೆ ಕಾರಣವನ್ನು ನಮೂದಿಸಿ",
    reasonPlaceholder: "ಅಮಾನತು ಅಥವಾ ಪುನಃಸ್ಥಾಪನೆಗೆ ಸ್ಪಷ್ಟ ಕಾರಣ ಬರೆಯಿರಿ (ಕನಿಷ್ಠ 3 ಅಕ್ಷರಗಳು)...",
    verifiedBadge: "ಪರಿಶೀಲಿತ",
    unverifiedBadge: "ಪರಿಶೀಲನೆಯಾಗದ",
    suspendedBadge: "ಅಮಾನತುಗೊಂಡಿದೆ",
    activeBadge: "ಸಕ್ರಿಯ",
    selfProtectHint: "ನಿರ್ವಾಹಕ ಖಾತೆಗಳನ್ನು ಇಲ್ಲಿ ಸ್ವಯಂ-ಅಮಾನತು ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    reportsCount: "ದೂರುಗಳು",
    fraudCount: "ವಂಚನೆ ಸೂಚನೆಗಳು",
    empty: "ಯಾವುದೇ ಖಾತೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.",
  },
  verifications: {
    title: "ಬಳಕೆದಾರರ ಪರಿಶೀಲನಾ ಸರತಿ",
    subtitle: "ರೈತರು, ಕಾರ್ಮಿಕರು ಮತ್ತು ವಾಹನ ಮಾಲೀಕರು ಸಲ್ಲಿಸಿದ ಪರಿಶೀಲನಾ ವಿನಂತಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ. ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾತ್ರದಿಂದ ದೃಢೀಕರಣ ದೊರೆಯುವುದಿಲ್ಲ.",
    filterAll: "ಎಲ್ಲಾ ಸ್ಥಿತಿಗಳು",
    approve: "ಪರಿಶೀಲನೆ ಅಂಗೀಕರಿಸಿ",
    reject: "ತಿರಸ್ಕರಿಸಿ",
    requestInfo: "ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಕೇಳಿ",
    reasonLabel: "ನಿರ್ಧಾರ / ಸ್ಪಷ್ಟೀಕರಣದ ಕಾರಣ",
    reasonPlaceholder: "ಅರ್ಜಿದಾರರಿಗೆ ಕಾಣುವ ಸ್ಪಷ್ಟ ಕಾರಣವನ್ನು ನಮೂದಿಸಿ (ತಿರಸ್ಕರಣೆ / ಹೆಚ್ಚಿನ ಮಾಹಿತಿಗೆ ಕಡ್ಡಾಯ)...",
    internalNotesLabel: "ಆಂತರಿಕ ಆಡಳಿತ ಟಿಪ್ಪಣಿ",
    internalNotesPlaceholder: "ನಿರ್ವಾಹಕರಿಗೆ ಮಾತ್ರ ಕಾಣುವ ಐಚ್ಛಿಕ ಟಿಪ್ಪಣಿ...",
    userNotes: "ಅರ್ಜಿದಾರರ ಟಿಪ್ಪಣಿಗಳು",
    submittedDocs: "ಸಲ್ಲಿಸಿದ ಖಾಸಗಿ ದಾಖಲೆಗಳು",
    viewDoc: "ತಾತ್ಕಾಲಿಕ ಸೈನ್ ಮಾಡಿದ ಮುನ್ನೋಟ ತೆರೆಯಿರಿ",
    noDocsAttached: "ಈ ವಿನಂತಿಯೊಂದಿಗೆ ಯಾವುದೇ ದಾಖಲೆ ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.",
    statuses: {
      pending: "ಪರಿಶೀಲನೆ ಬಾಕಿ",
      needs_info: "ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಅಗತ್ಯವಿದೆ",
      approved: "ಅಂಗೀಕರಿಸಲಾಗಿದೆ",
      rejected: "ತಿರಸ್ಕರಿಸಲಾಗಿದೆ",
    },
    userSubmitTitle: "ಖಾತೆ ಪರಿಶೀಲನಾ ವಿನಂತಿ",
    userSubmitSubtitle: "ಪರಿಶೀಲನಾ ವಿವರಗಳು ಮತ್ತು ಐಚ್ಛಿಕ ಖಾಸಗಿ ದಾಖಲೆಗಳನ್ನು ಸಲ್ಲಿಸಿ. ಅಧಿಕೃತ ನಿರ್ವಾಹಕರು ಪರಿಶೀಲಿಸಿದ ನಂತರವೇ ದೃಢೀಕರಣ ದೊರೆಯುತ್ತದೆ.",
    userSubmitNotesLabel: "ಪರಿಶೀಲನಾ ವಿವರಗಳು",
    userSubmitNotesPlaceholder: "ಗ್ರಾಮ, ಕೃಷಿ ಅಥವಾ ವಾಹನ/ಕೆಲಸದ ಅನುಭವದ ವಿವರಗಳನ್ನು ನೀಡಿ...",
    userSubmitUploadLabel: "ಖಾಸಗಿ ಪರಿಶೀಲನಾ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (PDF/JPG/PNG, ಗರಿಷ್ಠ 5 MB)",
    userSubmitButton: "ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಿ",
    userSubmitting: "ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ...",
    userSubmitSuccess: "ಪರಿಶೀಲನಾ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ. ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆಯ ನಂತರವೇ ಬ್ಯಾಡ್ಜ್ ಲಭ್ಯವಾಗುತ್ತದೆ.",
    userLatestStatus: "ಇತ್ತೀಚಿನ ಪರಿಶೀಲನಾ ಸ್ಥಿತಿ",
    empty: "ಪರಿಶೀಲನೆಗೆ ಯಾವುದೇ ವಿನಂತಿಗಳು ಬಾಕಿ ಇಲ್ಲ.",
  },
  vehicles: {
    title: "ವಾಹನ ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ",
    subtitle: "ಖಾಸಗಿ RC, ವಿಮೆ ಮತ್ತು ಪರವಾನಗಿ ದಾಖಲೆಗಳನ್ನು ಅಲ್ಪಾವಧಿಯ ಸೈನ್ ಲಿಂಕ್ ಮೂಲಕ ಪರಿಶೀಲಿಸಿ. ಪ್ರತಿ ವೀಕ್ಷಣೆ ಮತ್ತು ನಿರ್ಧಾರ ಆಡಿಟ್ ಲಾಗ್ ಆಗುತ್ತದೆ.",
    filterAll: "ಎಲ್ಲಾ ಪರಿಶೀಲನಾ ಸ್ಥಿತಿಗಳು",
    viewSignedDoc: "ಖಾಸಗಿ ದಾಖಲೆ ವೀಕ್ಷಿಸಿ (5 ನಿಮಿಷದ ಆಡಿಟ್ ಲಿಂಕ್)",
    signedDocNotice: "ದಾಖಲೆ ವೀಕ್ಷಣೆಯನ್ನು ಆಡಿಟ್ ಲಾಗ್‌ನಲ್ಲಿ ದಾಖಲಿಸಲಾಗಿದೆ.",
    signedDocExpiresNotice: "ಈ ಸೈನ್ ಲಿಂಕ್ 5 ನಿಮಿಷಗಳಲ್ಲಿ ಅವಧಿ ಮುಗಿಯುತ್ತದೆ.",
    approveDoc: "ದಾಖಲೆ ಅಂಗೀಕರಿಸಿ",
    rejectDoc: "ತಿರಸ್ಕರಿಸಿ",
    needsInfoDoc: "ಮರು-ಅಪ್‌ಲೋಡ್ ಕೇಳಿ",
    reasonLabel: "ಪರಿಶೀಲನಾ ಕಾರಣ / ಪ್ರತಿಕ್ರಿಯೆ",
    reasonPlaceholder: "ತಿರಸ್ಕರಿಸುವಾಗ ಅಥವಾ ಸ್ಪಷ್ಟ RC/ವಿಮೆ ಫೋಟೋ ಕೇಳುವಾಗ ಕಾರಣ ನಮೂದಿಸಿ...",
    registrationNumber: "ನೋಂದಣಿ ಸಂಖ್ಯೆ",
    docType: "ದಾಖಲೆ ವಿಧ",
    vehicleRegistered: "RC ದೃಢೀಕರಿಸಲಾಗಿದೆ",
    vehicleUnverified: "RC ದೃಢೀಕರಿಸಲಾಗಿಲ್ಲ",
    docStatuses: {
      pending: "ಪರಿಶೀಲನೆ ಬಾಕಿ",
      needs_info: "ಮರು-ಅಪ್‌ಲೋಡ್ ಅಗತ್ಯವಿದೆ",
      approved: "ಅಂಗೀಕರಿಸಲಾಗಿದೆ",
      rejected: "ತಿರಸ್ಕರಿಸಲಾಗಿದೆ",
    },
    empty: "ಪರಿಶೀಲನೆಗೆ ಯಾವುದೇ ವಾಹನ ದಾಖಲೆಗಳು ಬಾಕಿ ಇಲ್ಲ.",
  },
  reports: {
    title: "ಚಾಟ್ ಸುರಕ್ಷತಾ ದೂರುಗಳ ಸರತಿ",
    subtitle: "ದೂರಿನ ಸಮಯದಲ್ಲಿ ಸಂರಕ್ಷಿಸಲಾದ ಪುರಾವೆ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್‌ಗಳೊಂದಿಗೆ ಬಳಕೆದಾರರ ದೂರುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.",
    filterAll: "ಎಲ್ಲಾ ದೂರುಗಳು",
    reporter: "ದೂರುದಾರರು",
    reportedUser: "ದೂರಿಗೆ ಒಳಗಾದ ಖಾತೆ",
    reason: "ದೂರಿನ ಕಾರಣ",
    details: "ದೂರು ವಿವರಗಳು",
    evidenceTitle: "ಸಂರಕ್ಷಿತ ಪುರಾವೆ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ (ಬದಲಾಯಿಸಲಾಗದ)",
    evidenceImmutabilityNote: "ಮೂಲ ಪುರಾವೆ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್‌ಗಳನ್ನು ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ಬದಲಾಯಿಸಲಾಗದು.",
    moderationNotes: "ಪರಿಶೀಲನಾ ಟಿಪ್ಪಣಿ / ನಿರ್ಧಾರದ ಕಾರಣ",
    moderationNotesPlaceholder: "ಪರಿಹರಿಸುವ ಅಥವಾ ವಜಾಗೊಳಿಸುವ ಮೊದಲು ಕಾರಣ ಬರೆಯಿರಿ...",
    accountActionLabel: "ಖಾತೆ ಕ್ರಮ",
    accountActions: {
      none: "ದೂರು ನಿರ್ಧಾರ ಮಾತ್ರ",
      warned: "ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ ಕಳುಹಿಸಿ",
      suspend_reported: "ದೂರಿತ ಖಾತೆ ಅಮಾನತುಗೊಳಿಸಿ",
      restore_reported: "ದೂರಿತ ಖಾತೆ ಪುನಃಸ್ಥಾಪಿಸಿ",
    },
    markReviewed: "ಪರಿಶೀಲನೆ ಹಂತಕ್ಕೆ ತೆಗೆದುಕೊಳ್ಳಿ",
    resolveReport: "ದೂರು ಇತ್ಯರ್ಥಪಡಿಸಿ",
    dismissReport: "ದೂರು ವಜಾಗೊಳಿಸಿ",
    statuses: {
      open: "ತೆರೆದಿದೆ",
      reviewed: "ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ",
      resolved: "ಇತ್ಯರ್ಥವಾಗಿದೆ",
      dismissed: "ವಜಾಗೊಂಡಿದೆ",
    },
    empty: "ಈ ಫಿಲ್ಟರ್‌ಗೆ ಯಾವುದೇ ಚಾಟ್ ದೂರುಗಳಿಲ್ಲ.",
  },
  disputes: {
    title: "ಬುಕಿಂಗ್ ವಿವಾದ ಇತ್ಯರ್ಥ",
    subtitle: "ಕೆಲಸ ಮತ್ತು ವಾಹನ ಬಾಡಿಗೆ ವಿವಾದಗಳನ್ನು ಡೇಟಾಬೇಸ್ ನಿಯಮಗಳು ಮತ್ತು ಆಡಿಟ್ ಲಾಗ್‌ನೊಂದಿಗೆ ಇತ್ಯರ್ಥಪಡಿಸಿ.",
    allKinds: "ಎಲ್ಲಾ ವಿವಾದಗಳು",
    workKind: "ಕೆಲಸದ ಬುಕಿಂಗ್",
    vehicleKind: "ವಾಹನ ಬಾಡಿಗೆ",
    farmerLabel: "ರೈತರು",
    counterpartLabel: "ಇನ್ನೊಬ್ಬ ಪಕ್ಷ",
    agreedLabel: "ಒಪ್ಪಂದದ ನಿಯಮಗಳು",
    disputeReasonLabel: "ವಿವಾದದ ಕಾರಣ",
    resolutionReasonLabel: "ನಿರ್ವಾಹಕರ ಇತ್ಯರ್ಥ ಕಾರಣ",
    resolutionReasonPlaceholder: "ಬುಕಿಂಗ್ ಪೂರ್ಣಗೊಳಿಸಲು ಅಥವಾ ರದ್ದುಗೊಳಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣ ನಮೂದಿಸಿ...",
    resolveComplete: "ಪೂರ್ಣಗೊಂಡಂತೆ ಇತ್ಯರ್ಥಪಡಿಸಿ",
    resolveCancel: "ರದ್ದಾದಂತೆ ಇತ್ಯರ್ಥಪಡಿಸಿ",
    empty: "ಪ್ರಸ್ತುತ ಯಾವುದೇ ತೆರೆದ ಬುಕಿಂಗ್ ವಿವಾದಗಳಿಲ್ಲ.",
  },
  fraud: {
    title: "ನಿಯಮ-ಆಧಾರಿತ ವಂಚನೆ ಸೂಚನೆಗಳು",
    subtitle: "ಡೇಟಾಬೇಸ್ ನಿಯಮಗಳಿಂದ ಗುರುತಿಸಲ್ಪಟ್ಟ ಎಚ್ಚರಿಕೆಗಳು. ಮಾನವ ಪರಿಶೀಲನೆ ಕಡ್ಡಾಯವಾಗಿದ್ದು ಸ್ವಯಂಚಾಲಿತ ಶಾಶ್ವತ ನಿಷೇಧ ಇರುವುದಿಲ್ಲ.",
    scanNow: "ಈಗಲೇ ನಿಯಮ ಸ್ಕ್ಯಾನ್ ನಡೆಸಿ",
    scanning: "ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...",
    scanSuccessPrefix: "ವಂಚನೆ ನಿಯಮ ಸ್ಕ್ಯಾನ್ ಪೂರ್ಣಗೊಂಡಿದೆ. ಹೊಸ ಸೂಚನೆಗಳು:",
    humanReviewNotice: "ಸಲಹಾ ಸೂಚನೆ ಮಾತ್ರ: ತಪ್ಪು ಧನಾತ್ಮಕ ಎಚ್ಚರಿಕೆಗಳನ್ನು ತಿರಸ್ಕರಿಸಬಹುದು ಅಥವಾ ಅಗತ್ಯ ಕ್ರಮ ಕೈಗೊಳ್ಳಬಹುದು.",
    filterAll: "ಎಲ್ಲಾ ಎಚ್ಚರಿಕೆ ಸ್ಥಿತಿಗಳು",
    notesLabel: "ಪರಿಶೀಲನೆ / ತಪ್ಪು ಎಚ್ಚರಿಕೆ ವಿವರಣೆ",
    notesPlaceholder: "ಪರಿಶೀಲನಾ ವಿವರ ಅಥವಾ ತಪ್ಪು ಎಚ್ಚರಿಕೆ ರದ್ದತಿ ಕಾರಣವನ್ನು ಬರೆಯಿರಿ...",
    markReviewed: "ಪರಿಶೀಲಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಿ",
    dismissFalsePositive: "ತಪ್ಪು ಎಚ್ಚರಿಕೆ ಎಂದು ವಜಾಗೊಳಿಸಿ",
    resolveAlert: "ಇತ್ಯರ್ಥವಾಗಿದೆ ಎಂದು ಗುರುತಿಸಿ",
    evidenceLabel: "ನಿಯಮ ಮಾಪನ ವಿವರಗಳು",
    signals: {
      repeated_account_pattern: "ಪುನರಾವರ್ತಿತ ಪರಿಶೀಲನೆಯಾಗದ ಖಾತೆ ಮಾದರಿ",
      excessive_cancellations: "ಹೆಚ್ಚಿನ ಬುಕಿಂಗ್ ರದ್ದತಿ ಆವರ್ತನ",
      multiple_reports_against_user: "ಖಾತೆಯ ವಿರುದ್ಧ ಬಹು ಚಾಟ್ ದೂರುಗಳು",
      suspicious_messaging_burst: "ಅಸಾಮಾನ್ಯ ಸಂದೇಶ ಹರಿವು / ಬಹು ನಿರ್ಬಂಧನೆ",
      repeated_failed_verifications: "ಪುನರಾವರ್ತಿತ ಪರಿಶೀಲನಾ ತಿರಸ್ಕರಣೆಗಳು",
      duplicated_vehicle_listings: "ನಕಲಿ ವಾಹನ / RC ನೋಂದಣಿ ಮಾದರಿ",
    },
    severities: {
      low: "ಕಡಿಮೆ",
      medium: "ಮಧ್ಯಮ",
      high: "ಹೆಚ್ಚು",
    },
    statuses: {
      open: "ತೆರೆದ ಸೂಚನೆ",
      reviewed: "ಪರಿಶೀಲಿಸಲಾಗಿದೆ",
      dismissed_false_positive: "ತಪ್ಪು ಎಚ್ಚರಿಕೆ ವಜಾ",
      resolved: "ಇತ್ಯರ್ಥವಾಗಿದೆ",
    },
    empty: "ಯಾವುದೇ ವಂಚನೆ ಸೂಚನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.",
  },
  audit: {
    title: "ಬದಲಾಯಿಸಲಾಗದ ಆಡಳಿತ ಆಡಿಟ್ ಲಾಗ್",
    subtitle: "ಪ್ರತಿ ಪರಿಶೀಲನೆ, ದಾಖಲೆ ವೀಕ್ಷಣೆ, ಚಾಟ್ ಕ್ರಮ, ವಿವಾದ ಇತ್ಯರ್ಥ ಮತ್ತು ವಂಚನೆ ಪರಿಶೀಲನೆಯ ಶಾಶ್ವತ ದಾಖಲೆ.",
    appendOnlyNote: "ಡೇಟಾಬೇಸ್ ಟ್ರಿಗರ್ ಮತ್ತು RLS ನಿಂದ ರಕ್ಷಿತವಾಗಿದೆ: ದಾಖಲೆಗಳನ್ನು ತಿದ್ದುಪಡಿ ಅಥವಾ ಅಳಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    filterAll: "ಎಲ್ಲಾ ಆಡಿಟ್ ಘಟನೆಗಳು",
    adminColumn: "ನಿರ್ವಾಹಕರು",
    actionColumn: "ಕ್ರಿಯೆ",
    entityColumn: "ಘಟಕ",
    targetUserColumn: "ಸಂಬಂಧಿತ ಖಾತೆ",
    decisionReasonColumn: "ನಿರ್ಧಾರ ಮತ್ತು ಕಾರಣ",
    timestampColumn: "ಸಮಯ",
    actions: {
      user_verified: "ಬಳಕೆದಾರ ದೃಢೀಕರಣ",
      user_verification_rejected: "ಪರಿಶೀಲನೆ ತಿರಸ್ಕೃತ",
      user_verification_needs_info: "ಪರಿಶೀಲನೆ ಮಾಹಿತಿ ಕೋರಿಕೆ",
      user_suspended: "ಬಳಕೆದಾರ ಅಮಾನತು",
      user_restored: "ಬಳಕೆದಾರ ಪುನಃಸ್ಥಾಪನೆ",
      vehicle_doc_viewed: "ಖಾಸಗಿ ವಾಹನ ದಾಖಲೆ ವೀಕ್ಷಣೆ",
      vehicle_doc_approved: "ವಾಹನ ದಾಖಲೆ ಅನುಮೋದನೆ",
      vehicle_doc_rejected: "ವಾಹನ ದಾಖಲೆ ತಿರಸ್ಕೃತ",
      vehicle_doc_needs_info: "ವಾಹನ ದಾಖಲೆ ಮರು-ಅಪ್‌ಲೋಡ್",
      chat_report_reviewed: "ಚಾಟ್ ದೂರು ಪರಿಶೀಲನೆ",
      chat_report_resolved: "ಚಾಟ್ ದೂರು ಇತ್ಯರ್ಥ",
      chat_report_dismissed: "ಚಾಟ್ ದೂರು ವಜಾ",
      work_dispute_resolved: "ಕೆಲಸ ವಿವಾದ ಇತ್ಯರ್ಥ",
      vehicle_dispute_resolved: "ವಾಹನ ವಿವಾದ ಇತ್ಯರ್ಥ",
      fraud_scan_run: "ವಂಚನೆ ನಿಯಮ ಸ್ಕ್ಯಾನ್",
      fraud_alert_reviewed: "ವಂಚನೆ ಸೂಚನೆ ಪರಿಶೀಲನೆ",
      fraud_alert_dismissed: "ವಂಚನೆ ತಪ್ಪು ಎಚ್ಚರಿಕೆ ವಜಾ",
      fraud_alert_resolved: "ವಂಚನೆ ಸೂಚನೆ ಇತ್ಯರ್ಥ",
    },
    empty: "ಇನ್ನೂ ಯಾವುದೇ ಆಡಿಟ್ ದಾಖಲೆಗಳು ಇಲ್ಲ.",
  },
  common: {
    refresh: "ರಿಫ್ರೆಶ್",
    loading: "ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ...",
    save: "ಉಳಿಸಿ",
    cancel: "ರದ್ದುಮಾಡಿ",
    confirm: "ದೃಢೀಕರಿಸಿ",
    close: "ಮುಚ್ಚಿ",
    actionFailed: "ಕ್ರಿಯೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
    actionSuccess: "ಕ್ರಿಯೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ.",
  },
};

export function getAdminDictionary(lang: SupportedLanguage): AdminDictionary {
  return lang === "kn" ? kn : en;
}
