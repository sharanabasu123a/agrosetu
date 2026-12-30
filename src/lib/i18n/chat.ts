import type { ChatReportReason, SupportedLanguage } from "@/types";

export interface ChatDictionary {
  nav: {
    messages: string;
  };
  list: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    openBookingLink: string;
    unreadLabel: string;
    readOnlyBadge: string;
    blockedBadge: string;
    noMessagesYet: string;
    openChat: string;
    realtimeConnected: string;
  };
  room: {
    backToMessages: string;
    bookingSummaryTitle: string;
    viewBookingDetails: string;
    readOnlyNotice: string;
    blockedByMeNotice: string;
    blockedByCounterpartNotice: string;
    privacyNotice: string;
    loadOlder: string;
    loadingOlder: string;
    noMessagesYet: string;
    composerPlaceholder: string;
    sendButton: string;
    sendingStatus: string;
    sentReceipt: string;
    readReceipt: string;
    deliveryFailedRollback: string;
    attachImage: string;
    uploadingAttachment: string;
    removeAttachment: string;
    charLimitHint: string;
    blockUser: string;
    unblockUser: string;
    reportChat: string;
    reportMessage: string;
    reportSuccess: string;
    blockSuccess: string;
    unblockSuccess: string;
  };
  dialogs: {
    cancelBtn: string;
    submitReportBtn: string;
    confirmBlockBtn: string;
    confirmUnblockBtn: string;
    reportTitle: string;
    reportSubtitle: string;
    reasonCategoryLabel: string;
    reportDetailsLabel: string;
    reportDetailsPlaceholder: string;
    blockTitle: string;
    blockSubtitle: string;
    blockReasonLabel: string;
    blockReasonPlaceholder: string;
    unblockTitle: string;
    unblockSubtitle: string;
  };
  reportReasons: Record<ChatReportReason, string>;
  errors: Record<string, string>;
}

const en: ChatDictionary = {
  nav: {
    messages: "Messages",
  },
  list: {
    title: "Messages & Work Chats",
    subtitle:
      "Coordinate directly with booking participants. Conversations are strictly linked to your work bookings.",
    emptyTitle: "No conversations yet",
    emptyBody:
      "Open a chat from any active or upcoming work booking to coordinate schedules and work instructions.",
    openBookingLink: "View Bookings",
    unreadLabel: "unread",
    readOnlyBadge: "Read-only",
    blockedBadge: "Blocked",
    noMessagesYet: "Booking conversation started — say hello to coordinate.",
    openChat: "Open Chat",
    realtimeConnected: "Realtime chat active",
  },
  room: {
    backToMessages: "All Conversations",
    bookingSummaryTitle: "Linked Work Booking",
    viewBookingDetails: "Booking Details",
    readOnlyNotice:
      "This booking is closed (Completed or Cancelled). Chat history remains readable, but sending new messages or files is disabled.",
    blockedByMeNotice:
      "You blocked this user. New messages cannot be sent or received unless you unblock.",
    blockedByCounterpartNotice:
      "This conversation has been restricted because a participant block is active.",
    privacyNotice:
      "Chat does not modify booking status, and private home GPS or phone numbers are kept hidden.",
    loadOlder: "Load older messages",
    loadingOlder: "Loading...",
    noMessagesYet:
      "No messages in this booking chat yet. Send an initial coordination message below.",
    composerPlaceholder: "Type a message (max 2,000 characters)...",
    sendButton: "Send",
    sendingStatus: "Sending...",
    sentReceipt: "Sent",
    readReceipt: "Read",
    deliveryFailedRollback:
      "Message failed to send and was rolled back cleanly to your draft.",
    attachImage: "Attach Image",
    uploadingAttachment: "Uploading...",
    removeAttachment: "Remove",
    charLimitHint: "2,000 max",
    blockUser: "Block User",
    unblockUser: "Unblock User",
    reportChat: "Report Conversation",
    reportMessage: "Report",
    reportSuccess:
      "Report submitted securely for administrator review.",
    blockSuccess: "User blocked for messaging.",
    unblockSuccess: "User unblocked.",
  },
  dialogs: {
    cancelBtn: "Cancel",
    submitReportBtn: "Submit Report",
    confirmBlockBtn: "Block User",
    confirmUnblockBtn: "Unblock User",
    reportTitle: "Report Abuse or Policy Issue",
    reportSubtitle:
      "Moderators receive a secure evidence snapshot while keeping your report confidential.",
    reasonCategoryLabel: "Reason Category",
    reportDetailsLabel: "Details (minimum 10 characters)",
    reportDetailsPlaceholder:
      "Explain the spam, harassment, fraud attempt, or policy issue...",
    blockTitle: "Block Counterpart Messaging",
    blockSubtitle:
      "Blocked users cannot send you new messages in Agro Setu chats.",
    blockReasonLabel: "Optional Reason",
    blockReasonPlaceholder: "Why are you blocking messaging?",
    unblockTitle: "Unblock User",
    unblockSubtitle:
      "Allow messaging again for active work bookings with this participant.",
  },
  reportReasons: {
    spam: "Spam or repeated unsolicited messages",
    harassment: "Harassment or abusive language",
    fraud: "Fraud or misleading terms",
    off_platform_payment: "Suspicious off-platform payment demand",
    inappropriate_content: "Inappropriate image or content",
    other: "Other safety concern",
  },
  errors: {
    chatMessageEmpty: "Enter a message or attach an image before sending.",
    chatMessageTooLong: "Messages cannot exceed 2,000 characters.",
    invalidChatAttachmentType: "Only JPEG, PNG, or WebP images are allowed.",
    chatAttachmentTooLarge: "Each attachment must be 5 MB or smaller.",
    tooManyChatAttachments: "Attach at most 3 images per message.",
    unauthorizedAttachmentPath: "Invalid attachment ownership or conversation path.",
    invalidReportReason: "Select a valid report category.",
    invalidReportDetails: "Please enter at least 10 characters describing the issue.",
    invalidBlockReason: "Block reason must be 500 characters or fewer.",
    invalidChatAttachments: "Invalid attachments format.",
    invalidClientMessageId: "Invalid message identifier.",
  },
};

const kn: ChatDictionary = {
  nav: {
    messages: "ಸಂದೇಶಗಳು",
  },
  list: {
    title: "ಸಂದೇಶಗಳು ಮತ್ತು ಕೆಲಸದ ಚಾಟ್‌ಗಳು",
    subtitle:
      "ನಿಮ್ಮ ಬುಕಿಂಗ್ ಸಹಭಾಗಿಗಳೊಂದಿಗೆ ನೇರವಾಗಿ ಸಂವಹನ ನಡೆಸಿ. ಚಾಟ್‌ಗಳು ನಿಮ್ಮ ಬುಕಿಂಗ್‌ಗೆ ಲಿಂಕ್ ಆಗಿವೆ.",
    emptyTitle: "ಇನ್ನೂ ಯಾವುದೇ ಚಾಟ್‌ಗಳಿಲ್ಲ",
    emptyBody:
      "ಕೆಲಸದ ಸಮಯ ಮತ್ತು ವಿವರಗಳನ್ನು ಚರ್ಚಿಸಲು ಯಾವುದೇ ಸಕ್ರಿಯ ಬುಕಿಂಗ್‌ನಿಂದ ಚಾಟ್ ತೆರೆಯಿರಿ.",
    openBookingLink: "ಬುಕಿಂಗ್ ನೋಡಿ",
    unreadLabel: "ಓದದಿರುವ",
    readOnlyBadge: "ಓದಲು ಮಾತ್ರ",
    blockedBadge: "ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ",
    noMessagesYet: "ಬುಕಿಂಗ್ ಚಾಟ್ ಪ್ರಾರಂಭವಾಗಿದೆ — ಸಂದೇಶ ಕಳುಹಿಸಿ.",
    openChat: "ಚಾಟ್ ತೆರೆಯಿರಿ",
    realtimeConnected: "ನೇರ ಚಾಟ್ ಸಕ್ರಿಯವಾಗಿದೆ",
  },
  room: {
    backToMessages: "ಎಲ್ಲಾ ಚಾಟ್‌ಗಳು",
    bookingSummaryTitle: "ಸಂಬಂಧಿತ ಕೆಲಸದ ಬುಕಿಂಗ್",
    viewBookingDetails: "ಬುಕಿಂಗ್ ವಿವರಗಳು",
    readOnlyNotice:
      "ಈ ಬುಕಿಂಗ್ ಮುಕ್ತಾಯಗೊಂಡಿದೆ (ಪೂರ್ಣಗೊಂಡಿದೆ ಅಥವಾ ರದ್ದಾಗಿದೆ). ಹಳೆಯ ಸಂದೇಶಗಳನ್ನು ಓದಬಹುದು ಆದರೆ ಹೊಸ ಸಂದೇಶಗಳನ್ನು ಕಳುಹಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    blockedByMeNotice:
      "ನೀವು ಈ ಬಳಕೆದಾರರನ್ನು ನಿರ್ಬಂಧಿಸಿದ್ದೀರಿ. ಅನ್‌ಬ್ಲಾಕ್ ಮಾಡುವವರೆಗೆ ಹೊಸ ಸಂದೇಶ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    blockedByCounterpartNotice:
      "ನಿರ್ಬಂಧ ಸಕ್ರಿಯವಾಗಿರುವುದರಿಂದ ಈ ಚಾಟ್‌ನಲ್ಲಿ ಸಂದೇಶ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    privacyNotice:
      "ಚಾಟ್ ಮೂಲಕ ಬುಕಿಂಗ್ ಸ್ಥಿತಿ ಬದಲಾಗುವುದಿಲ್ಲ ಮತ್ತು ಖಾಸಗಿ ಫೋನ್/GPS ಸ್ಥಳ ಗೌಪ್ಯವಾಗಿರುತ್ತದೆ.",
    loadOlder: "ಹಳೆಯ ಸಂದೇಶಗಳನ್ನು ಲೋಡ್ ಮಾಡಿ",
    loadingOlder: "ಲೋಡ್ ಆಗುತ್ತಿದೆ...",
    noMessagesYet: "ಇನ್ನೂ ಸಂದೇಶಗಳಿಲ್ಲ. ಕೆಳಗೆ ಮೊದಲ ಸಂದೇಶ ಕಳುಹಿಸಿ.",
    composerPlaceholder: "ಸಂದೇಶ ಬರೆಯಿರಿ (ಗರಿಷ್ಠ 2,000 ಅಕ್ಷರಗಳು)...",
    sendButton: "ಕಳುಹಿಸಿ",
    sendingStatus: "ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
    sentReceipt: "ಕಳುಹಿಸಲಾಗಿದೆ",
    readReceipt: "ಓದಿದ್ದಾರೆ",
    deliveryFailedRollback:
      "ಸಂದೇಶ ಕಳುಹಿಸಲು ವಿಫಲವಾಗಿದೆ ಮತ್ತು ನಿಮ್ಮ ಕರಡಿಗೆ ಸುರಕ್ಷಿತವಾಗಿ ಹಿಂಪಡೆಯಲಾಗಿದೆ.",
    attachImage: "ಚಿತ್ರ ಲಗತ್ತಿಸಿ",
    uploadingAttachment: "ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ...",
    removeAttachment: "ತೆಗೆದುಹಾಕಿ",
    charLimitHint: "ಗರಿಷ್ಠ 2,000",
    blockUser: "ಬಳಕೆದಾರರನ್ನು ನಿರ್ಬಂಧಿಸಿ",
    unblockUser: "ನಿರ್ಬಂಧ ತೆಗೆಯಿರಿ",
    reportChat: "ವರದಿ ಮಾಡಿ",
    reportMessage: "ವರದಿ",
    reportSuccess: "ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆಗಾಗಿ ವರದಿ ಸಲ್ಲಿಸಲಾಗಿದೆ.",
    blockSuccess: "ಸಂದೇಶ ಕಳುಹಿಸುವುದನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ.",
    unblockSuccess: "ನಿರ್ಬಂಧ ತೆಗೆಯಲಾಗಿದೆ.",
  },
  dialogs: {
    cancelBtn: "ರದ್ದು",
    submitReportBtn: "ವರದಿ ಸಲ್ಲಿಸಿ",
    confirmBlockBtn: "ನಿರ್ಬಂಧಿಸಿ",
    confirmUnblockBtn: "ನಿರ್ಬಂಧ ತೆಗೆಯಿರಿ",
    reportTitle: "ದುರುಪಯೋಗ ಅಥವಾ ಸಮಸ್ಯೆಯನ್ನು ವರದಿ ಮಾಡಿ",
    reportSubtitle:
      "ನಿರ್ವಾಹಕರಿಗೆ ಸುರಕ್ಷಿತ ಸಾಕ್ಷ್ಯವನ್ನು ಉಳಿಸಲಾಗುತ್ತದೆ.",
    reasonCategoryLabel: "ಕಾರಣ ವಿಭಾಗ",
    reportDetailsLabel: "ವಿವರಗಳು (ಕನಿಷ್ಠ 10 ಅಕ್ಷರ)",
    reportDetailsPlaceholder: "ಸ್ಪ್ಯಾಮ್, ಕಿರುಕುಳ ಅಥವಾ ವಂಚನೆಯ ವಿವರ ಬರೆಯಿರಿ...",
    blockTitle: "ಬಳಕೆದಾರರನ್ನು ನಿರ್ಬಂಧಿಸಿ",
    blockSubtitle: "ನಿರ್ಬಂಧಿಸಿದ ಬಳಕೆದಾರರು ಹೊಸ ಸಂದೇಶ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    blockReasonLabel: "ಕಾರಣ (ಐಚ್ಛಿಕ)",
    blockReasonPlaceholder: "ನಿರ್ಬಂಧಿಸಲು ಕಾರಣ",
    unblockTitle: "ಬಳಕೆದಾರರ ನಿರ್ಬಂಧ ತೆಗೆಯಿರಿ",
    unblockSubtitle: "ಸಕ್ರಿಯ ಬುಕಿಂಗ್ ಚಾಟ್‌ಗೆ ಮತ್ತೆ ಅನುಮತಿಸಿ.",
  },
  reportReasons: {
    spam: "ಸ್ಪ್ಯಾಮ್ ಅಥವಾ ಅನಗತ್ಯ ಸಂದೇಶಗಳು",
    harassment: "ಕಿರುಕುಳ ಅಥವಾ ಅಸಭ್ಯ ಭಾಷೆ",
    fraud: "ವಂಚನೆ ಅಥವಾ ತಪ್ಪು ಮಾಹಿತಿ",
    off_platform_payment: "ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಹೊರಗಿನ ಹಣಕಾಸು ಒತ್ತಾಯ",
    inappropriate_content: "ಅನುಚಿತ ಚಿತ್ರ ಅಥವಾ ವಿಷಯ",
    other: "ಇತರ ಸುರಕ್ಷತಾ ಸಮಸ್ಯೆ",
  },
  errors: {
    chatMessageEmpty: "ಸಂದೇಶ ಬರೆಯಿರಿ ಅಥವಾ ಚಿತ್ರ ಲಗತ್ತಿಸಿ.",
    chatMessageTooLong: "ಸಂದೇಶ 2,000 ಅಕ್ಷರಗಳನ್ನು ಮೀರಬಾರದು.",
    invalidChatAttachmentType: "JPEG, PNG ಅಥವಾ WebP ಚಿತ್ರಗಳನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    chatAttachmentTooLarge: "ಪ್ರತಿ ಚಿತ್ರ 5 MB ಅಥವಾ ಕಡಿಮೆ ಇರಬೇಕು.",
    tooManyChatAttachments: "ಪ್ರತಿ ಸಂದೇಶಕ್ಕೆ ಗರಿಷ್ಠ 3 ಚಿತ್ರಗಳು ಮಾತ್ರ.",
    unauthorizedAttachmentPath: "ಅಮಾನ್ಯ ಚಿತ್ರದ ಮಾರ್ಗ ಅಥವಾ ಮಾಲೀಕತ್ವ.",
    invalidReportReason: "ಮಾನ್ಯ ವರದಿ ವಿಭಾಗ ಆಯ್ಕೆಮಾಡಿ.",
    invalidReportDetails: "ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 10 ಅಕ್ಷರಗಳ ವಿವರ ನಮೂದಿಸಿ.",
    invalidBlockReason: "ನಿರ್ಬಂಧ ಕಾರಣ 500 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆಯಿರಬೇಕು.",
    invalidChatAttachments: "ಅಮಾನ್ಯ ಲಗತ್ತುಗಳ ಸ್ವರೂಪ.",
    invalidClientMessageId: "ಅಮಾನ್ಯ ಸಂದೇಶ ಐಡಿ.",
  },
};

export const CHAT_DICTIONARIES: Record<SupportedLanguage, ChatDictionary> = {
  en,
  kn,
};

export function getChatDictionary(lang: SupportedLanguage): ChatDictionary {
  return CHAT_DICTIONARIES[lang] ?? CHAT_DICTIONARIES.en;
}
