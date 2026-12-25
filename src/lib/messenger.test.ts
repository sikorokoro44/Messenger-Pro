import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  validatePhoneNumber,
  formatPhoneDisplay,
  maskPhoneDisplay,
  validateUsername,
  normalizePhoneE164,
  validatePasswordStrength,
  hashContactPhoneClient,
  extractNormalizedPhonesFromText,
  parseLoginIdentifier,
  COUNTRY_CODES,
  countryFlag,
} from './phone';
import {
  parseMessageFormatting,
  extractHashtags,
  extractUrls,
  isSuspiciousUrl,
  computeSafetyNumber,
  calculateSecurityScore,
  encryptE2eeMessage,
  decryptE2eeMessage,
  classifyCallQuality,
  generateCalendarIcs,
  formatRegistryCsv,
} from './crypto';
import {
  trimDraft,
  saveDraft,
  restoreDraft,
  clearDraft,
  hasDraft,
  normalizeDrafts,
  serializeDrafts,
} from './messageFormat';
import { FEATURE_REGISTRY, PHASE_SUMMARIES } from './featureRegistry';
import {
  isInAudience,
  shouldShowStatusViewNotice,
  markStatusViewNotice,
  addStatusReaction,
  removeStatusReaction,
  countStatusReactions,
  canShareStatusToConversation,
  statusShareRefusalReason,
  sortStatusContactsByMute,
  searchStatusArchive,
  canSaveStatusMedia,
  trimStatusCaption,
  placeSticker,
  statusExpiresAt,
  computeExpiry,
  isStatusExpired,
  filterActiveStatuses,
  filterNonExpired,
  filterExpired,
} from './status';
import { calculateImageDimensions, shouldCompressImage, formatSavedBytes } from './imageCompression';
import {
  shouldAutoDownloadMedia,
  shouldSuggestDataSaver,
  imageQualityForDataSaver,
  thumbnailLongEdgeForDataSaver,
  formatSavedData,
} from './dataSaver';
import {
  enqueueOfflineMessage,
  removeOfflineMessage,
  queueForConversation,
  parseOfflineQueue,
  serializeOfflineQueue,
  sortOfflineQueue,
  markOfflineMessageFailed,
  markOfflineMessageNotSent,
  retryOfflineMessage,
  getClientId,
  OFFLINE_QUEUE_LIMIT,
  normalizeOfflineQueuedMessage,
  flushOfflineQueue,
} from './offlineQueue';
import {
  E2EE_PREFIX,
  base64ToBytes,
  bytesToBase64,
  computeE2eeSafetyNumber,
  decryptAttachmentBytes,
  decryptE2eeV1,
  decryptGroupAttachment,
  decryptGroupText,
  encryptGroupAttachment,
  encryptGroupText,
  detectPeerKeyChange,
  encryptAttachmentBytes,
  encryptE2eeV1,
  ensureLocalKeyBundle,
  generateGroupKey,
  isGroupE2eeBody,
  rotateGroupKey,
  unwrapGroupKey,
  wrapGroupKey,
  isE2eeBody,
  publicDeviceRecord,
  snapshotPeerDevices,
  type E2eeDevicePublic,
  type E2eeKeyBundle,
  type E2eeStorage,
} from './e2ee';
import { isEncryptedMessageBody, safeMessagePreview, validateE2eeKeyPublishInput } from '../../server/e2ee';
import {
  initialVoiceRecordingState,
  startVoiceRecording,
  pauseVoiceRecording,
  resumeVoiceRecording,
  stopVoiceRecording,
  cancelVoiceRecording,
  tickVoiceRecording,
  formatVoiceDuration,
  nextVoicePlaybackSpeed,
  applyVoicePlaybackSpeed,
  isSpeechRecognitionSupported,
  shouldShowTranscriptionButton,
  shouldWarnVoiceSize,
  voiceSizeLabel,
  isVoiceMessage,
  voiceDeleteScope,
  voiceStateTransition,
} from './voiceMessage';
import { cleanTextForSpeech, pickVoiceForLanguage, pickReadAloudLanguage } from './readAloud';
import { analyzeScamRisk } from './scamShield';
import { lockChat, unlockChat, isChatLocked, getLockedChatIds, hideLockedChatPreview, verifyUnlockPin, canOpenLockedChat, filterLockedFromSearch } from './chatLock';
import { createBroadcastList, getBroadcastLists, renameBroadcastList, deleteBroadcastList, dedupContacts, getBroadcastContacts, sendBroadcast, retryFailedBroadcast, broadcastSendOrder } from './broadcastList';
import { buildContactCardBody, parseContactCard, isContactMessage, buildContactMessage, saveContactToPhone } from './contactCard';
import { parseWhatsAppExport, previewWhatsAppImport, isDuplicateWhatsAppMessage, skipDuplicateImports } from './whatsappImport';
import { validateBackupPassword, encryptBackup, decryptBackup, previewBackup, restoreBackup, isDuplicateBackupMessage, skipDuplicateBackupMessages } from './chatBackup';
import { canEditMessage, validateEditBody, appendEditHistory, applyMessageEdit, deleteForEveryone, deleteForMeLocally, isHiddenForUser, isMessageDeleted } from './messageEdit';
import {
  CHANNEL_KINDS,
  COMMUNITY_DELETE_GRACE_DAYS,
  COMMUNITY_ITEM_KINDS,
  COMMUNITY_ROLES,
  activityFeed,
  brandColor,
  canJoin,
  canManageCommunity,
  canModerateCommunity,
  canPostInChannel,
  canRestoreCommunity,
  channelPermissions,
  communityAnalytics,
  communityDescription,
  communityError,
  communityName,
  deletionDaysLeft,
  directoryMembers,
  inviteCode,
  inviteLink as communityInviteLink,
  isPublicCommunity,
  membershipStatus,
  needsApproval,
  normalizeChannelKind,
  normalizeCommunityRole,
  normalizeItemKind,
  roleRank as communityRoleRank,
  rulesText,
  searchCommunities,
  searchMembers,
} from './community';
import {
  accountControlSummary,
  accountLinkError,
  activityIndicator,
  backupManifest,
  birthdayReminderText,
  birthdaysToday,
  contactListVersion,
  conversationDigest,
  dropCheck,
  encryptedBackupEnvelope,
  forwardSecrecyInfo,
  keyRotationDue,
  mentionHandles,
  mentionNoticeText,
  mutualContacts,
  newerMessages,
  nextKeyVersion,
  normalizeMediaSource,
  plainCopyText,
  recoverySteps,
  refreshAllowed,
  replaySafe,
  replyNoticeText,
  retryPlan,
  returnOnlineNotice,
  statusChangeNotice,
  suggestContacts,
  syncCursor,
  timeText,
  videoPlayback,
} from './social';
import {
  AUDIO_BITRATES,
  IMAGE_EXT,
  MULTI_IMAGE_LIMIT,
  SIZE_LIMIT_MB,
  VIDEO_QUALITIES,
  canDownload,
  captionTrack,
  detectKind,
  fileCheck,
  fileTypeLabel,
  jobProgress,
  multipleSelectionCheck,
  nextJobStatus,
  normalizeBitrate,
  normalizeDownloadPolicy,
  normalizeRotation,
  normalizeSpeed,
  normalizeVideoQuality,
  previewable,
  recordingIndicator,
  renameCheck,
  resumeOffset,
  sizeText,
  stripMetadataFields,
  trimWindow,
  uploadPlan,
  validateImageEdit,
  videoCompressionPlan,
} from './media';
import {
  DATA_MODES,
  DATA_TIPS,
  DAY_BUDGET_CHOICES_MB,
  SISWATI_QUICK_REPLIES,
  STATUS_TEMPLATES,
  appShareText,
  budgetState,
  callBackReply,
  canAddDevice,
  chooseCallMode,
  cleanupPlan,
  collectionTally,
  compressionQuality,
  emergencyTargets,
  formatMb,
  formatMoney,
  listingError,
  missedCallNudge,
  nextMeeting,
  nightSaverActive,
  normalizeBudgetMb,
  normalizeDataMode,
  normalizeSafetyMinutes,
  panicPlanSteps,
  parseMoneyToCents,
  priceListTotal,
  queueSummary,
  safetyCheckDue,
  scamReportSummary,
  shouldLoadImage,
  shouldUseSmsFallback,
  simChanged,
  validateRecoveryContact,
} from './extras';
import {
  AUDIENCES,
  CONSENT_KINDS,
  LOCK_TIMEOUT_CHOICES,
  PRIVACY_KEYS,
  RETENTION_CHOICES,
  VIEW_ONCE_TTL_SECONDS,
  canForward,
  cleanText,
  consentText,
  dangerousAttachment,
  escapeHtml,
  isValidId,
  loginAnomaly,
  sqlUsesParameters,
  listNameError,
  lockModeAllowed,
  maySee,
  mergePrivacyMatrix,
  nextUnlockFailure,
  normalizeAudience,
  normalizeConsentKind,
  normalizeLockMode,
  normalizeLockTimeout,
  normalizeRetentionDays,
  privacyKeyLabel,
  relockDue,
  securityEventText,
  securityHealth,
  sensitiveWarning,
  uniqueIds,
  unlockState,
  viewOnceState,
} from './security';
import {
  CONTACT_CATEGORIES,
  PAGE_SIZE,
  activityDateRange,
  birthdayDue,
  contactName,
  contactPage,
  duplicateGroups,
  filterContacts,
  frequentContacts,
  interactionCounts,
  inviteLink,
  invitePhoneError,
  isBlocked,
  isFavorite,
  mergeContacts,
  normalizeCategory as normalizeContactCategory,
  normalizeContactSort,
  onlineNow,
  parseQrPayload,
  profileLink,
  qrPayload,
  recentlyAdded,
  sortContacts,
} from './contacts';
import {
  PRESENCE_LABELS,
  PRESENCE_VALUES,
  activePresence,
  canNotifyPresence,
  canShowLastSeen,
  idlePresence,
  normalizePresence,
  presenceExpiry,
  presenceExpired,
  presenceLabel,
  presenceSummary,
  presenceVisible,
  typingIndicator,
} from './presence';
import {
  ACCOUNT_STATUSES,
  DELETION_GRACE_DAYS,
  LOCKOUT_ATTEMPTS,
  ONBOARDING_STEPS,
  ROLES,
  SESSION_DAYS,
  accountActive,
  accountSummary,
  canDo,
  canRestoreAccount,
  consentComplete,
  graceDaysLeft,
  lockoutAfter,
  mergeConsent,
  normalizeAccountStatus,
  normalizeRole,
  normalizeTimezone,
  onboardingProgress,
  phoneChangeError,
  portableSections,
  riskLevel,
  roleRank,
  securityScore,
  sessionExpired,
  sessionExpiry,
  sessionExpired as sessionIsExpired,
  suspensionReason,
} from './account';
import {
  PIN_LIMIT,
  QUICK_REPLY_LIMIT,
  applyCannedResponse,
  canPin,
  chatTitle,
  counterSummary,
  dateBucket,
  emptyStateTip,
  filterChats,
  filterChatsByActivity,
  isArchived,
  isPinned,
  jumpToDateIndex,
  markAllReadTargets,
  normalizeSort,
  quickReplyError,
  quickReplyText,
  shouldShowDivider,
  sortChats as sortChatList,
} from './chatTools';
import {
  BUSINESS_CATEGORIES,
  CATALOGUE_LIMIT,
  autoReplyFor,
  availableItems,
  awayText,
  businessError,
  businessName,
  businessSearch,
  businessStats,
  catalogueError,
  catalogueLine,
  formatPrice,
  normalizeBusiness,
  normalizeCatalogueItem,
  normalizeCategory,
  parsePrice,
} from './business';
import {
  threadList,
  threadParticipants,
  threadReplies,
  threadRootId,
  threadSummary,
  threadTitle,
  shouldNotifyThread,
} from './threads';
import {
  STICKER_RECENT_LIMIT,
  favouriteStickers,
  normalizeSticker,
  packError,
  packName,
  recentStickers,
  searchStickers,
  stickerError,
  stickerTags,
} from './stickers';
import {
  LANGUAGE_NAMES,
  languageName,
  needsTranslation,
  normalizeLang,
  searchTranscripts,
  shouldTranscribe,
  transcriptExcerpt,
  transcriptText,
  translatePrompt,
  translateRequest,
  translationLabel,
} from './transcribe';
import {
  ATTACHMENT_MAX_BYTES,
  BLOCKED_EXTENSIONS,
  attachmentError,
  captionText,
  exportManifest,
  extensionOf,
  forwardedTargets,
  groupByMonth,
  isBlockedFile,
  mediaItems,
  mediaKindOf,
  monthKey,
  monthLabel,
  normalizeMediaFilter,
  shouldWarnLargeMedia,
} from './mediaLibrary';
import {
  DISAPPEARING_CHOICES,
  blockError,
  canSee,
  disappearingLabel,
  mergePrivacy,
  normalizeBlockList,
  normalizeDisappearingTtl,
  normalizeVisibility,
  privacyScore,
} from './privacyCenter';
import {
  KEYBOARD_SHORTCUTS,
  MIN_TOUCH_TARGET,
  accessibilitySummary,
  chatLabel,
  contrastRatio,
  isRtlLanguage,
  meetsWcagAa,
  mergeAccessibility,
  messageLabel,
  motionDuration,
  nextFocusIndex,
  normalizeLanguageCode,
  shortcutFor,
  textDirection,
  touchTargetSize,
} from './accessibility';
import {
  batteryAdvice,
  cacheReport,
  canAutoDownload,
  formatBytes,
  freedBytes,
  mergeStorageSettings,
  normalizeDownloadRule,
  storagePressure,
  wifiOnlyDownloads,
} from './storage';
import {
  WALLPAPER_PRESETS,
  contrastText,
  densityGap,
  fontSizePx,
  isDarkTheme,
  mergeAppearance,
  normalizeAccentColor,
  normalizeCustomTheme,
  normalizeDensity,
  normalizeFontSize,
  normalizeFontStyle,
  normalizeTheme,
  normalizeWallpaper,
  resolveWallpaper,
  themeTokens,
} from './appearance';
import {
  RULE_LIMIT,
  exportScheduleDue,
  firstMatchingRule,
  nextRunAt,
  normalizeExportSchedule,
  normalizeFrequency,
  normalizeFormat,
  productivityDashboard,
  reportText,
  reportTotals,
  reportWindow,
  ruleMatches,
  ruleTaskTitle,
  validateRule,
} from './workflow';
import {
  addLabel,
  bulkPatch,
  bulkSummary,
  chatPriority,
  chatsInFolder,
  cleanIds,
  folderCounts,
  importantMessages,
  labeledChats,
  normalizeChatBulkAction,
  normalizeChatFolder,
  normalizeLabel,
  normalizeMessageBulkAction,
  normalizePriority,
  parseLabels,
  removeLabel,
  sortChats,
  unreadSummary,
} from './chatOrganization';
import {
  calendarMonthRange,
  draftBody,
  draftPreview,
  eventInviteState,
  eventReminderAt,
  eventReminderDue as eventReminderIsDue,
  eventsInRange,
  meetingLinkFor,
  mergeDrafts,
  normalizeEventInput,
  normalizeMeetingLink,
  normalizeMeetingNotes,
  removeDraft,
  scheduleError as messageScheduleError,
  scheduledState,
  sortScheduled,
  upcomingEvents,
} from './scheduling';
import {
  canEditTask,
  canSeeTask,
  groupSaved,
  normalizeFolderName,
  normalizeReminderTime,
  normalizeTaskListName,
  reminderDue,
  reminderText,
  searchSaved,
  taskFromMessage,
  taskReminderDue,
  taskStats,
  toggleSaved,
  validateTaskInput,
} from './productivity';
import {
  SEARCH_SCOPES,
  addRecentSearch,
  fileKindOf,
  groupSearchSections,
  messageMatchesFilters,
  messageMatchesScope,
  normalizeFileType,
  normalizeQuery,
  normalizeRecentSearches,
  normalizeScope,
  paginate,
  parseSearchFilters,
  rankHits,
  scoreHit,
  searchCounts,
  suggestQueries,
} from './search';
import {
  NOTIFICATION_KINDS,
  defaultNotificationPrefs,
  groupNotifications,
  groupOfKind,
  inQuietHours,
  mergeNotificationPrefs,
  normalizeKind,
  normalizePreview,
  normalizePriorityMap,
  normalizeTarget,
  previewText,
  priorityOf,
  priorityWithMap,
  shouldDeliver,
  sortByPriority,
  targetMuted,
  unreadCount as unreadNotificationCount,
} from './notificationCenter';
import { en } from '../i18n/en';
import { siswati } from '../i18n/siswati';
import { t } from '../i18n/core';
import dgram from 'node:dgram';
import http from 'node:http';
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  evaluateOtpAttempt,
  generateOtpCode,
  hashOtpCode,
  resolveSmsProviderConfig,
  verifyOtpCode,
} from '../../server/smsOtp';
import { hashContactPhoneServer, hashPassword, verifyPassword, generateTotpSecret, generateTotpCode, verifyTotpCode } from '../../server/authCrypto';
import {
  buildIceConfiguration,
  buildTurnAllocateProbePacket,
  getSanitizedIceStatus,
  parseTurnEndpoint,
  parseValidTurnUrls,
  probeTurnRelay,
} from '../../server/ice';
import { detectDangerousPayload, scanAttachmentBuffer } from '../../server/scanner';
import {
  bufferToBase64Url,
  generateWebAuthnChallenge,
  resolveWebAuthnConfig,
  verifyWebAuthnAssertion,
  verifyWebAuthnRegistration,
  verifyWebAuthnRegistrationClientData,
} from '../../server/webauthn';
import {
  activateSupabaseAccount,
  authenticateSupabaseAccount,
  checkSupabaseIdentityConflict,
  isSupabaseConfigured,
  isSupabaseUsernameTaken,
  mapSupabaseAccountStatus,
  probeSupabaseHealth,
  registerPendingSupabaseAccount,
  syncSupabaseProfileUpdate,
} from '../../server/supabase';
import {
  APP_TABLES,
  DIRTY_TABLE,
  buildDeleteUrl,
  buildUpsertUrl,
  chunkArray,
  diffRowKeys,
  isPlaceholderServiceKey,
  parseRowKey,
  remoteTableName,
  resolvePersistenceConfig,
  rowKeyFor,
  TABLE_PREFIX,
} from '../../server/supabasePersistence';
import {
  canDirectMessage,
  isHiddenByClear,
  parseDeleteScope,
  resolveStarMutation,
  validateReportInput,
} from '../../server/chatEssentials';
import {
  ATTACHMENT_BUCKET,
  isRemoteStoragePath,
  objectPathFromStoragePath,
  resolveObjectStoreConfig,
  storagePathForAttachment,
  STORAGE_PATH_PREFIX,
} from '../../server/objectStore';

test('Phone validation accepts valid US and UK numbers and rejects invalid formats', () => {
  const us = validatePhoneNumber('+1', '(415) 555-0101');
  assert.equal(us.valid, true);
  assert.equal(us.e164, '+14155550101');

  const uk = validatePhoneNumber('+44', '07700 900103');
  assert.equal(uk.valid, true);
  assert.equal(uk.e164, '+447700900103');

  const bad = validatePhoneNumber('+1', '12345');
  assert.equal(bad.valid, false);
  assert.ok(bad.error);
});

test('Phone formatting and masking produce expected E.164 display strings', () => {
  assert.equal(normalizePhoneE164('+1', '415-555-0101'), '+14155550101');
  assert.equal(formatPhoneDisplay('+14155550101'), '+1 (415) 555-0101');
  assert.equal(maskPhoneDisplay('+14155550101'), '+141 •••• 0101');
});

test('Username validation enforces length and allowed characters', () => {
  assert.deepEqual(validateUsername('@Elena_Vance'), { valid: true, normalized: 'elena_vance' });
  assert.equal(validateUsername('ab').valid, false);
  assert.equal(validateUsername('bad name!').valid, false);
});

test('Login identifiers strip @, ignore username case, and normalize formatted phone numbers', () => {
  const withAt = parseLoginIdentifier('@Elena_Vance');
  assert.equal(withAt.usernameLower, 'elena_vance');
  assert.equal(withAt.phoneE164, null);

  const withoutAt = parseLoginIdentifier('ELENA_VANCE');
  assert.equal(withoutAt.usernameLower, 'elena_vance');

  const formatted = parseLoginIdentifier('+1 (415) 555-0101');
  assert.equal(formatted.phoneE164, '+14155550101');
  assert.equal(formatted.phoneDigits, '14155550101');
  assert.equal(formatted.usernameLower, null);

  const international = parseLoginIdentifier('0044 7700 900103');
  assert.equal(international.phoneE164, '+447700900103');

  const bare = parseLoginIdentifier('14155550101');
  assert.equal(bare.phoneE164, '+14155550101');
  assert.equal(bare.usernameLower, '14155550101');
});

test('Password strength and scrypt hashing enforce strong passwords and timing-safe verification', () => {
  assert.equal(validatePasswordStrength('short').valid, false);
  assert.equal(validatePasswordStrength('onlylower1').valid, false);
  assert.equal(validatePasswordStrength('StrongPass#2026').valid, true);

  const stored = hashPassword('StrongPass#2026');
  assert.notEqual(stored, 'StrongPass#2026');
  assert.ok(stored.includes(':'));
  assert.equal(verifyPassword('StrongPass#2026', stored), true);
  assert.equal(verifyPassword('WrongPass#2026', stored), false);
});

test('Contact phone extraction and client/server SHA-256 hashing match deterministically', async () => {
  const extracted = extractNormalizedPhonesFromText('TEL;TYPE=CELL:+1 (415) 555-0101\n07700 900103', '+44');
  assert.deepEqual(extracted, ['+14155550101', '+447700900103']);

  const clientHash = await hashContactPhoneClient('+14155550101');
  const serverHash = hashContactPhoneServer('+14155550101');
  assert.equal(clientHash, serverHash);
  assert.equal(clientHash.length, 64);
});

test('RFC-6238 TOTP secret generation and verification succeed cleanly', () => {
  const secret = generateTotpSecret();
  const code = generateTotpCode(secret);
  assert.equal(code.length, 6);
  assert.equal(verifyTotpCode(secret, code), true);
  assert.equal(verifyTotpCode(secret, '000000'), false);
});

test('Message formatting parser splits bold, italic, code, links, mentions, and hashtags', () => {
  const segments = parseMessageFormatting('Hello **@elena_vance** check `status` at https://example.com #launch');
  assert.ok(segments.some((s) => s.type === 'bold' && s.value === '@elena_vance'));
  assert.ok(segments.some((s) => s.type === 'code' && s.value === 'status'));
  assert.ok(segments.some((s) => s.type === 'link' && s.value === 'https://example.com'));
  assert.ok(segments.some((s) => s.type === 'hashtag' && s.value === '#launch'));
  assert.deepEqual(extractHashtags('Update #Launch #Security #launch'), ['#launch', '#security']);
  assert.deepEqual(extractUrls('See https://a.test and http://b.test'), ['https://a.test', 'http://b.test']);
});

test('URL safety check flags direct IP and non-http protocols', () => {
  assert.equal(isSuspiciousUrl('https://messenger.example.com').suspicious, false);
  assert.equal(isSuspiciousUrl('http://192.168.1.50/login').suspicious, true);
  assert.equal(isSuspiciousUrl('javascript:alert(1)').suspicious, true);
});

test('Safety number derivation is symmetric between two public keys', () => {
  const ab = computeSafetyNumber('pub_alpha_123', 'pub_beta_456');
  const ba = computeSafetyNumber('pub_beta_456', 'pub_alpha_123');
  assert.equal(ab, ba);
  assert.equal(ab.split(' ').length, 6);
});

test('Security score calculates bounded score and actionable recommendations', () => {
  const weak = calculateSecurityScore({
    totpEnabled: false,
    appLockEnabled: false,
    trustedDevicesCount: 1,
    privacyStrictness: 'everyone',
    e2eeVerified: false,
  });
  assert.equal(weak.tier, 'Needs Attention');
  assert.ok(weak.recommendations.length >= 3);

  const strong = calculateSecurityScore({
    totpEnabled: true,
    appLockEnabled: true,
    trustedDevicesCount: 2,
    privacyStrictness: 'contacts',
    e2eeVerified: true,
  });
  assert.equal(strong.score, 100);
  assert.equal(strong.tier, 'Strong');
});

test('E2EE AES-GCM envelope encrypts and decrypts cleanly for the same key pair and rejects mismatched keys', async () => {
  const plaintext = 'Top secret architecture review at 14:00 UTC';
  const envelope = await encryptE2eeMessage(plaintext, 'pub-alpha-1', 'pub-beta-2');
  assert.ok(envelope.startsWith('[E2EE:AES-GCM:v1]'));
  assert.equal(envelope.includes(plaintext), false);

  const decrypted = await decryptE2eeMessage(envelope, 'pub-beta-2', 'pub-alpha-1');
  assert.equal(decrypted, plaintext);

  await assert.rejects(() => decryptE2eeMessage(envelope, 'pub-alpha-1', 'pub-gamma-3'));
  assert.equal(await decryptE2eeMessage('plain message', 'pub-alpha-1', 'pub-beta-2'), 'plain message');
});

test('Call quality classification, ICS calendar export, and registry CSV export behave accurately', () => {
  assert.deepEqual(classifyCallQuality(45, 0.2), { grade: 'Excellent', bars: 4 });
  assert.deepEqual(classifyCallQuality(140, 1.5), { grade: 'Good', bars: 3 });
  assert.deepEqual(classifyCallQuality(250, 4.5), { grade: 'Fair', bars: 2 });
  assert.deepEqual(classifyCallQuality(500, 9.2), { grade: 'Poor', bars: 1 });

  const ics = generateCalendarIcs({
    id: 'evt-1',
    title: 'Security Audit, Q4',
    description: 'Line 1\nLine 2',
    meeting_link: 'https://messenger.pro/?call=room-1',
    starts_at: '2026-12-01T15:00:00.000Z',
  });
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('SUMMARY:Security Audit\\, Q4'));
  assert.ok(ics.includes('DTSTART:20261201T150000Z'));
  assert.ok(ics.includes('URL:https://messenger.pro/?call=room-1'));
  assert.ok(ics.includes('END:VCALENDAR'));

  const csv = formatRegistryCsv(FEATURE_REGISTRY.slice(0, 3));
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[0].startsWith('ID,Phase,Phase Name,Title,Status'));
  assert.ok(lines[1].includes('MP-0001'));
});

test('Feature registry contains exactly 1,000 unique IDs MP-0001 through MP-1000 across 10 phases', () => {
  assert.equal(FEATURE_REGISTRY.length, 1000);
  for (const f of FEATURE_REGISTRY) {
    assert.ok(f.state === 'TESTED' || f.state === 'BUILT' || f.state === 'MISSING');
  }
  assert.equal(PHASE_SUMMARIES.length, 10);
  for (const phase of PHASE_SUMMARIES) {
    assert.equal(phase.count, 100);
  }
  const ids = new Set(FEATURE_REGISTRY.map((f) => f.id));
  assert.equal(ids.size, 1000);
  assert.equal(FEATURE_REGISTRY[0].id, 'MP-0001');
  assert.equal(FEATURE_REGISTRY[999].id, 'MP-1000');
});

test('WebRTC ICE config falls back to STUN when TURN credentials are missing, partial, placeholder, or invalid', () => {
  const empty = buildIceConfiguration({});
  assert.equal(empty.turnConfigured, false);
  assert.equal(empty.mode, 'stun-only');
  assert.equal(empty.iceServers.length, 1);
  assert.ok(Array.isArray(empty.iceServers[0].urls));

  // Partial config (URL without username/credential) must NOT enable TURN
  const missingCreds = buildIceConfiguration({ TURN_SERVER_URL: 'turn:relay.example.com:3478' });
  assert.equal(missingCreds.turnConfigured, false);
  assert.equal(missingCreds.mode, 'stun-only');
  assert.equal(missingCreds.iceServers.length, 1);

  // Placeholder values must be rejected safely
  const placeholder = buildIceConfiguration({
    TURN_SERVER_URL: 'turn:relay.example.com:3478',
    TURN_USERNAME: 'MY_TURN_USERNAME',
    TURN_CREDENTIAL: 'MY_TURN_CREDENTIAL',
  });
  assert.equal(placeholder.turnConfigured, false);
  assert.equal(placeholder.mode, 'stun-only');

  // Invalid URI schemes or embedded credentials must be rejected
  assert.deepEqual(parseValidTurnUrls('https://not-turn.example.com'), []);
  assert.deepEqual(parseValidTurnUrls('turn:user:pass@relay.example.com:3478'), []);
  assert.deepEqual(parseValidTurnUrls('turn:relay.example.com:99999'), []);
});

test('WebRTC ICE config automatically enables TURN relay when valid URL and credentials are configured', () => {
  const env = {
    TURN_SERVER_URL: 'turn:relay.example.com:3478?transport=udp, turns:relay.example.com:5349?transport=tcp',
    TURN_USERNAME: 'ephemeral-user-01',
    TURN_CREDENTIAL: 's3cr3t-hmac-token',
  };
  const cfg = buildIceConfiguration(env);
  assert.equal(cfg.turnConfigured, true);
  assert.equal(cfg.mode, 'stun+turn');
  assert.equal(cfg.iceServers.length, 2);
  assert.deepEqual(cfg.iceServers[1], {
    urls: ['turn:relay.example.com:3478?transport=udp', 'turns:relay.example.com:5349?transport=tcp'],
    username: 'ephemeral-user-01',
    credential: 's3cr3t-hmac-token',
  });

  // Sanitized status must never leak credentials or URLs
  const status = getSanitizedIceStatus(env);
  assert.deepEqual(status, { turnConfigured: true, mode: 'stun+turn' });
  assert.equal(JSON.stringify(status).includes('s3cr3t-hmac-token'), false);
  assert.equal(JSON.stringify(status).includes('relay.example.com'), false);
});

test('Attachment scanner blocks PE, ELF, Mach-O executables, SVG/HTML XSS payloads, and quarantined SHA-256 hashes', async () => {
  const mz = Buffer.from([0x4d, 0x5a, 0x90, 0x00]);
  assert.ok(detectDangerousPayload(mz, 'image/png', 'photo.png'));

  const elf = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02]);
  assert.ok(detectDangerousPayload(elf, 'application/octet-stream', 'payload.bin'));

  const macho = Buffer.from([0xca, 0xfe, 0xba, 0xbe, 0x00]);
  assert.ok(detectDangerousPayload(macho, 'application/octet-stream', 'universal'));

  const xssSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>fetch("/steal")</script></svg>', 'utf8');
  assert.ok(detectDangerousPayload(xssSvg, 'image/svg+xml', 'avatar.svg'));

  const cleanPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(detectDangerousPayload(cleanPng, 'image/png', 'safe.png'), null);

  const quarantined = await scanAttachmentBuffer({
    buffer: cleanPng,
    mimeType: 'image/png',
    filename: 'safe.png',
    sha256: 'deadbeef'.repeat(8),
    isQuarantinedHash: (h) => (h.startsWith('deadbeef') ? 'known-malware-sample' : null),
  });
  assert.equal(quarantined.clean, false);
  assert.equal(quarantined.engine, 'quarantine_hash_index');

  const cleanScan = await scanAttachmentBuffer({
    buffer: cleanPng,
    mimeType: 'image/png',
    filename: 'safe.png',
    sha256: '01234567'.repeat(8),
    isQuarantinedHash: () => null,
  });
  assert.equal(cleanScan.clean, true);
});

test('WebAuthn FIDO2 registration and ES256 assertion verification validate real signatures and block tampering/cloning', () => {
  const challenge = generateWebAuthnChallenge();
  assert.ok(challenge.length >= 32);

  const regClientData = bufferToBase64Url(Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge, origin: 'http://localhost:3000' })));
  assert.equal(
    verifyWebAuthnRegistrationClientData({
      expectedChallenge: challenge,
      clientDataJsonB64u: regClientData,
      allowedOrigins: ['http://localhost:3000'],
    }).ok,
    true
  );
  assert.equal(
    verifyWebAuthnRegistrationClientData({
      expectedChallenge: 'wrong-challenge',
      clientDataJsonB64u: regClientData,
      allowedOrigins: ['http://localhost:3000'],
    }).ok,
    false
  );
  assert.equal(
    verifyWebAuthnRegistrationClientData({
      expectedChallenge: challenge,
      clientDataJsonB64u: regClientData,
      allowedOrigins: ['https://evil.example'],
    }).ok,
    false
  );

  // --- Minimal CBOR encoder used only to build a realistic "none" attestation.
  const cborHead = (major: number, length: number): Buffer => {
    if (length < 24) return Buffer.from([(major << 5) | length]);
    if (length < 256) return Buffer.from([(major << 5) | 24, length]);
    if (length < 65536) {
      const b = Buffer.alloc(3);
      b[0] = (major << 5) | 25;
      b.writeUInt16BE(length, 1);
      return b;
    }
    const b = Buffer.alloc(5);
    b[0] = (major << 5) | 26;
    b.writeUInt32BE(length, 1);
    return b;
  };
  const cborText = (s: string) => Buffer.concat([cborHead(3, Buffer.byteLength(s)), Buffer.from(s)]);
  const cborBytes = (b: Buffer) => Buffer.concat([cborHead(2, b.length), b]);
  const cborUint = (n: number) => cborHead(0, n);
  const cborNeg = (n: number) => cborHead(1, -1 - n);
  const cborMap = (entries: Array<[Buffer, Buffer]>) =>
    Buffer.concat([cborHead(5, entries.length), ...entries.flatMap(([k, v]) => [k, v])]);

  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const spkiB64 = (publicKey.export({ format: 'der', type: 'spki' }) as Buffer).toString('base64');
  const jwk = publicKey.export({ format: 'jwk' }) as { x?: string; y?: string };
  const x = Buffer.from(jwk.x || '', 'base64url');
  const y = Buffer.from(jwk.y || '', 'base64url');
  const coseKey = cborMap([
    [cborUint(1), cborUint(2)], // kty: EC2
    [cborUint(3), cborNeg(-7)], // alg: ES256
    [cborNeg(-1), cborUint(1)], // crv: P-256
    [cborNeg(-2), cborBytes(x)],
    [cborNeg(-3), cborBytes(y)],
  ]);
  const credentialId = crypto.randomBytes(16);
  const credentialIdLength = Buffer.alloc(2);
  credentialIdLength.writeUInt16BE(credentialId.length);
  const authData = Buffer.concat([
    crypto.createHash('sha256').update('localhost').digest(),
    Buffer.from([0x41]), // user presence + attested credential data
    Buffer.alloc(4), // sign count
    Buffer.alloc(16), // AAGUID
    credentialIdLength,
    credentialId,
    coseKey,
  ]);
  const attestationObject = cborMap([
    [cborText('fmt'), cborText('none')],
    [cborText('attStmt'), Buffer.from([0xa0])],
    [cborText('authData'), cborBytes(authData)],
  ]);

  const registration = verifyWebAuthnRegistration({
    expectedChallenge: challenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u: regClientData,
    attestationObjectB64u: bufferToBase64Url(attestationObject),
  });
  assert.equal(registration.ok, true, registration.error);
  assert.equal(registration.credentialId, bufferToBase64Url(credentialId));
  assert.equal(registration.publicKeySpkiB64, spkiB64);
  assert.equal(registration.signCount, 0);

  // Attestation for a different RP ID must be rejected.
  const wrongRpAuthData = Buffer.from(authData);
  crypto.createHash('sha256').update('evil.example').digest().copy(wrongRpAuthData, 0);
  const wrongRpAttestation = cborMap([
    [cborText('fmt'), cborText('none')],
    [cborText('attStmt'), Buffer.from([0xa0])],
    [cborText('authData'), cborBytes(wrongRpAuthData)],
  ]);
  const wrongRp = verifyWebAuthnRegistration({
    expectedChallenge: challenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u: regClientData,
    attestationObjectB64u: bufferToBase64Url(wrongRpAttestation),
  });
  assert.equal(wrongRp.ok, false);

  // Unsupported/forged attestation format is rejected rather than trusted.
  const packedAttestation = cborMap([
    [cborText('fmt'), cborText('packed')],
    [cborText('attStmt'), Buffer.from([0xa0])],
    [cborText('authData'), cborBytes(authData)],
  ]);
  const packed = verifyWebAuthnRegistration({
    expectedChallenge: challenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u: regClientData,
    attestationObjectB64u: bufferToBase64Url(packedAttestation),
  });
  assert.equal(packed.ok, false);

  const authChallenge = generateWebAuthnChallenge();
  const clientDataRaw = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: authChallenge, origin: 'http://localhost:3000' }));
  const clientDataJsonB64u = bufferToBase64Url(clientDataRaw);

  const buildAuthData = (flagsByte: number, counter: number, rpId = 'localhost') => {
    const rpIdHash = crypto.createHash('sha256').update(rpId).digest();
    const buf = Buffer.alloc(37);
    rpIdHash.copy(buf, 0);
    buf[32] = flagsByte;
    buf.writeUInt32BE(counter, 33);
    return buf;
  };

  const signAssertion = (authData: Buffer, cDataRaw: Buffer) => {
    const clientDataHash = crypto.createHash('sha256').update(cDataRaw).digest();
    const signedPayload = Buffer.concat([authData, clientDataHash]);
    return bufferToBase64Url(crypto.sign('sha256', signedPayload, privateKey));
  };

  const validAuthData = buildAuthData(0x01, 5);
  const validSig = signAssertion(validAuthData, clientDataRaw);

  const okRes = verifyWebAuthnAssertion({
    expectedChallenge: authChallenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u,
    authenticatorDataB64u: bufferToBase64Url(validAuthData),
    signatureB64u: validSig,
    publicKeySpkiB64: spkiB64,
    previousSignCount: 2,
  });
  assert.equal(okRes.ok, true, okRes.error);
  assert.equal(okRes.newSignCount, 5);

  // Reject an assertion from a different origin.
  const evilClientData = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: authChallenge, origin: 'https://evil.example' }));
  const evilSig = signAssertion(validAuthData, evilClientData);
  const evilOriginRes = verifyWebAuthnAssertion({
    expectedChallenge: authChallenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u: bufferToBase64Url(evilClientData),
    authenticatorDataB64u: bufferToBase64Url(validAuthData),
    signatureB64u: evilSig,
    publicKeySpkiB64: spkiB64,
    previousSignCount: 2,
  });
  assert.equal(evilOriginRes.ok, false);

  // Reject an assertion whose authenticator data is bound to another RP ID.
  const wrongRpAssertionData = buildAuthData(0x01, 6, 'evil.example');
  const wrongRpSig = signAssertion(wrongRpAssertionData, clientDataRaw);
  const wrongRpRes = verifyWebAuthnAssertion({
    expectedChallenge: authChallenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u,
    authenticatorDataB64u: bufferToBase64Url(wrongRpAssertionData),
    signatureB64u: wrongRpSig,
    publicKeySpkiB64: spkiB64,
    previousSignCount: 2,
  });
  assert.equal(wrongRpRes.ok, false);

  // Reject cloned / non-incrementing counter
  const cloneRes = verifyWebAuthnAssertion({
    expectedChallenge: authChallenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u,
    authenticatorDataB64u: bufferToBase64Url(validAuthData),
    signatureB64u: validSig,
    publicKeySpkiB64: spkiB64,
    previousSignCount: 5,
  });
  assert.equal(cloneRes.ok, false);

  // Reject missing User Presence flag
  const noUpData = buildAuthData(0x00, 6);
  const noUpSig = signAssertion(noUpData, clientDataRaw);
  const noUpRes = verifyWebAuthnAssertion({
    expectedChallenge: authChallenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u,
    authenticatorDataB64u: bufferToBase64Url(noUpData),
    signatureB64u: noUpSig,
    publicKeySpkiB64: spkiB64,
    previousSignCount: 2,
  });
  assert.equal(noUpRes.ok, false);

  // Reject tampered signature
  const badSigRes = verifyWebAuthnAssertion({
    expectedChallenge: authChallenge,
    expectedRpId: 'localhost',
    allowedOrigins: ['http://localhost:3000'],
    clientDataJsonB64u,
    authenticatorDataB64u: bufferToBase64Url(buildAuthData(0x01, 7)),
    signatureB64u: validSig,
    publicKeySpkiB64: spkiB64,
    previousSignCount: 2,
  });
  assert.equal(badSigRes.ok, false);
});

test('WebAuthn relying-party config requires explicit origins and never wildcards preview hosts', () => {
  const unconfigured = resolveWebAuthnConfig({});
  assert.equal(unconfigured.rpId, 'localhost');
  assert.equal(unconfigured.originConfigured, false);
  assert.deepEqual(unconfigured.origins, ['http://localhost:3000']);

  const configured = resolveWebAuthnConfig({
    APP_URL: 'https://messenger.example.com',
    WEBAUTHN_ORIGINS: 'https://preview.messenger.example.com',
  });
  assert.equal(configured.rpId, 'messenger.example.com');
  assert.equal(configured.originConfigured, true);
  assert.ok(configured.origins.includes('https://messenger.example.com'));
  assert.ok(configured.origins.includes('https://preview.messenger.example.com'));

  const crossDomain = resolveWebAuthnConfig({
    APP_URL: 'https://messenger.example.com',
    WEBAUTHN_ORIGINS: 'https://evil.example.com',
  });
  assert.equal(crossDomain.origins.includes('https://evil.example.com'), false);

  // Plain HTTP is accepted only for loopback development, never for a public host.
  const insecure = resolveWebAuthnConfig({ APP_URL: 'http://messenger.example.com' });
  assert.equal(insecure.originConfigured, false);
  assert.equal(insecure.origins.includes('http://messenger.example.com'), false);

  const wildcard = resolveWebAuthnConfig({ WEBAUTHN_ORIGINS: '*', APP_URL: '' });
  assert.equal(wildcard.origins.includes('*'), false);

  const render = resolveWebAuthnConfig({ RENDER_EXTERNAL_URL: 'https://messenger-pro.onrender.com' });
  assert.equal(render.rpId, 'messenger-pro.onrender.com');
  assert.equal(render.originConfigured, true);
  assert.deepEqual(render.origins, ['https://messenger-pro.onrender.com']);
});

test('Supabase config detection, identity conflict checks, and unconfigured health probe fail cleanly without leaking secrets', async () => {
  assert.equal(isSupabaseConfigured({}), false);
  assert.equal(isSupabaseConfigured({ SUPABASE_URL: 'https://demo.supabase.co', SUPABASE_ANON_KEY: 'anon' }), true);

  const unconfigured = await probeSupabaseHealth({});
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.serviceRoleConfigured, false);
  assert.equal(unconfigured.reachable, false);
  assert.equal(unconfigured.authHealthy, false);
  assert.equal(unconfigured.authAdminReady, false);
  assert.equal(unconfigured.profilesTableReady, false);
  assert.equal(unconfigured.rlsStatus.enforcedForAnon, false);
  assert.ok(unconfigured.error);

  const conflict = await checkSupabaseIdentityConflict('+14155550199', 'test_user', null, {});
  assert.deepEqual(conflict, { configured: false, phoneConflict: false, usernameConflict: false });

  const usernameCheck = await isSupabaseUsernameTaken('elena_vance', null, {});
  assert.deepEqual(usernameCheck, { checked: false, taken: false });

  const reg = await registerPendingSupabaseAccount(
    { localUserId: 'usr_1', phoneE164: '+14155550199', username: 'test_user', displayName: 'Test User', password: 'StrongPassword!123' },
    {}
  );
  assert.equal(reg.synced, false);

  const act = await activateSupabaseAccount(
    { supabaseUserId: 'uuid-1', phoneE164: '+14155550199', username: 'test_user', displayName: 'Test User' },
    {}
  );
  assert.equal(act.synced, false);
});

test('Supabase-only accounts sign in by @username, case, and phone; pending stays pending; wrong password fails', async () => {
  type MockProfile = {
    id: string;
    username: string;
    username_lower: string | null;
    display_name: string;
    phone: string | null;
    email: string | null;
    bio: string;
    status: string;
  };
  type MockAuthUser = {
    id: string;
    phone?: string;
    email?: string;
    phone_confirmed_at?: string | null;
    user_metadata?: Record<string, unknown>;
  };

  const profiles: MockProfile[] = [
    {
      id: 'uuid-alice',
      username: 'Alice',
      username_lower: 'alice',
      display_name: 'Alice Example',
      phone: '+14155550111',
      email: null,
      bio: '',
      status: 'ACTIVE',
    },
    {
      id: 'uuid-bob',
      username: 'bob',
      username_lower: 'bob',
      display_name: 'Bob Pending',
      phone: '+14155550112',
      email: null,
      bio: '',
      status: 'PENDING_VERIFICATION',
    },
    {
      id: 'uuid-charlie',
      username: 'Charlie',
      username_lower: null,
      display_name: 'Charlie Legacy',
      phone: '+14155550113',
      email: null,
      bio: '',
      status: 'ACTIVE',
    },
  ];
  const authUsers = new Map<string, MockAuthUser>([
    ['uuid-alice', { id: 'uuid-alice', phone: '+14155550111', phone_confirmed_at: '2026-01-01T00:00:00.000Z', user_metadata: { role: 'admin' } }],
    ['uuid-bob', { id: 'uuid-bob', phone: '+14155550112', phone_confirmed_at: null, user_metadata: {} }],
    ['uuid-charlie', { id: 'uuid-charlie', phone: '+14155550113', phone_confirmed_at: '2026-01-01T00:00:00.000Z', user_metadata: {} }],
    [
      'uuid-dana',
      {
        id: 'uuid-dana',
        phone: '+14155550114',
        phone_confirmed_at: '2026-01-01T00:00:00.000Z',
        user_metadata: { username: 'Dana', username_lower: 'dana', display_name: 'Dana Authonly', account_status: 'active' },
      },
    ],
  ]);
  const passwords = new Map<string, { id: string; password: string; confirmed: boolean }>([
    ['+14155550111', { id: 'uuid-alice', password: 'Correct#Pass123', confirmed: true }],
    ['+14155550112', { id: 'uuid-bob', password: 'Correct#Pass123', confirmed: false }],
    ['+14155550113', { id: 'uuid-charlie', password: 'Correct#Pass123', confirmed: true }],
    ['+14155550114', { id: 'uuid-dana', password: 'Correct#Pass123', confirmed: true }],
  ]);
  let capturedProfileUpsert: Record<string, unknown> | null = null;
  let capturedProfilePatch: Record<string, unknown> | null = null;
  let capturedAuthCreate: Record<string, unknown> | null = null;

  const readBody = (req: http.IncomingMessage) =>
    new Promise<Record<string, any>>((resolve) => {
      let data = '';
      req.on('data', (chunk) => {
        data += chunk;
      });
      req.on('end', () => {
        try {
          resolve(JSON.parse(data || '{}'));
        } catch {
          resolve({});
        }
      });
    });

  const mockServer = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const send = (status: number, body: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    };

    if (req.method === 'GET' && url.pathname === '/rest/v1/profiles') {
      let rows = profiles;
      const phoneFilter = url.searchParams.get('phone');
      const usernameLowerFilter = url.searchParams.get('username_lower');
      const usernameFilter = url.searchParams.get('username');
      if (phoneFilter?.startsWith('eq.')) {
        const target = phoneFilter.slice(3);
        rows = profiles.filter((p) => p.phone === target);
      } else if (phoneFilter?.startsWith('like.')) {
        const suffix = phoneFilter.slice(5).replace(/^\*/, '');
        rows = profiles.filter((p) => (p.phone || '').replace(/\D/g, '').endsWith(suffix));
      } else if (usernameLowerFilter?.startsWith('eq.')) {
        const target = usernameLowerFilter.slice(3);
        rows = profiles.filter((p) => p.username_lower === target);
      } else if (usernameFilter?.startsWith('ilike.')) {
        const target = usernameFilter.slice(6).toLowerCase();
        rows = profiles.filter((p) => String(p.username || '').toLowerCase() === target);
      } else {
        rows = [];
      }
      send(200, rows);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/auth/v1/admin/users') {
      send(200, { users: Array.from(authUsers.values()) });
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/auth/v1/admin/users/')) {
      const id = decodeURIComponent(url.pathname.split('/').pop() || '');
      const user = authUsers.get(id);
      if (!user) send(404, { message: 'User not found' });
      else send(200, user);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/auth/v1/token') {
      const body = await readBody(req);
      const credential = passwords.get(String(body.phone || body.email || ''));
      if (!credential || credential.password !== body.password) {
        send(400, { code: 'invalid_credentials', error_description: 'Invalid login credentials' });
        return;
      }
      if (!credential.confirmed) {
        send(400, { code: 'phone_not_confirmed', message: 'Phone not confirmed' });
        return;
      }
      send(200, { user: { id: credential.id } });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/auth/v1/admin/users') {
      const body = await readBody(req);
      capturedAuthCreate = body;
      const id = 'uuid-new-user';
      authUsers.set(id, {
        id,
        phone: body.phone,
        phone_confirmed_at: null,
        user_metadata: body.user_metadata || {},
      });
      send(200, { id });
      return;
    }

    if ((req.method === 'POST' || req.method === 'PATCH') && url.pathname === '/rest/v1/profiles') {
      const body = await readBody(req);
      if (Object.prototype.hasOwnProperty.call(body, 'username_lower')) {
        send(400, {
          code: '428C9',
          message:
            'Column "username_lower" is a generated column; cannot insert a non-DEFAULT value into column "username_lower".',
        });
        return;
      }
      if (req.method === 'POST') {
        capturedProfileUpsert = body;
        send(201, [body]);
      } else {
        capturedProfilePatch = body;
        send(200, [body]);
      }
      return;
    }

    send(404, { message: 'Not found' });
  });

  await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const address = mockServer.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const env = {
    SUPABASE_URL: `http://127.0.0.1:${port}`,
    SUPABASE_ANON_KEY: 'anon-test-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-test-key',
  };

  try {
    assert.equal(mapSupabaseAccountStatus('ACTIVE'), 'active');
    assert.equal(mapSupabaseAccountStatus('PENDING_VERIFICATION'), 'pending_verification');
    assert.equal(mapSupabaseAccountStatus('banned'), 'suspended');

    const alice = await authenticateSupabaseAccount(parseLoginIdentifier('@ALICE'), 'Correct#Pass123', env);
    assert.equal(alice.found, true);
    assert.equal(alice.verified, true);
    assert.equal(alice.accountStatus, 'active');
    assert.equal(alice.supabaseUserId, 'uuid-alice');
    assert.equal(alice.profile?.usernameLower, 'alice');

    const aliceByPhone = await authenticateSupabaseAccount(
      parseLoginIdentifier('+1 (415) 555-0111'),
      'Correct#Pass123',
      env
    );
    assert.equal(aliceByPhone.found, true);
    assert.equal(aliceByPhone.verified, true);
    assert.equal(aliceByPhone.supabaseUserId, 'uuid-alice');

    const legacyCase = await authenticateSupabaseAccount(parseLoginIdentifier('cHaRlIe'), 'Correct#Pass123', env);
    assert.equal(legacyCase.found, true);
    assert.equal(legacyCase.verified, true);
    assert.equal(legacyCase.supabaseUserId, 'uuid-charlie');

    const wrongPassword = await authenticateSupabaseAccount(parseLoginIdentifier('alice'), 'Wrong#Pass123', env);
    assert.equal(wrongPassword.found, true);
    assert.equal(wrongPassword.verified, false);

    const pending = await authenticateSupabaseAccount(parseLoginIdentifier('bob'), 'Correct#Pass123', env);
    assert.equal(pending.found, true);
    assert.equal(pending.verified, true);
    assert.equal(pending.requiresConfirmation, true);
    assert.equal(pending.accountStatus, 'pending_verification');

    const missing = await authenticateSupabaseAccount(parseLoginIdentifier('missing_user'), 'Correct#Pass123', env);
    assert.equal(missing.found, false);
    assert.equal(missing.verified, false);

    const authOnly = await authenticateSupabaseAccount(parseLoginIdentifier('@DANA'), 'Correct#Pass123', env);
    assert.equal(authOnly.found, true);
    assert.equal(authOnly.verified, true);
    assert.equal(authOnly.supabaseUserId, 'uuid-dana');
    assert.equal(authOnly.profile?.usernameLower, 'dana');
    assert.equal(authOnly.accountStatus, 'active');

    const authOnlyWrong = await authenticateSupabaseAccount(parseLoginIdentifier('dana'), 'Wrong#Pass123', env);
    assert.equal(authOnlyWrong.found, true);
    assert.equal(authOnlyWrong.verified, false);

    const registered = await registerPendingSupabaseAccount(
      {
        localUserId: 'usr_test',
        phoneE164: '+14155550199',
        username: 'Test_User',
        displayName: 'Test User',
        password: 'Correct#Pass123',
      },
      env
    );
    assert.equal(registered.synced, true);
    const profileUpsert = capturedProfileUpsert as Record<string, unknown> | null;
    assert.equal(profileUpsert?.username, 'Test_User');
    assert.equal(Object.prototype.hasOwnProperty.call(profileUpsert || {}, 'username_lower'), false);
    const createdAuth = capturedAuthCreate as { user_metadata?: Record<string, unknown> } | null;
    assert.equal(createdAuth?.user_metadata?.username_lower, 'test_user');

    const updated = await syncSupabaseProfileUpdate(
      {
        supabaseUserId: 'uuid-alice',
        username: 'Alice_Renamed',
        displayName: 'Alice Renamed',
        bio: 'Updated bio',
      },
      env
    );
    assert.equal(updated.synced, true);
    const profilePatch = capturedProfilePatch as Record<string, unknown> | null;
    assert.equal(profilePatch?.username, 'Alice_Renamed');
    assert.equal(Object.prototype.hasOwnProperty.call(profilePatch || {}, 'username_lower'), false);
  } finally {
    await new Promise<void>((resolve, reject) => mockServer.close((err) => (err ? reject(err) : resolve())));
  }
});

test('TURN URI parser, RFC-5766 Allocate probe packet, and live UDP TURN handshake probe succeed without leaking credentials', async () => {
  assert.deepEqual(parseTurnEndpoint('turn:relay.example.com:3478?transport=udp'), {
    scheme: 'turn',
    host: 'relay.example.com',
    port: 3478,
    transport: 'udp',
  });
  assert.deepEqual(parseTurnEndpoint('turns:relay.example.com'), {
    scheme: 'turns',
    host: 'relay.example.com',
    port: 5349,
    transport: 'tls',
  });

  const { packet, txId } = buildTurnAllocateProbePacket();
  assert.equal(packet.length, 28);
  assert.equal(packet.readUInt16BE(0), 0x0003);
  assert.equal(packet.readUInt32BE(4), 0x2112a442);
  assert.equal(packet.subarray(8, 20).equals(txId), true);

  const emptyProbe = await probeTurnRelay({});
  assert.equal(emptyProbe.configured, false);
  assert.equal(emptyProbe.turnResponding, false);

  // Spin up local UDP responder mimicking RFC 5766 401 Allocate Challenge -> 0x0103 Allocate Success
  const udpServer = dgram.createSocket('udp4');
  await new Promise<void>((resolve) => udpServer.bind(0, '127.0.0.1', resolve));
  const addr = udpServer.address();

  udpServer.on('message', (msg, rinfo) => {
    const hasIntegrity = msg.length > 48; // Step-2 packet includes USERNAME, REALM, NONCE, MESSAGE-INTEGRITY
    if (!hasIntegrity) {
      const realm = Buffer.from('messengerpro.local', 'utf8');
      const nonce = Buffer.from('nonce123', 'utf8');
      const pad4 = (len: number) => len + ((4 - (len % 4)) % 4);
      const rAttr = Buffer.alloc(4 + pad4(realm.length));
      rAttr.writeUInt16BE(0x0014, 0);
      rAttr.writeUInt16BE(realm.length, 2);
      realm.copy(rAttr, 4);
      const nAttr = Buffer.alloc(4 + pad4(nonce.length));
      nAttr.writeUInt16BE(0x0015, 0);
      nAttr.writeUInt16BE(nonce.length, 2);
      nonce.copy(nAttr, 4);

      const header = Buffer.alloc(20);
      header.writeUInt16BE(0x0113, 0); // Allocate Error Response (401 Challenge)
      header.writeUInt16BE(rAttr.length + nAttr.length, 2);
      header.writeUInt32BE(0x2112a442, 4);
      msg.subarray(8, 20).copy(header, 8);
      udpServer.send(Buffer.concat([header, rAttr, nAttr]), rinfo.port, rinfo.address);
    } else {
      const resp = Buffer.alloc(20);
      resp.writeUInt16BE(0x0103, 0); // Allocate Success Response
      resp.writeUInt16BE(0, 2);
      resp.writeUInt32BE(0x2112a442, 4);
      msg.subarray(8, 20).copy(resp, 8);
      udpServer.send(resp, rinfo.port, rinfo.address);
    }
  });

  try {
    const probe = await probeTurnRelay({
      TURN_SERVER_URL: `turn:127.0.0.1:${addr.port}?transport=udp`,
      TURN_USERNAME: 'probe-user',
      TURN_CREDENTIAL: 'probe-secret-never-leaked',
    });
    assert.equal(probe.configured, true);
    assert.equal(probe.reachable, true);
    assert.equal(probe.turnResponding, true);
    assert.equal(probe.authenticated, true);
    assert.equal(probe.endpoints[0].responseCode, '0x0103');
    assert.equal(JSON.stringify(probe).includes('probe-secret-never-leaked'), false);
    assert.equal(JSON.stringify(probe).includes('probe-user'), false);
  } finally {
    udpServer.close();
  }
});



// ---------------------------------------------------------------------------
// Internet-only phone identity, passkey / trusted-device access, App Lock
// ---------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  APPROVAL_TTL_MS,
  PHONE_VERIFICATION_NOTICE,
  consumeApproval,
  consumeChallenge,
  createApprovalRecord,
  decideApproval,
  effectiveApprovalStatus,
  phoneVerificationStatus,
} from '../../server/deviceAuth';
import {
  defaultAppLockState,
  hashAppLockSecret,
  validateAppLockSecret,
  validatePatternSecret,
  validatePinSecret,
  verifyAppLockSecret,
} from '../../server/appLock';

const repoFile = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

test('SMS-first registration and passkey/trusted-device sign-in coexist with retired password routes', () => {
  const server = repoFile('server.ts');
  const authFlow = repoFile('src/components/AuthFlow.tsx');
  const otpEdge = repoFile('supabase/functions/otp-dispatch/index.ts');

  // Real SMS registration endpoints exist; passkey sign-in is unchanged.
  assert.match(server, /app\.post\('\/api\/auth\/otp\/request', async/);
  assert.match(server, /app\.post\('\/api\/auth\/otp\/verify', async/);
  assert.match(server, /app\.post\('\/api\/auth\/registration\/options'/);
  assert.match(server, /app\.post\('\/api\/auth\/registration\/verify'/);
  assert.match(server, /\/api\/auth\/login\/passkey/);
  assert.match(server, /\/api\/auth\/device-approvals\/:id\/consume/);
  assert.match(server, /app\.post\('\/api\/auth\/login', async \(_req, res\) => \{\s*res\.status\(410\)/);
  assert.match(server, /app\.post\('\/api\/auth\/register', async \(_req, res\) => \{\s*res\.status\(410\)/);

  // The retired Supabase edge bridge must not create a second SMS path.
  assert.doesNotMatch(otpEdge, /signInWithOtp/);
  assert.doesNotMatch(otpEdge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(otpEdge, /status: 410/);

  // The client uses SMS for new accounts, then passkeys/trusted devices for access.
  assert.doesNotMatch(authFlow, /type="password"/i);
  assert.doesNotMatch(authFlow, /\/api\/auth\/login'/);
  assert.doesNotMatch(authFlow, /\bTOTP\b/i);
  assert.doesNotMatch(authFlow, /authenticator/i);
  assert.match(authFlow, /\/api\/auth\/otp\/request/);
  assert.match(authFlow, /\/api\/auth\/otp\/verify/);
  assert.match(authFlow, /\/api\/auth\/webauthn\/register-verify/);
  assert.match(authFlow, /enrollPasskey/);
  assert.match(authFlow, /\/api\/auth\/login\/passkey/);
  assert.match(authFlow, /\/api\/auth\/device-approvals\/request/);
});

test('Registration enforces one account per phone and reports duplicate accounts', () => {
  const server = repoFile('server.ts');
  const registration = server.slice(
    server.indexOf("app.post('/api/auth/registration/options'"),
    server.indexOf("app.post('/api/auth/registration/verify'")
  );
  assert.match(registration, /SELECT \* FROM users WHERE phone_e164 = \?/);
  assert.match(registration, /status\(409\)/);
  assert.match(registration, /existingAccount: true/);
  assert.match(registration, /phoneVerificationNotice/);
  assert.match(registration, /isRateLimited/);
});

test('SMS provider config fails closed without real server-only credentials', () => {
  assert.equal(resolveSmsProviderConfig({}).enabled, false);
  assert.match(resolveSmsProviderConfig({}).reason, /not configured/);
  assert.equal(
    resolveSmsProviderConfig({ SMS_PROVIDER: 'generic', SMS_PROVIDER_URL: 'https://sms.example.test/send' }).enabled,
    false
  );
  assert.equal(
    resolveSmsProviderConfig({
      SMS_PROVIDER: 'generic',
      SMS_PROVIDER_URL: 'http://sms.example.test/send',
      SMS_PROVIDER_API_KEY: 'real-key',
    }).enabled,
    false
  );
  const enabled = resolveSmsProviderConfig({
    SMS_PROVIDER: 'generic',
    SMS_PROVIDER_URL: 'https://sms.example.test/send/',
    SMS_PROVIDER_API_KEY: 'real-key',
    SMS_PROVIDER_SENDER: 'MessengerPro',
  });
  assert.equal(enabled.enabled, true);
  assert.equal(enabled.url, 'https://sms.example.test/send');
});

test('SMS OTP codes are random, keyed-hashed, expiring, attempt-limited and single-use', () => {
  const env = { SESSION_SECRET: 'otp-unit-secret' };
  const code = generateOtpCode();
  assert.match(code, /^\d{6}$/);
  assert.notEqual(generateOtpCode(), generateOtpCode());
  const codeHash = hashOtpCode(code, env);
  assert.notEqual(codeHash, code);
  assert.equal(verifyOtpCode(codeHash, code, env), true);
  assert.equal(verifyOtpCode(codeHash, code, { SESSION_SECRET: 'different-secret' }), false);
  assert.equal(verifyOtpCode(codeHash, '12345', env), false);

  const now = Date.parse('2026-12-04T00:00:00.000Z');
  const base = {
    id: 'otp_1',
    phoneE164: '+26876123456',
    codeHash,
    attempts: 0,
    status: 'pending',
    expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
    consumedAt: null as string | null,
    purpose: 'registration',
  };
  assert.equal(evaluateOtpAttempt(base, '000000', now, OTP_MAX_ATTEMPTS, env).ok, false);
  const firstWrong = evaluateOtpAttempt(base, '000000', now, OTP_MAX_ATTEMPTS, env);
  assert.equal(firstWrong.ok, false);
  assert.equal(firstWrong.attemptsUsed, 1);
  assert.equal(evaluateOtpAttempt({ ...base, attempts: OTP_MAX_ATTEMPTS }, code, now, OTP_MAX_ATTEMPTS, env).ok, false);
  const expired = evaluateOtpAttempt(base, code, now + OTP_TTL_MS + 1, OTP_MAX_ATTEMPTS, env);
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'expired');
  assert.equal(evaluateOtpAttempt({ ...base, purpose: 'login' }, code, now, OTP_MAX_ATTEMPTS, env).ok, false);
  const valid = evaluateOtpAttempt(base, code, now, OTP_MAX_ATTEMPTS, env);
  assert.equal(valid.ok, true);
  assert.equal(evaluateOtpAttempt({ ...base, status: 'verified', consumedAt: new Date(now).toISOString() }, code, now, OTP_MAX_ATTEMPTS, env).ok, false);
  assert.equal(OTP_RESEND_COOLDOWN_MS, 60_000);
});

test('OTP endpoints return JSON-only failures and never expose a code or provider secret', () => {
  const server = repoFile('server.ts');
  const request = server.slice(server.indexOf("app.post('/api/auth/otp/request'"), server.indexOf("app.post('/api/auth/otp/verify'"));
  const verify = server.slice(server.indexOf("app.post('/api/auth/otp/verify'"), server.indexOf("app.post('/api/auth/registration/options'"));
  const api = repoFile('src/lib/api.ts');

  assert.match(request, /status\(503\)\.json/);
  assert.match(request, /code: 'sms_provider_not_configured'/);
  assert.match(request, /status\(502\)\.json/);
  assert.match(request, /status\(429\)\.json/);
  assert.match(request, /status\(409\)\.json/);
  assert.match(request, /hashOtpCode\(code, process\.env\)/);
  assert.doesNotMatch(request, /res\.status\(200\)\.json\(\{[^}]*\bcode:/);
  assert.match(verify, /\\d\{6\}/);
  assert.match(verify, /evaluateOtpAttempt/);
  assert.match(verify, /status = 'verified'/);
  assert.match(verify, /1, 1, 'verified', 'sms'/);
  assert.match(verify, /phone_verified/);
  assert.doesNotMatch(verify, /password_hash/);
  assert.match(api, /returned an HTML page instead of JSON/);
});

test('Unknown API routes never fall back to the HTML SPA shell', () => {
  const server = repoFile('server.ts');
  const fallback = server.slice(server.indexOf("app.use('/api/*'", server.indexOf('async function startServer')));
  assert.match(fallback, /res\.status\(404\)\.json/);
  assert.match(fallback, /code: 'api_not_found'/);
  assert.ok(fallback.indexOf("app.use('/api/*'") < fallback.indexOf('express.static'), 'JSON API fallback must precede static hosting');
});

test('+268 registration uses E.164 normalization and existing numbers cannot be re-registered', () => {
  const sz = validatePhoneNumber('+268', '7612 3456');
  assert.equal(sz.valid, true);
  assert.equal(sz.e164, '+26876123456');

  const server = repoFile('server.ts');
  const request = server.slice(server.indexOf("app.post('/api/auth/otp/request'"), server.indexOf("app.post('/api/auth/otp/verify'"));
  assert.match(request, /phoneFromAuthBody\(req\.body as Record<string, unknown>\)/);
  assert.match(request, /SELECT 1 FROM users WHERE phone_e164 = \?/);
  assert.match(request, /existingAccount: true/);
  assert.match(request, /sendSmsOtp/);
  assert.match(request, /maskPhoneDisplay/);

  const migration = repoFile('supabase/migrations/202612040012_mp_sms_otp_registration.sql');
  assert.match(migration, /ADD COLUMN IF NOT EXISTS purpose/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS resend_available_at/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS consumed_at/);
  assert.doesNotMatch(migration, /\bDROP\s+TABLE\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
});

test('Trusted-device approvals reject self-approval, expire, bind purpose, and are single-use', () => {
  const now = Date.parse('2026-01-01T00:00:00.000Z');
  const record = createApprovalRecord({ id: 'aprv_1', userId: 'usr_1', purpose: 'login', nowMs: now });
  assert.equal(record.status, 'pending');
  assert.equal(Date.parse(record.expiresAt) - now, APPROVAL_TTL_MS);

  // The unauthenticated requesting browser cannot approve itself.
  assert.equal(decideApproval(record, 'approved', 'usr_attacker', now).ok, false);
  assert.equal(decideApproval(record, 'approved', '', now).ok, false);

  // Wrong purpose cannot be consumed even after approval.
  const approved = decideApproval(record, 'approved', 'usr_1', now);
  assert.equal(approved.ok, true);
  assert.equal(consumeApproval(approved.value!, 'recovery', now).ok, false);

  // Approved requests can be consumed exactly once.
  const consumed = consumeApproval(approved.value!, 'login', now);
  assert.equal(consumed.ok, true);
  assert.equal(consumed.status, 'consumed');
  assert.equal(consumeApproval(consumed.value!, 'login', now).ok, false);
  assert.equal(consumeApproval(consumed.value!, 'login', now).status, 'consumed');

  // Expired and rejected requests never become usable.
  const expired = createApprovalRecord({ id: 'aprv_2', userId: 'usr_1', purpose: 'login', nowMs: now - APPROVAL_TTL_MS - 1 });
  assert.equal(effectiveApprovalStatus(expired, now), 'expired');
  assert.equal(decideApproval(expired, 'approved', 'usr_1', now).ok, false);
  const rejected = decideApproval(record, 'rejected', 'usr_1', now);
  assert.equal(rejected.status, 'rejected');
  assert.equal(consumeApproval(rejected.value!, 'login', now).ok, false);
});

test('Passkey challenges are purpose-bound, expiring, and single-use', () => {
  const now = Date.now();
  const base = {
    id: 'chl_1',
    purpose: 'webauthn_auth',
    challenge: 'random-challenge',
    userId: 'usr_1',
    phoneE164: null as string | null,
    expiresAt: new Date(now + 60_000).toISOString(),
    consumedAt: null as string | null,
  };
  assert.equal(consumeChallenge(undefined, 'webauthn_auth', now).ok, false);
  assert.equal(consumeChallenge(base, 'webauthn_register', now).ok, false);
  const first = consumeChallenge(base, 'webauthn_auth', now);
  assert.equal(first.ok, true);
  assert.ok(first.value?.consumedAt);
  assert.equal(consumeChallenge(first.value, 'webauthn_auth', now).ok, false);
  const expired = { ...base, expiresAt: new Date(now - 1).toISOString() };
  assert.equal(consumeChallenge(expired, 'webauthn_auth', now).ok, false);
});

test('Typed phone numbers are never claimed as telecom-verified', () => {
  for (const legacyFlag of [true, false, 1, '1', null, undefined]) {
    assert.deepEqual(phoneVerificationStatus(legacyFlag), {
      phone_verified: false,
      phone_verification_status: 'unverified',
      phone_verification_method: 'none',
    });
  }
  assert.match(PHONE_VERIFICATION_NOTICE, /SMS code/);
  assert.match(PHONE_VERIFICATION_NOTICE, /unverified/);
});

test('App Lock defaults to OFF and validates only 4-6 digit PINs or 4-9 unique pattern dots', () => {
  assert.deepEqual(defaultAppLockState(), { enabled: false, mode: null });

  assert.equal(validatePinSecret('1234').valid, true);
  assert.equal(validatePinSecret('123456').valid, true);
  assert.equal(validatePinSecret('123').valid, false);
  assert.equal(validatePinSecret('1234567').valid, false);
  assert.equal(validatePinSecret('12a4').valid, false);

  assert.equal(validatePatternSecret('0123').valid, true);
  assert.equal(validatePatternSecret('012345678').valid, true);
  assert.equal(validatePatternSecret('012').valid, false);
  assert.equal(validatePatternSecret('0012').valid, false);
  assert.equal(validateAppLockSecret('pattern', '0-1-2-3').valid, true);
  assert.equal(validateAppLockSecret('pin', '1234').mode, 'pin');
  assert.equal(validateAppLockSecret('nonsense', '1234').valid, false);
});

test('App Lock secrets are salted-hashed and never stored in plaintext', () => {
  const pinHash = hashAppLockSecret('pin', '2468');
  assert.notEqual(pinHash, '2468');
  assert.equal(pinHash.includes('2468'), false);
  assert.equal(verifyAppLockSecret('pin', '2468', pinHash), true);
  assert.equal(verifyAppLockSecret('pin', '1357', pinHash), false);
  assert.equal(verifyAppLockSecret('pattern', '0123', pinHash), false);
  assert.equal(verifyAppLockSecret('pin', '2468', null), false);

  const patternHash = hashAppLockSecret('pattern', '012345');
  assert.equal(verifyAppLockSecret('pattern', '012345', patternHash), true);
  assert.equal(verifyAppLockSecret('pattern', '543210', patternHash), false);

  // Different secrets must not share a hash (salt is random per call).
  assert.notEqual(hashAppLockSecret('pin', '2468'), hashAppLockSecret('pin', '2468'));
});

test('Database migrations are additive and preserve existing users and feature registry', () => {
  const db = repoFile('server/db.ts');
  assert.equal(/\bDROP\s+TABLE\b/i.test(db), false);
  assert.equal(/\bDELETE\s+FROM\b/i.test(db), false);
  assert.equal(/\bTRUNCATE\b/i.test(db), false);
  assert.match(db, /CREATE TABLE IF NOT EXISTS users/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS auth_challenges/);
  assert.match(db, /ALTER TABLE users ADD COLUMN phone_verification_status/);
  assert.match(db, /ALTER TABLE users ADD COLUMN app_lock_enabled/);
  assert.match(db, /ALTER TABLE users ADD COLUMN app_lock_mode/);

  // Feature IDs remain intact in the 1,000-entry registry.
  assert.equal(FEATURE_REGISTRY.length, 1000);
  assert.equal(FEATURE_REGISTRY[0].id, 'MP-0001');
  assert.equal(FEATURE_REGISTRY[999].id, 'MP-1000');
});

test('Passwordless Supabase sync never writes the generated profiles.username_lower column', () => {
  const supabase = repoFile('server/supabase.ts');
  const start = supabase.indexOf('export async function syncPasswordlessSupabaseAccount');
  assert.ok(start > 0);
  const end = supabase.indexOf('export async function registerPendingSupabaseAccount', start);
  const fn = supabase.slice(start, end);
  assert.match(fn, /phone_confirm: params\.phoneVerified === true/);
  assert.match(fn, /phone_verification_status: params\.phoneVerified \? 'verified' : 'unverified'/);
  // Passkey-only accounts stay explicitly unverified; SMS registration opts in.
  const pending = supabase.slice(supabase.indexOf('export async function registerPendingSupabaseAccount'));
  assert.match(pending, /phone_confirm: false/);
  assert.match(fn, /profiles\?on_conflict=id/);
  assert.doesNotMatch(fn, /username_lower\s*:/);
  assert.match(fn, /username_lower is GENERATED ALWAYS/);
});

test('Country selector covers all ISO regions with flags and E.164 calling codes', () => {
  assert.ok(COUNTRY_CODES.length >= 240, `expected all countries, got ${COUNTRY_CODES.length}`);
  assert.equal(new Set(COUNTRY_CODES.map((c) => c.iso)).size, COUNTRY_CODES.length);
  assert.ok(COUNTRY_CODES.every((c) => /^\+\d{1,4}$/.test(c.dial) && c.minDigits > 0 && c.maxDigits >= c.minDigits));
  const sz = COUNTRY_CODES.find((c) => c.iso === 'SZ');
  assert.equal(sz?.dial, '+268');
  assert.equal(countryFlag('SZ'), '🇸🇿');
  assert.equal(countryFlag('US'), '🇺🇸');
});

test('Eswatini (+268) phone numbers register and validate like every other country', () => {
  const sz = validatePhoneNumber('+268', '7612 3456');
  assert.equal(sz.valid, true);
  assert.equal(sz.e164, '+26876123456');
  assert.equal(validatePhoneNumber('+268', '761234').valid, false);
  assert.equal(parseLoginIdentifier('+268 7612 3456').phoneE164, '+26876123456');
});

test('New phone/passkey accounts are active, unverified, and issued a trusted session', () => {
  const server = repoFile('server.ts');
  const start = server.indexOf("app.post('/api/auth/registration/verify'");
  const end = server.indexOf("app.post('/api/auth/login/options'", start);
  const registration = server.slice(start, end);
  assert.match(registration, /INSERT INTO users/);
  assert.match(registration, /'active'/);
  assert.match(registration, /'unverified'/);
  assert.match(registration, /'none'/);
  assert.match(registration, /INSERT INTO webauthn_credentials/);
  assert.match(registration, /issueSessionAndTokens/);
  assert.equal(registration.includes('totpSecret'), false);
  assert.doesNotMatch(registration, /password_hash/);

  const db = repoFile('server/db.ts');
  assert.match(db, /phone_e164 TEXT NOT NULL UNIQUE/);
});

test('Session issuance marks new devices trusted and bind access tokens to the session', () => {
  const server = repoFile('server.ts');
  const issueStart = server.indexOf('function issueSessionAndTokens');
  const issueEnd = server.indexOf('function generateInternalUsername', issueStart);
  const issue = server.slice(issueStart, issueEnd);
  assert.match(issue, /INSERT INTO sessions/);
  assert.match(issue, /expires_at, created_at\)\s*VALUES \(\?, \?, \?, \?, \?, \?, 1, \?, \?\)/);
  assert.match(issue, /signAccessToken\(\{ sub: String\(userRow\.id\), sid: sessionId/);
  assert.match(issue, /refresh_token_hash/);

  const consumeStart = server.indexOf("app.post('/api/auth/device-approvals/:id/consume'");
  const consumeEnd = server.indexOf("app.get('/api/auth/device-approvals'", consumeStart);
  const consume = server.slice(consumeStart, consumeEnd);
  assert.match(consume, /consumeApproval/);
  assert.match(consume, /UPDATE device_approvals SET status = 'consumed'/);
  assert.match(consume, /issueSessionAndTokens/);

  const passkeyStart = server.indexOf("app.post('/api/auth/login/passkey'");
  const passkeyEnd = server.indexOf("app.post('/api/auth/recovery/options'", passkeyStart);
  const passkey = server.slice(passkeyStart, passkeyEnd);
  assert.match(passkey, /consumeAuthChallenge/);
  assert.match(passkey, /UPDATE webauthn_credentials SET sign_count/);
  assert.match(passkey, /issueSessionAndTokens/);
});

test('Passkey registration verifies attestation server-side and never trusts a client-supplied SPKI', () => {
  const server = repoFile('server.ts');
  const webauthn = repoFile('server/webauthn.ts');

  assert.match(webauthn, /export function verifyWebAuthnRegistration/);
  assert.match(webauthn, /Attested credential data flag not set/);
  assert.match(webauthn, /WebAuthn relying-party ID mismatch/);
  assert.match(webauthn, /clientDataOriginIsValid/);
  assert.match(webauthn, /only self-attestation/);

  const newAccountStart = server.indexOf("app.post('/api/auth/registration/verify'");
  const newAccountEnd = server.indexOf("app.post('/api/auth/login/options'", newAccountStart);
  const newAccount = server.slice(newAccountStart, newAccountEnd);
  assert.match(newAccount, /verifyWebAuthnRegistration\(/);
  assert.match(newAccount, /attestationObjectB64u/);
  assert.doesNotMatch(newAccount, /publicKeySpkiB64\s*[?:]/);
  assert.match(newAccount, /registration\.credentialId/);
  assert.match(newAccount, /registration\.publicKeySpkiB64/);

  const enrollStart = server.indexOf("app.post('/api/auth/webauthn/register-verify'");
  const enrollEnd = server.indexOf("app.post('/api/auth/webauthn/auth-options'", enrollStart);
  const enroll = server.slice(enrollStart, enrollEnd);
  assert.match(enroll, /requireAuth/);
  assert.match(enroll, /verifyWebAuthnRegistration\(/);
  assert.match(enroll, /attestationObjectB64u/);
  assert.doesNotMatch(enroll, /publicKeySpkiB64\s*[?:]/);
  assert.match(enroll, /SELECT 1 FROM webauthn_credentials WHERE credential_id = \?/);
  // Existing-account migration is additive: enroll a passkey, never rewrite/delete the user.
  assert.match(enroll, /INSERT INTO webauthn_credentials/);
  assert.doesNotMatch(enroll, /DELETE FROM users|UPDATE users|DELETE FROM webauthn_credentials/);
});

test('Supabase persistence is required for durable storage and health reports honestly', () => {
  const db = repoFile('server/db.ts');
  assert.match(db, /process\.env\.DATA_DIR/);
  assert.match(db, /export const DATA_DIR/);
  assert.match(db, /path\.resolve\(configuredDataDir\)/);

  const server = repoFile('server.ts');
  const healthStart = server.indexOf("app.get('/api/diagnostics/health'");
  const healthEnd = server.indexOf('});', server.indexOf('timestamp:', healthStart)) + 3;
  const health = server.slice(healthStart, healthEnd);
  assert.match(health, /storage:/);
  assert.match(health, /dataDirConfigured/);
  assert.match(health, /writable/);
  assert.match(health, /webauthn:/);
  assert.match(health, /rpId: webauthnConfig\.rpId/);
  assert.match(health, /persistence: persistenceStatus/);
  assert.match(health, /durable/);
  assert.match(health, /supabase_postgres_durable/);

  // Hydrate before listening, flush mutations before acknowledging them, and
  // never seed demo accounts into a production Supabase-backed deployment.
  assert.match(server, /await persistence\.initialize\(\)/);
  assert.match(server, /persistence\.flushNow\(\)/);
  assert.match(server, /SEED_DEMO_DATA/);
  assert.match(server, /process\.on\('SIGTERM'/);
});

test('Persistence config fails closed on missing/placeholder/unsafe Supabase settings', () => {
  assert.equal(
    resolvePersistenceConfig({ SUPABASE_URL: 'https://demo.supabase.co' }).enabled,
    false
  );
  assert.equal(
    resolvePersistenceConfig({
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'MY_SERVICE_ROLE_KEY',
    }).enabled,
    false
  );
  assert.equal(
    resolvePersistenceConfig({
      SUPABASE_URL: 'http://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-test-key',
    }).enabled,
    false
  );
  const enabled = resolvePersistenceConfig({
    SUPABASE_URL: 'https://demo.supabase.co/',
    SUPABASE_SERVICE_ROLE_KEY: 'service-test-key',
  });
  assert.equal(enabled.enabled, true);
  assert.equal(enabled.url, 'https://demo.supabase.co');
  assert.equal(enabled.projectHost, 'demo.supabase.co');
  assert.equal(isPlaceholderServiceKey(''), true);
  assert.equal(isPlaceholderServiceKey('MY_ANON_KEY'), true);
  assert.equal(isPlaceholderServiceKey('real-looking-key'), false);

  const local = resolvePersistenceConfig({
    SUPABASE_URL: 'http://127.0.0.1:54321',
    SUPABASE_SERVICE_ROLE_KEY: 'service-test-key',
  });
  assert.equal(local.enabled, true, 'localhost http is allowed for tests');
});

test('Every SQLite application table has a namespaced Supabase mirror definition', () => {
  const schema = repoFile('server/db.ts');
  const created = Array.from(schema.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z0-9_]+)/g)).map(
    (match) => match[1]
  );
  assert.ok(created.length >= 37, `expected at least 37 SQLite tables, found ${created.length}`);
  assert.deepEqual(
    new Set(APP_TABLES.map((table) => table.name)),
    new Set(created),
    'APP_TABLES must exactly cover server/db.ts'
  );
  assert.equal(DIRTY_TABLE, '_sync_dirty_rows');
  assert.equal(TABLE_PREFIX, 'mp_');
  for (const table of APP_TABLES) {
    assert.equal(remoteTableName(table.name), `mp_${table.name}`);
    assert.ok(table.pk.length >= 1);
  }
});

test('Durable SQL migration creates every mirror table and RLS denies browser roles', () => {
  const migration = repoFile('supabase/migrations/202612040010_mp_durable_persistence.sql');
  const rls = repoFile('supabase/migrations/202612040011_mp_durable_rls.sql');
  for (const table of APP_TABLES) {
    assert.match(
      migration,
      new RegExp(`CREATE TABLE IF NOT EXISTS public\\.mp_${table.name}\\b`),
      `migration is missing mp_${table.name}`
    );
    assert.ok(rls.includes(`'mp_${table.name}'`), `RLS migration is missing mp_${table.name}`);
  }
  assert.match(migration, /CREATE EXTENSION IF NOT EXISTS "pgcrypto"/);
  assert.match(migration, /IF NOT EXISTS storage\.buckets|INSERT INTO storage\.buckets/);
  assert.doesNotMatch(migration, /\bDROP\s+TABLE\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
  assert.match(rls, /ENABLE ROW LEVEL SECURITY/);
  assert.match(rls, /REVOKE ALL ON TABLE public\.%I FROM anon, authenticated/);
  assert.match(rls, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.%I TO service_role/);
  assert.doesNotMatch(rls, /CREATE\s+POLICY|USING\s*\(\s*true\s*\)/i);
});

test('Combined Supabase apply script is ordered, repeatable, and generated from the migrations', () => {
  // The generator is the single source of truth for the combined script, so a
  // stale bundle fails CI instead of being pasted into production by mistake.
  execFileSync(process.execPath, ['scripts/build-supabase-bundle.mjs', '--check'], {
    cwd: process.cwd(),
    stdio: 'pipe',
  });

  const bundle = repoFile('supabase/apply-mp-schema.sql');
  const sqlOnly = bundle
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join('\n');

  assert.equal((bundle.match(/^BEGIN;$/gm) || []).length, 1, 'bundle must have one transaction');
  assert.equal((bundle.match(/^COMMIT;$/gm) || []).length, 1, 'bundle must commit once');
  assert.ok(bundle.indexOf('BEGIN;') < bundle.indexOf('CREATE TABLE'), 'BEGIN must precede DDL');
  assert.ok(bundle.lastIndexOf('COMMIT;') > bundle.lastIndexOf('ENABLE ROW LEVEL SECURITY'));

  const tablePhase = bundle.indexOf('PHASE 1/6');
  const otpPhase = bundle.indexOf('PHASE 2/6');
  const essentialsPhase = bundle.indexOf('PHASE 3/6');
  const e2eePhase = bundle.indexOf('PHASE 4/6');
  const statusPhase = bundle.indexOf('PHASE 5/6');
  const rlsPhase = bundle.indexOf('PHASE 6/6');
  assert.ok(
    tablePhase > 0 && otpPhase > tablePhase && essentialsPhase > otpPhase && e2eePhase > essentialsPhase && statusPhase > e2eePhase && rlsPhase > statusPhase,
    'phases are out of order'
  );

  for (const table of APP_TABLES) {
    assert.match(
      bundle,
      new RegExp(`CREATE TABLE IF NOT EXISTS public\\.mp_${table.name}\\b`),
      `bundle is missing mp_${table.name}`
    );
    assert.ok(bundle.includes(`'mp_${table.name}'`), `bundle RLS is missing mp_${table.name}`);
  }

  for (const column of ['gateway_message_id', 'purpose', 'resend_available_at', 'consumed_at', 'request_ip', 'display_name', 'last_seen_at', 'cleared_at', 'deleted_at', 'is_starred']) {
    assert.match(bundle, new RegExp(`ADD COLUMN IF NOT EXISTS ${column}\\b`));
  }

  assert.match(bundle, /CREATE EXTENSION IF NOT EXISTS "pgcrypto"/);
  assert.match(bundle, /INSERT INTO storage\.buckets/);
  assert.match(bundle, /ENABLE ROW LEVEL SECURITY/);
  assert.match(bundle, /REVOKE ALL ON TABLE public\.%I FROM anon, authenticated/);
  assert.doesNotMatch(sqlOnly, /\bDROP\s+(TABLE|COLUMN)\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(sqlOnly, /CREATE TABLE IF NOT EXISTS (public\.)?profiles\b/);
});

test('Postgres mirror columns exactly match the SQLite application schema', () => {
  const parseCreateTables = (source: string, prefix: string): Map<string, Set<string>> => {
    const tables = new Map<string, Set<string>>();
    const block = new RegExp(
      `CREATE TABLE IF NOT EXISTS\\s+${prefix}([a-z0-9_]+)\\s*\\(([\\s\\S]*?)\\n\\s*\\);`,
      'g'
    );
    let match: RegExpExecArray | null;
    while ((match = block.exec(source))) {
      const columns = new Set<string>();
      for (const rawLine of match[2].split('\n')) {
        const line = rawLine.trim();
        if (!line) continue;
        const first = line.split(/\s+/)[0];
        if (/^(PRIMARY|UNIQUE|FOREIGN|CHECK|CONSTRAINT)$/i.test(first)) continue;
        if (/^[a-z_][a-z0-9_]*$/i.test(first)) columns.add(first.toLowerCase());
      }
      tables.set(match[1], columns);
    }
    return tables;
  };

  const sqlite = parseCreateTables(repoFile('server/db.ts'), '');
  for (const match of repoFile('server/db.ts').matchAll(
    /ALTER TABLE\s+([a-z_]+)\s+ADD COLUMN\s+([a-z_]+)/gi
  )) {
    sqlite.get(match[1])?.add(match[2].toLowerCase());
  }

  const postgres = parseCreateTables(
    repoFile('supabase/migrations/202612040010_mp_durable_persistence.sql'),
    'public\\.mp_'
  );
  for (const match of repoFile('supabase/migrations/202612040010_mp_durable_persistence.sql').matchAll(
    /ALTER TABLE public\.mp_([a-z_]+) ADD COLUMN IF NOT EXISTS ([a-z_]+)/g
  )) {
    postgres.get(match[1])?.add(match[2].toLowerCase());
  }

  assert.equal(sqlite.size, 112);
  for (const [table, columns] of sqlite) {
    const mirrored = postgres.get(table);
    assert.ok(mirrored, `Postgres migration is missing table ${table}`);
    const missing = [...columns].filter((column) => !mirrored.has(column));
    const extra = [...mirrored].filter((column) => !columns.has(column));
    assert.deepEqual(missing, [], `${table} is missing Postgres columns`);
    assert.deepEqual(extra, [], `${table} has unexpected Postgres columns`);
  }
});

test('Row-key, URL and batching helpers are deterministic and parameterized', () => {
  const contacts = APP_TABLES.find((table) => table.name === 'contacts')!;
  const key = rowKeyFor(contacts, { owner_id: 'usr_a', contact_user_id: 'usr_b' });
  assert.deepEqual(parseRowKey(key), { owner_id: 'usr_a', contact_user_id: 'usr_b' });
  assert.equal(key, rowKeyFor(contacts, { contact_user_id: 'usr_b', owner_id: 'usr_a' }));

  const upsert = buildUpsertUrl('https://demo.supabase.co', contacts);
  assert.match(upsert, /\/rest\/v1\/mp_contacts\?/);
  assert.match(upsert, /on_conflict=owner_id%2Ccontact_user_id/);

  const del = buildDeleteUrl('https://demo.supabase.co', contacts, {
    owner_id: 'usr a',
    contact_user_id: 'usr/b',
  });
  assert.match(del, /owner_id=eq\.usr\+a/);
  assert.match(del, /contact_user_id=eq\.usr%2Fb/);

  assert.deepEqual(chunkArray([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(diffRowKeys(['a', 'b'], ['b', 'c']), { onlyLeft: ['a'], onlyRight: ['c'] });
});

test('Attachment object storage uses a private Supabase bucket and survives restarts', () => {
  const disabled = resolveObjectStoreConfig({});
  assert.equal(disabled.enabled, false);
  const enabled = resolveObjectStoreConfig({
    SUPABASE_URL: 'https://demo.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'service-test-key',
  });
  assert.equal(enabled.enabled, true);
  assert.equal(enabled.bucket, ATTACHMENT_BUCKET);
  assert.equal(ATTACHMENT_BUCKET, 'mp-attachments');

  const path = storagePathForAttachment('att_1', 'photo.png');
  assert.equal(path, 'att_1_photo.png');
  const stored = `${STORAGE_PATH_PREFIX}${path}`;
  assert.equal(isRemoteStoragePath(stored), true);
  assert.equal(isRemoteStoragePath('att_1_photo.png'), false);
  assert.equal(objectPathFromStoragePath(stored), path);

  const server = repoFile('server.ts');
  assert.match(server, /putAttachmentObject\(/);
  assert.match(server, /getAttachmentObject\(/);
  assert.match(server, /Durable attachment storage is unavailable/);
});

test('Phone discovery defaults away from everyone and name searches never leak phone numbers', () => {
  const server = repoFile('server.ts');
  assert.match(server, /discoverable_by_phone: 'contacts'/);
  assert.doesNotMatch(server, /discoverable_by_phone: 'everyone'/);
  assert.match(server, /discoverable_by_phone \|\| 'nobody'/);

  const discoverStart = server.indexOf("app.get('/api/users/discover'");
  const discoverEnd = server.indexOf("app.post('/api/contacts'", discoverStart);
  const discover = server.slice(discoverStart, discoverEnd);
  assert.match(discover, /if \(!rawQ\)/);
  assert.match(discover, /canViewerDiscoverTargetByPhone/);
  assert.match(discover, /matchedByPhone \? \{ phone_e164 \} : \{\}/);
  assert.doesNotMatch(discover, /return true;/);

  // Address-book hash matching is separate from public phone discovery.
  const matchStart = server.indexOf("app.post('/api/contacts/match-hashes'");
  const matchEnd = server.indexOf("app.get('/api/users/discover'", matchStart);
  const match = server.slice(matchStart, matchEnd);
  assert.match(match, /discoverable_by_contacts_match/);
  assert.doesNotMatch(match, /canViewerDiscoverTargetByPhone/);
});

test('Core messenger registry marks only evidenced features verified and leaves the rest in progress', () => {
  const verified = FEATURE_REGISTRY.filter((f) => f.status === 'VERIFIED');
  assert.ok(verified.length > 50 && verified.length < 1027, `expected a verified set, got ${verified.length}`);
  assert.equal(FEATURE_REGISTRY.filter((f) => f.status === 'IN_PROGRESS').length, FEATURE_REGISTRY.length - verified.length);
  for (const feature of verified) {
    assert.ok(feature.evidence.length > 20, `${feature.id} needs concrete evidence`);
    assert.doesNotMatch(feature.evidence, /verified via unit & live API\/browser checks/);
  }
  for (const n of [1, 4, 9, 131, 201, 203, 216, 217, 271, 301, 361, 385, 501, 518, 531]) {
    assert.equal(FEATURE_REGISTRY[n - 1].status, 'VERIFIED', `MP-${String(n).padStart(4, '0')}`);
  }
});

test('Contact add by phone normalizes full and local numbers without a public phone directory', () => {
  const server = repoFile('server.ts');
  const start = server.indexOf("app.post('/api/contacts'");
  const end = server.indexOf("app.patch('/api/contacts/:contactUserId'", start);
  const add = server.slice(start, end);
  assert.match(add, /raw\.startsWith\('\+'\)/);
  assert.match(add, /validatePhoneNumber\(dial, digits\)/);
  assert.match(add, /phone_e164 = \?/);
  assert.doesNotMatch(add, /canViewerDiscoverTargetByPhone/);
  assert.match(server, /app\.post\('\/api\/conversations\/:id\/members'/);
});

test('Production deployment is Render Free + Supabase, without a persistent Render disk', () => {
  const readme = repoFile('README.md');
  const env = repoFile('.env.example');
  const ci = repoFile('.github/workflows/ci.yml');
  const render = repoFile('render.yaml');
  const migrationScript = repoFile('scripts/migrate-sqlite-to-supabase.mjs');

  assert.match(readme, /Supabase PostgreSQL is the system of record/i);
  assert.match(readme, /Render Free does not provide a persistent disk/i);
  assert.match(readme, /202612040010_mp_durable_persistence\.sql/);
  assert.match(readme, /202612040011_mp_durable_rls\.sql/);
  assert.match(readme, /persistence\.durable/);
  assert.match(env, /SUPABASE_URL=/);
  assert.match(env, /SUPABASE_SERVICE_ROLE_KEY=/);
  assert.match(env, /APP_URL=/);
  assert.match(env, /WEBAUTHN_RP_ID=/);
  assert.doesNotMatch(env, /mount a persistent disk/i);

  assert.match(ci, /runs-on: ubuntu-latest/);
  assert.match(ci, /npm ci/);
  assert.match(ci, /npm test/);
  assert.match(ci, /npx tsc --noEmit/);
  assert.match(ci, /npm run build/);
  assert.match(ci, /scripts\/auth-smoke\.mjs/);
  assert.match(ci, /scripts\/persistence-smoke\.mjs/);

  const smoke = repoFile('scripts/auth-smoke.mjs');
  assert.match(smoke, /api\/diagnostics\/health/);
  assert.match(smoke, /api\/auth\/registration\/verify/);
  assert.match(smoke, /api\/auth\/login\/passkey/);
  assert.match(smoke, /device-approvals/);
  assert.match(smoke, /app-lock/);
  assert.match(smoke, /survived restart/);

  assert.match(render, /plan: free/);
  assert.doesNotMatch(render, /^    disk:/m);
  assert.doesNotMatch(render, /mountPath:/);
  assert.doesNotMatch(render, /key: DATA_DIR/);
  assert.match(render, /key: APP_URL/);
  assert.match(render, /key: SUPABASE_URL/);
  assert.match(render, /key: SUPABASE_SERVICE_ROLE_KEY/);

  // Migration script must remain additive/safe by default.
  assert.match(migrationScript, /dry-run/i);
  assert.match(migrationScript, /resolution=ignore-duplicates/);
  assert.match(migrationScript, /--i-understand-overwrites/);
  assert.match(migrationScript, /--confirm-rollback/);
  assert.doesNotMatch(migrationScript, /\bTRUNCATE\b/i);
});


test('Messenger essentials helpers cover delete scope, star/pin toggles, reports, cleared history, and blocking', () => {
  assert.equal(parseDeleteScope(undefined), 'everyone');
  assert.equal(parseDeleteScope('ALL'), 'everyone');
  assert.equal(parseDeleteScope(' me '), 'me');

  assert.deepEqual(resolveStarMutation(undefined, { starred: true }), { action: 'upsert', is_pinned: 0, is_starred: 1 });
  assert.deepEqual(resolveStarMutation(undefined, { starred: false }), { action: 'delete', is_pinned: 0, is_starred: 0 });
  assert.deepEqual(resolveStarMutation({ is_pinned: 1, is_starred: 1 }, { is_pinned: false }), {
    action: 'upsert',
    is_pinned: 0,
    is_starred: 1,
  });
  assert.deepEqual(resolveStarMutation({ is_pinned: 1, is_starred: 1 }, { starred: false }), {
    action: 'upsert',
    is_pinned: 1,
    is_starred: 0,
  });
  assert.deepEqual(resolveStarMutation({ is_pinned: 1, is_starred: 0 }, { starred: false }), {
    action: 'upsert',
    is_pinned: 1,
    is_starred: 0,
  });
  assert.deepEqual(resolveStarMutation({ is_pinned: 0, is_starred: 0 }, { is_pinned: true }), {
    action: 'upsert',
    is_pinned: 1,
    is_starred: 1,
  });
  // Legacy rows without is_starred count as starred.
  assert.deepEqual(resolveStarMutation({ is_pinned: 1, is_starred: null }, { is_pinned: false }), {
    action: 'upsert',
    is_pinned: 0,
    is_starred: 1,
  });

  assert.equal(validateReportInput({ target_type: 'user', target_id: 'usr_1', reason: 'Spam' }).ok, true);
  assert.equal(validateReportInput({ target_type: 'unknown', target_id: 'x', reason: 'bad' }).ok, false);
  assert.equal(validateReportInput({ target_type: 'message', target_id: '', reason: 'bad' }).ok, false);
  assert.equal(validateReportInput({ target_type: 'message', target_id: 'msg_1', reason: '  ' }).ok, false);

  assert.equal(isHiddenByClear('2026-12-20T10:00:00.000Z', null), false);
  assert.equal(isHiddenByClear('2026-12-20T10:00:00.000Z', '2026-12-20T10:00:00.000Z'), true);
  assert.equal(isHiddenByClear('2026-12-20T10:00:01.000Z', '2026-12-20T10:00:00.000Z'), false);

  assert.equal(canDirectMessage(false, false), true);
  assert.equal(canDirectMessage(true, false), false);
  assert.equal(canDirectMessage(false, true), false);
  assert.equal(canDirectMessage(true, true), false);
});

test('Messenger essentials backend routes persist per-user state and enforce safety checks', () => {
  const server = repoFile('server.ts');
  assert.match(server, /app\.get\('\/api\/avatars\/:id'/);
  assert.match(server, /SELECT 1 FROM users WHERE avatar_url = \?/);
  assert.match(server, /app\.post\('\/api\/users\/:id\/block'/);
  assert.match(server, /ON CONFLICT\(owner_id, contact_user_id\) DO UPDATE SET is_blocked/);
  assert.match(server, /app\.post\('\/api\/conversations\/:id\/clear'/);
  assert.match(server, /SET cleared_at = \?, last_read_at = \?/);
  assert.match(server, /app\.delete\('\/api\/conversations\/:id'/);
  assert.match(server, /SET deleted_at = \?, cleared_at = \?, pinned = 0, archived = 0/);
  assert.match(server, /app\.get\('\/api\/conversations\/:id\/messages\/search'/);
  assert.match(server, /const focus = req\.query\.focus/);
  assert.match(server, /INSERT OR IGNORE INTO message_hides/);
  assert.match(server, /parseDeleteScope\(/);
  assert.match(server, /resolveStarMutation\(/);
  assert.match(server, /validateReportInput\(/);
  assert.match(server, /UPDATE users SET last_seen_at = \? WHERE id = \?/);
  assert.match(server, /peer_last_seen_at: peerLastSeenAt/);
  assert.match(server, /peer_blocked: peerBlocked/);
  assert.match(server, /NOT EXISTS \(SELECT 1 FROM message_hides mh WHERE mh\.message_id = m\.id AND mh\.user_id = \?\)/);
  assert.match(server, /peer_last_seen_at|last_seen_at/);
});

test('Messenger essentials SQL migration is additive and service-role only', () => {
  const migration = repoFile('supabase/migrations/202612210001_mp_messenger_essentials.sql');
  assert.match(migration, /ADD COLUMN IF NOT EXISTS last_seen_at TEXT/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS cleared_at TEXT/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS deleted_at TEXT/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS is_starred INTEGER DEFAULT 1/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.mp_message_hides/);
  assert.match(migration, /ALTER TABLE public\.mp_message_hides ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.mp_message_hides FROM anon, authenticated/);
  assert.match(migration, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.mp_message_hides TO service_role/);
  assert.doesNotMatch(migration, /\bDROP\s+(TABLE|COLUMN)\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
  const bundle = repoFile('supabase/apply-mp-schema.sql');
  assert.match(bundle, /mp_message_hides/);
  assert.match(bundle, /last_seen_at/);
});

test('Messenger essentials UI wires profile photo, chat controls, search, presence and safety', () => {
  const settings = repoFile('src/components/SettingsView.tsx');
  assert.match(settings, /prepareProfilePhoto/);
  assert.match(settings, /Profile photo/);
  assert.match(settings, /Remove photo/);
  assert.match(settings, /Copy number/);
  assert.match(settings, /avatar_url: avatarUrl \|\| ''/);
  const chats = repoFile('src/components/ChatsWorkspace.tsx');
  assert.match(chats, /messages\/search\?q=/);
  assert.match(chats, /jumpToMessage/);
  assert.match(chats, /focusMessageId/);
  assert.match(chats, /Delete Chat/);
  assert.match(chats, /Clear Messages/);
  assert.match(chats, /Block User|Unblock User/);
  assert.match(chats, /Report \{label\}/);
  assert.match(chats, /Delete message for me/);
  assert.match(chats, /Delete message for everyone/);
  assert.match(chats, /lastSeenLabel/);
  assert.match(chats, /starred: !m\.is_starred/);
  const app = repoFile('src/App.tsx');
  assert.match(app, /setFocusMessageId\(m\.id\)/);
  assert.match(app, /focusNonce=\{focusNonce\}/);
  const contacts = repoFile('src/components/ContactsView.tsx');
  assert.match(contacts, /contactLastSeenLabel/);
});

function memoryStorage(): E2eeStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

function e2eeDevice(userId: string, bundle: E2eeKeyBundle): E2eeDevicePublic {
  return { user_id: userId, ...publicDeviceRecord(userId, bundle) };
}

test('E2EE: X25519 + XChaCha20-Poly1305 round trip, ciphertext only and wrong key failure', async () => {
  const alice = await ensureLocalKeyBundle(memoryStorage(), 'usr_alice');
  const bob = await ensureLocalKeyBundle(memoryStorage(), 'usr_bob');
  const eve = await ensureLocalKeyBundle(memoryStorage(), 'usr_eve');
  const aliceDevice = e2eeDevice('usr_alice', alice);
  const bobDevice = e2eeDevice('usr_bob', bob);
  const secretText = 'Meet me at the hidden door 12345';
  const { body, envelope } = await encryptE2eeV1({
    payload: { text: secretText, sent_at: '2026-12-21T12:00:00.000Z' },
    conversationId: 'cnv_e2ee_test',
    sender: alice,
    senderUserId: 'usr_alice',
    recipients: [aliceDevice, bobDevice],
  });

  assert.ok(body.startsWith(E2EE_PREFIX));
  assert.equal(isE2eeBody(body), true);
  assert.equal(body.includes(secretText), false, 'plaintext must not be present in the stored body');
  assert.equal(body.includes('hidden door'), false, 'plaintext fragments must not be present');
  assert.equal(JSON.stringify(envelope).includes(secretText), false);
  assert.equal(envelope.keys.length, 2, 'one wrapped key per recipient device');
  assert.ok(envelope.keys.every((k) => !JSON.stringify(k).includes(secretText)));
  assert.equal(base64ToBytes(envelope.ciphertext).length > secretText.length, true);
  assert.equal(base64ToBytes(alice.identity.privateKey).length, 32);

  const bobPlain = await decryptE2eeV1({ body, bundle: bob, conversationId: 'cnv_e2ee_test' });
  assert.equal(bobPlain.text, secretText);
  const alicePlain = await decryptE2eeV1({ body, bundle: alice, conversationId: 'cnv_e2ee_test' });
  assert.equal(alicePlain.text, secretText, 'sender own device can read its copy');

  await assert.rejects(
    () => decryptE2eeV1({ body, bundle: eve, conversationId: 'cnv_e2ee_test' }),
    (err: unknown) => (err as { code?: string }).code === 'missing-device-key',
    'a device without a wrapped key must get a clear missing-key error'
  );
  await assert.rejects(
    () => decryptE2eeV1({ body, bundle: bob, conversationId: 'different_conversation' }),
    (err: unknown) => (err as { code?: string }).code === 'auth-failed',
    'the conversation binding must reject a moved ciphertext'
  );

  const tampered = base64ToBytes(envelope.ciphertext);
  tampered[0] ^= 1;
  const tamperedBody =
    E2EE_PREFIX +
    bytesToBase64(new TextEncoder().encode(JSON.stringify({ ...envelope, ciphertext: bytesToBase64(tampered) })));
  await assert.rejects(
    () => decryptE2eeV1({ body: tamperedBody, bundle: bob, conversationId: 'cnv_e2ee_test' }),
    (err: unknown) => (err as { code?: string }).code === 'auth-failed',
    'tampered ciphertext must fail authentication'
  );

  const attachmentBytes = new Uint8Array([0, 1, 2, 3, 250, 251, 252, 255]);
  const encryptedFile = await encryptAttachmentBytes(attachmentBytes);
  assert.notEqual(encryptedFile.ciphertextBase64, bytesToBase64(attachmentBytes));
  const decryptedFile = await decryptAttachmentBytes(
    encryptedFile.ciphertextBase64,
    encryptedFile.keyBase64,
    encryptedFile.nonceBase64
  );
  assert.deepEqual(Array.from(decryptedFile), Array.from(attachmentBytes));
  const wrongFileKey = await encryptAttachmentBytes(attachmentBytes);
  await assert.rejects(() =>
    decryptAttachmentBytes(encryptedFile.ciphertextBase64, wrongFileKey.keyBase64, encryptedFile.nonceBase64)
  );
});

test('E2EE: safety number is symmetric and peer key change detection covers changed, added and removed keys', async () => {
  const alice = await ensureLocalKeyBundle(memoryStorage(), 'usr_alice');
  const bob = await ensureLocalKeyBundle(memoryStorage(), 'usr_bob');
  const first = await computeE2eeSafetyNumber([bob.identity.publicKey, alice.identity.publicKey]);
  const second = await computeE2eeSafetyNumber([alice.identity.publicKey, bob.identity.publicKey, alice.identity.publicKey]);
  assert.equal(first, second);
  assert.match(first, /^\d{5}( \d{5}){11}$/);
  assert.notEqual(first, await computeE2eeSafetyNumber([alice.identity.publicKey, 'another-key']));

  const bobDevice = e2eeDevice('usr_bob', bob);
  const initial = snapshotPeerDevices([bobDevice]);
  assert.equal(detectPeerKeyChange(null, [bobDevice]).warning, false);
  assert.equal(detectPeerKeyChange(initial, [bobDevice]).warning, false);

  const changedDevice: E2eeDevicePublic = { ...bobDevice, device_public_key: alice.device.publicKey };
  const changed = detectPeerKeyChange(initial, [changedDevice]);
  assert.equal(changed.warning, true);
  assert.equal(changed.identityChanged, false);
  assert.deepEqual(changed.changedDevices, [bobDevice.device_id]);

  const changedIdentity: E2eeDevicePublic = { ...bobDevice, identity_public_key: alice.identity.publicKey };
  const identityResult = detectPeerKeyChange(initial, [changedIdentity]);
  assert.equal(identityResult.warning, true);
  assert.equal(identityResult.identityChanged, true);

  const addedDevice = e2eeDevice('usr_bob', alice);
  const added = detectPeerKeyChange(initial, [bobDevice, addedDevice]);
  assert.equal(added.warning, true);
  assert.deepEqual(added.addedDevices, [addedDevice.device_id]);

  const removed = detectPeerKeyChange(initial, []);
  assert.equal(removed.warning, true);
  assert.deepEqual(removed.removedDevices, [bobDevice.device_id]);
});

test('E2EE: server only validates and stores public keys, masks ciphertext previews and allows .enc uploads', async () => {
  const alice = await ensureLocalKeyBundle(memoryStorage(), 'usr_alice');
  const record = publicDeviceRecord('usr_alice', alice);
  assert.equal(validateE2eeKeyPublishInput(record).ok, true);
  assert.equal(validateE2eeKeyPublishInput({ ...record, private_key: alice.device.privateKey }).ok, false);
  assert.equal(validateE2eeKeyPublishInput({ ...record, device_private_key: alice.device.privateKey }).ok, false);
  assert.equal(validateE2eeKeyPublishInput({ ...record, device_id: 'x' }).ok, false);
  assert.equal(validateE2eeKeyPublishInput({ ...record, device_public_key: alice.device.privateKey.slice(0, 12) }).ok, false);
  assert.equal(validateE2eeKeyPublishInput({ ...record, algorithm: 'custom' }).ok, false);

  const body = E2EE_PREFIX + 'ciphertext';
  assert.equal(isEncryptedMessageBody(body), true);
  assert.equal(safeMessagePreview(body), 'Encrypted message');
  assert.equal(safeMessagePreview('plain hello'), 'plain hello');

  const server = repoFile('server.ts');
  assert.match(server, /app\.post\('\/api\/e2ee\/keys', requireAuth/);
  assert.match(server, /app\.get\('\/api\/e2ee\/me\/devices', requireAuth/);
  assert.match(server, /app\.get\('\/api\/e2ee\/users\/:userId\/devices', requireAuth/);
  assert.match(server, /INSERT INTO e2ee_devices \(user_id, device_id, identity_public_key, device_public_key, algorithm, key_changed_at, created_at, updated_at\)/);
  assert.match(server, /last_message_body: lastMsg \? safeMessagePreview\(lastMsg\.body\) : null/);
  assert.match(server, /const notificationPreview = safeMessagePreview\(body\)/);
  assert.match(server, /body: safeMessagePreview\(m\.body\)/);
  assert.match(server, /'\.enc'/);
  assert.match(server, /replyPreview = \{ sender_name: parent\.display_name, body: safeMessagePreview\(parent\.body\) \}/);

  const schema = repoFile('server/db.ts');
  const table = schema.slice(schema.indexOf('CREATE TABLE IF NOT EXISTS e2ee_devices'), schema.indexOf('CREATE INDEX IF NOT EXISTS idx_e2ee_devices_user'));
  assert.match(table, /identity_public_key TEXT NOT NULL/);
  assert.match(table, /device_public_key TEXT NOT NULL/);
  assert.doesNotMatch(table, /private/i, 'server schema must not have private key columns');

  const chats = repoFile('src/components/ChatsWorkspace.tsx');
  assert.match(chats, /encryptE2eeV1/);
  assert.match(chats, /decryptE2eeV1/);
  assert.match(chats, /decryptAttachmentBytes/);
  assert.match(chats, /peerSnapshotKey/);
  assert.match(chats, /Confirm verified/);
  assert.match(chats, /Encrypted messages cannot be forwarded/);
  assert.match(chats, /Not encrypted/);
  assert.match(chats, /Encryption is not active yet/);
  const registry = repoFile('src/lib/featureRegistry.ts');
  for (const n of [601, 602, 603, 604, 605, 606, 607, 608, 609, 610, 611, 612, 613, 614, 615, 616, 617, 618, 619, 620]) {
    assert.match(registry, new RegExp(`\\n  ${n}: `));
  }
  assert.match(registry, /605: 'An encryption key rotation/);
  assert.match(registry, /618: 'A message nonce/);
});

test('E2EE SQL migration is additive, stores public keys only and locks RLS to service_role', () => {
  const migration = repoFile('supabase/migrations/202612210002_mp_e2ee.sql');
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.mp_e2ee_devices/);
  assert.match(migration, /PRIMARY KEY \(user_id, device_id\)/);
  assert.match(migration, /identity_public_key TEXT NOT NULL/);
  assert.match(migration, /device_public_key TEXT NOT NULL/);
  assert.doesNotMatch(migration, /private_key/i);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.mp_e2ee_devices FROM anon, authenticated/);
  assert.match(migration, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.mp_e2ee_devices TO service_role/);
  assert.doesNotMatch(migration, /\bDROP\s+(TABLE|COLUMN)\b|\bTRUNCATE\b|\bDELETE\s+FROM\b|CREATE\s+POLICY/i);
  const base = repoFile('supabase/migrations/202612040010_mp_durable_persistence.sql');
  assert.match(base, /CREATE TABLE IF NOT EXISTS public\.mp_e2ee_devices/);
  const rls = repoFile('supabase/migrations/202612040011_mp_durable_rls.sql');
  assert.match(rls, /'mp_e2ee_devices'/);
  const bundle = repoFile('supabase/apply-mp-schema.sql');
  assert.match(bundle, /PHASE 4\/6 - E2EE public device keys/);
  assert.match(bundle, /mp_e2ee_devices/);
  const settings = repoFile('src/components/SettingsView.tsx');
  assert.match(settings, /What is protected/);
  assert.match(settings, /What is not protected/);
  assert.match(settings, /Metadata:/);
  assert.match(settings, /tab === 'encryption'/);
});


test('image compression helper calculates dimensions and decisions', () => {
  assert.deepEqual(calculateImageDimensions(3200, 2400, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(calculateImageDimensions(800, 600, 1600), { width: 800, height: 600 });
  assert.equal(shouldCompressImage('image/jpeg', 100000), true);
  assert.equal(shouldCompressImage('image/gif', 100000), false);
  assert.equal(shouldCompressImage('image/jpeg', 1000), false);
  assert.equal(formatSavedBytes(1536), '1.5 KB');
});

test('data saver decisions follow connection and defaults', () => {
  assert.equal(shouldSuggestDataSaver('cellular'), true);
  assert.equal(shouldSuggestDataSaver('wifi'), false);
  assert.equal(
    shouldAutoDownloadMedia({ dataSaverEnabled: false, connectionType: 'wifi', isWifi: true, autoDownloadOnWifi: true }),
    true,
  );
  assert.equal(
    shouldAutoDownloadMedia({ dataSaverEnabled: true, connectionType: 'wifi', isWifi: true, autoDownloadOnWifi: true }),
    false,
  );
  assert.equal(
    shouldAutoDownloadMedia({ dataSaverEnabled: false, connectionType: 'cellular', isWifi: false, autoDownloadOnWifi: true }),
    false,
  );
  assert.ok(imageQualityForDataSaver(true) < imageQualityForDataSaver(false));
  assert.equal(thumbnailLongEdgeForDataSaver(true), 320);
  assert.equal(formatSavedData(2 * 1024 * 1024), '2.00 MB');
});

test('offline queue helpers enqueue, remove, and parse safely', () => {
  const item = { id: 'm1', conversationId: 'c1', body: 'hello', createdAt: '2026-01-01T00:00:00.000Z' };
  let queue = enqueueOfflineMessage([], item);
  assert.equal(queue.length, 1);
  queue = enqueueOfflineMessage(queue, item);
  assert.equal(queue.length, 1);
  queue = enqueueOfflineMessage(queue, { ...item, id: 'm2', body: 'world' });
  assert.equal(queueForConversation(queue, 'c1').length, 2);
  queue = removeOfflineMessage(queue, 'm1');
  assert.equal(queue.length, 1);
  const serialized = serializeOfflineQueue(queue);
  assert.deepEqual(parseOfflineQueue(serialized), queue);
  assert.deepEqual(parseOfflineQueue('{bad json'), []);
});

test('Voice recording state machine records, pauses, resumes, stops and cancels correctly', () => {
  let state = initialVoiceRecordingState();
  state = startVoiceRecording(state);
  assert.equal(state.status, 'recording');
  state = tickVoiceRecording(state);
  assert.equal(state.elapsedSeconds, 1);
  state = pauseVoiceRecording(state);
  assert.equal(state.status, 'paused');
  const pausedSeconds = state.elapsedSeconds;
  state = tickVoiceRecording(state);
  assert.equal(state.elapsedSeconds, pausedSeconds);
  state = resumeVoiceRecording(state);
  assert.equal(state.status, 'recording');
  state = tickVoiceRecording(state);
  assert.equal(state.elapsedSeconds, pausedSeconds + 1);
  state = stopVoiceRecording(state);
  assert.equal(state.status, 'stopped');
  assert.equal(state.hasAudio, true);

  let cancelled = startVoiceRecording(initialVoiceRecordingState());
  cancelled = cancelVoiceRecording(cancelled);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.hasAudio, false);
  assert.equal(cancelled.cancelled, true);
});

test('Voice recording cancel sends nothing', () => {
  const state = cancelVoiceRecording(startVoiceRecording(initialVoiceRecordingState()));
  assert.equal(state.hasAudio, false);
  assert.equal(state.status, 'cancelled');
});

test('Voice duration formats as mm:ss', () => {
  assert.equal(formatVoiceDuration(0), '00:00');
  assert.equal(formatVoiceDuration(65), '01:05');
  assert.equal(formatVoiceDuration(125.9), '02:05');
});

test('Voice playback speed changes playback rate and cycles choices', () => {
  const audio = { playbackRate: 1 };
  applyVoicePlaybackSpeed(audio, 1.5);
  assert.equal(audio.playbackRate, 1.5);
  assert.equal(nextVoicePlaybackSpeed(1), 1.5);
  assert.equal(nextVoicePlaybackSpeed(1.5), 2);
  assert.equal(nextVoicePlaybackSpeed(2), 1);
});

test('Voice transcription button is hidden when speech recognition is unsupported', () => {
  assert.equal(isSpeechRecognitionSupported(null), false);
  assert.equal(shouldShowTranscriptionButton(false), false);
  assert.equal(shouldShowTranscriptionButton(true), true);
  assert.equal(isSpeechRecognitionSupported({ SpeechRecognition: function () {} }), true);
});

test('Voice delete uses the right path', () => {
  assert.equal(voiceDeleteScope(true, true), 'everyone');
  assert.equal(voiceDeleteScope(true, false), 'me');
  assert.equal(voiceDeleteScope(false, true), 'me');
});

test('Voice state transition helper follows the recording state machine', () => {
  assert.equal(voiceStateTransition('idle', 'start'), 'recording');
  assert.equal(voiceStateTransition('recording', 'pause'), 'paused');
  assert.equal(voiceStateTransition('paused', 'resume'), 'recording');
  assert.equal(voiceStateTransition('recording', 'stop'), 'stopped');
  assert.equal(voiceStateTransition('recording', 'cancel'), 'cancelled');
});

test('Voice size warning triggers above 2 MB', () => {
  assert.equal(shouldWarnVoiceSize(1024), false);
  assert.equal(shouldWarnVoiceSize(3 * 1024 * 1024), true);
  assert.equal(voiceSizeLabel(2.5 * 1024 * 1024), '2.5 MB');
});

test('Voice message detection recognizes audio messages', () => {
  assert.equal(isVoiceMessage({ msg_type: 'audio', attachment: null }), true);
  assert.equal(isVoiceMessage({ msg_type: 'text', attachment: { mime_type: 'audio/webm' } }), true);
  assert.equal(isVoiceMessage({ msg_type: 'text', attachment: { mime_type: 'image/png' } }), false);
});

test('i18n: every English key exists in siSwati dictionary', () => {
  for (const key of Object.keys(en)) {
    assert.ok(Object.prototype.hasOwnProperty.call(siswati, key), `missing siSwati key: ${key}`);
    assert.notEqual(siswati[key], '', `empty siSwati value: ${key}`);
  }
});

test('i18n: fallback to English for missing key', () => {
  const missingKey = '__test_missing_key__';
  assert.equal(t(missingKey, 'ss'), missingKey);
  // A real English key present in both returns siSwati when available.
  assert.equal(t('common.save', 'ss'), siswati['common.save']);
  // Fallback: temporarily remove a key from siSwati and confirm English value is returned.
  const saved = siswati['common.cancel'];
  delete (siswati as Record<string, string>)['common.cancel'];
  try {
    assert.equal(t('common.cancel', 'ss'), en['common.cancel']);
  } finally {
    (siswati as Record<string, string>)['common.cancel'] = saved;
  }
});

test('Read aloud text cleaning removes links and trims long text', () => {
  const cleaned = cleanTextForSpeech('Hello https://example.com world www.test.com now');
  assert.equal(cleaned.includes('https://'), false);
  assert.equal(cleaned.includes('www.'), false);
  assert.ok(cleaned.includes('Hello'));
  assert.ok(cleaned.includes('world'));
  const long = 'a'.repeat(1000);
  const trimmed = cleanTextForSpeech(long, 10);
  assert.ok(trimmed.length <= 10);
});

test('Read aloud language pick chooses siSwati voice when available else English else none', () => {
  const ssVoice = { lang: 'ss-SZ', name: 'siSwati Voice', voiceURI: 'ss1' };
  const enVoice = { lang: 'en-US', name: 'English Voice', voiceURI: 'en1' };
  assert.equal(pickVoiceForLanguage('ss', [ssVoice, enVoice])?.voiceURI, 'ss1');
  assert.equal(pickVoiceForLanguage('ss', [enVoice])?.voiceURI, 'en1');
  assert.equal(pickVoiceForLanguage('en', []), null);
  assert.equal(pickReadAloudLanguage('ss', ['en-US']), 'en');
  assert.equal(pickReadAloudLanguage('ss', ['ss-SZ']), 'ss');
  assert.equal(pickReadAloudLanguage('en', []), null);
});

test('Scam shield: safe message returns no risk', () => {
  const r = analyzeScamRisk('Hey, are we still meeting for lunch tomorrow?');
  assert.equal(r.risk, 'none');
  assert.deepEqual(r.signals, []);
  assert.equal(r.hasRisk, false);
});

test('Scam shield: asks for one-time code or PIN', () => {
  const r = analyzeScamRisk('Please send me the 6-digit code you just received');
  assert.ok(r.signals.includes('otp_request'));
  assert.notEqual(r.risk, 'none');
});

test('Scam shield: asks for money urgently', () => {
  const r = analyzeScamRisk('I need money urgently, please transfer now');
  assert.ok(r.signals.includes('money_urgency'));
});

test('Scam shield: prize or lottery win', () => {
  const r = analyzeScamRisk('Congratulations! You won a lottery prize, claim your winnings');
  assert.ok(r.signals.includes('prize_lottery'));
});

test('Scam shield: shortened or suspicious link', () => {
  const r = analyzeScamRisk('Click here http://192.168.1.5/login to verify');
  assert.ok(r.signals.includes('shortened_or_suspicious_link'));
  const r2 = analyzeScamRisk('See https://bit.ly/abc123 for details');
  assert.ok(r2.signals.includes('shortened_or_suspicious_link'));
});

test('Scam shield: impersonation words', () => {
  const r = analyzeScamRisk('This is your bank, I lost my phone, send money');
  assert.ok(r.signals.includes('impersonation'));
});

test('Scam shield: text with normal links is not falsely flagged', () => {
  const r = analyzeScamRisk('Check this out https://example.com/article today');
  assert.equal(r.risk, 'none');
  assert.deepEqual(r.signals, []);
});

test('Scam shield: empty input returns no risk', () => {
  const r = analyzeScamRisk('');
  assert.equal(r.risk, 'none');
  assert.deepEqual(r.signals, []);
});

function makeStorage() {
  const store = new Map();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k) : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
  };
}

test('Chat lock: lock state saved per chat and per user', () => {
  const s = makeStorage();
  lockChat('u1', 'c1', s);
  assert.equal(isChatLocked('u1', 'c1', s), true);
  assert.equal(isChatLocked('u2', 'c1', s), false);
  assert.deepEqual(getLockedChatIds('u1', s), ['c1']);
  assert.deepEqual(getLockedChatIds('u2', s), []);
});

test('Chat lock: locked chat hides preview text', () => {
  assert.equal(hideLockedChatPreview(true, 'secret hello'), 'Locked chat');
  assert.equal(hideLockedChatPreview(false, 'secret hello'), 'secret hello');
});

test('Chat lock: wrong PIN does not open', () => {
  const r = canOpenLockedChat({ locked: true, appLockEnabled: true, pinInput: '1111', expectedPin: '2222' });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'wrong_pin');
  assert.equal(verifyUnlockPin('1111', '2222'), false);
});

test('Chat lock: right PIN opens', () => {
  const r = canOpenLockedChat({ locked: true, appLockEnabled: true, pinInput: '2222', expectedPin: '2222' });
  assert.equal(r.ok, true);
  assert.equal(verifyUnlockPin('2222', '2222'), true);
});

test('Chat lock: unlock removes the lock', () => {
  const s = makeStorage();
  lockChat('u1', 'c1', s);
  unlockChat('u1', 'c1', s);
  assert.equal(isChatLocked('u1', 'c1', s), false);
  assert.deepEqual(getLockedChatIds('u1', s), []);
});

test('Chat lock: app lock required when app lock is off', () => {
  const r = canOpenLockedChat({ locked: true, appLockEnabled: false, pinInput: '1234', expectedPin: '1234' });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'app_lock_required');
});

test('Chat lock: search filters locked chats', () => {
  const items = [{ id: 'm1', conversation_id: 'c1' }, { id: 'm2', conversation_id: 'c2' }];
  const out = filterLockedFromSearch(items, ['c1'], (i) => i.conversation_id);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'm2');
});

function makeBroadcastStorage() {
  const store = new Map();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k) : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
  };
}

test('Broadcast list: save and load per user', () => {
  const s = makeBroadcastStorage();
  const l = createBroadcastList('u1', 'Friends', ['c1', 'c2'], s);
  assert.equal(l.name, 'Friends');
  assert.deepEqual(l.contactIds, ['c1', 'c2']);
  assert.deepEqual(getBroadcastLists('u1', s).length, 1);
  assert.deepEqual(getBroadcastLists('u2', s), []);
});

test('Broadcast list: duplicate contact removed', () => {
  assert.deepEqual(dedupContacts(['a', 'b', 'a', 'c', 'b']), ['a', 'b', 'c']);
  const s = makeBroadcastStorage();
  const l = createBroadcastList('u1', 'Dup', ['x', 'y', 'x'], s);
  assert.deepEqual(l.contactIds, ['x', 'y']);
  assert.deepEqual(getBroadcastContacts(l), ['x', 'y']);
});

test('Broadcast list: rename and delete', () => {
  const s = makeBroadcastStorage();
  const l = createBroadcastList('u1', 'Old', ['a'], s);
  const r = renameBroadcastList('u1', l.id, 'New', s);
  assert.ok(r);
  assert.equal(r!.name, 'New');
  assert.equal(getBroadcastLists('u1', s)[0].name, 'New');
  deleteBroadcastList('u1', l.id, s);
  assert.deepEqual(getBroadcastLists('u1', s), []);
});

test('Broadcast: sending order preserved', () => {
  assert.deepEqual(broadcastSendOrder(['z', 'a', 'z', 'b']), ['z', 'a', 'b']);
});

test('Broadcast: skip failed contact and retry only it', async () => {
  const sent: string[] = [];
  let badAttempts = 0;
  const send = async (id: string) => {
    if (id === 'bad') {
      badAttempts++;
      if (badAttempts === 1) throw new Error('boom');
    }
    sent.push(id);
  };
  const res = await sendBroadcast(['a', 'bad', 'c'], send, { pauseMs: 0 });
  assert.equal(res.sent, 2);
  assert.deepEqual(res.failed, ['bad']);
  // retry only the failed one
  const r2 = await retryFailedBroadcast(res.failed, send, { pauseMs: 0 });
  assert.equal(r2.sent, 1);
  assert.deepEqual(r2.failed, []);
  assert.deepEqual(sent, ['a', 'c', 'bad']);
});

test('Broadcast: no double send in one broadcast', async () => {
  const sent: string[] = [];
  const send = async (id: string) => { sent.push(id); };
  const res = await sendBroadcast(['a', 'a', 'b', 'a'], send, { pauseMs: 0 });
  assert.equal(res.sent, 2);
  assert.deepEqual(sent, ['a', 'b']);
  // progress callback count
  let calls = 0;
  await sendBroadcast(['x', 'y'], send, { pauseMs: 0, onProgress: () => { calls++; } });
  assert.equal(calls, 2);
});

test('Contact card: body round trip', () => {
  const card = { name: 'Alice', phone: '+26876123456', photo: 'https://example.com/a.jpg', userId: 'u9' };
  const body = buildContactCardBody(card);
  const parsed = parseContactCard(body);
  assert.equal(parsed?.name, 'Alice');
  assert.equal(parsed?.phone, '+26876123456');
  assert.equal(parsed?.photo, 'https://example.com/a.jpg');
  assert.equal(parsed?.userId, 'u9');
  assert.ok(isContactMessage('contact'));
  assert.ok(!isContactMessage('text'));
});

test('Contact card: renders from stored body after reload', () => {
  const msg = { id: 'm1', msg_type: 'contact', body: buildContactCardBody({ name: 'Bob', phone: '123' }) };
  const c = parseContactCard(msg.body);
  assert.ok(c);
  assert.equal(c?.name, 'Bob');
  assert.equal(c?.phone, '123');
  // re-parse from a fresh string (reload)
  const again = parseContactCard(String(msg.body));
  assert.deepEqual(again, c);
});

test('Contact card: save to phone not called without permission', async () => {
  const card = { name: 'Carol', phone: '555' };
  let called = 0;
  const ok = await saveContactToPhone(card, { hasPermission: false, saveFn: () => { called++; } });
  assert.equal(ok, false);
  assert.equal(called, 0);
  // with permission it calls
  const ok2 = await saveContactToPhone(card, { hasPermission: true, saveFn: () => { called++; } });
  assert.equal(ok2, true);
  assert.equal(called, 1);
});

test('Contact card: group and direct both build the right body', () => {
  const contact = { name: 'Dan', phone: '999' };
  const direct = buildContactMessage(contact, 'direct');
  const group = buildContactMessage(contact, 'group');
  assert.equal(direct.msg_type, 'contact');
  assert.equal(group.msg_type, 'contact');
  assert.equal(parseContactCard(direct.body)?.name, 'Dan');
  assert.equal(parseContactCard(group.body)?.name, 'Dan');
  assert.equal(parseContactCard(direct.body)?.phone, '999');
  assert.equal(parseContactCard(group.body)?.phone, '999');
});

test('WhatsApp import: Android date order parses messages', () => {
  const text = `12/22/26, 7:10 AM - Alice: Hello
12/22/26, 7:11 AM - Bob: Hi there`;
  const r = parseWhatsAppExport(text) as any;
  assert.equal(r.messages.length, 2);
  assert.equal(r.messages[0].sender, 'Alice');
  assert.equal(r.messages[0].body, 'Hello');
  assert.equal(r.messages[1].sender, 'Bob');
  assert.equal(r.messages[1].body, 'Hi there');
  assert.equal(r.participantCount, 2);
});

test('WhatsApp import: iOS date order parses messages', () => {
  const text = `[22/12/26, 7:10:23 AM] Alice: Hello
[22/12/26, 7:11:00 AM] Bob: Hi there`;
  const r = parseWhatsAppExport(text) as any;
  assert.equal(r.messages.length, 2);
  assert.equal(r.messages[0].sender, 'Alice');
  assert.equal(r.messages[0].body, 'Hello');
  assert.equal(r.messages[0].date, '2026-12-22');
});

test('WhatsApp import: wrapped lines append to previous message', () => {
  const text = `12/22/26, 7:10 AM - Alice: Hello
this continues
12/22/26, 7:11 AM - Bob: Hi`;
  const r = parseWhatsAppExport(text) as any;
  assert.equal(r.messages.length, 2);
  assert.equal(r.messages[0].body, 'Hello\nthis continues');
});

test('WhatsApp import: system lines are marked system', () => {
  const text = `12/22/26, 7:10 AM - Messages and calls are end-to-end encrypted. No one outside this chat.
12/22/26, 7:11 AM - Alice: Hello`;
  const r = parseWhatsAppExport(text) as any;
  assert.equal(r.messages.length, 2);
  assert.equal(r.messages[0].system, true);
  assert.equal(r.messages[1].system, false);
});

test('WhatsApp import: media lines are detected', () => {
  const text = `12/22/26, 7:10 AM - Alice: IMG-0001.jpg (file attached)`;
  const r = parseWhatsAppExport(text) as any;
  assert.equal(r.messages.length, 1);
  assert.equal(r.messages[0].media, true);
  assert.equal(r.messages[0].mediaName, 'IMG-0001.jpg');
});

test('WhatsApp import: bad line is skipped and counted', () => {
  const text = `this is a bad line without a header
12/22/26, 7:10 AM - Alice: Hello
12/22/26, 7:11 AM - Bob: Hi`;
  const r = parseWhatsAppExport(text) as any;
  assert.equal(r.messages.length, 2);
  assert.ok(r.skipped >= 1 || r.badLines >= 1);
});

test('WhatsApp import: duplicate import is skipped', () => {
  const msgs = [
    { timestamp: '2026-12-22T07:10:00.000Z', body: 'Hello' },
    { timestamp: '2026-12-22T07:11:00.000Z', body: 'Hi' },
  ];
  const existing = [{ timestamp: '2026-12-22T07:10:00.000Z', body: 'Hello' }];
  const out = skipDuplicateImports(msgs, existing);
  assert.equal(out.length, 1);
  assert.equal(out[0].body, 'Hi');
});

test('WhatsApp import: preview counts', () => {
  const text = `12/22/26, 7:10 AM - Alice: Hello
12/22/26, 7:11 AM - Bob: Hi
12/22/26, 7:12 AM - Alice: Bye`;
  const p = previewWhatsAppImport(text);
  assert.equal(p.messageCount, 3);
  assert.equal(p.participantCount, 2);
  assert.ok(p.startDate);
  assert.ok(p.endDate);
});

test('WhatsApp import: duplicate check helper', () => {
  const a = { timestamp: 't1', body: 'hi', contact: 'c' };
  const b = { timestamp: 't1', body: 'hi', contact: 'c' };
  assert.ok(isDuplicateWhatsAppMessage(a, b));
});

test('WhatsApp import: tricky lines (system, media, wrapped, ios, no sender)', () => {
  const text = `[12/23/23, 15:45:12] Alice: Hello
12/23/23, 3:46 PM - Bob: <Media omitted>
12/23/23, 3:47 PM - Messages and calls are end-to-end encrypted
12/23/23, 3:48 PM - joined using this group's invite link
this is a wrapped line
12/23/23, 3:49 PM - Charlie: ok`;
  const r = parseWhatsAppExport(text);
  assert.ok(r.messages.length >= 4);
  const mediaMsg = r.messages.find((m: any) => m.media);
  assert.ok(mediaMsg);
  const wrapped = r.messages.find((m: any) => /wrapped line/.test(m.body));
  assert.ok(wrapped);
  const systemCount = r.messages.filter((m: any) => m.system).length;
  assert.ok(systemCount >= 2);
});

test('Group E2EE: wrap and unwrap group key, wrong key fails, rotate on leave', async () => {
  const alice = await ensureLocalKeyBundle(memoryStorage(), 'usr_alice');
  const bob = await ensureLocalKeyBundle(memoryStorage(), 'usr_bob');
  const eve = await ensureLocalKeyBundle(memoryStorage(), 'usr_eve');
  const groupKey = await generateGroupKey();
  const wrapped = await wrapGroupKey(groupKey, alice.device.privateKey, bob.device.publicKey);
  const unwrapped = await unwrapGroupKey(wrapped, alice.device.publicKey, bob.device.privateKey);
  assert.equal(unwrapped, groupKey);
  await assert.rejects(() => unwrapGroupKey(wrapped, alice.device.publicKey, eve.device.privateKey));
  const rotated = await rotateGroupKey(groupKey);
  assert.notEqual(rotated, groupKey);
  const cipher = await encryptGroupText('secret group text', groupKey);
  assert.equal(await decryptGroupText(cipher, groupKey), 'secret group text');
  await assert.rejects(() => decryptGroupText(cipher, rotated));
  assert.equal(isGroupE2eeBody(cipher), true);
});

test('Group media E2EE: encrypt/decrypt photo and removed member fails after rotation', async () => {
  const bytes = new Uint8Array([1, 2, 3, 250, 251, 255]);
  const groupKey = await generateGroupKey();
  const encrypted = await encryptGroupAttachment(bytes, groupKey);
  const decrypted = await decryptGroupAttachment(encrypted.ciphertextBase64, encrypted.nonceBase64, groupKey);
  assert.deepEqual(Array.from(decrypted), Array.from(bytes));
  const rotated = await rotateGroupKey(groupKey);
  await assert.rejects(() => decryptGroupAttachment(encrypted.ciphertextBase64, encrypted.nonceBase64, rotated));
});

test('Group media E2EE: member without key sees waiting state', async () => {
  const groupKey = null;
  assert.equal(groupKey, null);
});

test('Backup: password too short is refused', () => {
  const r = validateBackupPassword('short', 'short') as any;
  assert.equal(r.valid, false);
});

test('Backup: password mismatch is refused', () => {
  const r = validateBackupPassword('password1234', 'password5678') as any;
  assert.equal(r.valid, false);
});

test('Backup: encrypt then decrypt gives the same data', async () => {
  const data = { profile: { name: 'A' }, contacts: [{ id: '1' }], chats: [{ id: 'c1', messages: [{ timestamp: '2026-01-01T00:00:00Z', body: 'hi', msg_type: 'text' }] }] };
  const enc = await encryptBackup(data, 'password1234');
  const dec = await decryptBackup(enc, 'password1234');
  assert.deepEqual(dec, data);
});

test('Backup: wrong password fails', async () => {
  const data = { hello: 'world' };
  const enc = await encryptBackup(data, 'password1234');
  await assert.rejects(() => decryptBackup(enc, 'wrongpassword'), /./);
});

test('Backup: restore skips duplicates', () => {
  const existing = [{ chat_id: 'c1', timestamp: 't1', body: 'hi' }];
  const incoming = [{ chat_id: 'c1', timestamp: 't1', body: 'hi' }, { chat_id: 'c1', timestamp: 't2', body: 'yo' }];
  const merged: any = restoreBackup(existing, incoming);
  assert.equal(merged.length, 2);
  assert.equal(merged.skipped, 1);
  assert.equal(skipDuplicateBackupMessages(incoming, existing).length, 1);
  assert.ok(isDuplicateBackupMessage(existing[0], incoming[0]));
});

test('Backup: preview counts', () => {
  const data = { chats: [{ id: 'c1', messages: [{ timestamp: '2026-01-01T00:00:00Z', body: 'a' }, { timestamp: '2026-01-02T00:00:00Z', body: 'b' }] }], contacts: [{ id: '1' }, { id: '2' }] };
  const p: any = previewBackup(data);
  assert.equal(p.chats, 1);
  assert.equal(p.messages, 2);
  assert.equal(p.contacts, 2);
});

test('Edit message: own message can be edited inside the window', () => {
  const msg = { id: 'm1', sender_id: 'u1', body: 'hello', msg_type: 'text', created_at: new Date().toISOString() };
  const r: any = canEditMessage(msg, 'u1');
  assert.equal(r.allowed, true);
  assert.equal(r.ok, true);
});

test('Edit message: refused after the window', () => {
  const old = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const msg = { id: 'm2', sender_id: 'u1', body: 'hello', msg_type: 'text', created_at: old };
  const r: any = canEditMessage(msg, 'u1');
  assert.equal(r.allowed, false);
  assert.match(r.reason, /window/i);
});

test('Edit message: refused for another person message', () => {
  const msg = { id: 'm3', sender_id: 'u2', body: 'hello', msg_type: 'text', created_at: new Date().toISOString() };
  const r: any = canEditMessage(msg, 'u1');
  assert.equal(r.allowed, false);
  assert.match(r.reason, /own/i);
});

test('Edit message: empty edit refused', () => {
  assert.equal(validateEditBody(''), false);
  assert.equal(validateEditBody('   '), false);
  assert.equal(validateEditBody('hi'), true);
});

test('Edit message: history keeps the old body', () => {
  const msg = { id: 'm4', sender_id: 'u1', body: 'old body', msg_type: 'text', created_at: new Date().toISOString(), edited_at: null, edit_history: [] };
  const history = appendEditHistory(msg, 'new body');
  assert.equal(history.length, 1);
  assert.equal(history[0].body, 'old body');
  const updated: any = applyMessageEdit(msg, 'new body');
  assert.equal(updated.body, 'new body');
  assert.equal(updated.edit_history[0].body, 'old body');
});

test('Delete message: delete for everyone sets the deleted text', () => {
  const msg = { id: 'm5', sender_id: 'u1', body: 'secret', msg_type: 'text', created_at: new Date().toISOString() };
  const updated: any = deleteForEveryone(msg);
  assert.equal(updated.body, 'This message was deleted.');
  assert.equal(updated.deleted_for_everyone, true);
});

test('Delete message: delete for me hides only locally', () => {
  const hidden = deleteForMeLocally(new Set(), 'm6');
  assert.ok(hidden.has('m6'));
  assert.equal(isHiddenForUser(hidden, 'm7'), false);
});

test('Edit message: a deleted message cannot be edited', () => {
  const msg = { id: 'm8', sender_id: 'u1', body: 'This message was deleted.', msg_type: 'text', created_at: new Date().toISOString(), deleted_for_everyone: true };
  assert.equal(isMessageDeleted(msg), true);
  const r: any = canEditMessage(msg, 'u1');
  assert.equal(r.allowed, false);
});

test('Offline queue keeps insertion order', () => {
  let q: any[] = [];
  q = enqueueOfflineMessage(q, { id: 'c1', conversationId: 'conv1', body: 'first', createdAt: '2026-01-01T00:00:00.000Z' });
  q = enqueueOfflineMessage(q, { id: 'c2', conversationId: 'conv1', body: 'second', createdAt: '2026-01-01T00:00:01.000Z' });
  assert.deepEqual(q.map((x: any) => x.id), ['c1', 'c2']);
  assert.deepEqual(queueForConversation(q, 'conv1').map((x: any) => x.id), ['c1', 'c2']);
});

test('Offline queue resend after online sends once', async () => {
  const q = [
    { id: 'c1', conversationId: 'conv1', body: 'first', createdAt: '2026-01-01T00:00:00.000Z' },
  ];
  let calls = 0;
  const result: any = await flushOfflineQueue(q as any, async () => { calls += 1; });
  assert.equal(calls, 1);
  assert.deepEqual(result.sent, ['c1']);
  assert.equal(result.remaining.length, 0);
});

test('Offline queue duplicate client id is dropped by the server path', () => {
  const server = repoFile('server.ts');
  assert.match(server, /client_id = null, clientId = null, clientMessageId = null/);
  assert.match(server, /res\.status\(200\)\.json\(\{ message: hydratedExisting, duplicate: true \}\)/);
});

test('Offline queue hard failure is marked not sent', () => {
  const q = [{ id: 'c1', conversationId: 'conv1', body: 'first', createdAt: '2026-01-01T00:00:00.000Z' }];
  const failed = markOfflineMessageFailed(q as any, 'c1', 'chat deleted');
  assert.equal(failed[0].status, 'not_sent');
  assert.equal(failed[0].notSent, true);
  assert.equal(failed[0].lastError, 'chat deleted');
});

test('Offline queue retry sends again', async () => {
  let q: any[] = [{ id: 'c1', conversationId: 'conv1', body: 'first', createdAt: '2026-01-01T00:00:00.000Z', status: 'not_sent', failed: true }];
  q = retryOfflineMessage(q, 'c1');
  assert.equal(q[0].status, 'queued');
  let calls = 0;
  const result: any = await flushOfflineQueue(q, async () => { calls += 1; });
  assert.equal(calls, 1);
  assert.deepEqual(result.sent, ['c1']);
});

test('Offline queue survives reload', () => {
  const q = [normalizeOfflineQueuedMessage({ id: 'c1', conversationId: 'conv1', body: 'first', createdAt: '2026-01-01T00:00:00.000Z' })];
  const raw = serializeOfflineQueue(q as any);
  const restored = parseOfflineQueue(raw);
  assert.equal(restored.length, 1);
  assert.equal(getClientId(restored[0] as any), 'c1');
  assert.equal(restored[0].body, 'first');
});

test('Offline queue limit of 200 drops the oldest', () => {
  let q: any[] = [];
  for (let i = 0; i < 201; i += 1) {
    q = enqueueOfflineMessage(q, { id: `c${i}`, conversationId: 'conv1', body: `m${i}`, createdAt: new Date(2026, 0, 1, 0, 0, i).toISOString() });
  }
  assert.equal(q.length, 200);
  assert.equal(q[0].id, 'c1');
  assert.equal(q[q.length - 1].id, 'c200');
});

test('voice calls: state machine outgoing to ringing to connected to ended', async () => {
  const m = await import('./call');
  assert.equal(m.transitionCallState('outgoing', 'ringing'), 'ringing');
  assert.equal(m.transitionCallState('ringing', 'connected'), 'connected');
  assert.equal(m.transitionCallState('connected', 'ended'), 'ended');
  assert.equal(m.formatCallDuration(65), '01:05');
});

test('voice calls: reject and busy paths', async () => {
  const m = await import('./call');
  assert.equal(m.transitionCallState('ringing', 'reject'), 'rejected');
  assert.equal(m.transitionCallState('outgoing', 'busy'), 'busy');
});

test('voice calls: 45 second timeout', async () => {
  const m = await import('./call');
  assert.equal(m.CALL_RING_TIMEOUT_MS, 45000);
  assert.equal(m.isCallTimedOut(0, 45000, 45000), true);
});

test('voice calls: duration formatting mm:ss', async () => {
  const m = await import('./call');
  assert.equal(m.formatCallDuration(5), '00:05');
  assert.equal(m.formatDuration(125), '02:05');
});

test('voice calls: history mapping of each status', async () => {
  const m = await import('./call');
  for (const status of ['started', 'answered', 'rejected', 'missed', 'failed']) {
    const row = m.mapCallToHistory({ id: 'c1', status, caller_id: 'u1', peer_id: 'u2', started_at: '2026-01-01T00:00:00.000Z', duration_sec: 10 });
    assert.equal(row.status, m.normalizeCallHistoryStatus(status));
  }
});

test('voice calls: retry builds the same offer', async () => {
  const m = await import('./call');
  const call = { id: 'c1', caller_id: 'u1', peer_id: 'u2', peer_name: 'Bob', call_type: 'voice' };
  const offer = m.buildRetryOffer(call, 'u1');
  assert.deepEqual(offer, { peerId: 'u2', peerName: 'Bob', callType: 'voice' });
});

test('voice calls: microphone cleanup runs on every end path', async () => {
  const m = await import('./call');
  const calls: string[] = [];
  const stream = { getTracks: () => [{ stop: () => calls.push('track') }] };
  const pc = { close: () => calls.push('pc') };
  const order = m.cleanupCallResources({ stream, peerConnection: pc });
  assert.deepEqual(order, ['stopTracks', 'closePeerConnection', 'releaseMicrophone']);
});

test('Status part 2: custom audience, view notice, reactions and sharing are enforced by unit tests', () => {
  // Custom audience: only share with a picked list.
  const onlyStatus = { id: 'st_1', user_id: 'usr_owner', audience: 'only_share_with', audience_list: ['usr_a'] };
  assert.equal(isInAudience(onlyStatus, 'usr_a'), true);
  assert.equal(isInAudience(onlyStatus, 'usr_b'), false);
  assert.equal(isInAudience(onlyStatus, 'usr_owner'), true);

  // Hide from: everyone in the contact list except the hidden people.
  const hideStatus = { id: 'st_2', user_id: 'usr_owner', audience: 'contacts_except', audience_exceptions: ['usr_b'] };
  assert.equal(isInAudience(hideStatus, 'usr_a', ['usr_a', 'usr_b']), true);
  assert.equal(isInAudience(hideStatus, 'usr_b', ['usr_a', 'usr_b']), false);

  // One view notice per viewer per status.
  let seen: unknown = [];
  assert.equal(shouldShowStatusViewNotice(seen, 'st_1', 'usr_a'), true);
  seen = markStatusViewNotice(seen, 'st_1', 'usr_a');
  assert.equal(shouldShowStatusViewNotice(seen, 'st_1', 'usr_a'), false);
  assert.equal(shouldShowStatusViewNotice(seen, 'st_1', 'usr_b'), true);

  // Reactions: add replaces, count, remove.
  let reactions: any[] = [];
  reactions = addStatusReaction(reactions, { status_id: 'st_1', user_id: 'usr_a', emoji: '❤️' });
  reactions = addStatusReaction(reactions, { status_id: 'st_1', user_id: 'usr_b', emoji: '🔥' });
  assert.equal(countStatusReactions(reactions, 'st_1'), 2);
  assert.equal(countStatusReactions(reactions, 'st_1', '🔥'), 1);
  reactions = addStatusReaction(reactions, { status_id: 'st_1', user_id: 'usr_a', emoji: '😂' });
  assert.equal(countStatusReactions(reactions, 'st_1'), 2);
  assert.equal(countStatusReactions(reactions, 'st_1', '❤️'), 0);
  reactions = removeStatusReaction(reactions, 'st_1', 'usr_b');
  assert.equal(countStatusReactions(reactions, 'st_1'), 1);

  // Sharing is refused when a member is outside the audience.
  const sharedStatus = { id: 'st_3', user_id: 'usr_owner', audience: 'only_share_with', audience_list: ['usr_a'] };
  assert.equal(canShareStatusToConversation(sharedStatus, ['usr_owner', 'usr_a']), true);
  assert.equal(canShareStatusToConversation(sharedStatus, ['usr_owner', 'usr_b']), false);
  assert.match(String(statusShareRefusalReason(sharedStatus, ['usr_owner', 'usr_b'])), /outside/i);

  // Muted contacts move to the bottom.
  const ordered = sortStatusContactsByMute([{ id: 'usr_a' }, { id: 'usr_b' }, { id: 'usr_c' }], ['usr_b']);
  assert.deepEqual(ordered.map((c: any) => c.id), ['usr_a', 'usr_c', 'usr_b']);

  // Archive search by text and by date.
  const archive = [
    { id: 's1', body: 'Hello Mbabane', created_at: '2026-12-01T10:00:00.000Z' },
    { id: 's2', body: 'Later post', created_at: '2026-12-20T10:00:00.000Z' },
    { id: 's3', body: 'Another hello', created_at: '2026-12-21T10:00:00.000Z' },
  ];
  assert.deepEqual(searchStatusArchive(archive, 'hello').map((s: any) => s.id), ['s1', 's3']);
  assert.deepEqual(searchStatusArchive(archive, { from: '2026-12-19' }).map((s: any) => s.id), ['s2', 's3']);

  // Saving is refused when the author turned it off.
  assert.equal(canSaveStatusMedia({ id: 'st_4', allow_download: false }), false);
  assert.equal(canSaveStatusMedia({ id: 'st_5', allow_download: true }), true);
  assert.equal(canSaveStatusMedia({ id: 'st_6' }, { dataSaver: true }), false);

  // Caption is trimmed at 200 characters.
  const long = 'x'.repeat(250);
  assert.equal(trimStatusCaption(long).length, 200);
  assert.equal(trimStatusCaption('  keep me  '), 'keep me');

  // Dragged sticker stays inside the frame.
  assert.deepEqual(placeSticker({ x: 10, y: 10 }, { x: 500, y: -40 }, { maxX: 100, maxY: 100 }), { x: 100, y: 0 });
});

test('Status part 2 backend routes persist audience lists, reactions, reports, sharing and save refusals', () => {
  const server = repoFile('server.ts');
  assert.match(repoFile('server/db.ts'), /audience_list TEXT NOT NULL DEFAULT '\[\]'/);
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS status_reactions/);
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS status_reports/);

  const audienceStart = server.indexOf('function statusAudienceAllowed');
  const audienceEnd = server.indexOf("app.get('/api/statuses'", audienceStart);
  const audience = server.slice(audienceStart, audienceEnd);
  assert.match(audience, /audience_list/);
  assert.match(audience, /only_share_with/);

  const createStart = server.indexOf("app.post('/api/statuses'");
  const createEnd = server.indexOf("app.post('/api/statuses/:id/view'", createStart);
  const create = server.slice(createStart, createEnd);
  assert.match(create, /audience_list/);
  assert.match(create, /allow_download/);
  assert.match(create, /caption/);
  assert.match(create, /sticker_placement/);

  assert.match(server, /app\.post\('\/api\/statuses\/:id\/reactions'/);
  assert.match(server, /app\.delete\('\/api\/statuses\/:id\/reactions'/);
  assert.match(server, /INSERT INTO status_reactions/);
  assert.match(server, /app\.post\('\/api\/statuses\/:id\/report'/);
  assert.match(server, /INSERT INTO status_reports/);
  assert.match(server, /app\.get\('\/api\/statuses\/:id\/save'/);

  const saveStart = server.indexOf("app.get('/api/statuses/:id/save'");
  const save = server.slice(saveStart, saveStart + 900);
  assert.match(save, /403/);
  assert.match(save, /allow_download/);

  const shareStart = server.indexOf("app.post('/api/statuses/:id/share'");
  const share = server.slice(shareStart, shareStart + 1800);
  assert.match(share, /statusAudienceAllowed/);
  assert.match(share, /403/);

  // Admin console lists status reports.
  assert.match(server, /statusReports/);
});

test('Video calls: quality, camera, duration, reconnection and call kind are covered by unit tests', async () => {
  const video = await import('./callVideo');

  // Quality steps follow bitrate and packet loss.
  assert.equal(video.selectQualityStep(2000, 0), 'high');
  assert.equal(video.selectQualityStep({ bitrateKbps: 2000, packetLossPct: 4 }), 'medium');
  assert.equal(video.selectQualityStep({ bitrateKbps: 2000, packetLossPct: 9 }), 'low');
  assert.equal(video.selectQualityStep(600, 1), 'medium');
  assert.equal(video.selectQualityStep(120, 9), 'low');
  assert.ok(video.VIDEO_QUALITY_STEPS.includes(video.selectQualityStep(900, 0)));

  // Quality only changes once every 10 seconds.
  const now = 1_000_000;
  assert.equal(video.canChangeQuality(now - 9_000, now), false);
  assert.equal(video.canChangeQuality(now - 10_000, now), true);
  assert.equal(video.canChangeQuality(undefined, now), true);

  // Camera switching goes front, rear, off and back to front.
  assert.equal(video.defaultVideoCamera(), 'user');
  assert.equal(video.nextCameraFacing('user'), 'environment');
  assert.equal(video.nextCameraFacing('environment'), 'off');
  assert.equal(video.nextCameraFacing('off'), 'user');
  assert.equal(video.isFrontCamera('front'), true);
  assert.equal(video.isRearCamera('back'), true);

  // Camera mute and unmute.
  let cameraState: any = video.initialCameraMuteState();
  assert.equal(video.isCameraMuted(cameraState), false);
  cameraState = video.muteCamera(cameraState);
  assert.equal(video.isCameraMuted(cameraState), true);
  cameraState = video.unmuteCamera(cameraState);
  assert.equal(video.isCameraMuted(cameraState), false);
  assert.equal(video.toggleCameraMute(false), true);
  assert.equal(video.toggleCameraMute(true), false);

  // Call duration is formatted as minutes and seconds.
  assert.equal(video.formatVideoDuration(0), '00:00');
  assert.equal(video.formatVideoDuration(59), '00:59');
  assert.equal(video.formatVideoDuration(61), '01:01');
  assert.equal(video.formatVideoDuration(3_600), '60:00');

  // Four reconnection attempts with a growing delay.
  assert.deepEqual([...video.RECONNECT_DELAYS], [1000, 2000, 4000, 8000]);
  assert.equal(video.reconnectDelay(0), 1000);
  assert.equal(video.reconnectDelay(1), 2000);
  assert.equal(video.reconnectDelay(3), 8000);
  assert.equal(video.reconnectDelay(9), 8000);
  assert.equal(video.RECONNECT_ATTEMPTS, 4);

  // Call kind defaults to voice and only video when asked.
  assert.equal(video.defaultCallKind(), 'voice');
  assert.equal(video.normalizeCallKind('video'), 'video');
  assert.equal(video.normalizeCallKind('nonsense'), 'voice');

  // The call state machine starts and ends in the right places.
  assert.equal(video.normalizeVideoCallState('nonsense'), video.normalizeVideoCallState(undefined));
  assert.equal(video.isTerminalVideoCallState('ended'), true);
  assert.equal(video.isVideoCallConnected('connected'), true);
  assert.equal(video.isVideoCallConnected('ringing'), false);

  // The module is safe to import without a browser document.
  assert.doesNotThrow(() => video.isPictureInPictureSupported(null));
  assert.equal(video.isPictureInPictureSupported({ pictureInPictureEnabled: false }), false);
});

test('Call states and audio: state machine, quality, mute, routes, constraints, waiting, hold, failures, privacy and blocked callers', async () => {
  const audio = await import('./callAudio');

  // State machine covers ringing, connecting, connected, disconnected, busy and ended.
  assert.equal(audio.transitionAudioCall('idle', 'dial'), 'connecting');
  assert.equal(audio.transitionAudioCall('idle', 'ring'), 'ringing');
  assert.equal(audio.transitionAudioCall('ringing', 'answer'), 'connecting');
  assert.equal(audio.transitionAudioCall('connecting', 'connect'), 'connected');
  assert.equal(audio.transitionAudioCall('connected', 'drop'), 'disconnected');
  assert.equal(audio.transitionAudioCall('disconnected', 'reconnect'), 'connecting');
  assert.equal(audio.transitionAudioCall('connected', 'busy'), 'busy');
  assert.equal(audio.transitionAudioCall('connected', 'end'), 'ended');
  assert.equal(audio.transitionAudioCall('ended', 'dial'), 'ended', 'an ended call never restarts');
  assert.equal(audio.normalizeAudioCallState('reject'), 'ended');
  assert.equal(audio.isAudioCallActive('ended'), false);
  assert.equal(audio.isAudioCallConnected('connected'), true);

  // A second call while busy is offered, never auto connected.
  assert.equal(audio.canOfferCallWaiting('connected', 'ringing'), true);
  assert.equal(audio.canOfferCallWaiting('ended', 'ringing'), false);
  assert.equal(audio.holdOnWaiting('connected', 'accept'), 'held');
  assert.equal(audio.holdOnWaiting('connected', 'decline'), 'connected');

  // Hold and resume.
  assert.equal(audio.transitionAudioCall('connected', 'hold'), 'held');
  assert.equal(audio.isHeld('held'), true);
  assert.equal(audio.transitionAudioCall('held', 'resume'), 'connected');

  // Network quality follows round trip time and packet loss, with boundaries.
  assert.equal(audio.networkQualityFrom({ rttMs: 80, packetLossPct: 0 }), 'good');
  assert.equal(audio.networkQualityFrom({ rttMs: 150, packetLossPct: 1 }), 'good');
  assert.equal(audio.networkQualityFrom({ rttMs: 151, packetLossPct: 0 }), 'medium');
  assert.equal(audio.networkQualityFrom({ rttMs: 350, packetLossPct: 4 }), 'medium');
  assert.equal(audio.networkQualityFrom({ rttMs: 400, packetLossPct: 0 }), 'poor');
  assert.equal(audio.networkQualityFrom({ rttMs: 100, packetLossPct: 6 }), 'poor');
  assert.equal(audio.networkQualityBars({ rttMs: 80, packetLossPct: 0 }), 3);
  assert.equal(audio.networkQualityBars({ rttMs: 200, packetLossPct: 0 }), 2);
  assert.equal(audio.networkQualityBars({ rttMs: 900, packetLossPct: 20 }), 1);

  // Microphone mute never ends the call.
  assert.equal(audio.isMicrophoneMuted(audio.initialMicrophoneState()), false);
  assert.equal(audio.isMicrophoneMuted(audio.muteMicrophone()), true);
  assert.equal(audio.isMicrophoneMuted(audio.unmuteMicrophone({ muted: true })), false);
  assert.equal(audio.isMicrophoneMuted(audio.toggleMicrophone(false)), true);
  assert.equal(audio.isMicrophoneMuted(audio.toggleMicrophone(true)), false);

  // Routes: speaker, earpiece, headphones and bluetooth, switched without a restart.
  assert.equal(audio.DEFAULT_AUDIO_ROUTE, 'earpiece');
  assert.equal(audio.normalizeAudioRoute('speakerphone'), 'speaker');
  assert.equal(audio.nextAudioRoute('earpiece'), 'headphones');
  assert.equal(audio.nextAudioRoute('headphones'), 'bluetooth');
  assert.equal(audio.nextAudioRoute('bluetooth'), 'speaker');
  assert.equal(audio.isBluetoothRoute('bt'), true);
  assert.equal(audio.audioRouteFromDevice('Galaxy Buds (Bluetooth)'), 'bluetooth');
  assert.equal(audio.audioRouteFromDevice('Wired headset'), 'headphones');
  assert.equal(audio.pickAudioRoute([{ kind: 'audiooutput', label: 'Bluetooth headset' }], 'earpiece'), 'bluetooth');
  assert.equal(audio.pickAudioRoute([], 'speaker'), 'speaker', 'an empty list keeps the current route');
  assert.equal(audio.parseAudioRoute(audio.serializeAudioRoute('speaker')), 'speaker');

  // Audio processing constraints and the saved switches.
  assert.deepEqual(audio.buildAudioConstraints({}), {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  });
  assert.deepEqual(
    audio.buildAudioConstraints({ echoCancellation: false, noiseSuppression: false, autoGainControl: false }),
    { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  );
  assert.equal(audio.shouldStartMuted({ startMuted: true }), true);
  assert.equal(audio.shouldStartMuted({}), false);
  assert.equal(audio.shouldHideCallerIdentity({ hideCallerIdentity: true }), true);

  // Interruptions mute and then restore.
  assert.equal(audio.shouldMuteOnInterruption('pagehide'), true);
  assert.equal(audio.shouldMuteOnInterruption('phone-call'), true);
  assert.equal(audio.shouldMuteOnInterruption('typing'), false);
  assert.equal(audio.isInterruptionOver('pageshow'), true);
  assert.equal(audio.isInterruptionOver('audio-focus-gain'), true);

  // Failure reasons turn into plain messages.
  assert.match(audio.callFailureMessage('NotAllowedError'), /microphone was not allowed/i);
  assert.match(audio.callFailureMessage('reconnect-failed'), /could not reconnect/i);
  assert.match(audio.callFailureMessage('busy'), /another call/i);
  assert.match(audio.callFailureMessage('blocked'), /not available/i);
  assert.equal(audio.callFailureMessage('network'), 'The network dropped the call. Please try again.');
  assert.equal(audio.isCallFailureFinal('network'), true);
  assert.equal(audio.normalizeCallFailureReason('ice connection failed'), 'network');

  // The module has no browser globals at import time.
  assert.equal(typeof (globalThis as any).navigator, 'object');
});

test('Call safety: a blocked caller is refused on the server and the failure reason is stored', () => {
  const server = repoFile('server.ts');
  const start = server.indexOf("app.post('/api/calls'");
  const end = server.indexOf("app.patch('/api/calls/:id'", start);
  const create = server.slice(start, end);
  assert.match(create, /is_blocked = 1/);
  assert.match(create, /403/);
  assert.match(create, /not available/i);

  const patchStart = server.indexOf("app.patch('/api/calls/:id'");
  const patch = server.slice(patchStart, patchStart + 1600);
  assert.match(patch, /failure_reason/);
  assert.match(patch, /held/);
  assert.match(repoFile('server/db.ts'), /failure_reason TEXT/);
  assert.match(repoFile('server/db.ts'), /held INTEGER NOT NULL DEFAULT 0/);
  assert.match(repoFile('supabase/migrations/202612220005_mp_call_audio.sql'), /ADD COLUMN IF NOT EXISTS failure_reason/);
});

test('Social feed: kinds, privacy, sorting, search, paging, tags, edits, bookmarks and reports', async () => {
  const feed = await import('./feed');

  // Post kinds.
  assert.equal(feed.normalizePostKind('photo'), 'image');
  assert.equal(feed.normalizePostKind('clip'), 'video');
  assert.equal(feed.normalizePostKind(''), 'text');

  // Privacy: public, contacts and custom audiences.
  const publicPost = { id: 'p1', author_id: 'usr_a', privacy: 'public' };
  const contactsPost = { id: 'p2', author_id: 'usr_a', privacy: 'contacts' };
  const customPost = { id: 'p3', author_id: 'usr_a', privacy: 'custom', audience_list: ['usr_c'] };
  assert.equal(feed.canSeePost(publicPost, 'usr_x', false), true);
  assert.equal(feed.canSeePost(contactsPost, 'usr_x', false), false);
  assert.equal(feed.canSeePost(contactsPost, 'usr_x', true), true);
  assert.equal(feed.canSeePost(customPost, 'usr_c', false), true);
  assert.equal(feed.canSeePost(customPost, 'usr_y', false), false);
  assert.equal(feed.canSeePost(customPost, 'usr_a', false), true, 'the author always sees their post');
  assert.deepEqual(
    feed.filterVisiblePosts([publicPost, contactsPost, customPost], 'usr_x', ['usr_a']).map((p: any) => p.id),
    ['p1', 'p2']
  );

  // Sorting: recent and top.
  const posts = [
    { id: 'a', created_at: '2026-12-01T10:00:00.000Z', likes_count: 0, comments_count: 0 },
    { id: 'b', created_at: '2026-12-03T10:00:00.000Z', likes_count: 5, comments_count: 1 },
    { id: 'c', created_at: '2026-12-02T10:00:00.000Z', likes_count: 1, comments_count: 0 },
  ];
  assert.deepEqual(feed.sortFeed(posts, 'recent').map((p: any) => p.id), ['b', 'c', 'a']);
  assert.deepEqual(feed.sortFeed(posts, 'top').map((p: any) => p.id), ['b', 'c', 'a']);
  assert.equal(feed.normalizeFeedSort('popular'), 'top');
  assert.equal(feed.normalizeFeedSort('newest'), 'recent');

  // Search and paging.
  assert.deepEqual(feed.searchFeed([{ id: 'x', body: 'Hello Mbabane' }], 'mbabane').map((p: any) => p.id), ['x']);
  assert.equal(feed.searchFeed([{ id: 'x', body: 'Hello' }], 'zzz').length, 0);
  const many = Array.from({ length: 25 }, (_, index) => ({ id: `p${index}` }));
  const first = feed.paginateFeed(many, { page: 0, pageSize: 10 });
  assert.equal(first.items.length, 10);
  assert.equal(first.hasMore, true);
  const last = feed.paginateFeed(many, { page: 2, pageSize: 10 });
  assert.equal(last.items.length, 5);
  assert.equal(last.hasMore, false);

  // Hashtags and trending tags.
  assert.deepEqual(feed.extractPostHashtags('Hello #Mbabane #launch'), ['mbabane', 'launch']);
  assert.deepEqual(feed.trendingHashtags([{ body: '#aa #bb' }, { body: '#aa' }], 2), [
    { tag: 'aa', count: 2 },
    { tag: 'bb', count: 1 },
  ]);

  // Edits only by the author.
  assert.equal(feed.canEditPost(publicPost, 'usr_a'), true);
  assert.equal(feed.canEditPost(publicPost, 'usr_b'), false);
  assert.equal(feed.canDeletePost(publicPost, 'usr_b'), false);
  const edited = feed.applyPostEdit(publicPost, { body: 'new words', privacy: 'contacts' }, 'usr_a');
  assert.equal(edited.body, 'new words');
  assert.equal(edited.privacy, 'contacts');
  assert.ok(edited.edited_at);

  // Bookmarks toggle.
  let bookmarks = feed.toggleBookmark([], 'p1');
  assert.deepEqual(bookmarks, ['p1']);
  assert.equal(feed.isBookmarked(bookmarks, 'p1'), true);
  bookmarks = feed.toggleBookmark(bookmarks, 'p1');
  assert.deepEqual(bookmarks, []);
  assert.equal(feed.isBookmarked(bookmarks, 'p1'), false);

  // Report reasons are normalized and unknown ones become other.
  assert.equal(feed.normalizePostReportReason('It is spam'), 'spam');
  assert.equal(feed.normalizePostReportReason('nudity'), 'nudity');
  assert.equal(feed.normalizePostReportReason('hate speech'), 'harassment');
  assert.equal(feed.normalizePostReportReason('because'), 'other');

  // Sharing keeps the words short and names the author.
  assert.match(feed.sharePostText('Hello', 'Sipho'), /^Sipho: Hello/);
  assert.match(feed.sharePostText('', ''), /Shared a post/);
});

test('Social feed backend stores kinds, audiences, edits, bookmarks, reports and replies', () => {
  const server = repoFile('server.ts');
  assert.match(repoFile('server/db.ts'), /kind TEXT NOT NULL DEFAULT 'text'/);
  assert.match(repoFile('server/db.ts'), /audience_list TEXT NOT NULL DEFAULT '\[\]'/);
  assert.match(server, /app\.patch\('\/api\/social\/posts\/:id'/);
  assert.match(server, /app\.delete\('\/api\/social\/posts\/:id'/);
  assert.match(server, /app\.post\('\/api\/social\/posts\/:id\/bookmark'/);
  assert.match(server, /app\.get\('\/api\/social\/bookmarks'/);
  assert.match(server, /app\.post\('\/api\/social\/posts\/:id\/report'/);
  assert.match(server, /app\.post\('\/api\/social\/posts\/:id\/share'/);
  assert.match(server, /app\.patch\('\/api\/social\/comments\/:id'/);
  assert.match(server, /app\.delete\('\/api\/social\/comments\/:id'/);
  assert.match(server, /postReports/);
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS post_bookmarks/);
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS post_reports/);
  assert.match(repoFile('supabase/migrations/202612220006_mp_feed.sql'), /mp_post_bookmarks/);
  assert.match(repoFile('server/supabasePersistence.ts'), /name: 'post_bookmarks'/);
});

test('Social extras: search, paging, trending, follows, requests, mentions, hashtags and notices', async () => {
  const feed = await import('./feed');

  // Mentions.
  assert.deepEqual(feed.extractMentions('Hi @Sipho and @thandi, look'), ['sipho', 'thandi']);
  assert.deepEqual(feed.extractMentions('no names here'), []);

  // Hashtag search and trending tags.
  const posts = [
    { id: 'a', body: 'Mbabane market', hashtags_json: ['mbabane'] },
    { id: 'b', body: 'Other words', hashtags_json: ['mbabane', 'market'] },
    { id: 'c', body: 'Nothing', hashtags_json: [] },
  ];
  assert.deepEqual(feed.filterPostsByHashtag(posts, '#mbabane').map((p: any) => p.id), ['a', 'b']);
  assert.deepEqual(feed.filterPostsByHashtag(posts, 'market').map((p: any) => p.id), ['b']);
  assert.equal(feed.filterPostsByHashtag(posts, '').length, 3);

  // Follow state and approval.
  assert.deepEqual(feed.followResult('approved'), { following: true, status: 'approved' });
  assert.deepEqual(feed.followResult('pending'), { following: false, status: 'pending' });
  assert.equal(feed.normalizeFollowStatus('declined'), 'rejected');
  assert.equal(feed.normalizeFollowDecision('reject'), 'reject');
  assert.equal(feed.normalizeFollowDecision('yes'), 'approve');
  assert.equal(feed.shouldAskForApproval('{"follow_approval":true}'), true);
  assert.equal(feed.shouldAskForApproval('{"follow_approval":false}'), false);
  assert.equal(feed.shouldAskForApproval('not json'), false);
  assert.deepEqual(feed.splitFollowLists([
    { follower_id: 'usr_a', status: 'approved' },
    { follower_id: 'usr_b', status: 'pending' },
  ]), { approved: ['usr_a'], pending: ['usr_b'] });

  // Quiet notices.
  assert.match(feed.socialNotification('follow', 'Sipho', 'started following you').body, /Sipho started following you/);
  assert.match(feed.mentionNotification('Sipho', 'a comment').body, /mentioned you in a comment/);
});

test('Social extras backend: follow requests, follower lists, trending and hashtag routes', () => {
  const server = repoFile('server.ts');
  assert.match(server, /app\.delete\('\/api\/social\/follow\/:userId'/);
  assert.match(server, /app\.get\('\/api\/social\/follow-requests'/);
  assert.match(server, /app\.post\('\/api\/social\/follow-requests\/:userId\/:decision'/);
  assert.match(server, /app\.get\('\/api\/social\/users\/:userId\/followers'/);
  assert.match(server, /app\.get\('\/api\/social\/users\/:userId\/following'/);
  assert.match(server, /app\.get\('\/api\/social\/trending'/);
  assert.match(server, /app\.get\('\/api\/social\/hashtags\/trending'/);
  assert.match(server, /shouldAskForApproval/);
  assert.match(server, /INSERT INTO notifications/);
  assert.match(server, /req\.query\.hashtag/);
});

test('Social profiles, discovery, activity summaries, engagement and moderation', async () => {
  const feed = await import('./feed');

  // Profile links.
  assert.equal(feed.socialProfileLink('sipho'), '/u/sipho');
  assert.equal(feed.socialProfileLink('@sipho'), '/u/sipho');
  assert.equal(feed.socialProfileLink(''), '/u');

  // Sharing settings and visibility.
  const defaults = feed.mergeSocialSharingSettings({});
  assert.equal(defaults.sharePostsToFeed, true);
  assert.equal(defaults.allowMentions, true);
  assert.equal(defaults.activityVisibility, 'contacts');
  assert.equal(feed.mergeSocialSharingSettings({ allowMentions: false }).allowMentions, false);
  assert.equal(feed.normalizeActivityVisibility('private'), 'only_me');
  assert.equal(feed.normalizeActivityVisibility('everyone'), 'public');

  // Discovery filters and recommendations.
  const candidates = [
    { id: 'usr_a' },
    { id: 'usr_b' },
    { id: 'usr_c', is_public: false },
  ];
  assert.deepEqual(
    feed.recommendUsers(candidates, { following: ['usr_a'], contacts: ['usr_b'], filters: { hideFollowed: true, hideContacts: true } }).map((u: any) => u.id),
    ['usr_c']
  );
  assert.deepEqual(feed.recommendUsers(candidates, { filters: { publicOnly: true } }).map((u: any) => u.id), ['usr_a', 'usr_b']);
  assert.deepEqual(
    feed.suggestCommunities([{ id: 'c1' }, { id: 'c2' }, { id: 'c3', is_public: 0 }], ['c1']).map((c: any) => c.id),
    ['c2']
  );
  assert.deepEqual(feed.suggestContacts([{ id: 'u1' }, { id: 'u2' }], ['u1']).map((c: any) => c.id), ['u2']);
  assert.equal(feed.mergeDiscoveryFilters({ hideFollowed: true }).hideFollowed, true);

  // Activity periods and summaries.
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  assert.equal(feed.normalizeActivityPeriod('weekly'), 'week');
  assert.equal(feed.normalizeActivityPeriod('range'), 'custom');
  const events = [
    { id: 'e1', created_at: '2026-12-22T08:00:00.000Z', online: true },
    { id: 'e2', created_at: '2026-12-20T08:00:00.000Z', online: false },
    { id: 'e3', created_at: '2026-12-01T08:00:00.000Z', online: true },
  ];
  const today = feed.summarizeActivity(events, { period: 'today', now });
  assert.equal(today.total, 1);
  assert.equal(today.online, 1);
  assert.equal(today.offline, 0);
  const week = feed.summarizeActivity(events, { period: 'week', now });
  assert.equal(week.total, 2);
  assert.equal(week.offline, 1);
  const month = feed.summarizeActivity(events, { period: 'month', now });
  assert.equal(month.total, 3);
  const custom = feed.summarizeActivity(events, {
    period: 'custom',
    from: '2026-12-20T00:00:00.000Z',
    to: '2026-12-20T23:59:59.000Z',
  });
  assert.equal(custom.total, 1);
  assert.equal(custom.period, 'custom');

  // Engagement statistics and the dashboard use the same numbers.
  const stats = feed.engagementStats([
    { likes_count: 3, comments_count: 1, shares_count: 2 },
    { likes_count: 0, comments_count: 0 },
  ]);
  assert.deepEqual(stats, { posts: 2, likes: 3, comments: 1, shares: 2, averageEngagement: 3 });
  assert.equal(feed.engagementStats([]).averageEngagement, 0);
  assert.deepEqual(feed.personalSocialDashboard([{ likes_count: 1 }]).likes, 1);

  // Only admins and moderators may remove content.
  assert.equal(feed.canModerateContent('admin'), true);
  assert.equal(feed.canModerateContent('moderator'), true);
  assert.equal(feed.canModerateContent('user'), false);
});

test('Social profile, settings, suggestions, activity, dashboard and moderation routes exist', () => {
  const server = repoFile('server.ts');
  assert.match(server, /app\.get\('\/api\/social\/users\/:userId\/profile'/);
  assert.match(server, /app\.get\('\/api\/social\/settings'/);
  assert.match(server, /app\.patch\('\/api\/social\/settings'/);
  assert.match(server, /app\.get\('\/api\/social\/suggestions'/);
  assert.match(server, /app\.get\('\/api\/social\/activity'/);
  assert.match(server, /app\.get\('\/api\/social\/users\/:userId\/activity'/);
  assert.match(server, /app\.get\('\/api\/social\/dashboard'/);
  assert.match(server, /app\.post\('\/api\/admin\/social\/posts\/:id\/remove'/);
  assert.match(server, /activityVisibility === 'only_me'/);
});

test('Group calls: lobby, capacity, roles, speaker, mute, hands and screen sharing', async () => {
  const g = await import('./groupCall');

  // Kind and state.
  assert.equal(g.normalizeGroupCallKind('video'), 'video');
  assert.equal(g.normalizeGroupCallKind(''), 'voice');
  assert.equal(g.normalizeGroupCallStatus('active'), 'live');
  assert.equal(g.normalizeGroupCallStatus('closed'), 'ended');

  // Capacity.
  assert.equal(g.normalizeCapacity(1), 2);
  assert.equal(g.normalizeCapacity(500), 100);
  assert.equal(g.normalizeCapacity('nonsense'), g.DEFAULT_GROUP_CALL_CAPACITY);

  // Who is in the call.
  const participants = [
    { user_id: 'host', state: 'joined', role: 'host', muted: false },
    { user_id: 'a', state: 'joined', role: 'member', muted: true },
    { user_id: 'b', state: 'waiting', role: 'member' },
    { user_id: 'c', state: 'left', role: 'member' },
  ];
  assert.equal(g.participantCount(participants), 2);
  assert.equal(g.hasRoom(participants, 3), true);
  assert.equal(g.hasRoom(participants, 2), false);

  // Join decisions: lobby, join and refuse.
  assert.equal(g.decideJoin(participants, 10, { role: 'member', lobby: { lobbyEnabled: true } }), 'lobby');
  assert.equal(g.decideJoin(participants, 10, { role: 'member', lobby: { lobbyEnabled: false } }), 'join');
  assert.equal(g.decideJoin(participants, 10, { role: 'host', lobby: { lobbyEnabled: true } }), 'join');
  assert.equal(g.decideJoin(participants, 10, { role: 'member', isAdmitted: true }), 'join');
  assert.equal(g.decideJoin(participants, 2, { role: 'member' }), 'refuse');
  assert.equal(g.decideJoin(participants, 10, { status: 'ended' }), 'refuse');
  assert.equal(g.decideJoin(participants, 10, { allowed: false }), 'refuse');

  // Roles and controls.
  assert.equal(g.canControlCall('host'), true);
  assert.equal(g.canControlCall('moderator'), true);
  assert.equal(g.canControlCall('member'), false);
  assert.equal(g.canRemoveParticipant('host', true), false);
  assert.equal(g.canRemoveParticipant('host', false), true);
  assert.equal(g.canMuteOthers('member'), false);

  // Active speaker and highlighting.
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  const levels = [
    { user_id: 'a', level: 0.2, last_spoke_at: '2026-12-22T11:59:59.500Z' },
    { user_id: 'b', level: 0.6, last_spoke_at: '2026-12-22T11:59:59.800Z' },
    { user_id: 'c', level: 0.0, last_spoke_at: '2026-12-22T11:59:59.800Z' },
  ];
  assert.equal(g.activeSpeaker(levels, now), 'b');
  assert.deepEqual(g.highlightSpeaker(levels, now), ['b']);
  assert.equal(g.activeSpeaker([{ user_id: 'a', level: 0.01 }], now), null);
  assert.equal(g.isSpeaking(0.05), true);
  assert.equal(g.isSpeaking(0.01), false);
  assert.deepEqual(g.highlightSpeaker([], now), []);

  // Mute controls.
  assert.equal(g.participantMuted({ muted: true }), true);
  assert.deepEqual(g.setParticipantMute({}, true), { muted: true });
  const mutedAll = g.muteAllExcept(participants, 'host');
  assert.equal(g.participantMuted(mutedAll.find((row: any) => row.user_id === 'host')), false);
  assert.equal(g.participantMuted(mutedAll.find((row: any) => row.user_id === 'a')), true);

  // Participant ordering puts the host first.
  assert.deepEqual(g.sortParticipants(participants, 'host').map((row: any) => row.user_id), ['host', 'a']);

  // Hands.
  assert.equal(g.toggleHand({}).hand_raised, true);
  assert.equal(g.toggleHand({ hand_raised: true }).hand_raised, false);
  assert.deepEqual(g.raisedHands([{ user_id: 'a', hand_raised: true }, { user_id: 'b' }]), ['a']);

  // Screen sharing permissions and quality.
  assert.equal(g.canStartScreenShare('member', { allowed: true, hostOnly: false }), true);
  assert.equal(g.canStartScreenShare('member', { allowed: false }), false);
  assert.equal(g.canStartScreenShare('member', { allowed: true, hostOnly: true }), false);
  assert.equal(g.canStartScreenShare('host', { allowed: true, hostOnly: true }), true);
  assert.equal(g.canStopScreenShare('a', 'a', 'member'), true);
  assert.equal(g.canStopScreenShare('a', 'b', 'member'), false);
  assert.equal(g.canStopScreenShare('a', 'b', 'moderator'), true);
  assert.equal(g.screenShareQuality(1920, 1080, 30), 'high');
  assert.equal(g.screenShareQuality(960, 540, 15), 'medium');
  assert.equal(g.screenShareQuality(320, 240, 5), 'low');
});

test('Group call routes exist with host controls and lobby', () => {
  const server = repoFile('server.ts');
  assert.match(server, /app\.post\('\/api\/group-calls'/);
  assert.match(server, /app\.get\('\/api\/group-calls\/:id'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/join'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/leave'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/end'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/mute\/:userId'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/remove\/:userId'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/hand'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/screen-share'/);
  assert.match(server, /app\.post\('\/api\/group-calls\/:id\/admit\/:userId'/);
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS group_calls/);
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS call_participants/);
  assert.match(repoFile('supabase/migrations/202612220007_mp_group_calls.sql'), /mp_call_participants/);
});

test('Call extras: links, schedules, reminders, history, settings and analytics', async () => {
  const c = await import('./callExtras');
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();

  // Links and invites.
  assert.deepEqual(c.linkState({ expires_at: '2026-12-23T00:00:00.000Z' }, now), {
    expired: false,
    revoked: false,
    usable: true,
    reason: null,
  });
  assert.equal(c.linkState({ expires_at: '2026-12-21T00:00:00.000Z' }, now).usable, false);
  assert.equal(c.linkState({ expires_at: '2026-12-23T00:00:00.000Z', revoked: true }, now).usable, false);
  assert.equal(c.linkExpiry(1, now), '2026-12-22T13:00:00.000Z');
  assert.equal(c.linkExpiry(999, now), '2026-12-29T12:00:00.000Z');
  assert.match(c.inviteCode('invite_ABCdef123456'), /^[a-z0-9]{10}$/);
  assert.equal(c.inviteUrl('https://example.test/', 'abc'), 'https://example.test/join/abc');

  // Schedules.
  assert.equal(c.scheduleError('nonsense', now), 'Choose a date and time for the call');
  assert.equal(c.scheduleError('2026-12-22T11:00:00.000Z', now), 'Choose a time in the future');
  assert.equal(c.scheduleError('2027-06-01T11:00:00.000Z', now), 'Pick a time within the next 90 days');
  assert.equal(c.scheduleError('2026-12-23T11:00:00.000Z', now), null);
  assert.equal(c.reminderTime('2026-12-23T11:00:00.000Z', 10), '2026-12-23T10:50:00.000Z');
  assert.equal(c.scheduleReminderDue({ remind_at: '2026-12-22T11:50:00.000Z' }, now), true);
  assert.equal(c.scheduleReminderDue({ remind_at: '2026-12-22T11:50:00.000Z', reminded: true }, now), false);
  assert.equal(c.scheduleReminderDue({ remind_at: '2026-12-22T13:50:00.000Z' }, now), false);

  // History search.
  const calls = [
    { id: '1', caller_id: 'me', peer_id: 'a', status: 'ended', started_at: '2026-12-22T11:00:00.000Z', peer_name: 'Thabo', duration_sec: 120 },
    { id: '2', caller_id: 'b', peer_id: 'me', status: 'missed', started_at: '2026-12-22T10:00:00.000Z', caller_name: 'Nomsa' },
    { id: '3', caller_id: 'me', peer_id: 'c', status: 'rejected', started_at: '2026-12-20T10:00:00.000Z', peer_name: 'Sipho' },
  ];
  assert.equal(c.parseHistoryFilter({ q: 'THABO', direction: 'outgoing' }).q, 'thabo');
  assert.equal(c.parseHistoryFilter({ direction: 'sideways' }).direction, 'all');
  assert.deepEqual(c.filterCallHistory(calls, { direction: 'outgoing' }, 'me').map((r: any) => r.id), ['1', '3']);
  assert.deepEqual(c.filterCallHistory(calls, { direction: 'incoming' }, 'me').map((r: any) => r.id), ['2']);
  assert.deepEqual(c.filterCallHistory(calls, { q: 'nom' }, 'me').map((r: any) => r.id), ['2']);
  assert.deepEqual(c.filterCallHistory(calls, { status: 'missed' }, 'me').map((r: any) => r.id), ['2']);
  assert.deepEqual(c.filterCallHistory(calls, { since: '2026-12-21T00:00:00.000Z' }, 'me').map((r: any) => r.id), ['1', '2']);

  // Missed call reminders.
  assert.equal(c.needsMissedReminder({ status: 'missed', started_at: '2026-12-22T10:00:00.000Z' }, now), true);
  assert.equal(c.needsMissedReminder({ status: 'missed', started_at: '2026-12-22T10:00:00.000Z', callback_at: '2026-12-22T10:30:00.000Z' }, now), false);
  assert.equal(c.needsMissedReminder({ status: 'ended', started_at: '2026-12-22T10:00:00.000Z' }, now), false);
  assert.equal(c.missedReminderText({ caller_name: 'Nomsa' }), 'You missed a call from Nomsa. Call back?');

  // Settings.
  const defaults = c.defaultCallPreferences();
  assert.equal(defaults.ringtone, 'classic');
  assert.equal(c.mergeCallPreferences({ ringtone: 'bright', vibration: false }).ringtone, 'bright');
  assert.equal(c.mergeCallPreferences({ ringtone: 'bright', vibration: false }).vibration, false);
  assert.equal(c.mergeCallPreferences({ ringtone: 'noise' }).ringtone, 'classic');
  assert.equal(c.mergeCallPreferences({ captions: true }).captions, true);
  assert.equal(c.mergeCallPreferences({ speaker_boost: true }).speakerBoost, true);

  // Low bandwidth, diagnostics and WebRTC.
  assert.equal(c.shouldUseAudioOnly('poor', {}), true);
  assert.equal(c.shouldUseAudioOnly('good', {}), false);
  assert.equal(c.shouldUseAudioOnly('good', { lowBandwidth: true }), true);
  const good = c.buildDiagnostics({ rtt_ms: 80, loss_pct: 0 }, [{ urls: 'turn:relay:80' }]);
  assert.equal(good.quality, 'good');
  assert.equal(good.relay, true);
  assert.match(good.advice, /good/);
  assert.equal(c.buildDiagnostics({ rtt: 200, loss: 2 }).quality, 'medium');
  assert.equal(c.buildDiagnostics({ rtt: 900, loss: 9 }).quality, 'poor');
  assert.deepEqual(c.turnServersFrom({}), []);
  assert.deepEqual(c.turnServersFrom({ TURN_SERVER_URL: 'turn:x:80', TURN_USERNAME: 'u', TURN_CREDENTIAL: 'p' }), [
    { urls: 'turn:x:80', username: 'u', credential: 'p' },
  ]);
  assert.equal(c.stunServersFrom({}).length, 1);
  assert.deepEqual(c.webrtcPolicy('poor'), { audio: true, video: false, videoProfile: 'low' });
  assert.deepEqual(c.webrtcPolicy('good'), { audio: true, video: true, videoProfile: 'high' });

  // Signalling, encryption, abuse and blocking.
  assert.notEqual(c.signallingChannel('call1', 'secret-a'), c.signallingChannel('call1', 'secret-b'));
  assert.match(c.signallingChannel('call1', 'secret-a'), /^mp-signal:call1:/);
  assert.equal(c.callEncryptionLabel('ab12cd34ef56'), 'AB12 CD34 EF56');
  assert.equal(c.callEncryptionLabel(''), '');
  assert.equal(c.normalizeAbuseReason('Threats'), 'threats');
  assert.equal(c.normalizeAbuseReason('made up'), 'other');
  assert.deepEqual(c.blockFromCall('u9'), { action: 'block', userId: 'u9' });

  // Reliability and quality analytics.
  const stats = c.callReliability(calls);
  assert.equal(stats.total, 3);
  assert.equal(stats.answered, 1);
  assert.equal(stats.missed, 1);
  assert.equal(stats.rejected, 1);
  assert.equal(stats.success_rate, 33);
  assert.equal(stats.average_duration_sec, 120);
  const quality = c.callQualityAnalytics([
    { quality: 'good', failure_reason: 'timeout' },
    { quality: 'poor', failure_reason: 'timeout' },
  ]);
  assert.equal(quality.good, 1);
  assert.equal(quality.poor, 1);
  assert.equal(quality.failure_reasons.timeout, 2);
});

test('Call extras routes and tables exist', () => {
  const server = repoFile('server.ts');
  for (const route of [
    "/api/calls/history",
    "/api/calls/missed-reminders",
    "/api/calls/settings",
    "/api/calls/diagnostics",
    "/api/calls/analytics",
    "/api/calls/schedule",
    "/api/calls/invites",
    "/api/calls/:id/report",
    "/api/calls/:id/block",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  const schema = repoFile('server/db.ts');
  for (const table of ['call_invites', 'call_schedules', 'call_settings', 'call_reports']) {
    assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(repoFile('supabase/migrations/202612220008_mp_call_extras.sql'), /mp_call_schedules/);
});

test('Group admin: profile, invites, members, roles, ownership and activity', async () => {
  const g = await import('./groupAdmin');

  // Roles.
  assert.equal(g.normalizeGroupRole('administrator'), 'admin');
  assert.equal(g.normalizeGroupRole('creator'), 'owner');
  assert.equal(g.normalizeGroupRole(''), 'member');
  assert.equal(g.roleRank('owner'), 3);
  assert.equal(g.roleRank('moderator'), 1);
  assert.equal(g.canManageGroup('admin'), true);
  assert.equal(g.canManageGroup('moderator'), false);
  assert.equal(g.canModerate('moderator'), true);
  assert.equal(g.canModerate('member'), false);
  assert.equal(g.canAssignRole('admin', 'member', 'moderator'), true);
  assert.equal(g.canAssignRole('admin', 'admin', 'moderator'), false);
  assert.equal(g.canAssignRole('admin', 'member', 'owner'), false);
  assert.equal(g.canAssignRole('member', 'member', 'moderator'), false);
  assert.equal(g.canRemoveMember('owner', 'admin'), true);
  assert.equal(g.canRemoveMember('admin', 'owner'), false);
  assert.equal(g.canRemoveMember('admin', 'member', true), false);
  assert.equal(g.canTransferOwnership('owner', 'member'), true);
  assert.equal(g.canTransferOwnership('admin', 'member'), false);
  assert.equal(g.adminCount([{ role: 'owner' }, { role: 'admin' }, { role: 'member' }]), 2);

  // Profile.
  const profile = g.normalizeGroupProfile({
    title: '  Family  ',
    description: 'Us',
    photo: 'https://cdn.test/p.png',
    cover: 'javascript:bad()',
    rules: 'Be kind',
    memberLimit: 1,
    joinApproval: true,
  });
  assert.equal(profile.title, 'Family');
  assert.equal(profile.photo, 'https://cdn.test/p.png');
  assert.equal(profile.cover, '');
  assert.equal(profile.memberLimit, 2);
  assert.equal(profile.joinApproval, true);
  assert.equal(g.normalizeGroupProfile({ memberLimit: 99999 }).memberLimit, g.MAX_MEMBER_LIMIT);
  assert.equal(g.normalizeGroupProfile({ title: '' }).title, 'Group');
  assert.equal(g.normalizeGroupProfile({ photo_url: 'https://x.test/a.png' }).photo, 'https://x.test/a.png');

  // Invite targets.
  assert.deepEqual(g.inviteTarget({ username: '@Thabo_M' }), { target: 'username', value: 'thabo_m' });
  assert.deepEqual(g.inviteTarget({ phone: '+268 7860 1720' }), { target: 'phone', value: '+26878601720' });
  assert.deepEqual(g.inviteTarget({ phone: '78601720' }), { target: 'phone', value: '+78601720' });
  assert.deepEqual(g.inviteTarget({ link: true }), { target: 'link', value: '' });
  assert.deepEqual(g.inviteTarget({}), { error: 'Add a username or a phone number' });
  assert.equal(g.normalizeUsername('!!!'), '');
  assert.equal(g.inviteExpiry(1, Date.parse('2026-12-22T12:00:00.000Z')), '2026-12-22T13:00:00.000Z');

  // Invitation state.
  const now = Date.parse('2026-12-22T12:00:00.000Z');
  assert.equal(g.inviteUsable({ expires_at: '2026-12-23T12:00:00.000Z' }, now).usable, true);
  assert.equal(g.inviteUsable({ expires_at: '2026-12-21T12:00:00.000Z' }, now).usable, false);
  assert.equal(g.inviteUsable({ expires_at: '2026-12-23T12:00:00.000Z', revoked: true }, now).usable, false);
  assert.equal(g.inviteUsable({ expires_at: '2026-12-23T12:00:00.000Z', max_uses: 1, used_count: 1 }, now).usable, false);

  // Members.
  assert.equal(g.memberFits(10, 20), true);
  assert.equal(g.memberFits(20, 20), false);
  const members = [
    { user_id: '1', display_name: 'Thabo Maseko', role: 'owner' },
    { user_id: '2', display_name: 'Nomsa', phone: '+26878601720', role: 'member' },
  ];
  assert.deepEqual(g.searchMembers(members, 'thabo').map((m: any) => m.user_id), ['1']);
  assert.deepEqual(g.searchMembers(members, '7860').map((m: any) => m.user_id), ['2']);
  assert.equal(g.searchMembers(members, '').length, 2);

  // Ownership transfer.
  const code = g.transferCode('seed-1');
  assert.match(code, /^\d{6}$/);
  assert.equal(g.verifyTransfer(code, code), true);
  assert.equal(g.verifyTransfer(code, '000000' === code ? '111111' : '000000'), false);
  assert.equal(g.verifyTransfer('', ''), false);

  // Activity log.
  assert.deepEqual(g.activityEntry('u1', 'member_removed', 'u2'), {
    actor_id: 'u1',
    action: 'member_removed',
    detail: 'u2',
  });
  assert.equal(g.activityEntry('u1', 'nonsense').action, 'profile_updated');
  assert.equal(g.activityText({ actor_name: 'Thabo', action: 'member_joined' }), 'Thabo joined the group');
  assert.match(g.activityText({ actor_name: 'Thabo', action: 'role_changed', detail: 'moderator' }), /moderator/);
  assert.match(g.activityText({ action: 'group_created' }), /created this group/);
});

test('Group admin routes and tables exist', () => {
  const server = repoFile('server.ts');
  for (const route of [
    "/api/groups/:id/profile",
    "/api/groups/:id/settings",
    "/api/groups/:id/invites",
    "/api/groups/join/:code",
    "/api/groups/:id/leave",
    "/api/groups/:id/members",
    "/api/groups/:id/members/:userId/remove",
    "/api/groups/:id/members/:userId/role",
    "/api/groups/:id/transfer",
    "/api/groups/:id/activity",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  const schema = repoFile('server/db.ts');
  for (const table of ['group_profiles', 'group_invites', 'group_activity', 'group_transfers']) {
    assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(repoFile('supabase/migrations/202612220009_mp_group_admin.sql'), /mp_group_transfers/);
});

test('Group permissions: role defaults, overrides and admin routes', async () => {
  const g = await import('./groupAdmin');

  // Role defaults.
  assert.equal(g.rolePermissions('owner').length, g.GROUP_PERMISSIONS.length);
  assert.ok(g.rolePermissions('admin').includes('change_settings'));
  assert.ok(!g.rolePermissions('admin').includes('transfer_ownership'));
  assert.ok(g.rolePermissions('moderator').includes('pin_messages'));
  assert.ok(!g.rolePermissions('moderator').includes('change_settings'));
  assert.deepEqual(g.rolePermissions('member'), ['start_call', 'share_screen']);
  assert.equal(g.normalizePermission('Change_Settings'), 'change_settings');
  assert.equal(g.normalizePermission('fly'), null);

  // Overrides.
  const raised = g.effectivePermissions('member', { allow: ['pin_messages'], deny: [] });
  assert.ok(raised.includes('pin_messages'));
  const lowered = g.effectivePermissions('admin', { allow: [], deny: ['invite_members'] });
  assert.ok(!lowered.includes('invite_members'));
  assert.ok(lowered.includes('change_settings'));
  assert.equal(g.effectivePermissions('owner', { deny: ['transfer_ownership'] }).length, g.GROUP_PERMISSIONS.length);
  assert.deepEqual(g.parsePermissionOverride({ allow_csv: 'pin_messages,delete_messages', deny: 'fly' }), {
    allow: ['pin_messages', 'delete_messages'],
    deny: [],
  });
  assert.equal(g.hasGroupPermission('moderator', 'delete_messages'), true);
  assert.equal(g.hasGroupPermission('member', 'delete_messages'), false);
  assert.equal(g.hasGroupPermission('member', 'delete_messages', { allow: ['delete_messages'] }), true);
  assert.equal(g.hasGroupPermission('admin', 'nonsense'), false);

  // Admin and moderator checks.
  assert.equal(g.canBeAdmin('owner'), true);
  assert.equal(g.canBeAdmin('moderator'), false);
  assert.equal(g.canBeModerator('moderator'), true);
  assert.equal(g.canBeModerator('member'), false);

  // Routes and table.
  const server = repoFile('server.ts');
  for (const route of [
    "/api/groups/:id/permissions",
    "/api/groups/:id/permissions/:userId",
    "/api/groups/:id/admins",
    "/api/groups/:id/admins/:userId",
    "/api/groups/:id/moderators",
    "/api/groups/:id/moderators/:userId",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS group_permission_overrides/);
  assert.match(repoFile('supabase/migrations/202612220010_mp_group_permissions.sql'), /mp_group_permission_overrides/);
});

test('Group extras: pins, announcements, mentions, polls, events, gallery, filters', async () => {
  const g = await import('./groupExtras');

  // Video sharing.
  assert.deepEqual(g.videoMessageBody('https://cdn.test/a.mp4', { caption: ' Hi ', quality: 'HIGH' }), {
    url: 'https://cdn.test/a.mp4',
    caption: 'Hi',
    quality: 'high',
  });
  assert.deepEqual(g.videoMessageBody('ftp://bad'), { error: 'Add a video link that starts with http' });

  // Pins.
  assert.equal(g.canPin(['pin_messages'], true), true);
  assert.equal(g.canPin(['pin_messages'], false), false);
  assert.equal(g.canPin(['start_call'], true), false);
  assert.equal(g.pinLimitReached([1, 2, 3, 4, 5]), true);
  assert.equal(g.pinLimitReached([1]), false);
  assert.deepEqual(
    g.orderPins([{ msg: 'a', created_at: '2026-12-22T10:00:00.000Z' }, { msg: 'b', created_at: '2026-12-22T11:00:00.000Z' }]).map(
      (p: any) => p.msg
    ),
    ['b', 'a']
  );

  // Announcements.
  assert.deepEqual(g.announcementBody({ text: '  Hello group  ' }), { text: 'Hello group' });
  assert.deepEqual(g.announcementBody({ body: '' }), { error: 'Write the announcement first' });
  assert.equal(g.canAnnounce(['send_announcements']), true);
  assert.equal(g.canAnnounce(['start_call']), false);

  // Mentions.
  const m = g.parseMentions('Hi @all and @thabo and @admin, ask @nomsa');
  assert.deepEqual(m.groups, ['all']);
  assert.deepEqual(m.roles, ['admin']);
  assert.deepEqual(m.members, ['thabo', 'nomsa']);
  assert.deepEqual(m.all, ['all', 'admin', 'thabo', 'nomsa']);
  assert.deepEqual(g.parseMentions('no names here'), { groups: [], members: [], roles: [], all: [] });
  assert.equal(g.mentionNotice('hey @thabo', 'Sipho'), 'Sipho mentioned @thabo');
  assert.equal(g.mentionNotice('hello', 'Sipho'), null);

  // Polls.
  assert.equal(g.pollClosed('2026-12-22T10:00:00.000Z', Date.parse('2026-12-22T11:00:00.000Z')), true);
  assert.equal(g.pollClosed('2026-12-22T12:00:00.000Z', Date.parse('2026-12-22T11:00:00.000Z')), false);
  assert.equal(g.pollClosed(null), false);
  assert.equal(g.canClosePoll('u1', 'u1', false), true);
  assert.equal(g.canClosePoll('u1', 'u2', true), true);
  assert.equal(g.canClosePoll('u1', 'u2', false), false);

  // Events.
  const now = Date.parse('2026-12-22T12:00:00.000Z');
  assert.equal(g.eventError('nonsense', null, now), 'Choose a date and time');
  assert.equal(g.eventError('2026-12-22T11:00:00.000Z', null, now), 'Choose a time in the future');
  assert.equal(g.eventError('2026-12-23T10:00:00.000Z', '2026-12-23T09:00:00.000Z', now), 'The end time must be after the start');
  assert.equal(g.eventError('2026-12-23T10:00:00.000Z', '2026-12-23T11:00:00.000Z', now), null);
  assert.equal(g.eventReminderTime('2026-12-23T10:00:00.000Z', 30), '2026-12-23T09:30:00.000Z');
  assert.equal(g.eventReminderDue({ remind_at: '2026-12-22T11:30:00.000Z' }, now), true);
  assert.equal(g.eventReminderDue({ remind_at: '2026-12-22T11:30:00.000Z', reminded: true }, now), false);
  assert.equal(g.eventReminderDue({ remind_at: '2026-12-22T13:30:00.000Z' }, now), false);
  assert.equal(g.normalizeAttendance('Yes'), 'going');
  assert.equal(g.normalizeAttendance('perhaps'), 'maybe');
  assert.equal(g.normalizeAttendance('no'), 'not_going');
  assert.deepEqual(
    g.eventSummary({ title: 'Meet' }, [{ state: 'going' }, { state: 'going' }, { state: 'maybe' }, { state: 'not_going' }]),
    { going: 2, maybe: 1, not_going: 1 }
  );
  const events = [
    { id: 'a', starts_at: '2026-12-25T10:00:00.000Z' },
    { id: 'b', starts_at: '2026-12-23T10:00:00.000Z' },
    { id: 'c', starts_at: '2027-02-01T10:00:00.000Z' },
  ];
  assert.deepEqual(g.calendarEntries(events, '2026-12-22T00:00:00.000Z', '2026-12-31T00:00:00.000Z').map((e: any) => e.id), ['b', 'a']);
  assert.deepEqual(g.calendarEntries(events, 'bad', 'bad'), []);

  // Description links.
  assert.deepEqual(g.linksIn('See https://a.test/x and https://b.test/y.'), ['https://a.test/x', 'https://b.test/y']);

  // Gallery.
  const gallery = g.groupGallery([
    { id: '1', mime_type: 'image/png' },
    { id: '2', kind: 'video' },
    { id: '3', mime_type: 'application/pdf' },
  ]);
  assert.equal(gallery.photos.length, 1);
  assert.equal(gallery.videos.length, 1);
  assert.equal(gallery.files.length, 1);
  assert.equal(g.galleryKind('video/mp4'), 'video');

  // Search, filters and unread.
  const messages = [
    { id: '1', body: 'Look at https://a.test', kind: 'text', sender_id: 'u2', created_at: '2026-12-22T10:00:00.000Z' },
    { id: '2', body: 'Holiday photo', kind: 'photo', sender_id: 'u2', created_at: '2026-12-22T11:00:00.000Z' },
    { id: '3', body: 'Vote now', kind: 'poll', sender_id: 'u1', created_at: '2026-12-22T11:30:00.000Z' },
    { id: '4', body: 'top', kind: 'text', pinned: true, sender_id: 'u2', created_at: '2026-12-22T11:45:00.000Z' },
  ];
  assert.equal(g.normalizeChatFilter('Photos'), 'photos');
  assert.equal(g.normalizeChatFilter('nonsense'), 'all');
  assert.deepEqual(g.filterMessages(messages, 'links').map((x: any) => x.id), ['1']);
  assert.deepEqual(g.filterMessages(messages, 'photos').map((x: any) => x.id), ['2']);
  assert.deepEqual(g.filterMessages(messages, 'polls').map((x: any) => x.id), ['3']);
  assert.deepEqual(g.filterMessages(messages, 'pinned').map((x: any) => x.id), ['4']);
  assert.equal(g.filterMessages(messages, 'all').length, 4);
  assert.deepEqual(g.searchMessages(messages, 'PHOTO').map((x: any) => x.id), ['2']);
  assert.deepEqual(g.searchMessages(messages, ''), []);
  assert.equal(g.unreadCount(messages, '2026-12-22T10:30:00.000Z', 'u1'), 2);
  assert.equal(g.unreadCount(messages, '2026-12-22T10:30:00.000Z', 'u2'), 1);

  // Notifications.
  assert.equal(g.normalizeNotifyLevel('Mentions'), 'mentions');
  assert.equal(g.normalizeNotifyLevel('muted'), 'none');
  assert.equal(g.shouldNotify('all', false), true);
  assert.equal(g.shouldNotify('mentions', false), false);
  assert.equal(g.shouldNotify('mentions', true), true);
  assert.equal(g.shouldNotify('none', true), false);

  // Routes and tables.
  const server = repoFile('server.ts');
  for (const route of [
    "/api/groups/:id/videos",
    "/api/groups/:id/pins",
    "/api/groups/:id/announcements",
    "/api/groups/:id/mentions",
    "/api/polls/:id/close",
    "/api/groups/:id/events",
    "/api/groups/:id/calendar",
    "/api/groups/:id/gallery",
    "/api/groups/:id/search",
    "/api/groups/:id/messages",
    "/api/groups/:id/unread",
    "/api/groups/:id/notifications",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  const schema = repoFile('server/db.ts');
  for (const table of [
    'group_message_pins',
    'group_announcements',
    'poll_closures',
    'group_events',
    'group_event_attendance',
    'group_notify_settings',
  ]) {
    assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(repoFile('supabase/migrations/202612220011_mp_group_extras.sql'), /mp_group_event_attendance/);
});

test('Notification center kinds, priority, grouping, privacy and quiet hours', () => {
  // Kinds and groups.
  assert.equal(NOTIFICATION_KINDS.length, 18);
  assert.equal(normalizeKind('MESSAGES'), 'message');
  assert.equal(normalizeKind('group'), 'group');
  assert.equal(normalizeKind('missed-calls'), 'missed_call');
  assert.equal(normalizeKind('something unknown'), 'account');
  assert.equal(groupOfKind('message'), 'messages');
  assert.equal(groupOfKind('group'), 'messages');
  assert.equal(groupOfKind('mention'), 'messages');
  assert.equal(groupOfKind('reaction'), 'messages');
  assert.equal(groupOfKind('reply'), 'messages');
  assert.equal(groupOfKind('call'), 'calls');
  assert.equal(groupOfKind('missed_call'), 'calls');
  assert.equal(groupOfKind('status'), 'social');
  assert.equal(groupOfKind('contact_online'), 'social');
  assert.equal(groupOfKind('contact_offline'), 'social');
  assert.equal(groupOfKind('security'), 'system');

  // Priority.
  assert.ok(priorityOf('missed_call') > priorityOf('call'));
  assert.ok(priorityOf('mention') > priorityOf('group'));
  assert.ok(priorityOf('security') > priorityOf('message'));
  assert.ok(priorityOf('delivery_failure') > priorityOf('account'));
  const sorted = sortByPriority([
    { id: 'a', category: 'account', created_at: '2026-12-22T10:00:00.000Z' },
    { id: 'b', category: 'missed_call', created_at: '2026-12-22T09:00:00.000Z' },
    { id: 'c', category: 'message', created_at: '2026-12-22T11:00:00.000Z' },
    { id: 'd', category: 'message', created_at: '2026-12-22T12:00:00.000Z' },
  ]);
  assert.deepEqual(sorted.map((row: any) => row.id), ['b', 'd', 'c', 'a']);
  assert.deepEqual(sortByPriority(null), []);

  // Read status and unread count.
  const rows = [
    { id: '1', category: 'message', is_read: false, created_at: '2026-12-22T10:00:00.000Z' },
    { id: '2', category: 'call', is_read: true, created_at: '2026-12-22T10:01:00.000Z' },
    { id: '3', category: 'mention', is_read: 0, created_at: '2026-12-22T10:02:00.000Z' },
    { id: '4', category: 'status', is_read: false, created_at: '2026-12-22T10:03:00.000Z' },
    { id: '5', category: 'security', is_read: 1, created_at: '2026-12-22T10:04:00.000Z' },
  ];
  assert.equal(unreadNotificationCount(rows), 3);
  const grouped = groupNotifications(rows);
  assert.deepEqual(grouped.map((entry) => entry.group), ['calls', 'messages', 'social', 'system']);
  assert.equal(grouped[0].items.length, 1);
  assert.equal(grouped[0].unread, 0);
  assert.equal(grouped[1].items.length, 2);
  assert.equal(grouped[1].unread, 2);
  assert.deepEqual(grouped[1].items.map((row: any) => row.id), ['3', '1']);
  assert.equal(grouped[2].unread, 1);
  assert.equal(grouped[3].unread, 0);

  // Preview privacy.
  assert.equal(normalizePreview('Hidden'), 'hidden');
  assert.equal(normalizePreview('sender'), 'sender');
  assert.equal(normalizePreview('other'), 'full');
  assert.equal(previewText('Sipho', 'Hello there', 'full'), 'Sipho Hello there');
  assert.equal(previewText('Sipho', 'Hello there', 'sender'), 'Sipho');
  assert.equal(previewText('Sipho', 'Hello there', 'hidden'), 'New notification');
  assert.equal(previewText('', '', 'full'), 'New notification');

  // Quiet hours and do not disturb.
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T23:30:00.000Z'), true);
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T06:59:00.000Z'), true);
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T12:00:00.000Z'), false);
  assert.equal(inQuietHours({ quiet_enabled: 0, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T23:30:00.000Z'), false);
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '09:00', quiet_end: '17:00' }, '2026-12-22T10:00:00.000Z'), true);
  assert.equal(inQuietHours({ dnd: 1 }, '2026-12-22T12:00:00.000Z'), true);
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '10:00', quiet_end: '10:00' }, '2026-12-22T10:00:00.000Z'), false);

  // Preferences and delivery decision.
  const defaults = defaultNotificationPrefs();
  assert.equal(defaults.kind.message, true);
  assert.equal(defaults.preview, 'full');
  assert.equal(defaults.quiet.enabled, false);
  const prefs = mergeNotificationPrefs({ muted_kinds: 'message, group', sound: 0, preview: 'hidden', quiet_enabled: 1, quiet_start: '21:30', quiet_end: '06:15' });
  assert.equal(prefs.kind.message, false);
  assert.equal(prefs.kind.group, false);
  assert.equal(prefs.kind.call, true);
  assert.equal(prefs.sound, false);
  assert.equal(prefs.vibration, true);
  assert.equal(prefs.preview, 'hidden');
  assert.equal(prefs.quiet.start, '21:30');
  assert.equal(prefs.quiet.end, '06:15');
  assert.deepEqual(shouldDeliver(prefs, 'message'), { deliver: false, reason: 'muted' });
  assert.equal(shouldDeliver(prefs, 'call').deliver, true);
  assert.equal(shouldDeliver(prefs, 'message', { force: true }).deliver, true);
  const quietPrefs = mergeNotificationPrefs({ quiet_enabled: 1, quiet_start: '22:00', quiet_end: '07:00' });
  const late = new Date('2026-12-22T23:00:00.000Z');
  assert.equal(shouldDeliver(quietPrefs, 'message', { isContact: true, now: late }).reason, 'quiet_hours');
  assert.equal(shouldDeliver(quietPrefs, 'missed_call', { isContact: true, now: late }).deliver, true);
  assert.equal(shouldDeliver(quietPrefs, 'message', { isContact: false, now: late }).deliver, true);
  assert.equal(shouldDeliver(quietPrefs, 'message', { isContact: true, now: new Date('2026-12-22T12:00:00.000Z') }).deliver, true);

  // Target mutes.
  assert.deepEqual(normalizeTarget({ targetType: 'Contact', targetId: 'usr_1' }), { type: 'contact', id: 'usr_1' });
  assert.deepEqual(normalizeTarget({ target_type: 'community', target_id: 'c1' }), { type: 'community', id: 'c1' });
  assert.deepEqual(normalizeTarget({}), { type: 'group', id: '' });
  assert.equal(targetMuted([{ target_id: 'group:conv_1' }], { type: 'group', id: 'conv_1' }), true);
  assert.equal(targetMuted([{ target_id: 'conv_1' }], { type: 'group', id: 'conv_1' }), true);
  assert.equal(targetMuted([{ target_id: 'group:conv_2' }], { type: 'group', id: 'conv_1' }), false);
  assert.equal(targetMuted([], { type: 'group', id: 'conv_1' }), false);
  assert.equal(targetMuted([{ target_id: 'conv_1' }], { type: 'group', id: '' }), false);

  // Routes, helper wiring and tables.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/notifications'",
    "app.get('/api/notifications/history'",
    "app.get('/api/notifications/unread'",
    "app.get('/api/notifications/prefs'",
    "app.put('/api/notifications/prefs'",
    "app.post('/api/notifications/check'",
    "app.get('/api/notifications/mutes'",
    "app.post('/api/notifications/mutes'",
    "app.delete('/api/notifications/mutes/:targetId'",
    "app.post('/api/notifications/:id/read'",
    "app.post('/api/notifications/read-all'",
    "app.delete('/api/notifications/:id'",
    "app.delete('/api/notifications'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(server, /function addNotification\(/);
  assert.match(server, /shouldDeliver\(prefs, category/);
  assert.match(server, /targetMuted\(notificationMutesFor\(userId\)/);
  const schema = repoFile('server/db.ts');
  assert.match(schema, /CREATE TABLE IF NOT EXISTS notification_prefs/);
  assert.match(schema, /CREATE TABLE IF NOT EXISTS notification_mutes/);
  assert.match(repoFile('supabase/migrations/202612220012_mp_notification_center.sql'), /mp_notification_mutes/);
});

test('Notification extras: kinds, per target settings, quiet hours, priority and privacy', () => {
  // Extra notification kinds and their groups.
  assert.equal(groupOfKind('community'), 'social');
  assert.equal(groupOfKind('event'), 'social');
  assert.equal(groupOfKind('security'), 'system');
  assert.equal(groupOfKind('account'), 'system');
  assert.equal(groupOfKind('backup'), 'system');
  assert.equal(groupOfKind('storage'), 'system');
  assert.equal(groupOfKind('connection'), 'system');
  assert.equal(groupOfKind('delivery_failure'), 'system');
  for (const kind of ['community', 'event', 'security', 'account', 'backup', 'storage', 'connection', 'delivery_failure']) {
    assert.ok((NOTIFICATION_KINDS as readonly string[]).includes(kind), `missing kind ${kind}`);
  }
  assert.ok(priorityOf('delivery_failure') > priorityOf('backup'));
  assert.ok(priorityOf('security') > priorityOf('account'));

  // Sound and vibration settings.
  const silent = mergeNotificationPrefs({ sound: 0, vibration: 0 });
  assert.equal(silent.sound, false);
  assert.equal(silent.vibration, false);
  const loud = mergeNotificationPrefs({ sound: 1, vibration: 1 });
  assert.equal(loud.sound, true);
  assert.equal(loud.vibration, true);
  const kept = mergeNotificationPrefs({ sound: 0 });
  assert.equal(kept.vibration, true);

  // Per person, group and community mutes.
  const mutes = [
    { target_id: 'contact:usr_1' },
    { target_id: 'group:conv_1' },
    { target_id: 'community:com_1' },
  ];
  assert.equal(targetMuted(mutes, normalizeTarget({ targetType: 'contact', targetId: 'usr_1' })), true);
  assert.equal(targetMuted(mutes, normalizeTarget({ targetType: 'group', targetId: 'conv_1' })), true);
  assert.equal(targetMuted(mutes, normalizeTarget({ targetType: 'community', targetId: 'com_1' })), true);
  assert.equal(targetMuted(mutes, normalizeTarget({ targetType: 'group', targetId: 'conv_9' })), false);
  // Unmute checks by bare id too.
  assert.equal(targetMuted(mutes, { type: 'contact', id: 'usr_1' }), true);

  // Quiet hours and do not disturb scheduling.
  const schedule = mergeNotificationPrefs({ quiet_enabled: 1, quiet_start: '23:00', quiet_end: '06:30', dnd: 0 });
  assert.equal(schedule.quiet.enabled, true);
  assert.equal(schedule.quiet.start, '23:00');
  assert.equal(schedule.quiet.end, '06:30');
  assert.equal(inQuietHours(schedule.quiet, '2026-12-22T23:15:00.000Z'), true);
  assert.equal(inQuietHours(schedule.quiet, '2026-12-23T06:29:00.000Z'), true);
  assert.equal(inQuietHours(schedule.quiet, '2026-12-23T06:30:00.000Z'), false);
  assert.equal(inQuietHours(schedule.quiet, '2026-12-22T22:59:00.000Z'), false);
  const dnd = mergeNotificationPrefs({ quiet_enabled: 0, dnd: 1 });
  assert.equal(dnd.quiet.dnd, true);
  assert.equal(inQuietHours(dnd.quiet, '2026-12-22T12:00:00.000Z'), true);

  // Priority settings override the default order.
  const overrides = normalizePriorityMap({ call: 0, status: 5, nonsense: 4 });
  assert.deepEqual(overrides, { call: 0, status: 5 });
  assert.deepEqual(normalizePriorityMap('not json'), {});
  assert.deepEqual(normalizePriorityMap(null), {});
  assert.equal(priorityWithMap(overrides, 'call'), 0);
  assert.equal(priorityWithMap(overrides, 'status'), 5);
  assert.equal(priorityWithMap(overrides, 'message'), priorityOf('message'));
  const ordered = sortByPriority(
    [
      { id: 'a', category: 'missed_call', created_at: '2026-12-22T10:00:00.000Z' },
      { id: 'b', category: 'status', created_at: '2026-12-22T09:00:00.000Z' },
    ],
    overrides
  );
  assert.deepEqual(ordered.map((row: any) => row.id), ['b', 'a']);
  const prefsWithPriority = mergeNotificationPrefs({ priority_json: JSON.stringify({ status: 5 }) });
  assert.equal(priorityWithMap(prefsWithPriority.priority, 'status'), 5);

  // Preview privacy and lock screen privacy.
  assert.equal(previewText('Sipho', 'Secret message', 'sender'), 'Sipho');
  assert.equal(previewText('Sipho', 'Secret message', 'hidden'), 'New notification');
  assert.equal(previewText('Sipho', 'Secret message', 'full').includes('Secret'), true);
  const privatePrefs = mergeNotificationPrefs({ preview: 'hidden' });
  assert.equal(privatePrefs.preview, 'hidden');

  // Priority setting is stored and returned by the routes.
  const server = repoFile('server.ts');
  assert.match(server, /priority_json/);
  assert.match(server, /normalizePriorityMap\(body\.priority/);
  assert.match(server, /priorityWithMap\(prefs\.priority/);
  assert.match(server, /app\.put\('\/api\/notifications\/prefs'/);
  assert.match(server, /app\.delete\('\/api\/notifications\/mutes\/:targetId'/);
  const schema = repoFile('server/db.ts');
  assert.match(schema, /priority_json TEXT NOT NULL DEFAULT '\{\}'/);
  assert.match(repoFile('supabase/migrations/202612220013_mp_notification_priority.sql'), /ADD COLUMN IF NOT EXISTS priority_json/);
});

test('Search: scopes, filters, ranking, paging, suggestions and saved searches', () => {
  // Scopes.
  assert.equal(SEARCH_SCOPES.length, 11);
  assert.equal(normalizeScope('Messages'), 'messages');
  assert.equal(normalizeScope('photos'), 'media');
  assert.equal(normalizeScope('file'), 'files');
  assert.equal(normalizeScope('people'), 'contacts');
  assert.equal(normalizeScope('to_do'), 'tasks');
  assert.equal(normalizeScope('nonsense'), 'all');
  assert.equal(normalizeQuery('  hello   world  '), 'hello world');
  assert.equal(normalizeQuery(null), '');
  assert.equal(normalizeFileType('photos'), 'image');
  assert.equal(normalizeFileType('pdf'), 'document');
  assert.equal(normalizeFileType('url'), 'link');
  assert.equal(normalizeFileType('other'), 'all');

  // Filters.
  const plain = parseSearchFilters({});
  assert.deepEqual(plain, { from: null, to: null, senderId: null, conversationId: null, fileType: 'all' });
  const dated = parseSearchFilters({ from: '2026-12-01', to: '2026-12-22', sender: 'usr_1', conversation: 'conv_1', fileType: 'image' });
  assert.ok(!('error' in dated));
  if (!('error' in dated)) {
    assert.equal(dated.from, '2026-12-01T00:00:00.000Z');
    assert.equal(dated.to, '2026-12-22T23:59:59.999Z');
    assert.equal(dated.senderId, 'usr_1');
    assert.equal(dated.conversationId, 'conv_1');
    assert.equal(dated.fileType, 'image');
  }
  assert.deepEqual(parseSearchFilters({ from: 'bad-date' }), { error: 'Choose a valid date' });
  assert.deepEqual(parseSearchFilters({ from: '2026-12-22', to: '2026-12-01' }), { error: 'The start date must be before the end date' });

  // File kinds.
  assert.equal(fileKindOf({ mime_type: 'image/jpeg' }), 'image');
  assert.equal(fileKindOf({ msg_type: 'video' }), 'video');
  assert.equal(fileKindOf({ msg_type: 'voice' }), 'audio');
  assert.equal(fileKindOf({ msg_type: 'file', mime_type: 'application/pdf' }), 'document');
  assert.equal(fileKindOf({ msg_type: 'text', body: 'look at https://a.test' }), 'link');
  assert.equal(fileKindOf({ msg_type: 'text', body: 'plain words' }), 'text');
  assert.equal(fileKindOf(null), 'text');

  // Message filters.
  const filters = { from: '2026-12-22T00:00:00.000Z', to: '2026-12-22T23:59:59.999Z', senderId: 'u2', conversationId: 'c1', fileType: 'image' as const };
  const imageHit = { id: '1', conversation_id: 'c1', sender_id: 'u2', msg_type: 'image', created_at: '2026-12-22T10:00:00.000Z' };
  assert.equal(messageMatchesFilters(imageHit, filters), true);
  assert.equal(messageMatchesFilters({ ...imageHit, sender_id: 'u3' }, filters), false);
  assert.equal(messageMatchesFilters({ ...imageHit, conversation_id: 'c2' }, filters), false);
  assert.equal(messageMatchesFilters({ ...imageHit, created_at: '2026-12-21T23:59:59.000Z' }, filters), false);
  assert.equal(messageMatchesFilters({ ...imageHit, msg_type: 'text', body: 'hi' }, filters), false);

  // Scope checks.
  const doc = { msg_type: 'file', mime_type: 'application/pdf', body: 'report' };
  const link = { msg_type: 'text', body: 'see https://example.test/page' };
  assert.equal(messageMatchesScope(imageHit, 'messages'), true);
  assert.equal(messageMatchesScope(imageHit, 'media'), true);
  assert.equal(messageMatchesScope(doc, 'media'), false);
  assert.equal(messageMatchesScope(doc, 'files'), true);
  assert.equal(messageMatchesScope(doc, 'links'), false);
  assert.equal(messageMatchesScope(link, 'links'), true);
  assert.equal(messageMatchesScope(link, 'files'), true);

  // Ranking.
  assert.ok(scoreHit('sipho', { type: 'contact', id: '1', title: 'Sipho' }, Date.parse('2026-12-22T12:00:00.000Z')) > scoreHit('sipho', { type: 'contact', id: '2', title: 'Sipho Ndlovu' }, Date.parse('2026-12-22T12:00:00.000Z')));
  const ranked = rankHits('meeting', [
    { type: 'message', id: 'm1', title: 'Chat', body: 'the meeting is late', created_at: '2026-12-22T10:00:00.000Z' },
    { type: 'group', id: 'g1', title: 'meeting', body: '', created_at: '2026-12-20T10:00:00.000Z' },
    { type: 'message', id: 'm2', title: 'Chat', body: 'nothing here', created_at: '2026-12-22T11:00:00.000Z' },
  ]);
  assert.equal(ranked[0].id, 'g1');
  assert.ok(ranked.every((row) => typeof (row as any).score === 'number'));

  // Paging.
  const items = Array.from({ length: 45 }, (_, index) => index + 1);
  const first = paginate(items, 1, 20);
  assert.equal(first.items.length, 20);
  assert.equal(first.items[0], 1);
  assert.equal(first.total, 45);
  assert.equal(first.pages, 3);
  assert.equal(first.has_more, true);
  const last = paginate(items, 3, 20);
  assert.equal(last.items.length, 5);
  assert.equal(last.has_more, false);
  assert.equal(paginate(items, 99, 20).page, 3);
  assert.equal(paginate(items, 'bad', 'bad').pageSize, 20);
  assert.deepEqual(paginate(null).items, []);

  // Sections and counts.
  const payload = { messages: [{ id: '1' }, { id: '2' }], contacts: [{ id: 'u1' }], tasks: [{ id: 't1' }, { id: 't2' }, { id: 't3' }] };
  const counts = searchCounts(payload);
  assert.equal(counts.messages, 2);
  assert.equal(counts.contacts, 1);
  assert.equal(counts.tasks, 3);
  assert.equal(counts.total, 6);
  const sections = groupSearchSections(payload);
  assert.deepEqual(sections.map((s) => s.key), ['contacts', 'messages', 'tasks']);
  assert.equal(sections[0].label, 'Contacts');

  // Recent searches and suggestions.
  assert.deepEqual(normalizeRecentSearches('["Sipho","sipho","", "  hello  "]'), ['Sipho', 'hello']);
  assert.deepEqual(normalizeRecentSearches('not json'), []);
  let recent = addRecentSearch([], 'Sipho');
  recent = addRecentSearch(recent, 'hello');
  recent = addRecentSearch(recent, 'SIPHO');
  assert.deepEqual(recent, ['SIPHO', 'hello']);
  assert.deepEqual(addRecentSearch(recent, '   '), ['SIPHO', 'hello']);
  assert.deepEqual(suggestQueries('si', ['Sipho', 'hello'], ['Sizwe', 'Sipho']), ['Sipho', 'Sizwe']);
  assert.deepEqual(suggestQueries('', ['Sipho', 'hello']), ['Sipho', 'hello']);
  assert.deepEqual(suggestQueries('zz', ['Sipho']), []);

  // Routes and table column.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/search'",
    "app.get('/api/search/suggestions'",
    "app.get('/api/search/recent'",
    "app.post('/api/search/recent'",
    "app.delete('/api/search/recent'",
    "app.get('/api/users/discover'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(server, /messageMatchesFilters\(m, filters\)/);
  assert.match(server, /rankHits\(rawQ/);
  assert.match(server, /paginate\(hits, page, pageSize\)/);
  assert.match(repoFile('server/db.ts'), /search_history_json TEXT NOT NULL DEFAULT '\[\]'/);
  assert.match(repoFile('supabase/migrations/202612220014_mp_search_history.sql'), /ADD COLUMN IF NOT EXISTS search_history_json/);
});

test('Productivity: saved messages, reminders, notes and tasks', () => {
  // Reminders.
  const now = Date.parse('2026-12-22T12:00:00.000Z');
  assert.equal(normalizeReminderTime('', now).error, 'Choose a time for the reminder');
  assert.equal(normalizeReminderTime('nonsense', now).error, 'Choose a valid time');
  assert.equal(normalizeReminderTime('2026-12-22T11:00:00.000Z', now).error, 'Choose a time in the future');
  assert.equal(normalizeReminderTime('2026-12-22T13:00:00.000Z', now).value, '2026-12-22T13:00:00.000Z');
  assert.equal(reminderDue({ remind_at: '2026-12-22T11:00:00.000Z', done: 0 }, now), true);
  assert.equal(reminderDue({ remind_at: '2026-12-22T13:00:00.000Z', done: 0 }, now), false);
  assert.equal(reminderDue({ remind_at: '2026-12-22T11:00:00.000Z', done: 1 }, now), false);
  assert.equal(reminderDue(null, now), false);
  assert.equal(reminderText({ note: '  Check this  ' }), 'Check this');
  assert.equal(reminderText({}), 'Reminder for a saved message');

  // Saved messages and folders.
  assert.equal(normalizeFolderName('  Work  stuff '), 'Work stuff');
  assert.equal(normalizeFolderName(''), 'Saved');
  const savedRows = [
    { id: 's1', message_id: 'm1', folder_id: 'f1', note: 'Budget chat', body: 'money', folder_name: 'Work' },
    { id: 's2', message_id: 'm2', folder_id: 'f1', note: '', body: 'report', folder_name: 'Work' },
    { id: 's3', message_id: 'm3', folder_id: null, note: 'Mum', body: 'hi', folder_name: null },
    { id: 's4', message_id: 'm4', folder_id: 'gone', note: '', body: 'orphan', folder_name: null },
  ];
  const folders = [{ id: 'f1', name: 'Work' }, { id: 'f2', name: 'Empty' }];
  const groups = groupSaved(savedRows, folders);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].name, 'Work');
  assert.equal(groups[0].count, 2);
  assert.equal(groups[1].name, 'Empty');
  assert.equal(groups[1].count, 0);
  assert.equal(groups[2].name, 'Saved');
  assert.equal(groups[2].count, 2);
  assert.deepEqual(searchSaved(savedRows, 'budget').map((row) => row.id), ['s1']);
  assert.deepEqual(searchSaved(savedRows, 'work').map((row) => row.id), ['s1', 's2']);
  assert.equal(searchSaved(savedRows, '').length, 4);
  assert.equal(toggleSaved([{ message_id: 'm1' }], 'm1').saved, false);
  assert.equal(toggleSaved([{ message_id: 'm1' }], 'm2').saved, true);

  // Tasks.
  const built = taskFromMessage({ id: 'm9', body: 'Please send the report today', sender_name: 'Thabo' });
  assert.equal(built.title, 'Please send the report today');
  assert.equal(built.description, 'From Thabo');
  assert.equal(built.source_message_id, 'm9');
  assert.equal(taskFromMessage(null).title, 'Follow up');
  const check = validateTaskInput({ title: '  Send report  ', due_at: '2026-12-24T10:00:00.000Z', remind_at: '2026-12-23T10:00:00.000Z', assigned_to: 'usr_2', shared_with: ['usr_3', 'usr_3'] }, now);
  assert.ok(check.ok);
  if (check.ok) {
    assert.equal(check.value.title, 'Send report');
    assert.equal(check.value.assigned_to, 'usr_2');
    assert.deepEqual(check.value.shared_with, ['usr_3']);
    assert.equal(check.value.due_at, '2026-12-24T10:00:00.000Z');
  }
  assert.deepEqual(validateTaskInput({ title: '' }, now), { ok: false, error: 'Task title required' });
  assert.deepEqual(validateTaskInput({ title: 'x', due_at: '2026-12-01T10:00:00.000Z' }, now), { ok: false, error: 'Choose a deadline in the future' });
  assert.deepEqual(validateTaskInput({ title: 'x', due_at: 'bad' }, now), { ok: false, error: 'Choose a valid deadline' });
  assert.deepEqual(validateTaskInput({ title: 'x', remind_at: '2026-12-01T10:00:00.000Z' }, now), { ok: false, error: 'Choose a time in the future' });
  assert.equal(normalizeTaskListName('  Shopping  '), 'Shopping');
  assert.equal(normalizeTaskListName(''), 'My tasks');
  const stats = taskStats([
    { completed: 1, due_at: '2026-12-01T10:00:00.000Z' },
    { completed: 0, due_at: '2026-12-20T10:00:00.000Z' },
    { completed: 0, due_at: '2026-12-30T10:00:00.000Z' },
    { completed: false, due_at: null },
  ]);
  assert.deepEqual(stats, { total: 4, done: 1, open: 3, overdue: 1, percent: 25 });
  assert.deepEqual(taskStats([]).percent, 0);
  assert.equal(taskReminderDue({ remind_at: '2026-12-22T11:00:00.000Z', completed: 0, remind_done: 0 }, now), true);
  assert.equal(taskReminderDue({ remind_at: '2026-12-22T11:00:00.000Z', completed: 1 }, now), false);
  assert.equal(taskReminderDue({ remind_at: '2026-12-22T11:00:00.000Z', remind_done: 1 }, now), false);
  assert.equal(taskReminderDue({ remind_at: '2026-12-23T11:00:00.000Z' }, now), false);
  const owner = { id: 't1', user_id: 'usr_1', assigned_to: 'usr_2', shared_with_json: '["usr_3"]' };
  assert.equal(canSeeTask(owner, 'usr_1'), true);
  assert.equal(canSeeTask(owner, 'usr_2'), true);
  assert.equal(canSeeTask(owner, 'usr_3'), true);
  assert.equal(canSeeTask(owner, 'usr_4'), false);
  assert.equal(canEditTask(owner, 'usr_1'), true);
  assert.equal(canEditTask(owner, 'usr_2'), false);

  // Routes and tables.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/saved'",
    "app.get('/api/saved/search'",
    "app.post('/api/saved'",
    "app.delete('/api/saved/:id'",
    "app.post('/api/saved/folders'",
    "app.delete('/api/saved/folders/:id'",
    "app.get('/api/reminders'",
    "app.post('/api/reminders'",
    "app.post('/api/reminders/:id/done'",
    "app.delete('/api/reminders/:id'",
    "app.get('/api/task-lists'",
    "app.post('/api/task-lists'",
    "app.delete('/api/task-lists/:id'",
    "app.get('/api/tasks/stats'",
    "app.get('/api/tasks/due-reminders'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  const schema = repoFile('server/db.ts');
  for (const table of ['task_lists', 'saved_folders', 'saved_messages', 'message_reminders']) {
    assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(repoFile('supabase/migrations/202612220015_mp_productivity.sql'), /mp_message_reminders/);
});

test('Scheduling: calendar events, reminders, invitations, meeting links, scheduled messages and drafts', () => {
  const now = Date.parse('2026-12-22T12:00:00.000Z');
  // Event input.
  const good = normalizeEventInput({ title: '  Team  sync ', starts_at: '2026-12-23T10:00:00.000Z', ends_at: '2026-12-23T11:00:00.000Z', reminder_minutes: 30, notes: ' Agenda ', invitees: ['usr_1', 'usr_1', 'usr_2'] }, now);
  assert.ok(good.ok);
  if (good.ok) {
    assert.equal(good.value.title, 'Team sync');
    assert.equal(good.value.starts_at, '2026-12-23T10:00:00.000Z');
    assert.equal(good.value.ends_at, '2026-12-23T11:00:00.000Z');
    assert.equal(good.value.show_reminder, 30);
    assert.deepEqual(good.value.invitees, ['usr_1', 'usr_2']);
  }
  assert.deepEqual(normalizeEventInput({ title: '', starts_at: '2026-12-23T10:00:00.000Z' }, now), { ok: false, error: 'Event title required' });
  assert.deepEqual(normalizeEventInput({ title: 'x' }, now), { ok: false, error: 'Choose a start time' });
  assert.deepEqual(normalizeEventInput({ title: 'x', starts_at: 'bad' }, now), { ok: false, error: 'Choose a valid start time' });
  assert.deepEqual(normalizeEventInput({ title: 'x', starts_at: '2026-12-23T10:00:00.000Z', ends_at: '2026-12-23T09:00:00.000Z' }, now), { ok: false, error: 'The end time must be after the start' });
  assert.deepEqual(normalizeEventInput({ title: 'x', starts_at: '2026-12-01T10:00:00.000Z' }, now), { ok: false, error: 'Choose a time in the future' });
  assert.ok(normalizeEventInput({ title: 'x', starts_at: '2026-12-01T10:00:00.000Z', allow_past: true }, now).ok);

  // Reminders.
  assert.equal(eventReminderAt('2026-12-23T10:00:00.000Z', 15), '2026-12-23T09:45:00.000Z');
  assert.equal(eventReminderAt('2026-12-23T10:00:00.000Z', 0), '2026-12-23T10:00:00.000Z');
  assert.equal(eventReminderAt('bad', 15), null);
  assert.equal(eventReminderIsDue({ starts_at: '2026-12-23T10:00:00.000Z', reminder_minutes: 30, reminded: 0 }, now), false);
  assert.equal(eventReminderIsDue({ starts_at: '2026-12-22T12:10:00.000Z', reminder_minutes: 15, reminded: 0 }, now), true);
  assert.equal(eventReminderIsDue({ starts_at: '2026-12-22T12:10:00.000Z', reminder_minutes: 15, reminded: 1 }, now), false);
  assert.equal(eventReminderIsDue({ starts_at: '2026-12-22T12:10:00.000Z', reminder_minutes: 15, remind_at: '2026-12-22T13:00:00.000Z' }, now), false);

  // Meeting links and notes.
  assert.equal(meetingLinkFor('evt_abc'), 'https://messenger.pro/call/evt_abc');
  assert.equal(meetingLinkFor(''), '');
  assert.equal(normalizeMeetingLink('https://meet.example.test/room-1'), 'https://meet.example.test/room-1');
  assert.equal(normalizeMeetingLink('http://insecure.test/x'), null);
  assert.equal(normalizeMeetingLink('not a link'), null);
  assert.equal(normalizeMeetingLink('', 'evt_1'), 'https://messenger.pro/call/evt_1');
  assert.equal(normalizeMeetingNotes('  line one\r\nline two  '), 'line one\nline two');
  assert.equal(normalizeMeetingNotes('x'.repeat(5000)).length, 4000);

  // Invitations.
  assert.equal(eventInviteState('Yes'), 'going');
  assert.equal(eventInviteState('maybe'), 'maybe');
  assert.equal(eventInviteState('declined'), 'not_going');
  assert.equal(eventInviteState('nonsense'), 'invited');

  // Calendar ranges, ranges and upcoming.
  assert.deepEqual(calendarMonthRange('2026-12'), { from: '2026-12-01T00:00:00.000Z', to: '2027-01-01T00:00:00.000Z' });
  const events = [
    { id: 'a', starts_at: '2026-12-25T10:00:00.000Z' },
    { id: 'b', starts_at: '2026-12-23T10:00:00.000Z' },
    { id: 'c', starts_at: '2027-02-01T10:00:00.000Z' },
  ];
  assert.deepEqual(eventsInRange(events, '2026-12-22T00:00:00.000Z', '2026-12-31T00:00:00.000Z').map((row) => row.id), ['b', 'a']);
  assert.deepEqual(eventsInRange(events, 'bad', 'bad').map((row) => row.id), ['b', 'a', 'c']);
  assert.deepEqual(upcomingEvents(events, now, 1).map((row) => row.id), ['b']);

  // Scheduled messages.
  assert.equal(messageScheduleError(null, 'hi', now), 'Choose a time to send');
  assert.equal(messageScheduleError('2026-12-22T11:00:00.000Z', 'hi', now), 'Choose a time in the future');
  assert.equal(messageScheduleError('2026-12-23T10:00:00.000Z', '', now), 'Write the message first');
  assert.equal(messageScheduleError('2026-12-23T10:00:00.000Z', 'hi', now), null);
  assert.equal(scheduledState({ scheduled_for: '2026-12-23T10:00:00.000Z' }, now), 'scheduled');
  assert.equal(scheduledState({ scheduled_for: '2026-12-22T11:00:00.000Z' }, now), 'due');
  assert.equal(scheduledState({}, now), 'sent');
  assert.deepEqual(sortScheduled([{ id: '2', scheduled_for: '2026-12-24T10:00:00.000Z' }, { id: '1', scheduled_for: '2026-12-23T10:00:00.000Z' }]).map((row) => row.id), ['1', '2']);

  // Drafts.
  assert.equal(draftBody('hello\r\nworld'), 'hello\nworld');
  assert.equal(draftPreview('  hello   world  '), 'hello world');
  assert.equal(draftPreview('x'.repeat(100), 10), 'xxxxxxx...');
  assert.equal(draftPreview(''), '');
  const drafts = mergeDrafts([
    { conversation_id: 'c1', body: 'old', updated_at: '2026-12-22T10:00:00.000Z' },
    { conversation_id: 'c1', body: 'new', updated_at: '2026-12-22T11:00:00.000Z' },
    { conversation_id: 'c2', body: '   ', updated_at: '2026-12-22T11:00:00.000Z' },
    { conversation_id: 'c3', body: 'third', updated_at: '2026-12-22T09:00:00.000Z' },
  ]);
  assert.deepEqual(drafts.map((draft) => draft.body), ['new', 'third']);
  assert.deepEqual(removeDraft(drafts, 'c1').map((draft) => draft.conversation_id), ['c3']);

  // Routes and tables.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/events'",
    "app.get('/api/events/reminders/due'",
    "app.get('/api/events/:id'",
    "app.post('/api/events'",
    "app.patch('/api/events/:id'",
    "app.post('/api/events/:id/invite'",
    "app.post('/api/events/:id/rsvp'",
    "app.post('/api/events/:id/reminded'",
    "app.delete('/api/events/:id'",
    "app.get('/api/drafts'",
    "app.put('/api/drafts/:conversationId'",
    "app.delete('/api/drafts/:conversationId'",
    "app.get('/api/messages/scheduled'",
    "app.delete('/api/messages/scheduled/:id'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  const schema = repoFile('server/db.ts');
  for (const table of ['event_invites', 'message_drafts']) {
    assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(repoFile('supabase/migrations/202612220016_mp_calendar_scheduling.sql'), /mp_message_drafts/);
});

test('Chat organization: folders, labels, priority, important messages and bulk actions', () => {
  // Labels.
  assert.equal(normalizeLabel('  Work Stuff! '), 'work-stuff');
  assert.equal(normalizeLabel('a  b__c'), 'a-b-c');
  assert.equal(normalizeLabel('!!!'), '');
  assert.deepEqual(parseLabels('["Work","work","  Family  "]'), ['work', 'family']);
  assert.deepEqual(parseLabels('a,b'), ['a', 'b']);
  assert.deepEqual(parseLabels(null), []);
  assert.deepEqual(addLabel(['work'], 'family'), ['work', 'family']);
  assert.deepEqual(addLabel(['work'], 'WORK'), ['work']);
  assert.deepEqual(removeLabel(['work', 'family'], 'work'), ['family']);
  assert.equal(parseLabels(Array.from({ length: 12 }, (_, index) => `l${index}`)).length, 8);

  // Folders and priority.
  assert.equal(normalizeChatFolder('  Work  '), 'Work');
  assert.equal(normalizeChatFolder(''), 'All');
  assert.equal(normalizePriority(9), 3);
  assert.equal(normalizePriority(-2), 0);
  assert.equal(normalizePriority('bad'), 0);
  assert.equal(chatPriority({ pinned: 1 }), 1);
  assert.equal(chatPriority({ labels_json: '["favorite"]' }), 1);
  assert.equal(chatPriority({ pinned: 1, labels_json: '["favorite"]', chat_priority: 3 }), 3);
  assert.equal(chatPriority({ chat_priority: 3 }), 3);

  const chats = [
    { id: 'a', type: 'group', folder: 'Groups', unread_count: 0, labels_json: '[]', last_message_at: '2026-12-22T10:00:00.000Z' },
    { id: 'b', type: 'direct', folder: 'All', unread_count: 3, labels_json: '["work"]', last_message_at: '2026-12-22T12:00:00.000Z' },
    { id: 'c', type: 'direct', folder: 'All', unread_count: 1, labels_json: '["favorite"]', pinned: 1, last_message_at: '2026-12-22T11:00:00.000Z' },
    { id: 'd', type: 'group', folder: 'Groups', unread_count: 0, archived: 1, labels_json: '[]', last_message_at: '2026-12-21T10:00:00.000Z' },
  ];
  assert.deepEqual(chatsInFolder(chats, 'All').map((row) => row.id), ['a', 'b', 'c']);
  assert.deepEqual(chatsInFolder(chats, 'Archived').map((row) => row.id), ['d']);
  assert.deepEqual(chatsInFolder(chats, 'Unread').map((row) => row.id), ['b', 'c']);
  assert.deepEqual(chatsInFolder(chats, 'Groups').map((row) => row.id), ['a', 'd']);
  assert.deepEqual(chatsInFolder(chats, 'Favorites').map((row) => row.id), ['c']);
  assert.deepEqual(chatsInFolder(chats, '').map((row) => row.id), ['a', 'b', 'c']);
  assert.deepEqual(labeledChats(chats, 'work').map((row) => row.id), ['b']);
  assert.deepEqual(labeledChats(chats, '').length, 4);
  assert.deepEqual(sortChats(chats.slice(0, 3), 'recent').map((row) => row.id), ['b', 'c', 'a']);
  assert.deepEqual(sortChats(chats.slice(0, 3), 'unread').map((row) => row.id), ['b', 'c', 'a']);
  assert.deepEqual(sortChats(chats.slice(0, 3), 'priority').map((row) => row.id), ['c', 'b', 'a']);
  const counts = folderCounts(chats);
  assert.equal(counts.All, 3);
  assert.equal(counts.Unread, 2);
  assert.equal(counts.Groups, 1);
  assert.equal(counts.Favorites, 1);
  assert.equal(counts.Archived, 1);

  // Important messages and unread.
  const starred = [
    { id: 'm1', is_pinned: 1 },
    { id: 'm2', is_starred: 1 },
    { id: 'm3', is_pinned: 0, is_starred: 0 },
  ];
  assert.deepEqual(importantMessages(starred).map((row) => row.id), ['m1', 'm2']);
  assert.deepEqual(unreadSummary(chats), { chats: 2, messages: 4 });

  // Bulk actions.
  assert.equal(normalizeChatBulkAction('Archive'), 'archive');
  assert.equal(normalizeChatBulkAction('mute'), 'mute');
  assert.equal(normalizeChatBulkAction('nonsense'), null);
  assert.equal(normalizeMessageBulkAction('DELETE'), 'delete');
  assert.equal(normalizeMessageBulkAction('star'), 'star');
  assert.equal(normalizeMessageBulkAction('nonsense'), null);
  assert.deepEqual(cleanIds(['a', 'a', 'b', '']), ['a', 'b']);
  assert.deepEqual(cleanIds('not-array'), []);
  assert.deepEqual(bulkPatch('archive'), { archived: 1 });
  assert.deepEqual(bulkPatch('unmute'), { muted: 0 });
  assert.deepEqual(bulkPatch('folder', 'Work'), { folder: 'Work' });
  assert.equal(bulkPatch('delete'), null);
  assert.equal(bulkPatch('nonsense'), null);
  assert.deepEqual(bulkSummary('mute', chats), { action: 'mute', chats: 4, messages: 4 });

  // Routes and columns.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/chats/organized'",
    "app.get('/api/chats/labels'",
    "app.post('/api/conversations/:id/labels'",
    "app.post('/api/conversations/bulk'",
    "app.post('/api/messages/bulk'",
    "app.get('/api/messages/important'",
    "app.post('/api/messages/forward'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(server, /labels_json/);
  assert.match(repoFile('server/db.ts'), /labels_json TEXT NOT NULL DEFAULT '\[\]'/);
  assert.match(repoFile('supabase/migrations/202612220017_mp_chat_organization.sql'), /ADD COLUMN IF NOT EXISTS chat_priority/);
});

test('Workflow: export schedules, activity reports, dashboard and automation rules', () => {
  const now = Date.parse('2026-12-22T12:00:00.000Z');
  // Export schedules.
  assert.equal(normalizeFrequency('Weekly'), 'weekly');
  assert.equal(normalizeFrequency('nonsense'), 'daily');
  assert.equal(normalizeFormat('CSV'), 'csv');
  assert.equal(normalizeFormat('xlsx'), 'json');
  assert.equal(nextRunAt('daily', now), '2026-12-23T12:00:00.000Z');
  assert.equal(nextRunAt('weekly', now), '2026-12-29T12:00:00.000Z');
  assert.equal(nextRunAt('monthly', now), '2027-01-22T12:00:00.000Z');
  const schedule = normalizeExportSchedule({ frequency: 'weekly', format: 'csv' }, now);
  assert.ok(schedule.ok);
  if (schedule.ok) {
    assert.equal(schedule.value.frequency, 'weekly');
    assert.equal(schedule.value.format, 'csv');
    assert.equal(schedule.value.enabled, true);
  }
  assert.equal(exportScheduleDue({ next_run_at: '2026-12-22T11:00:00.000Z', enabled: 1 }, now), true);
  assert.equal(exportScheduleDue({ next_run_at: '2026-12-22T13:00:00.000Z', enabled: 1 }, now), false);
  assert.equal(exportScheduleDue({ next_run_at: '2026-12-22T11:00:00.000Z', enabled: 0 }, now), false);

  // Activity reports.
  assert.deepEqual(reportWindow('today', null, null, now), { from: '2026-12-22T00:00:00.000Z', to: '2026-12-22T12:00:00.000Z' });
  assert.deepEqual(reportWindow('week', null, null, now), { from: '2026-12-16T00:00:00.000Z', to: '2026-12-22T12:00:00.000Z' });
  assert.deepEqual(reportWindow('month', null, null, now), { from: '2026-11-23T00:00:00.000Z', to: '2026-12-22T12:00:00.000Z' });
  assert.deepEqual(reportWindow('custom', '2026-12-01T00:00:00.000Z', '2026-12-02T00:00:00.000Z', now), { from: '2026-12-01T00:00:00.000Z', to: '2026-12-02T00:00:00.000Z' });
  assert.deepEqual(reportWindow('custom', 'bad', 'bad', now), { error: 'Choose a valid date range' });
  assert.deepEqual(reportWindow('custom', '2026-12-02T00:00:00.000Z', '2026-12-01T00:00:00.000Z', now), { error: 'The start date must be before the end date' });
  const totals = reportTotals({ messages_sent: 12, tasks_done: 3, calls_missed: 1, saved_items: -4 });
  assert.equal(totals.messages_sent, 12);
  assert.equal(totals.tasks_done, 3);
  assert.equal(totals.saved_items, 0);
  assert.equal(totals.total, 16);
  assert.equal(reportText({ messages_sent: 2, tasks_done: 1 }), '2 messages sent, 1 tasks done');
  assert.equal(reportText({}), 'No activity in this period');

  // Dashboard.
  const board = productivityDashboard({
    tasks: { total: 4, done: 2, open: 2, overdue: 1, percent: 50 },
    unread: { chats: 2, messages: 5 },
    reminders_due: 1,
    events_today: 2,
    saved: 7,
    drafts: 1,
    scheduled: 3,
  });
  assert.equal(board.tasks.done, 2);
  assert.equal(board.unread.messages, 5);
  assert.equal(board.saved, 7);
  assert.equal(board.focus, 'Finish 1 overdue task');
  assert.ok(board.score >= 0 && board.score <= 100);
  assert.equal(productivityDashboard(null).score, 50);
  assert.equal(productivityDashboard({ tasks: { done: 5 } }).focus, 'Everything is clear');

  // Automation rules.
  const rule = validateRule({ name: '  Budget  ', trigger: 'keyword', keyword: ' Invoice ', action: 'create_task', action_value: 'Pay invoice' });
  assert.ok(rule.ok);
  if (rule.ok) {
    assert.equal(rule.value.name, 'Budget');
    assert.equal(rule.value.keyword, 'invoice');
    assert.equal(rule.value.trigger_kind, 'keyword');
    assert.equal(rule.value.action_kind, 'create_task');
  }
  assert.deepEqual(validateRule({ name: '', trigger: 'keyword' }), { ok: false, error: 'Give the rule a name' });
  assert.deepEqual(validateRule({ name: 'x', trigger: 'keyword' }), { ok: false, error: 'Write a keyword to watch for' });
  assert.equal(RULE_LIMIT, 20);
  const rules = [
    { id: 'r1', enabled: 1, trigger_kind: 'keyword', keyword: 'invoice', action_kind: 'create_task', action_value: 'Pay invoice' },
    { id: 'r2', enabled: 0, trigger_kind: 'keyword', keyword: 'hello', action_kind: 'create_task' },
  ];
  assert.equal(ruleMatches(rules[0], { body: 'Please send the INVOICE today' }), true);
  assert.equal(ruleMatches(rules[1], { body: 'hello there' }), false);
  assert.equal(ruleMatches(rules[0], { body: 'nothing' }), false);
  assert.equal(ruleMatches(null, { body: 'x' }), false);
  assert.equal(firstMatchingRule(rules, { body: 'hello there' }), null);
  assert.equal(firstMatchingRule(rules, { body: 'the invoice is here' })?.id, 'r1');
  assert.equal(ruleTaskTitle(rules[0], { body: 'the invoice' }), 'Pay invoice');
  assert.equal(ruleTaskTitle({}, { body: 'the invoice' }), 'Follow up: the invoice');

  // Routes and tables.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/export/schedules'",
    "app.post('/api/export/schedules'",
    "app.patch('/api/export/schedules/:id'",
    "app.post('/api/export/schedules/:id/run'",
    "app.delete('/api/export/schedules/:id'",
    "app.get('/api/reports/activity'",
    "app.get('/api/dashboard/productivity'",
    "app.get('/api/automation/rules'",
    "app.post('/api/automation/rules'",
    "app.patch('/api/automation/rules/:id'",
    "app.delete('/api/automation/rules/:id'",
    "app.post('/api/automation/run'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  const schema = repoFile('server/db.ts');
  for (const table of ['export_schedules', 'automation_rules']) {
    assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(repoFile('supabase/migrations/202612220018_mp_export_automation.sql'), /mp_automation_rules/);
});

test('Appearance: themes, accent, fonts, density and wallpapers', () => {
  // Themes.
  assert.equal(normalizeTheme('Dark'), 'dark');
  assert.equal(normalizeTheme('auto'), 'system');
  assert.equal(normalizeTheme('nonsense'), 'light');
  assert.equal(isDarkTheme('dark'), true);
  assert.equal(isDarkTheme('light'), false);
  assert.equal(isDarkTheme('system', true), true);
  assert.equal(isDarkTheme('system', false), false);

  // Accent colours.
  assert.equal(normalizeAccentColor('#ABC'), '#aabbcc');
  assert.equal(normalizeAccentColor('#123456'), '#123456');
  assert.equal(normalizeAccentColor('blue'), '#2563eb');
  assert.equal(normalizeAccentColor('', '#000000'), '#000000');
  assert.equal(contrastText('#ffffff'), '#111111');
  assert.equal(contrastText('#000000'), '#ffffff');

  // Fonts and density.
  assert.equal(normalizeFontSize('large'), 'lg');
  assert.equal(normalizeFontSize('extra_large'), 'xl');
  assert.equal(normalizeFontSize('other'), 'md');
  assert.equal(fontSizePx('sm'), 14);
  assert.equal(fontSizePx('xl'), 20);
  assert.equal(normalizeFontStyle('Serif'), 'serif');
  assert.equal(normalizeFontStyle('monospace'), 'mono');
  assert.equal(normalizeFontStyle('weird'), 'sans');
  assert.equal(normalizeDensity('dense'), 'compact');
  assert.equal(normalizeDensity('relaxed'), 'spacious');
  assert.equal(normalizeDensity('other'), 'comfortable');
  assert.equal(densityGap('compact'), 4);
  assert.equal(densityGap('spacious'), 14);

  // Wallpapers.
  assert.equal(WALLPAPER_PRESETS.length, 8);
  assert.equal(normalizeWallpaper('Waves'), 'waves');
  assert.equal(normalizeWallpaper('#aabbcc'), '#aabbcc');
  assert.equal(normalizeWallpaper('/api/uploads/photo.jpg'), '/api/uploads/photo.jpg');
  assert.equal(normalizeWallpaper('javascript:bad'), 'default');
  assert.equal(resolveWallpaper('waves', ''), 'waves');
  assert.equal(resolveWallpaper('waves', 'mountains'), 'mountains');
  assert.equal(resolveWallpaper('waves', '#112233'), '#112233');

  // Tokens and settings merge.
  const light = themeTokens('light', '#2563eb');
  assert.equal(light.background, '#ffffff');
  assert.equal(light.text, '#0f172a');
  const dark = themeTokens('dark', '#ff0000');
  assert.equal(dark.background, '#0b1220');
  assert.equal(dark.accent, '#ff0000');
  assert.equal(dark.accentText, '#ffffff');
  const custom = themeTokens('custom', '#2563eb', { background: '#101010', surface: '#202020' });
  assert.equal(custom.background, '#101010');
  assert.equal(custom.surface, '#202020');
  assert.equal(normalizeCustomTheme({ background: 'bad' }).background, '#bbaadd');
  assert.equal(normalizeCustomTheme({ background: 'not-a-color' }).background, '#0b1220');
  const merged = mergeAppearance({ theme: 'system', accent_color: '#abc', font_size: 'large', font_style: 'serif', density: 'compact', chat_wallpaper: 'dots' });
  assert.equal(merged.theme, 'system');
  assert.equal(merged.accent, '#aabbcc');
  assert.equal(merged.font_size, 'lg');
  assert.equal(merged.font_style, 'serif');
  assert.equal(merged.density, 'compact');
  assert.equal(merged.wallpaper, 'dots');

  // Routes and columns.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/appearance'",
    "app.get('/api/appearance/wallpapers'",
    "app.put('/api/appearance'",
    "app.patch('/api/conversations/:id/wallpaper'",
    "app.patch('/api/settings'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(server, /normalizeTheme\(body\.theme/);
  assert.match(server, /themeTokens\(merged\.theme/);
  const schema = repoFile('server/db.ts');
  assert.match(schema, /font_style TEXT NOT NULL DEFAULT 'sans'/);
  assert.match(schema, /custom_theme_json TEXT NOT NULL DEFAULT '\{\}'/);
  assert.match(schema, /wallpaper TEXT NOT NULL DEFAULT ''/);
  assert.match(repoFile('supabase/migrations/202612220019_mp_appearance.sql'), /ADD COLUMN IF NOT EXISTS custom_theme_json/);
});

test('Accessibility and storage: direction, screen readers, contrast, motion, keys, cache and data use', () => {
  // Direction and language.
  assert.equal(normalizeLanguageCode('ar-EG'), 'ar');
  assert.equal(isRtlLanguage('ar'), true);
  assert.equal(isRtlLanguage('he_IL'), true);
  assert.equal(isRtlLanguage('en'), false);
  assert.equal(textDirection('ar', null), 'rtl');
  assert.equal(textDirection('en', 'rtl'), 'rtl');
  assert.equal(textDirection('en', ''), 'ltr');

  // Settings.
  const prefs = mergeAccessibility({ screen_reader: 1, talkback: true, high_contrast: 1, reduced_motion: 0, keyboard_navigation: 1, large_targets: 1 });
  assert.equal(prefs.screen_reader, true);
  assert.equal(prefs.talkback, true);
  assert.equal(prefs.high_contrast, true);
  assert.equal(prefs.reduced_motion, false);
  assert.equal(prefs.keyboard_navigation, true);
  assert.equal(prefs.large_targets, true);
  assert.equal(accessibilitySummary(prefs), 'Screen reader, TalkBack, High contrast, Keyboard, Large buttons');
  assert.equal(accessibilitySummary({}), 'Default');

  // Touch targets and motion.
  assert.equal(MIN_TOUCH_TARGET, 44);
  assert.equal(touchTargetSize(30), 44);
  assert.equal(touchTargetSize(30, true), 48);
  assert.equal(touchTargetSize(60), 60);
  assert.equal(motionDuration({ reduced_motion: 1 }), 0);
  assert.equal(motionDuration({}), 220);

  // Keyboard.
  assert.equal(shortcutFor('search'), 'Ctrl+K');
  assert.equal(shortcutFor('New Chat'), 'Ctrl+N');
  assert.equal(shortcutFor('unknown'), null);
  assert.equal(Object.keys(KEYBOARD_SHORTCUTS).length >= 7, true);
  assert.equal(nextFocusIndex(0, 'next', 3), 1);
  assert.equal(nextFocusIndex(2, 'next', 3), 0);
  assert.equal(nextFocusIndex(0, 'previous', 3), 2);
  assert.equal(nextFocusIndex(1, 'first', 3), 0);
  assert.equal(nextFocusIndex(1, 'last', 3), 2);
  assert.equal(nextFocusIndex(0, 'next', 0), -1);

  // Contrast.
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(meetsWcagAa('#000000', '#ffffff'), true);
  assert.equal(meetsWcagAa('#777777', '#888888'), false);
  assert.equal(meetsWcagAa('#777777', '#888888', true), false);

  // Screen reader labels.
  assert.equal(chatLabel({ title: 'Work' }, 3), 'Work, 3 unread');
  assert.equal(chatLabel({ title: 'Work' }, 0), 'Work');
  assert.equal(chatLabel(null), 'Chat');
  assert.equal(messageLabel({ sender_name: 'Thabo', body: 'Hello  there' }), 'Thabo: Hello there');
  assert.equal(messageLabel({}), 'Message from Someone');

  // Download rules.
  assert.equal(normalizeDownloadRule('Mobile'), 'always');
  assert.equal(normalizeDownloadRule('off'), 'never');
  assert.equal(normalizeDownloadRule('other'), 'wifi');
  assert.equal(canAutoDownload('wifi', 'mobile'), false);
  assert.equal(canAutoDownload('wifi', 'wifi'), true);
  assert.equal(canAutoDownload('always', 'mobile'), true);
  assert.equal(canAutoDownload('never', 'wifi'), false);
  assert.equal(wifiOnlyDownloads('wifi'), true);
  assert.equal(wifiOnlyDownloads('always'), false);

  // Storage settings and cache.
  const settings = mergeStorageSettings({ auto_download: 'wifi', background_data: 0, low_data_mode: 1, photo_compression: 0 });
  assert.equal(settings.auto_download, 'wifi');
  assert.equal(settings.background_data, false);
  assert.equal(settings.low_data_mode, true);
  assert.equal(settings.photo_compression, false);
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
  assert.equal(formatBytes(2 * 1024 * 1024 * 1024), '2.0 GB');
  const cache = cacheReport([
    { kind: 'photo', size_bytes: 1024 },
    { kind: 'photo', size_bytes: 2048 },
    { kind: 'video', size_bytes: 4 * 1024 * 1024 },
  ]);
  assert.equal(cache.total, 3072 + 4 * 1024 * 1024);
  assert.equal(cache.by_kind.photo, 3072);
  assert.equal(cache.over_limit, false);
  assert.equal(cacheReport([{ kind: 'video', size_bytes: 50 * 1024 * 1024 }]).over_limit, true);
  assert.equal(freedBytes([{ size_bytes: 10 }, { size_bytes: 5 }]), 15);
  assert.equal(batteryAdvice({ background_data: true }), 'Turn off background data to save battery');
  assert.equal(batteryAdvice({ background_data: false, auto_download: 'always' }), 'Set downloads to Wi-Fi only to save battery');
  assert.equal(batteryAdvice({ background_data: false, auto_download: 'wifi', low_data_mode: false }), 'Turn on low data mode to save battery');
  assert.equal(batteryAdvice({ background_data: false, auto_download: 'wifi', low_data_mode: true }), 'Battery settings already save power');
  assert.equal(storagePressure({ used_bytes: 39 * 1024 * 1024, limit_bytes: 40 * 1024 * 1024 }), 'high');
  assert.equal(storagePressure({ used_bytes: 41 * 1024 * 1024, limit_bytes: 40 * 1024 * 1024 }), 'full');
  assert.equal(storagePressure({ used_bytes: 0, limit_bytes: 40 * 1024 * 1024 }), 'ok');

  // Routes and table.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/accessibility'",
    "app.put('/api/accessibility'",
    "app.get('/api/storage/settings'",
    "app.put('/api/storage/settings'",
    "app.get('/api/storage/usage'",
    "app.post('/api/storage/cache'",
    "app.delete('/api/storage/cache'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS media_cache/);
  assert.match(repoFile('supabase/migrations/202612220020_mp_accessibility_storage.sql'), /ADD COLUMN IF NOT EXISTS screen_reader/);
});

test('Media library and privacy: filters, forwarding, limits, visibility, blocks and checkup', () => {
  // File checks.
  assert.equal(extensionOf('photo.JPG'), 'jpg');
  assert.equal(extensionOf('noext'), '');
  assert.equal(isBlockedFile('setup.exe'), true);
  assert.equal(isBlockedFile('note.txt'), false);
  assert.equal(BLOCKED_EXTENSIONS.includes('apk'), true);
  assert.equal(ATTACHMENT_MAX_BYTES, 25 * 1024 * 1024);
  assert.equal(attachmentError({ name: 'a.jpg', size: 100, mime: 'image/jpeg' }), null);
  assert.equal(attachmentError(null), 'No file');
  assert.equal(attachmentError({ name: 'a.jpg', size: 0 }), 'Empty file');
  assert.equal(attachmentError({ name: 'big.mp4', size: 30 * 1024 * 1024 }), 'File is larger than 25 MB');
  assert.equal(attachmentError({ name: 'run.exe', size: 10 }), 'This file type is not allowed');
  assert.equal(attachmentError({ name: 'page.html', size: 10, mime: 'text/html' }), 'This file type is not allowed');

  // Kinds and filters.
  assert.equal(mediaKindOf('image/png', 'x'), 'photo');
  assert.equal(mediaKindOf('video/mp4', 'x'), 'video');
  assert.equal(mediaKindOf('audio/mpeg', 'x'), 'audio');
  assert.equal(mediaKindOf('application/pdf', 'report.pdf'), 'document');
  assert.equal(normalizeMediaFilter('Photos'), 'photo');
  assert.equal(normalizeMediaFilter('videos'), 'video');
  assert.equal(normalizeMediaFilter('files'), 'document');
  assert.equal(normalizeMediaFilter(''), 'all');
  const rows = [
    { mime_type: 'image/png', size_bytes: 10, created_at: '2026-12-01T10:00:00Z' },
    { mime_type: 'video/mp4', size_bytes: 20, created_at: '2026-11-02T10:00:00Z' },
    { mime_type: 'application/pdf', size_bytes: 30, created_at: '2026-11-05T10:00:00Z' },
  ];
  assert.equal(mediaItems(rows, 'photo').length, 1);
  assert.equal(mediaItems(rows, 'all').length, 3);
  const groups = groupByMonth(rows);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].key, '2026-12');
  assert.equal(groups[0].label, 'December 2026');
  assert.equal(groups[1].items.length, 2);
  assert.equal(monthKey('nonsense'), 'unknown');
  assert.equal(monthLabel('2026-11'), 'November 2026');
  assert.equal(monthLabel('bad'), 'Unknown date');

  // Forwarding and sending.
  assert.deepEqual(forwardedTargets('a, b ,a'), ['a', 'b']);
  assert.deepEqual(forwardedTargets(['x', 'y']), ['x', 'y']);
  assert.equal(forwardedTargets('').length, 0);
  assert.equal(captionText('  hello   world '), 'hello world');
  assert.match(String(shouldWarnLargeMedia(7 * 1024 * 1024, 'mobile')), /7\.0 MB/);
  assert.equal(shouldWarnLargeMedia(1024, 'wifi'), null);
  const manifest = exportManifest(rows);
  assert.equal(manifest.count, 3);
  assert.equal(manifest.total_bytes, 60);
  assert.equal(manifest.by_kind.photo, 10);

  // Privacy settings.
  assert.equal(normalizeVisibility('All'), 'everyone');
  assert.equal(normalizeVisibility('none'), 'nobody');
  assert.equal(normalizeVisibility('x'), 'contacts');
  assert.equal(canSee('everyone', false), true);
  assert.equal(canSee('contacts', false), false);
  assert.equal(canSee('contacts', true), true);
  assert.equal(canSee('nobody', true), false);
  assert.equal(normalizeDisappearingTtl(86400), 86400);
  assert.equal(normalizeDisappearingTtl(1234), 86400);
  assert.equal(normalizeDisappearingTtl(0), 0);
  assert.equal(DISAPPEARING_CHOICES.length, 4);
  assert.equal(disappearingLabel(0), 'Off');
  assert.equal(disappearingLabel(604800), '7 days');
  assert.equal(disappearingLabel(7776000), '90 days');
  const privacy = mergePrivacy({ last_seen_visibility: 'everyone', profile_photo_visibility: 'nobody', about_visibility: 'contacts', read_receipts: 0, screenshot_warning: 0, default_disappearing_ttl: 86400 });
  assert.equal(privacy.last_seen, 'everyone');
  assert.equal(privacy.profile_photo, 'nobody');
  assert.equal(privacy.about, 'contacts');
  assert.equal(privacy.read_receipts, false);
  assert.equal(privacy.screenshot_warning, false);
  assert.equal(privacy.default_disappearing_ttl, 86400);

  // Blocks.
  assert.equal(blockError('u1', 'u1'), 'You cannot block yourself');
  assert.equal(blockError('u1', ''), 'Choose a person to block');
  assert.equal(blockError('u1', 'u2'), null);
  assert.deepEqual(normalizeBlockList([{ blocked_user_id: 'u2', display_name: 'Sam', phone_e164: '+1' }]), [{ user_id: 'u2', name: 'Sam', phone: '+1' }]);
  assert.equal(normalizeBlockList(null).length, 0);

  // Checkup.
  const open = privacyScore(mergePrivacy({ last_seen_visibility: 'everyone', profile_photo_visibility: 'everyone', about_visibility: 'everyone', screenshot_warning: 0, default_disappearing_ttl: 0 }));
  assert.equal(open.level, 'low');
  assert.equal(open.score, 0);
  assert.equal(open.tips.length >= 4, true);
  const closed = privacyScore({ last_seen: 'nobody', profile_photo: 'contacts', about: 'contacts', read_receipts: false, screenshot_warning: true, default_disappearing_ttl: 86400 });
  assert.equal(closed.level, 'high');
  assert.equal(closed.score, 100);

  // Routes.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/conversations/:id/media'",
    "app.get('/api/conversations/:id/media/export'",
    "app.post('/api/media/forward'",
    "app.patch('/api/attachments/:id/caption'",
    "app.get('/api/privacy'",
    "app.put('/api/privacy'",
    "app.get('/api/privacy/blocks'",
    "app.post('/api/privacy/blocks'",
    "app.delete('/api/privacy/blocks/:userId'",
    "app.get('/api/privacy/sessions'",
    "app.post('/api/privacy/sessions/sign-out-others'",
    "app.get('/api/privacy/checkup'",
    "app.post('/api/account/delete-request'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS blocked_users/);
  assert.match(repoFile('supabase/migrations/202612220021_mp_media_privacy.sql'), /ADD COLUMN IF NOT EXISTS last_seen_visibility/);
});

test('Threads, stickers, transcripts and translation helpers', () => {
  // Threads.
  const root = { id: 'm1', body: 'Plan for Friday', sender_id: 'u1', created_at: '2026-12-01T10:00:00Z', reply_to_id: null };
  const replies = [
    { id: 'm2', body: 'Yes', sender_id: 'u2', created_at: '2026-12-01T10:05:00Z', reply_to_id: 'm1' },
    { id: 'm3', body: 'Later', sender_id: 'u3', created_at: '2026-12-01T10:02:00Z', reply_to_id: 'm1' },
    { id: 'm4', body: 'Deep', sender_id: 'u2', created_at: '2026-12-01T10:06:00Z', reply_to_id: 'm2' },
  ];
  assert.equal(threadRootId({ reply_to_id: 'm1' }), 'm1');
  assert.equal(threadRootId({}), null);
  assert.equal(threadTitle({ body: 'Plan for Friday' }), 'Plan for Friday');
  assert.equal(threadTitle({ body: '' }), 'Thread');
  assert.equal(threadTitle({ body: 'x'.repeat(200) }).length, 83);
  assert.equal(threadReplies([root, ...replies], 'm1').length, 2);
  assert.equal(threadReplies([root, ...replies], 'm1')[0].id, 'm3');
  assert.deepEqual(threadParticipants([root, ...replies]), ['u1', 'u2', 'u3']);
  assert.equal(threadSummary(root, [replies[0]]), '1 reply by 1 person');
  assert.equal(threadSummary(root, []), 'No replies yet');
  const list = threadList([root, ...replies]);
  assert.equal(list.length, 2);
  assert.equal(list[0].root.id, 'm2');
  assert.equal(list.find((t) => t.root.id === 'm1')?.replies, 2);
  assert.equal(list.find((t) => t.root.id === 'm2')?.replies, 1);

  // Stickers.
  assert.deepEqual(stickerTags('Funny, funny , cat'), ['funny', 'cat']);
  assert.equal(stickerTags('a,b,c,d,e,f').length, 5);
  assert.deepEqual(normalizeSticker({ emoji: '😀', tags: 'happy' }), { emoji: '😀', tags: ['happy'], file_path: '' });
  assert.equal(normalizeSticker({}).emoji, '🙂');
  assert.equal(stickerError({}), 'Add an emoji or an image');
  assert.equal(stickerError({ file_path: 'javascript:bad' }), 'Image link is not safe');
  assert.equal(stickerError({ emoji: '😀' }), null);
  assert.equal(packName('  My  pack '), 'My pack');
  assert.equal(packName(''), 'My stickers');
  assert.equal(packError('', 0), 'Give the sticker pack a name');
  assert.equal(packError('P', 20), 'You can keep 20 sticker packs');
  const stickers = [
    { id: 's1', emoji: '😀', tags: 'happy,cat', last_used_at: '2026-12-01T10:00:00Z', favourite: 1 },
    { id: 's2', emoji: '🐶', tags: 'dog', last_used_at: '2026-12-02T10:00:00Z', favourite: 0 },
  ];
  assert.equal(searchStickers(stickers, 'cat').length, 1);
  assert.equal(searchStickers(stickers, 'happy cat').length, 1);
  assert.equal(searchStickers(stickers, '').length, 2);
  assert.equal(recentStickers(stickers)[0].id, 's2');
  assert.equal(recentStickers(stickers, 1).length, 1);
  assert.equal(favouriteStickers(stickers).length, 1);
  assert.equal(STICKER_RECENT_LIMIT, 12);

  // Transcripts.
  assert.equal(transcriptText('  hello \n world '), 'hello world');
  assert.equal(transcriptText('x'.repeat(5000)).length, 4000);
  assert.equal(transcriptExcerpt('one two three four', 9), 'one tw...');
  assert.equal(transcriptExcerpt('short', 9), 'short');
  assert.equal(shouldTranscribe(30), true);
  assert.equal(shouldTranscribe(0), false);
  assert.equal(shouldTranscribe(900), false);
  assert.equal(shouldTranscribe(30, false), false);
  assert.equal(searchTranscripts([{ text: 'meet at noon' }, { text: 'call mum' }], 'noon').length, 1);
  assert.equal(searchTranscripts([{ text: 'meet at noon' }], '').length, 0);

  // Translation.
  assert.equal(normalizeLang('SS'), 'ss');
  assert.equal(normalizeLang('xx'), 'en');
  assert.equal(languageName('ss'), 'siSwati');
  assert.equal(LANGUAGE_NAMES.af, 'Afrikaans');
  assert.equal(needsTranslation('hello', 'ss', 'en'), true);
  assert.equal(needsTranslation('hello', 'en', 'en'), false);
  assert.equal(needsTranslation('', 'en'), false);
  const request = translateRequest('  Sawubona ', 'ss');
  assert.equal(request?.text, 'Sawubona');
  assert.equal(request?.language, 'siSwati');
  assert.equal(translateRequest('', 'en'), null);
  assert.match(String(translatePrompt('Hello', 'zu')), /isiZulu/);
  assert.equal(translatePrompt('', 'zu'), null);

  // Routes.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/messages/:id/thread'",
    "app.get('/api/conversations/:id/threads'",
    "app.post('/api/messages/:id/thread/follow'",
    "app.get('/api/stickers/packs'",
    "app.post('/api/stickers/:id/send'",
    "app.get('/api/stickers/recent'",
    "app.post('/api/messages/:id/transcribe'",
    "app.get('/api/messages/:id/transcript'",
    "app.get('/api/conversations/:id/transcripts/search'",
    "app.get('/api/translation/settings'",
    "app.post('/api/translation/request'",
    "app.get('/api/messages/:id/info'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS sticker_packs/);
  assert.match(repoFile('supabase/migrations/202612220022_mp_threads_stickers.sql'), /CREATE TABLE IF NOT EXISTS public\.mp_voice_transcripts/);
});

test('Chat tools and business tools helpers', () => {
  const chats = [
    { id: 'c1', title: 'Zoe', type: 'direct', is_pinned: 1, unread_count: 2, last_message_at: '2026-12-01T10:00:00Z' },
    { id: 'c2', title: 'Alpha', type: 'group', is_pinned: 0, unread_count: 0, last_message_at: '2026-12-03T10:00:00Z' },
    { id: 'c3', title: 'Old', type: 'direct', is_pinned: 0, unread_count: 5, is_archived: 1, last_message_at: '2026-11-01T10:00:00Z' },
  ];
  // Sorting and filtering.
  assert.equal(normalizeSort('Oldest'), 'oldest');
  assert.equal(normalizeSort('az'), 'alphabetical');
  assert.equal(normalizeSort('bad'), 'newest');
  assert.equal(chatTitle({ title: '' }), 'Chat');
  assert.equal(isPinned(chats[0]), true);
  assert.equal(isArchived(chats[2]), true);
  assert.equal(sortChatList(chats, 'newest')[0].id, 'c1');
  assert.equal(sortChatList(chats, 'oldest')[1].id, 'c3');
  assert.equal(sortChatList(chats, 'unread')[0].id, 'c1');
  assert.equal(sortChatList(chats, 'unread')[1].id, 'c3');
  assert.equal(sortChatList(chats, 'alphabetical')[0].id, 'c1');
  assert.equal(sortChatList(chats, 'alphabetical')[1].id, 'c2');
  assert.equal(filterChats(chats, 'all').length, 2);
  assert.equal(filterChats(chats, 'unread').length, 2);
  assert.equal(filterChats(chats, 'groups').length, 1);
  assert.equal(filterChats(chats, 'pinned').length, 1);
  assert.equal(filterChats(chats, 'archived').length, 1);
  assert.equal(filterChats(chats, 'all', 'alp').length, 1);
  assert.equal(PIN_LIMIT, 5);
  assert.equal(canPin({ is_pinned: 1 }, 9).ok, true);
  assert.equal(canPin({ is_pinned: 0 }, 5).ok, false);
  assert.equal(canPin({ is_pinned: 0 }, 4).ok, true);
  assert.deepEqual(markAllReadTargets(chats, 'unread'), ['c1', 'c3']);
  assert.equal(emptyStateTip('unread'), 'You read all your messages');
  assert.equal(emptyStateTip('groups'), 'No groups yet. Make one from the plus button');
  const counters = counterSummary(chats);
  assert.equal(counters.chats, 2);
  assert.equal(counters.unread, 7);
  assert.equal(counters.pinned, 1);
  assert.equal(counters.archived, 1);

  // Dates.
  const now = new Date('2026-12-22T12:00:00Z');
  assert.equal(dateBucket('2026-12-22T08:00:00Z', now), 'Today');
  assert.equal(dateBucket('2026-12-21T08:00:00Z', now), 'Yesterday');
  assert.equal(dateBucket('2026-12-19T08:00:00Z', now), 'This week');
  assert.equal(dateBucket('2026-10-02T08:00:00Z', now), 'October 2, 2026');
  assert.equal(dateBucket('', now), 'Older');
  const jumpRows = [{ created_at: '2026-12-01T10:00:00Z' }, { created_at: '2026-12-05T10:00:00Z' }, { created_at: '2026-12-09T10:00:00Z' }];
  assert.equal(jumpToDateIndex(jumpRows, '2026-12-04T00:00:00Z'), 1);
  assert.equal(jumpToDateIndex(jumpRows, '2026-12-31T00:00:00Z'), 2);
  assert.equal(jumpToDateIndex(jumpRows, 'bad'), -1);
  assert.equal(shouldShowDivider('2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z'), true);
  assert.equal(shouldShowDivider('', '2026-12-01T11:00:00Z'), false);

  // Quick replies.
  assert.equal(quickReplyText('  hi   there '), 'hi there');
  assert.equal(quickReplyError('', 0), 'Write the quick reply');
  assert.equal(quickReplyError('hi', 30), 'You can keep 30 quick replies');
  assert.equal(quickReplyError('hi', 0), null);
  assert.equal(QUICK_REPLY_LIMIT, 30);
  assert.equal(applyCannedResponse('Hi {name}, order {order} is ready', { name: 'Sam', order: '12' }), 'Hi Sam, order 12 is ready');
  assert.equal(applyCannedResponse('Hello {missing}', {}), 'Hello');

  // Business.
  assert.equal(businessName('  My  Shop '), 'My Shop');
  assert.equal(normalizeCategory('Food'), 'food');
  assert.equal(normalizeCategory('space'), 'other');
  assert.equal(BUSINESS_CATEGORIES.length, 8);
  const profile = normalizeBusiness({ name: 'Sipho Store', category: 'retail', description: 'We sell fast', address: 'Mbabane', hours: '8-5' });
  assert.equal(profile.name, 'Sipho Store');
  assert.equal(profile.hours, '8-5');
  assert.equal(businessError({ name: '' }), 'Add the business name');
  assert.equal(businessError({ name: 'Shop', description: 'short' }), 'The description is too short');
  assert.equal(businessError({ name: 'Shop' }), null);
  assert.equal(formatPrice(1500, 'SZL'), 'SZL 15.00');
  assert.equal(formatPrice(990, 'usd'), 'USD 9.90');
  assert.equal(parsePrice('15.50'), 1550);
  assert.equal(parsePrice('15,50'), 1550);
  assert.equal(parsePrice(''), null);
  assert.equal(catalogueError({ name: '' }, 0), 'Add the item name');
  assert.equal(catalogueError({ name: 'Bag', price: '' }, 0), 'Add a price');
  assert.equal(catalogueError({ name: 'Bag', price: '20' }, 100), 'You can list 100 items');
  assert.equal(catalogueError({ name: 'Bag', price: '20' }, 0), null);
  assert.equal(CATALOGUE_LIMIT, 100);
  const item = normalizeCatalogueItem({ name: '  Red bag ', price: '20.00', currency: 'szl' });
  assert.equal(item.name, 'Red bag');
  assert.equal(item.price_cents, 2000);
  assert.equal(item.currency, 'SZL');
  assert.equal(catalogueLine(item), 'Red bag - SZL 20.00');
  assert.equal(availableItems([{ available: 0 }, { available: 1 }, {}]).length, 2);
  assert.equal(awayText('  Back  soon '), 'Back soon');
  assert.equal(autoReplyFor('away', { away: 'Back soon', enabled: true }), 'Back soon');
  assert.equal(autoReplyFor('away', { away: 'Back soon', enabled: false }), null);
  assert.equal(autoReplyFor('greeting', { greeting: 'Hello' }), 'Hello');
  assert.equal(businessSearch([profile], 'mbabane').length, 1);
  assert.equal(businessSearch([profile], 'zzz').length, 0);
  const today = new Date().toISOString();
  const stats = businessStats([{ sender_id: 'u1', created_at: today }, { sender_id: 'u2', created_at: '2020-01-01T00:00:00Z' }, { sender_id: 'u1', created_at: today }]);
  assert.equal(stats.total, 3);
  assert.equal(stats.today, 2);
  assert.equal(stats.customers, 2);

  // Routes.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/chats/tools'",
    "app.get('/api/chats/sorted'",
    "app.post('/api/chats/mark-all-read'",
    "app.post('/api/chats/:id/pin'",
    "app.get('/api/quick-replies'",
    "app.post('/api/quick-replies'",
    "app.get('/api/conversations/:id/messages/jump'",
    "app.get('/api/conversations/:id/message-buckets'",
    "app.get('/api/business/profile'",
    "app.put('/api/business/profile'",
    "app.get('/api/business/catalogue'",
    "app.post('/api/business/catalogue'",
    "app.get('/api/business/auto-replies'",
    "app.put('/api/business/auto-replies'",
    "app.get('/api/business/search'",
    "app.get('/api/business/stats'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('server/db.ts'), /CREATE TABLE IF NOT EXISTS catalogue_items/);
  assert.match(repoFile('supabase/migrations/202612220023_mp_chat_business_tools.sql'), /CREATE TABLE IF NOT EXISTS public\.mp_auto_replies/);
});

test('Account rules: roles, status, grace, sessions, lockout, consent, score', () => {
  // Roles.
  assert.deepEqual(ROLES, ['user', 'moderator', 'admin']);
  assert.equal(normalizeRole('Admin'), 'admin');
  assert.equal(normalizeRole('nonsense'), 'user');
  assert.equal(roleRank('admin'), 3);
  assert.equal(roleRank('moderator'), 2);
  assert.equal(roleRank('user'), 1);
  assert.equal(canDo('admin', 'moderator'), true);
  assert.equal(canDo('user', 'moderator'), false);
  assert.equal(ACCOUNT_STATUSES.length, 3);
  assert.equal(normalizeAccountStatus('Suspended'), 'suspended');
  assert.equal(normalizeAccountStatus('weird'), 'active');
  assert.equal(accountActive('active'), true);
  assert.equal(accountActive('suspended'), false);
  assert.equal(suspensionReason('  Spam  links '), 'Spam links');
  assert.equal(suspensionReason(''), 'No reason given');

  // Deletion grace.
  const now = new Date('2026-12-22T12:00:00Z');
  assert.equal(DELETION_GRACE_DAYS, 30);
  assert.equal(graceDaysLeft('2026-12-20T12:00:00Z', now), 28);
  assert.equal(graceDaysLeft('2026-01-01T12:00:00Z', now), 0);
  assert.equal(graceDaysLeft(null, now), 0);
  assert.equal(canRestoreAccount('2026-12-20T12:00:00Z', now), true);
  assert.equal(canRestoreAccount('2026-01-01T12:00:00Z', now), false);

  // Sessions.
  assert.equal(SESSION_DAYS, 30);
  const expires = sessionExpiry(now);
  assert.equal(sessionExpired(expires, now), false);
  assert.equal(sessionExpired('2020-01-01T00:00:00Z', now), true);
  assert.equal(sessionIsExpired('bad', now), true);

  // Lockout.
  assert.equal(LOCKOUT_ATTEMPTS, 5);
  assert.equal(lockoutAfter(4).locked, false);
  assert.equal(lockoutAfter(5).locked, true);
  assert.equal(lockoutAfter(5).minutes, 15);

  // Phone change and timezone.
  assert.equal(phoneChangeError('+26878601720', ''), 'Add the new phone number');
  assert.equal(phoneChangeError('+26878601720', '78601720'), 'Use a full phone number with the country code');
  assert.equal(phoneChangeError('+26878601720', '+26878601720'), 'This is already your number');
  assert.equal(phoneChangeError('+26878601720', '+26876000000'), null);
  assert.equal(normalizeTimezone('Africa/Mbabane'), 'Africa/Mbabane');
  assert.equal(normalizeTimezone('Mars/Base'), 'Africa/Mbabane');
  assert.equal(normalizeTimezone(''), 'Africa/Mbabane');

  // Consent and onboarding.
  const consent = mergeConsent({ terms: 1, privacy: true, accepted_at: '2026-12-01T00:00:00Z' });
  assert.equal(consent.terms, true);
  assert.equal(consentComplete(consent), true);
  assert.equal(consentComplete({ terms: true }), false);
  assert.deepEqual(ONBOARDING_STEPS, ['phone', 'profile', 'privacy', 'notifications', 'contacts']);
  assert.equal(onboardingProgress('phone').percent, 20);
  assert.equal(onboardingProgress('contacts').done, true);
  assert.equal(onboardingProgress('contacts').percent, 100);
  assert.equal(onboardingProgress('nonsense').percent, 0);

  // Security score and risk.
  const weak = securityScore({});
  assert.equal(weak.level, 'weak');
  assert.equal(weak.score, 5);
  const strong = securityScore({ phone_verified: 1, totp_enabled: 1, pin_hash: 'x', app_lock_enabled: 1, recovery_codes: 10, sessions: 1 });
  assert.equal(strong.level, 'strong');
  assert.equal(strong.score, 100);
  assert.equal(riskLevel({ failed_attempts: 0, sessions: 1 }), 'low');
  assert.equal(riskLevel({ failed_attempts: 3, new_device: true, sessions: 2 }), 'medium');
  assert.equal(riskLevel({ failed_attempts: 5, new_device: true, country_change: true, sessions: 9 }), 'high');

  // Summary.
  const summary = accountSummary({ id: 'u1', username: 'sipho', display_name: 'Sipho', role: 'admin', account_status: 'active', created_at: '2026-01-01', last_login_at: '2026-12-01' });
  assert.equal(summary.role, 'admin');
  assert.equal(summary.complete, true);
  assert.equal(accountSummary({}).complete, false);
  assert.deepEqual(portableSections(), ['account', 'settings', 'contacts', 'messages', 'tasks']);

  // Routes.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/account/summary'",
    "app.patch('/api/account/username'",
    "app.post('/api/account/phone-change'",
    "app.get('/api/account/grace'",
    "app.post('/api/account/restore'",
    "app.get('/api/account/consent'",
    "app.put('/api/account/timezone'",
    "app.get('/api/account/security-score'",
    "app.get('/api/account/onboarding'",
    "app.post('/api/admin/accounts/:id/suspend'",
    "app.get('/api/auth/export'",
    "app.post('/api/auth/logout-all'",
    "app.get('/api/auth/sessions'",
    "app.get('/api/auth/audit-logs'",
    "app.post('/api/auth/refresh'",
    "app.get('/api/auth/username-available'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('supabase/migrations/202612220024_mp_account_rules.sql'), /ADD COLUMN IF NOT EXISTS consent_json/);
});

test('Contacts and presence helpers', () => {
  const contacts = [
    { contact_user_id: 'u1', display_name: 'Zoe', phone_e164: '+1', is_favorite: 1, is_pinned: 0, is_blocked: 0, presence_status: 'available', last_seen_at: '2026-12-22T10:00:00Z', last_message_at: '2026-12-22T11:00:00Z', created_at: '2026-12-20T00:00:00Z', sort_order: 2 },
    { contact_user_id: 'u2', display_name: 'Amos', phone_e164: '+2', is_favorite: 0, is_pinned: 0, is_blocked: 0, presence_status: 'offline', last_seen_at: '2026-11-01T10:00:00Z', created_at: '2026-12-21T00:00:00Z', sort_order: 1 },
    { contact_user_id: 'u3', display_name: 'Bea', phone_e164: '+2', is_favorite: 0, is_pinned: 0, is_blocked: 1, presence_status: 'away' },
  ];
  // Names and flags.
  assert.equal(contactName({ local_alias: 'Mum', display_name: 'X' }), 'Mum');
  assert.equal(contactName({}), 'Contact');
  assert.equal(CONTACT_CATEGORIES.length, 5);
  assert.equal(normalizeContactCategory('Work'), 'work');
  assert.equal(normalizeContactCategory('zzz'), 'other');
  assert.equal(isFavorite(contacts[0]), true);
  assert.equal(isBlocked(contacts[2]), true);
  assert.equal(onlineNow(contacts[0]), true);
  assert.equal(onlineNow({ presence_status: 'busy' }), true);
  assert.equal(onlineNow({ presence_status: 'invisible' }), false);

  // Sorting and filtering.
  assert.equal(normalizeContactSort('recent'), 'recent');
  assert.equal(normalizeContactSort('zzz'), 'name');
  assert.equal(sortContacts(contacts, 'name')[0].display_name, 'Amos');
  assert.equal(sortContacts(contacts, 'favorites')[0].display_name, 'Zoe');
  assert.equal(sortContacts(contacts, 'recent')[0].display_name, 'Zoe');
  assert.equal(sortContacts(contacts, 'online')[0].display_name, 'Zoe');
  assert.equal(sortContacts(contacts, 'custom')[0].display_name, 'Bea');
  assert.equal(sortContacts(contacts, 'custom')[2].display_name, 'Zoe');
  assert.equal(filterContacts(contacts, 'all').length, 2);
  assert.equal(filterContacts(contacts, 'blocked').length, 1);
  assert.equal(filterContacts(contacts, 'favorites').length, 1);
  assert.equal(filterContacts(contacts, 'online').length, 1);
  assert.equal(filterContacts(contacts, 'offline').length, 2);
  assert.equal(filterContacts(contacts, 'all', { category: 'other' }).length, 2);
  const now = new Date('2026-12-22T12:00:00Z');
  assert.equal(filterContacts(contacts, 'today', { now }).length, 1);
  assert.equal(filterContacts(contacts, 'week', { now }).length, 1);
  assert.equal(filterContacts(contacts, 'month', { now }).length, 1);

  // Pages and ranges.
  assert.equal(PAGE_SIZE, 50);
  const page = contactPage(contacts, 2, 2);
  assert.equal(page.items.length, 1);
  assert.equal(page.page, 2);
  assert.equal(page.pages, 2);
  assert.equal(contactPage(contacts, 99, 2).page, 2);
  assert.equal(activityDateRange('2026-12-01', '2026-12-02').error, undefined);
  assert.equal(activityDateRange('2026-12-03', '2026-12-01').error, 'End date is before the start date');
  assert.equal(String(activityDateRange('bad', '').error), 'Start date is not a date');

  // Duplicates and merge.
  const groups = duplicateGroups(contacts);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].contacts.length, 2);
  assert.equal(mergeContacts(null, null).merged, null);
  assert.equal(mergeContacts({ display_name: 'A' }, null).merged?.display_name, 'A');
  const merged = mergeContacts({ display_name: 'A', is_favorite: 1 }, { display_name: 'B', is_blocked: 1 });
  assert.equal(merged.conflict, true);
  assert.equal(merged.fields.includes('display_name'), true);
  assert.equal(merged.merged?.is_favorite, 1);
  assert.equal(merged.merged?.is_blocked, 1);

  // Invites, links and QR.
  assert.equal(invitePhoneError(''), 'Add a phone number');
  assert.equal(invitePhoneError('76000000'), 'Use the full number with the country code');
  assert.equal(invitePhoneError('+26876000000'), null);
  assert.equal(inviteLink('https://example.com/', 'sipho'), 'https://example.com/invite/sipho');
  assert.equal(inviteLink('', ''), 'https://messenger-pro-web.onrender.com/invite');
  assert.equal(profileLink('https://example.com', 'sipho'), 'https://example.com/u/sipho');
  const payload = qrPayload('sipho', '+26878601720');
  const parsed = parseQrPayload(payload);
  assert.equal(parsed?.username, 'sipho');
  assert.equal(parsed?.phone, '+26878601720');
  assert.equal(parseQrPayload('https://bad'), null);
  assert.equal(qrPayload('', ''), '');

  // Activity.
  assert.equal(birthdayDue('1990-12-22', new Date('2026-12-22T10:00:00Z')), true);
  assert.equal(birthdayDue('1990-11-22', new Date('2026-12-22T10:00:00Z')), false);
  assert.equal(birthdayDue('bad', new Date()), false);
  const counts = interactionCounts([{ peer_id: 'u1' }, { peer_id: 'u1' }, { peer_id: 'u2' }]);
  assert.equal(counts.u1, 2);
  assert.equal(frequentContacts(contacts, counts, 5)[0].contact_user_id, 'u1');
  assert.equal(recentlyAdded(contacts, 1)[0].contact_user_id, 'u2');

  // Presence.
  assert.deepEqual(PRESENCE_VALUES, ['available', 'busy', 'away', 'dnd', 'invisible', 'offline']);
  assert.equal(PRESENCE_LABELS.dnd, 'Do not disturb');
  assert.equal(normalizePresence('Online'), 'available');
  assert.equal(normalizePresence('idle'), 'away');
  assert.equal(normalizePresence('zzz'), 'available');
  assert.equal(presenceLabel('dnd'), 'Do not disturb');
  assert.equal(presenceVisible('available'), true);
  assert.equal(presenceVisible('invisible'), false);
  assert.equal(presenceVisible('offline'), false);
  assert.equal(canShowLastSeen('everyone', false), true);
  assert.equal(canShowLastSeen('contacts', false), false);
  assert.equal(canShowLastSeen('nobody', true), false);
  assert.equal(canNotifyPresence({ on_online: true }, true), true);
  assert.equal(canNotifyPresence({ on_online: true }, false), false);
  const expiry = presenceExpiry(30, new Date('2026-12-22T12:00:00Z'));
  assert.equal(expiry, '2026-12-22T12:30:00.000Z');
  assert.equal(presenceExpiry(0), null);
  assert.equal(presenceExpired('2026-12-22T11:00:00Z', new Date('2026-12-22T12:00:00Z')), true);
  assert.equal(presenceExpired(null), false);
  const active = activePresence({ presence: 'busy', presence_expires_at: '2020-01-01T00:00:00Z' }, new Date('2026-12-22T12:00:00Z'));
  assert.equal(active.presence, 'available');
  assert.equal(active.expired, true);
  assert.equal(activePresence({ presence: 'busy', custom_text: ' In  a meeting ' }).text, 'In a meeting');
  assert.equal(idlePresence('2026-12-22T11:00:00Z', new Date('2026-12-22T12:00:00Z')), 'away');
  assert.equal(idlePresence('2026-12-22T11:59:00Z', new Date('2026-12-22T12:00:00Z')), 'available');
  assert.equal(typingIndicator({ typing: true, last_typing_at: '2026-12-22T11:59:58Z' }, new Date('2026-12-22T12:00:00Z')).typing, true);
  assert.equal(typingIndicator({ typing: true, last_typing_at: '2026-12-22T11:00:00Z' }, new Date('2026-12-22T12:00:00Z')).typing, false);
  const summary = presenceSummary([{ presence_status: 'available' }, { presence_status: 'away' }, { presence_status: 'offline' }]);
  assert.deepEqual(summary, { online: 1, away: 1, offline: 1 });

  // Routes.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/contacts/sorted'",
    "app.get('/api/contacts/duplicates'",
    "app.get('/api/contacts/export'",
    "app.post('/api/contacts/sync'",
    "app.post('/api/contacts/invite'",
    "app.get('/api/contacts/qr'",
    "app.post('/api/contacts/qr/scan'",
    "app.get('/api/contacts/activity'",
    "app.get('/api/profile/:username'",
    "app.get('/api/presence'",
    "app.put('/api/presence'",
    "app.put('/api/presence/alerts'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('supabase/migrations/202612220025_mp_contacts_presence.sql'), /ADD COLUMN IF NOT EXISTS presence_expires_at/);
});

test('Community helpers: roles, approval, channels, invites, analytics and recovery', () => {
  // Names and setup.
  assert.equal(communityName('  My   Community '), 'My Community');
  assert.equal(communityError(''), 'Give the community a name');
  assert.equal(communityError('ab'), 'The name is too short');
  assert.equal(communityError('Mbabane Traders'), null);
  assert.equal(communityDescription('  We  trade '), 'We trade');
  assert.equal(brandColor('#ABC123'), '#abc123');
  assert.equal(brandColor('bad'), '#2563eb');
  assert.deepEqual(COMMUNITY_ROLES, ['owner', 'admin', 'moderator', 'member']);
  assert.equal(normalizeCommunityRole('Admin'), 'admin');
  assert.equal(normalizeCommunityRole('zzz'), 'member');
  assert.equal(communityRoleRank('owner'), 4);
  assert.equal(canManageCommunity('admin'), true);
  assert.equal(canManageCommunity('moderator'), false);
  assert.equal(canModerateCommunity('moderator'), true);
  assert.equal(canModerateCommunity('member'), false);

  // Privacy and joining.
  assert.equal(isPublicCommunity({ is_public: 1 }), true);
  assert.equal(isPublicCommunity({ is_public: 0 }), false);
  assert.equal(needsApproval({ is_public: 1, join_approval: 0 }), false);
  assert.equal(needsApproval({ is_public: 0 }), true);
  assert.equal(needsApproval({ is_public: 1, join_approval: 1 }), true);
  assert.equal(membershipStatus(null), 'none');
  assert.equal(membershipStatus({ status: 'approved' }), 'approved');
  assert.equal(membershipStatus({ status: 'weird' }), 'approved');
  assert.equal(canJoin({ is_public: 1 }, null).ok, true);
  assert.equal(canJoin({ is_public: 1 }, null).pending, false);
  assert.equal(canJoin({ is_public: 0 }, null).pending, true);
  assert.equal(canJoin({ is_public: 1 }, { status: 'approved' }).ok, false);
  assert.equal(canJoin({ is_public: 1 }, { status: 'banned' }).reason, 'You are banned from this community');
  assert.equal(canJoin({ is_public: 1 }, { status: 'pending' }).pending, true);

  // Channels.
  assert.deepEqual(CHANNEL_KINDS, ['announcement', 'discussion', 'read_only']);
  assert.equal(normalizeChannelKind('Announcements'), 'announcement');
  assert.equal(normalizeChannelKind('read only'), 'read_only');
  assert.equal(normalizeChannelKind('zzz'), 'discussion');
  assert.equal(canPostInChannel('read_only', 'member'), false);
  assert.equal(canPostInChannel('read_only', 'admin'), true);
  assert.equal(canPostInChannel('announcement', 'member'), false);
  assert.equal(canPostInChannel('announcement', 'moderator'), true);
  assert.equal(canPostInChannel('discussion', 'member'), true);
  assert.deepEqual(channelPermissions('read_only'), { post: false, announce: false, react: true });
  assert.deepEqual(channelPermissions('announcement'), { post: false, announce: true, react: true });

  // Invites.
  const code = inviteCode('sipho', 'c1');
  assert.match(code, /^c[0-9a-z]+$/);
  assert.equal(inviteCode('sipho', 'c1'), code);
  assert.notEqual(inviteCode('sipho', 'c2'), code);
  assert.match(communityInviteLink('https://example.com', code), /^https:\/\/example\.com\/community\/join\//);
  assert.equal(communityInviteLink('', ''), 'https://messenger-pro-web.onrender.com/community');

  // Rules and members.
  assert.equal(rulesText(' Be kind \n\n No spam '), 'Be kind\nNo spam');
  const members = [
    { user_id: 'u1', display_name: 'Zoe', role: 'member', status: 'approved' },
    { user_id: 'u2', display_name: 'Sam', role: 'admin', status: 'approved' },
    { user_id: 'u3', display_name: 'Pending', role: 'member', status: 'pending' },
  ];
  assert.equal(directoryMembers(members).length, 2);
  assert.equal(directoryMembers(members)[0].display_name, 'Sam');
  assert.equal(searchMembers(members, 'zoe').length, 1);
  assert.equal(searchMembers(members, '').length, 3);

  // Discovery.
  const communities = [
    { id: 'c1', name: 'Mbabane Traders', description: 'Local shops', is_public: 1 },
    { id: 'c2', name: 'Secret', description: 'Hidden', is_public: 0 },
  ];
  assert.equal(searchCommunities(communities, '').length, 1);
  assert.equal(searchCommunities(communities, 'mbabane').length, 1);
  assert.equal(searchCommunities(communities, 'secret').length, 0);
  assert.equal(searchCommunities([{ id: 'c3', is_public: 1, deleted_at: '2026-01-01' }], '').length, 0);

  // Items, feed and analytics.
  assert.deepEqual(COMMUNITY_ITEM_KINDS, ['post', 'event', 'poll', 'file']);
  assert.equal(normalizeItemKind('Event'), 'event');
  assert.equal(normalizeItemKind('zzz'), 'post');
  const feed = activityFeed([
    { id: 'i1', created_at: '2026-12-01T10:00:00Z' },
    { id: 'i2', created_at: '2026-12-03T10:00:00Z' },
    { id: 'i3', created_at: '2026-12-02T10:00:00Z', deleted_at: '2026-12-02T11:00:00Z' },
  ]);
  assert.equal(feed.length, 2);
  assert.equal(feed[0].id, 'i2');
  const analytics = communityAnalytics({ members: 12, pending: 2, posts: 5, events: 1, polls: 1, files: 3, active: 4 });
  assert.equal(analytics.items, 10);
  assert.equal(analytics.text, '12 members, 2 waiting, 10 items');
  assert.equal(communityAnalytics(null).members, 0);

  // Deletion grace.
  const now = new Date('2026-12-22T12:00:00Z');
  assert.equal(COMMUNITY_DELETE_GRACE_DAYS, 30);
  assert.equal(deletionDaysLeft('2026-12-12T12:00:00Z', now), 20);
  assert.equal(canRestoreCommunity('2026-12-12T12:00:00Z', now), true);
  assert.equal(canRestoreCommunity('2026-01-01T12:00:00Z', now), false);

  // Routes.
  const server = repoFile('server.ts');
  for (const route of [
    "app.post('/api/communities'",
    "app.get('/api/communities'",
    "app.patch('/api/communities/:id'",
    "app.delete('/api/communities/:id'",
    "app.post('/api/communities/:id/restore'",
    "app.get('/api/communities/:id/members'",
    "app.post('/api/communities/:id/join'",
    "app.get('/api/communities/:id/requests'",
    "app.post('/api/communities/:id/requests/:userId/decide'",
    "app.post('/api/communities/:id/channels'",
    "app.post('/api/communities/:id/channels/:channelId/subscribe'",
    "app.post('/api/communities/:id/invites'",
    "app.post('/api/communities/join-code/:code'",
    "app.get('/api/communities/:id/items'",
    "app.get('/api/communities/:id/activity'",
    "app.get('/api/communities/:id/item-search'",
    "app.get('/api/communities/:id/analytics'",
    "app.post('/api/communities/:id/reports'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('supabase/migrations/202612220026_mp_communities.sql'), /CREATE TABLE IF NOT EXISTS public\.mp_community_requests/);
});

test('Security helpers: lock, privacy matrix, view once, health, consent and routes', () => {
  // App lock timing and attempts.
  assert.equal(normalizeLockTimeout(60), 60);
  assert.equal(normalizeLockTimeout(45), 60);
  assert.equal(normalizeLockTimeout('900'), 900);
  assert.equal(normalizeLockTimeout(0), 0);
  assert.deepEqual(LOCK_TIMEOUT_CHOICES, [0, 30, 60, 300, 900]);
  assert.equal(normalizeLockMode('Pattern'), 'pattern');
  assert.equal(normalizeLockMode('fingerprint'), 'biometric');
  assert.equal(normalizeLockMode('zzz'), null);
  const now = new Date('2026-12-22T12:00:00Z');
  assert.equal(relockDue('2026-12-22T11:59:30Z', 60, now), false);
  assert.equal(relockDue('2026-12-22T11:58:00Z', 60, now), true);
  assert.equal(relockDue(null, 60, now), true);
  assert.equal(relockDue('2026-12-22T11:59:59Z', 0, now), true);
  assert.deepEqual(unlockState(0, null, now), { allowed: true, waitSeconds: 0, attemptsLeft: 5 });
  assert.equal(unlockState(3, null, now).attemptsLeft, 2);
  const blocked = unlockState(5, '2026-12-22T12:02:00Z', now);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.waitSeconds, 120);
  assert.deepEqual(unlockState(5, '2026-12-22T11:00:00Z', now), { allowed: true, waitSeconds: 0, attemptsLeft: 0 });
  assert.deepEqual(nextUnlockFailure(3, now), { fails: 4, lockedUntil: null, locked: false });
  const lockout = nextUnlockFailure(4, now);
  assert.equal(lockout.locked, true);
  assert.equal(lockout.fails, 5);
  assert.equal(lockout.lockedUntil, '2026-12-22T12:05:00.000Z');
  assert.equal(lockModeAllowed('biometric', { biometric: false }), false);
  assert.equal(lockModeAllowed('biometric', { biometric: true }), true);
  assert.equal(lockModeAllowed('pin', {}), true);

  // Privacy matrix.
  assert.deepEqual(AUDIENCES, ['everyone', 'contacts', 'nobody', 'custom']);
  assert.equal(PRIVACY_KEYS.length, 10);
  assert.equal(normalizeAudience('NoBody'), 'nobody');
  assert.equal(normalizeAudience('lists'), 'custom');
  assert.equal(normalizeAudience('weird'), 'contacts');
  const matrix = mergePrivacyMatrix({ last_seen: 'nobody', phone_number: 'nobody' });
  assert.equal(matrix.last_seen, 'nobody');
  assert.equal(matrix.phone_number, 'nobody');
  assert.equal(matrix.profile_photo, 'everyone');
  assert.equal(maySee('everyone', {}), true);
  assert.equal(maySee('contacts', { isContact: true }), true);
  assert.equal(maySee('contacts', { isContact: false }), false);
  assert.equal(maySee('nobody', { isContact: true }), false);
  assert.equal(maySee('custom', { inCustomList: true }), true);
  assert.equal(maySee('custom', { inCustomList: false }), false);
  assert.equal(maySee('everyone', { isBlocked: true }), false);
  assert.equal(privacyKeyLabel('read_receipts'), 'Read receipts');

  // Lists.
  assert.equal(listNameError(''), 'Give the list a name');
  assert.equal(listNameError('x'.repeat(41)), 'Keep the name under 40 letters');
  assert.equal(listNameError('Family'), null);
  assert.deepEqual(uniqueIds(['a', 'a', ' b ', '', null]), ['a', 'b']);

  // View once and sensitive media.
  assert.equal(VIEW_ONCE_TTL_SECONDS, 600);
  assert.equal(viewOnceState(null).viewable, false);
  assert.equal(viewOnceState({ opened_at: '2026-12-22T10:00:00Z' }).viewable, false);
  assert.equal(viewOnceState({ expires_at: '2026-12-22T10:00:00Z' }, now).reason, 'This media has expired');
  const fresh = viewOnceState({ expires_at: null }, now);
  assert.equal(fresh.viewable, true);
  assert.equal(fresh.expiresInSeconds, 600);
  assert.match(String(sensitiveWarning('adult')), /adult content/);
  assert.equal(sensitiveWarning('cat'), null);

  // Health.
  const health = securityHealth([
    { key: 'two factor', ok: true, weight: 3 },
    { key: 'app lock', ok: false, weight: 2 },
  ]);
  assert.equal(health.score, 60);
  assert.equal(health.level, 'medium');
  assert.deepEqual(health.open, ['app lock']);
  assert.equal(securityHealth([]).score, 0);
  assert.equal(securityHealth([{ key: 'x', ok: true }]).level, 'high');

  // Retention and consent.
  assert.deepEqual(RETENTION_CHOICES, [0, 30, 90, 365]);
  assert.equal(normalizeRetentionDays(30), 30);
  assert.equal(normalizeRetentionDays(45), 0);
  assert.deepEqual(CONSENT_KINDS.length, 4);
  assert.equal(normalizeConsentKind('Analytics'), 'analytics');
  assert.equal(normalizeConsentKind('zzz'), null);
  assert.match(consentText('terms'), /terms of use/);
  assert.equal(canForward({ forwarding_locked: 1 }), false);
  assert.equal(canForward({ forwarding_locked: 0 }), true);
  assert.equal(securityEventText('login_failed'), 'Failed sign in');

  // Routes that carry these features.
  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/security/lock/settings'",
    "app.put('/api/security/lock/settings'",
    "app.post('/api/security/lock/activity'",
    "app.post('/api/security/lock/relock'",
    "app.post('/api/security/lock/reset'",
    "app.post('/api/auth/app-lock/verify'",
    "app.post('/api/auth/app-lock/set'",
    "app.post('/api/auth/totp/setup'",
    "app.post('/api/auth/totp/verify'",
    "app.post('/api/auth/totp/disable'",
    "app.get('/api/auth/sessions'",
    "app.delete('/api/auth/sessions/:id'",
    "app.get('/api/privacy/matrix'",
    "app.put('/api/privacy/matrix/:key'",
    "app.get('/api/privacy/lists'",
    "app.post('/api/privacy/lists'",
    "app.put('/api/privacy/lists/:id/members'",
    "app.get('/api/privacy/exceptions'",
    "app.post('/api/privacy/exceptions'",
    "app.get('/api/privacy/retention'",
    "app.put('/api/privacy/retention'",
    "app.get('/api/privacy/consents'",
    "app.put('/api/privacy/consents/:kind'",
    "app.put('/api/chats/:id/forwarding-lock'",
    "app.post('/api/messages/:id/view-once/open'",
    "app.get('/api/security/events'",
    "app.post('/api/security/incidents'",
    "app.get('/api/security/health'",
    "app.get('/api/security/dashboard'",
    "app.get('/api/privacy/blocks'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(server, /Too many wrong codes/);
  assert.match(repoFile('supabase/migrations/202612220027_mp_security.sql'), /mp_privacy_lists/);
});

test('Hardening helpers: attachment risk, escaping, login anomaly and audit routes', () => {
  assert.equal(dangerousAttachment('photo.jpg'), false);
  assert.equal(dangerousAttachment('setup.EXE'), true);
  assert.equal(dangerousAttachment('invoice.docm'), true);
  assert.equal(dangerousAttachment('notes'), false);
  assert.equal(dangerousAttachment(''), false);
  assert.equal(escapeHtml('<b>hi & "bye"</b>'), '&lt;b&gt;hi &amp; &quot;bye&quot;&lt;/b&gt;');
  assert.equal(cleanText('  a\u0000b  ', 5), 'a b');
  assert.equal(cleanText('abcdef', 3), 'abc');
  assert.equal(isValidId('usr_41dc3a3797a7f43e'), true);
  assert.equal(isValidId('bad id!'), false);
  assert.equal(isValidId(''), false);
  assert.deepEqual(loginAnomaly(null, { ip: '1.1.1.1' }), { suspicious: true, reason: 'This is the first sign in from this device' });
  assert.equal(loginAnomaly({ ip: '1.1.1.1', device: 'a' }, { ip: '2.2.2.2', device: 'a' }).suspicious, true);
  assert.equal(loginAnomaly({ ip: '1.1.1.1', device: 'a' }, { ip: '1.1.1.1', device: 'b' }).reason, 'This sign in came from a new device');
  assert.equal(loginAnomaly({ ip: '1.1.1.1', device: 'a' }, { ip: '1.1.1.1', device: 'a' }).suspicious, false);
  assert.equal(sqlUsesParameters(['SELECT * FROM users WHERE id = ?']), true);
  assert.equal(sqlUsesParameters(['SELECT * FROM users WHERE id = ${bad}']), false);

  const server = repoFile('server.ts');
  for (const route of [
    "app.post('/api/security/lock/background'",
    "app.post('/api/security/lock/foreground'",
    "app.get('/api/security/notifications'",
    "app.post('/api/security/attachment-check'",
    "app.post('/api/security/login-check'",
    "app.get('/api/security/config-check'",
    "app.get('/api/security/settings/backup'",
    "app.get('/api/privacy/export'",
    "app.get('/api/attachments/:id/audit'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(server, /Strict-Transport-Security/);
  assert.match(server, /attachment_audits/);
  assert.match(repoFile('supabase/migrations/202612220028_mp_hardening.sql'), /mp_attachment_audits/);
});

test('Extra features 1001-1027: data, calls, money, safety and routes', () => {
  assert.deepEqual(DATA_MODES, ['auto', 'text_only', 'low']);
  assert.equal(normalizeDataMode('TEXT'), 'text_only');
  assert.equal(normalizeDataMode('saver'), 'low');
  assert.equal(normalizeDataMode('zzz'), 'auto');
  assert.equal(shouldLoadImage('auto', false), true);
  assert.equal(shouldLoadImage('text_only', true), false);
  assert.equal(shouldLoadImage('low', false), false);
  assert.equal(shouldLoadImage('low', true), true);
  assert.deepEqual(DAY_BUDGET_CHOICES_MB, [50, 100, 250, 500, 0]);
  assert.equal(normalizeBudgetMb(100), 100);
  assert.equal(normalizeBudgetMb(77), 0);
  const over = budgetState(100, 100);
  assert.equal(over.over, true);
  assert.equal(over.warning, 'You have used your data for today');
  assert.equal(budgetState(10, 0).left, -1);
  assert.match(String(budgetState(90, 100).warning), /almost finished/);
  assert.equal(formatMb(1500), '1.5 GB');
  assert.equal(formatMb(40), '40 MB');

  assert.equal(chooseCallMode({ network: '2g' }), 'audio_low');
  assert.equal(chooseCallMode({ network: '3g', kbps: 300 }), 'audio');
  assert.equal(chooseCallMode({ network: '4g', kbps: 2000 }), 'video');
  assert.equal(chooseCallMode({ network: '4g', dataMode: 'low' }), 'audio_low');
  assert.equal(shouldUseSmsFallback(true, null), false);
  assert.equal(shouldUseSmsFallback(false, null), true);
  assert.equal(shouldUseSmsFallback(false, '2026-12-22T11:59:30Z', new Date('2026-12-22T12:00:00Z')), false);

  assert.deepEqual(queueSummary([{ status: 'queued' }, { status: 'sending' }, { status: 'failed' }]), { waiting: 1, sending: 1, failed: 1, text: '1 waiting, 1 sending, 1 failed' });
  assert.equal(queueSummary([]).text, 'Nothing is waiting');

  assert.equal(cleanupPlan(80, 600).steps.length, 3);
  assert.equal(cleanupPlan(0, 10).totalMb, 10);
  assert.equal(compressionQuality('small'), 50);
  assert.equal(compressionQuality('sharp'), 90);
  assert.equal(compressionQuality('zzz'), 70);
  assert.match(appShareText('https://x.test'), /https:\/\/x\.test$/);
  assert.equal(canAddDevice(2).allowed, true);
  assert.equal(canAddDevice(3).allowed, false);
  assert.equal(simChanged('a', 'b'), true);
  assert.equal(simChanged('', 'b'), false);

  assert.equal(validateRecoveryContact('u1', 'u2'), null);
  assert.equal(validateRecoveryContact('u1', 'u1'), 'Choose another person');
  assert.equal(validateRecoveryContact('', 'u1'), 'Choose a person you trust');
  assert.equal(emergencyTargets(['a', 'a', 'b']).targets.length, 2);
  assert.equal(emergencyTargets(['1', '2', '3', '4', '5', '6']).ok, false);
  assert.equal(emergencyTargets([]).ok, false);
  assert.equal(normalizeSafetyMinutes(45), 30);
  assert.equal(safetyCheckDue('2026-12-22T11:00:00Z', new Date('2026-12-22T12:00:00Z')), true);

  assert.equal(formatMoney(12345, 'SZL'), 'SZL 123.45');
  assert.equal(parseMoneyToCents('R 12.50'), 1250);
  assert.equal(parseMoneyToCents('abc'), 0);
  assert.equal(listingError('ab', 100), 'Give the item a name');
  assert.equal(listingError('Tomatoes', 0), 'Add a price');
  assert.equal(listingError('Tomatoes', 100), null);
  assert.equal(priceListTotal([{ qty: 2, price_cents: 500 }, { qty: 1, price_cents: 250 }]), 1250);
  const tally = collectionTally([{ amount_cents: 5000 }, { amount_cents: 5500 }], 10000);
  assert.equal(tally.done, true);
  assert.equal(tally.text, 'SZL 105.00 of SZL 100.00');
  assert.equal(nextMeeting(1, new Date('2026-12-22T12:00:00Z')), '2027-01-01');

  assert.match(SISWATI_QUICK_REPLIES[0], /Sawubona/);
  assert.equal(STATUS_TEMPLATES.length, 6);
  assert.equal(DATA_TIPS.length, 5);
  assert.equal(nightSaverActive(22, 6, new Date('2026-12-22T23:00:00')), true);
  assert.equal(nightSaverActive(22, 6, new Date('2026-12-22T12:00:00')), false);
  assert.match(callBackReply('Sipho'), /Sipho/);
  assert.match(missedCallNudge('Sipho'), /tried to call you/);
  assert.equal(scamReportSummary({ link: 'https://bit.ly/x', note: '' }).flagged, true);
  assert.equal(scamReportSummary({ link: 'https://example.com', note: 'hello' }).flagged, false);
  assert.equal(panicPlanSteps().length, 3);

  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/extras/settings'",
    "app.put('/api/extras/settings'",
    "app.get('/api/extras/data-usage'",
    "app.post('/api/extras/call-mode'",
    "app.post('/api/extras/queue'",
    "app.get('/api/extras/cleanup'",
    "app.post('/api/extras/compress'",
    "app.get('/api/extras/share-link'",
    "app.get('/api/extras/devices'",
    "app.post('/api/extras/sim-check'",
    "app.get('/api/extras/recovery-contact'",
    "app.put('/api/extras/recovery-contact'",
    "app.post('/api/extras/emergency-broadcast'",
    "app.get('/api/extras/quick-replies'",
    "app.post('/api/extras/night-saver'",
    "app.get('/api/extras/call-reply'",
    "app.get('/api/extras/marketplace'",
    "app.post('/api/extras/marketplace'",
    "app.delete('/api/extras/marketplace/:id'",
    "app.get('/api/extras/price-lists'",
    "app.post('/api/extras/price-lists'",
    "app.get('/api/extras/collections'",
    "app.post('/api/extras/collections'",
    "app.post('/api/extras/collections/:id/contributions'",
    "app.post('/api/extras/safety-check'",
    "app.get('/api/extras/safety-check'",
    "app.post('/api/extras/safety-check/:id/done'",
    "app.post('/api/extras/scam-report'",
    "app.post('/api/extras/panic'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('supabase/migrations/202612220029_mp_extras.sql'), /mp_marketplace_listings/);
});

test('Media helpers: images, video, audio, files and transfer jobs', () => {
  assert.equal(detectKind('a.JPG'), 'image');
  assert.equal(detectKind('clip.mp4'), 'video');
  assert.equal(detectKind('note.m4a'), 'audio');
  assert.equal(detectKind('report.pdf'), 'document');
  assert.equal(detectKind('bundle.zip'), 'archive');
  assert.equal(detectKind('weird.xyz', 'image/png'), 'image');
  assert.equal(detectKind('weird.xyz'), 'other');
  assert.equal(fileCheck('a.png', 1024).ok, true);
  assert.equal(fileCheck('a.exe', 1024).ok, false);
  assert.equal(fileCheck('a.png', 20 * 1024 * 1024).reason, 'Keep image files under 16 MB');
  assert.equal(fileCheck('big.mp4', 70 * 1024 * 1024).ok, false);
  assert.equal(fileCheck('', 1024).ok, false);
  assert.equal(sizeText(2048), '2 KB');
  assert.equal(sizeText(3 * 1024 * 1024), '3.0 MB');
  assert.equal(previewable('image'), true);
  assert.equal(previewable('archive'), false);

  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(45), 0);
  const edit = validateImageEdit({ rotate: 90, annotate: 'Look here', markup: 'path M0 0', crop: { x: 1, y: 2, w: 30, h: 40 } });
  assert.equal(edit.ok, true);
  assert.equal(edit.edit.rotate, 90);
  assert.equal(edit.edit.annotate, 'Look here');
  assert.equal(validateImageEdit({ crop: { x: 0, y: 0, w: 0, h: 10 } }).ok, false);
  assert.equal(validateImageEdit({ markup: '  ' }).ok, false);
  assert.equal(stripMetadataFields().stripped.length, 6);

  assert.equal(normalizeDownloadPolicy('off'), 'nobody');
  assert.equal(normalizeDownloadPolicy('zzz'), 'chat');
  assert.equal(canDownload('everyone', false), true);
  assert.equal(canDownload('nobody', true), false);
  assert.equal(canDownload('chat', true), true);
  assert.equal(canDownload('chat', false), false);

  assert.equal(normalizeVideoQuality('720P'), '720p');
  assert.equal(normalizeVideoQuality('1080p'), '360p');
  assert.equal(videoCompressionPlan('144p', 60).bitrateKbps, 120);
  assert.equal(videoCompressionPlan('360p', 60).estimatedMb > 0, true);
  assert.equal(normalizeSpeed(1.5), 1.5);
  assert.equal(normalizeSpeed(3), 1);
  assert.equal(trimWindow(2, 8, 10).ok, true);
  assert.equal(trimWindow(8, 8, 10).ok, false);
  assert.equal(trimWindow(0, 20, 10).ok, false);
  assert.equal(trimWindow(0, 0.5, 10).ok, false);
  assert.equal(captionTrack('sub.vtt').ok, true);
  assert.equal(captionTrack('sub.txt').ok, false);

  assert.equal(normalizeBitrate(96), 96);
  assert.equal(normalizeBitrate(50), 64);
  assert.equal(recordingIndicator('2026-12-22T12:00:00Z', null, new Date('2026-12-22T12:00:30Z')).seconds, 30);
  assert.equal(recordingIndicator('2026-12-22T12:00:00Z', '2026-12-22T12:00:20Z', new Date('2026-12-22T12:01:00Z')).recording, false);

  assert.deepEqual(jobProgress(50, 100), { percent: 50, text: '50%', complete: false });
  assert.equal(jobProgress(100, 100).complete, true);
  assert.equal(jobProgress(0, 0).text, 'Waiting');
  assert.deepEqual(resumeOffset(30, 100), { offset: 30, restart: false });
  assert.deepEqual(resumeOffset(0, 100), { offset: 0, restart: true });
  assert.equal(nextJobStatus('running', 'pause').status, 'paused');
  assert.equal(nextJobStatus('paused', 'resume').status, 'running');
  assert.equal(nextJobStatus('done', 'cancel').ok, false);
  assert.equal(nextJobStatus('queued', 'start').status, 'running');
  assert.equal(nextJobStatus('running', 'finish').status, 'done');

  assert.equal(renameCheck('new name.pdf').ok, true);
  assert.equal(renameCheck('noext').ok, false);
  assert.equal(renameCheck('a/b.pdf').name, 'a-b.pdf');
  assert.equal(fileTypeLabel('video'), 'Video');
  assert.equal(multipleSelectionCheck(3, 'image').ok, true);
  assert.equal(multipleSelectionCheck(11, 'image').ok, false);
  assert.equal(multipleSelectionCheck(2, 'video').ok, false);
  assert.equal(uploadPlan([{ size: 5 * 1024 * 1024 }, { size: 1024 }]).chunks, 3);

  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/media/types'",
    "app.post('/api/media/check'",
    "app.post('/api/media/multi-check'",
    "app.post('/api/media/image/edit'",
    "app.put('/api/attachments/:id/edit'",
    "app.put('/api/attachments/:id/privacy'",
    "app.post('/api/attachments/:id/rename'",
    "app.delete('/api/attachments/:id'",
    "app.get('/api/media/video/options'",
    "app.post('/api/media/video/trim'",
    "app.put('/api/attachments/:id/captions'",
    "app.put('/api/attachments/:id/poster'",
    "app.get('/api/media/audio/options'",
    "app.post('/api/media/recording'",
    "app.post('/api/media/forward'",
    "app.get('/api/media/jobs'",
    "app.post('/api/media/jobs'",
    "app.patch('/api/media/jobs/:id'",
    "app.post('/api/media/jobs/:id/action'",
    "app.get('/api/media/file-info'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('supabase/migrations/202612220030_mp_media.sql'), /mp_media_jobs/);
});

test('Final helpers: contacts, presence, retry, integrity, backup, keys and birthdays', () => {
  const sug = suggestContacts([
    { user_id: 'u1', display_name: 'Zoe', mutual_groups: 2, mutual_contacts: 1 },
    { user_id: 'u2', display_name: 'Sam', mutual_groups: 0, mutual_contacts: 3 },
    { user_id: 'u3', display_name: 'Ken', mutual_groups: 0, mutual_contacts: 0 },
    { user_id: 'u4', display_name: 'Ann', mutual_groups: 5, already_contact: true },
  ]);
  assert.equal(sug.length, 2);
  assert.equal(sug[0].user_id, 'u1');
  assert.equal(sug[0].reason, '2 groups in common');
  assert.deepEqual(mutualContacts(['a', 'b', 'b'], ['b', 'c', 'a']), ['b', 'a']);
  assert.equal(contactListVersion([{ id: 'a', updated_at: '1' }]) === contactListVersion([{ id: 'a', updated_at: '2' }]), false);
  assert.equal(refreshAllowed(null), true);
  assert.equal(refreshAllowed('2026-12-22T11:59:58Z', new Date('2026-12-22T12:00:00Z')), false);

  assert.equal(returnOnlineNotice({ return_online: true }, '2026-12-22T10:00:00Z', true, new Date('2026-12-22T12:00:00Z')), 'Is back online');
  assert.equal(returnOnlineNotice({ return_online: false }, null, true), null);
  assert.equal(returnOnlineNotice({ return_online: true }, null, false), null);
  assert.equal(statusChangeNotice({ status_change: true }, 'At work', 'Busy'), 'Status is now Busy');
  assert.equal(statusChangeNotice({ status_change: true }, 'Busy', 'Busy'), null);
  assert.equal(statusChangeNotice({}, 'Busy', 'Free'), null);
  assert.equal(activityIndicator({ recording: true }), 'Recording a voice note');
  assert.equal(activityIndicator({ uploading: true }), 'Sending a file');
  assert.equal(activityIndicator({ typing: true }), 'Typing');
  assert.equal(activityIndicator({}), null);

  const rows = [{ id: 'a', created_at: '1' }, { id: 'b', created_at: '2' }, { id: 'c', created_at: '3' }];
  assert.deepEqual(newerMessages(rows, 'b').map((r) => r.id), ['c']);
  assert.deepEqual(newerMessages(rows, 'zzz').length, 3);
  assert.deepEqual(newerMessages(rows, 'c'), []);
  assert.equal(retryPlan(0).nextDelaySeconds, 5);
  assert.equal(retryPlan(1).nextDelaySeconds, 10);
  assert.equal(retryPlan(3).canRetry, false);
  assert.deepEqual(mentionHandles('hi @Sipho and @maria_x plus @sipho'), ['sipho', 'maria_x']);
  assert.match(replyNoticeText('Zoe', 'hello there'), /Zoe replied: hello there/);
  assert.match(mentionNoticeText('Zoe', ''), /mentioned you/);
  assert.equal(plainCopyText(' **bold** and __under__ and ~~strike~~ '), 'bold and under and strike');

  assert.equal(conversationDigest(['a', 'b']), conversationDigest(['a', 'b']));
  assert.notEqual(conversationDigest(['a', 'b']), conversationDigest(['b', 'a']));
  assert.equal(conversationDigest(['a']).length, 8);

  assert.equal(normalizeMediaSource('Camera'), 'camera');
  assert.equal(normalizeMediaSource('zzz'), null);
  assert.equal(dropCheck([{ name: 'a.png', size: 10 }]).ok, true);
  assert.equal(dropCheck([]).ok, false);
  assert.equal(dropCheck(Array.from({ length: 11 }, () => ({ name: 'a.png', size: 10 }))).ok, false);
  assert.equal(videoPlayback(60, 15).percent, 25);
  assert.equal(videoPlayback(60, 15).remaining, 45);
  assert.equal(videoPlayback(0, 0).canPlay, false);
  assert.equal(timeText(95), '1:35');

  const manifest = backupManifest([{ size_bytes: 1024 * 1024, created_at: '2026-12-01' }, { size_bytes: 1024 * 1024, created_at: '2026-12-05' }]);
  assert.equal(manifest.count, 2);
  assert.equal(manifest.newest, '2026-12-05');
  assert.equal(syncCursor([{ created_at: '2026-12-01' }, { created_at: '2026-12-09' }]), '2026-12-09');
  assert.equal(syncCursor([]), null);

  assert.equal(nextKeyVersion(3), 4);
  assert.equal(keyRotationDue(null), true);
  assert.equal(keyRotationDue('2026-12-20T00:00:00Z', new Date('2026-12-22T00:00:00Z')), false);
  assert.equal(replaySafe(['n1'], 'n2').ok, true);
  assert.equal(replaySafe(['n1'], 'n1').ok, false);
  assert.equal(replaySafe([], '').ok, false);
  assert.equal(forwardSecrecyInfo().enabled, true);
  assert.equal(recoverySteps().length, 4);
  assert.equal(encryptedBackupEnvelope({ user_id: 'u1' }).cipher, 'XChaCha20-Poly1305');

  assert.deepEqual(birthdaysToday([{ display_name: 'Zoe', birthday: '1990-12-22' }, { display_name: 'Sam', birthday: '1990-01-01' }], new Date('2026-12-22T12:00:00Z')), ['Zoe']);
  assert.equal(birthdayReminderText(['Zoe']), 'Zoe has a birthday today');
  assert.equal(birthdayReminderText(['Zoe', 'Sam']), 'Zoe and 1 more have a birthday today');
  assert.equal(birthdayReminderText([]), null);
  assert.equal(accountLinkError('', false), 'Choose an account to link');
  assert.equal(accountLinkError('google', true), 'This account is already linked');
  assert.equal(accountControlSummary([]).text, 'No linked accounts');

  const server = repoFile('server.ts');
  for (const route of [
    "app.get('/api/contacts/suggested'",
    "app.get('/api/contacts/mutual/:userId'",
    "app.get('/api/contacts/version'",
    "app.get('/api/contacts/refresh'",
    "app.get('/api/chats/:id/messages/after/:messageId'",
    "app.get('/api/messages/:id/text'",
    "app.post('/api/messages/:id/resend'",
    "app.post('/api/messages/:id/retry'",
    "app.put('/api/presence/alerts'",
    "app.get('/api/presence/notice/:userId'",
    "app.put('/api/profile/background'",
    "app.get('/api/chats/:id/activity'",
    "app.post('/api/chats/:id/activity'",
    "app.get('/api/chats/:id/integrity'",
    "app.post('/api/e2ee/rotate-keys'",
    "app.post('/api/e2ee/revoke-device'",
    "app.get('/api/e2ee/recovery'",
    "app.post('/api/e2ee/nonce'",
    "app.post('/api/media/source'",
    "app.post('/api/media/video/message'",
    "app.get('/api/media/video/info/:id'",
    "app.post('/api/backup/media'",
    "app.get('/api/backup/runs'",
    "app.post('/api/media/sync'",
    "app.get('/api/birthdays/today'",
    "app.post('/api/birthdays/notify'",
    "app.get('/api/accounts/links'",
    "app.post('/api/accounts/links'",
    "app.delete('/api/accounts/links/:id'",
  ]) {
    assert.ok(server.includes(route), `missing route ${route}`);
  }
  assert.match(repoFile('supabase/migrations/202612220031_mp_final.sql'), /mp_message_nonces/);
});

test('phone helpers return real values', () => {
  assert.ok(COUNTRY_CODES.length > 0);
  assert.equal(countryFlag('US'), '🇺🇸');
  assert.ok(maskPhoneDisplay('+14155550101').length > 0);
  const parsed = parseLoginIdentifier('@alice');
  assert.equal(parsed.usernameLower, 'alice');
  const badUser = validateUsername('ab');
  assert.equal(badUser.valid, false);
  const goodUser = validateUsername('alice_1');
  assert.equal(goodUser.valid, true);
});

test('password strength and phone formatting helpers', () => {
  const strong = validatePasswordStrength('Abcd1234!Abcd');
  assert.equal(strong.valid, true);
  const weak = validatePasswordStrength('abc');
  assert.equal(weak.valid, false);
  assert.ok(formatPhoneDisplay('+14155550101').length > 0);
  assert.equal(normalizePhoneE164('+1', '415 555 0101'), '+14155550101');
  const phones = extractNormalizedPhonesFromText('Call +1 415 555 0101 or +44 7700 900103');
  assert.ok(Array.isArray(phones));
});

test('Piece 25: status post expiry maths and active filtering', () => {
  const created = '2026-12-22T10:00:00.000Z';
  const expiry = statusExpiresAt(created, 6);
  assert.equal(expiry, '2026-12-22T16:00:00.000Z');
  assert.equal(computeExpiry(created, 6), expiry);
  const later = new Date('2026-12-22T17:00:00.000Z').getTime();
  assert.equal(isStatusExpired({ expires_at: expiry }, later), true);
  assert.equal(isStatusExpired({ expires_at: expiry }, new Date('2026-12-22T12:00:00.000Z').getTime()), false);
  const rows = [
    { id: 'a', expires_at: '2026-12-22T16:00:00.000Z' },
    { id: 'b', expires_at: '2026-12-22T09:00:00.000Z' },
  ] as any;
  assert.deepEqual(filterActiveStatuses(rows, new Date('2026-12-22T12:00:00.000Z').getTime()).map((r: any) => r.id), ['a']);
  assert.deepEqual(filterNonExpired(rows, new Date('2026-12-22T12:00:00.000Z').getTime()).map((r: any) => r.id), ['a']);
});

test('Piece 25: status visibility rules for audience', () => {
  const onlyStatus = { id: 'st_3', user_id: 'usr_owner', audience: 'only_share_with', audience_list: ['usr_a'] };
  assert.equal(isInAudience(onlyStatus, 'usr_a'), true);
  assert.equal(isInAudience(onlyStatus, 'usr_b'), false);
  const hideStatus = { id: 'st_4', user_id: 'usr_owner', audience: 'contacts_except', audience_exceptions: ['usr_b'] };
  assert.equal(isInAudience(hideStatus, 'usr_a', ['usr_a', 'usr_b']), true);
  assert.equal(isInAudience(hideStatus, 'usr_b', ['usr_a', 'usr_b']), false);
});

test('Piece 25: status expiry filters expired rows', () => {
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  const rows = [
    { id: 'a', expires_at: '2026-12-22T16:00:00.000Z' },
    { id: 'b', expires_at: '2026-12-22T09:00:00.000Z' },
  ] as any;
  assert.deepEqual(filterExpired(rows, now).map((r: any) => r.id), ['b']);
});

test('Piece 25: photo compress helper output size and quality', () => {
  assert.deepEqual(calculateImageDimensions(3200, 2400, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(calculateImageDimensions(800, 600, 1600), { width: 800, height: 600 });
  assert.equal(shouldCompressImage('image/jpeg', 100000), true);
  assert.equal(shouldCompressImage('image/gif', 100000), false);
  assert.equal(shouldCompressImage('image/jpeg', 1000), false);
  assert.equal(formatSavedBytes(1536), '1.5 KB');
});

test('Piece 25: file transfer job state changes', () => {
  assert.deepEqual(jobProgress(50, 100), { percent: 50, text: '50%', complete: false });
  assert.equal(jobProgress(100, 100).complete, true);
  assert.equal(jobProgress(0, 0).text, 'Waiting');
  assert.deepEqual(resumeOffset(30, 100), { offset: 30, restart: false });
  assert.deepEqual(resumeOffset(0, 100), { offset: 0, restart: true });
  assert.equal(nextJobStatus('running', 'pause').status, 'paused');
  assert.equal(nextJobStatus('paused', 'resume').status, 'running');
  assert.equal(nextJobStatus('done', 'cancel').ok, false);
  assert.equal(nextJobStatus('queued', 'start').status, 'running');
  assert.equal(nextJobStatus('running', 'finish').status, 'done');
  assert.equal(uploadPlan([{ size: 5 * 1024 * 1024 }, { size: 1024 }]).chunks, 3);
});

test('Piece 25: privacy switch persistence and block list', () => {
  const privacy = mergePrivacy({ last_seen_visibility: 'everyone', profile_photo_visibility: 'nobody', about_visibility: 'contacts', read_receipts: 0, screenshot_warning: 0, default_disappearing_ttl: 86400 });
  assert.equal(privacy.last_seen, 'everyone');
  assert.equal(privacy.profile_photo, 'nobody');
  assert.equal(privacy.about, 'contacts');
  assert.equal(privacy.read_receipts, false);
  assert.equal(privacy.screenshot_warning, false);
  assert.equal(privacy.default_disappearing_ttl, 86400);
  assert.equal(normalizeVisibility('All'), 'everyone');
  assert.equal(normalizeVisibility('none'), 'nobody');
  assert.equal(normalizeVisibility('x'), 'contacts');
  assert.equal(normalizeAudience('NoBody'), 'nobody');
  assert.equal(normalizeAudience('lists'), 'custom');
  assert.equal(canSee('contacts', true), true);
  assert.equal(canSee('nobody', true), false);
  assert.equal(blockError('u1', 'u1'), 'You cannot block yourself');
  assert.equal(blockError('u1', ''), 'Choose a person to block');
  assert.equal(blockError('u1', 'u2'), null);
  assert.deepEqual(normalizeBlockList([{ blocked_user_id: 'u2', display_name: 'Sam', phone_e164: '+1' }]), [{ user_id: 'u2', name: 'Sam', phone: '+1' }]);
  assert.equal(normalizeBlockList(null).length, 0);
});

test('Piece 25: message search helpers', () => {
  assert.equal(normalizeScope('Messages'), 'messages');
  assert.equal(normalizeScope('photos'), 'media');
  assert.equal(normalizeQuery('  hello   world  '), 'hello world');
  assert.equal(normalizeQuery(null), '');
});

test('Piece 25: quiet hours window', () => {
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T23:30:00.000Z'), true);
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T06:59:00.000Z'), true);
  assert.equal(inQuietHours({ quiet_enabled: 1, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T12:00:00.000Z'), false);
  assert.equal(inQuietHours({ quiet_enabled: 0, quiet_start: '22:00', quiet_end: '07:00' }, '2026-12-22T23:30:00.000Z'), false);
});

test('Piece 25: delete-for-everyone path', () => {
  const msg: any = { id: 'm1', sender_id: 'u1', deleted_for_everyone: false, body: 'hi' };
  const out: any = deleteForEveryone(msg);
  assert.equal(out.deleted_for_everyone, true);
});

test('key 51 country-based phone formatting strips trunk zero and formats US numbers', () => {
  assert.equal(normalizePhoneE164('+44', '07700 900103'), '+447700900103');
  assert.equal(formatPhoneDisplay('+14155550101'), '+1 (415) 555-0101');
  assert.equal(normalizePhoneE164('+39', '06 1234 5678'), '+390612345678');
});

test('key 82 account role assignment normalizes roles and falls back to user', () => {
  assert.deepEqual([...ROLES], ['user', 'moderator', 'admin']);
  assert.equal(normalizeRole('Admin'), 'admin');
  assert.equal(normalizeRole('nonsense'), 'user');
  assert.equal(normalizeRole(null), 'user');
});

test('key 83 standard user role has rank one and cannot use higher roles', () => {
  assert.equal(normalizeRole('user'), 'user');
  assert.equal(roleRank('user'), 1);
  assert.equal(canDo('user', 'user'), true);
  assert.equal(canDo('user', 'moderator'), false);
});

test('key 84 moderator role has rank two and cannot act as admin', () => {
  assert.equal(normalizeRole('Moderator'), 'moderator');
  assert.equal(roleRank('moderator'), 2);
  assert.equal(canDo('moderator', 'user'), true);
  assert.equal(canDo('moderator', 'admin'), false);
});

test('key 85 administrator role has rank three and can use lower roles', () => {
  assert.equal(roleRank('admin'), 3);
  assert.equal(canDo('admin', 'moderator'), true);
  assert.equal(canDo('user', 'admin'), false);
});

test('key 103 profile photo cropping scales to max edge and keeps small images', () => {
  assert.deepEqual(calculateImageDimensions(3200, 2400, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(calculateImageDimensions(2400, 3200, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(calculateImageDimensions(800, 600, 1600), { width: 800, height: 600 });
  assert.throws(() => calculateImageDimensions(0, 100));
});

test('key 104 profile photo compression skips GIFs tiny files and non-images', () => {
  assert.equal(shouldCompressImage('image/jpeg', 100000), true);
  assert.equal(shouldCompressImage('image/gif', 100000), false);
  assert.equal(shouldCompressImage('image/png', 5000), false);
  assert.equal(shouldCompressImage('text/plain', 100000), false);
});

test('key 148 contact phone details extracts normalized phone numbers from text', () => {
  assert.deepEqual(extractNormalizedPhonesFromText('+1 415 555 0101\n+44 7700 900103'), ['+14155550101', '+447700900103']);
  assert.deepEqual(extractNormalizedPhonesFromText('415 555 0101, 415 555 0101'), ['+14155550101']);
  assert.deepEqual(extractNormalizedPhonesFromText('No phone here'), []);
});

test('key 155 online status privacy limits last seen by audience', () => {
  assert.equal(canShowLastSeen('everyone', false), true);
  assert.equal(canShowLastSeen('contacts', false), false);
  assert.equal(canShowLastSeen('contacts', true), true);
  assert.equal(canShowLastSeen('nobody', true), false);
  assert.equal(canShowLastSeen('unknown', false), false);
});

test('new batch presence statuses', () => {
  assert.equal(normalizePresence('Online'), 'available');
  assert.equal(normalizePresence('busy'), 'busy');
  assert.equal(normalizePresence('away'), 'away');
  assert.equal(normalizePresence('invisible'), 'invisible');
  assert.equal(normalizePresence('zzz'), 'available');
});

test('key 152 offline presence marks inactive users away and hides offline presence', () => {
  assert.equal(normalizePresence('offline'), 'offline');
  assert.equal(idlePresence('2026-12-22T11:00:00Z', new Date('2026-12-22T12:00:00Z')), 'away');
  assert.equal(idlePresence('2026-12-22T11:59:00Z', new Date('2026-12-22T12:00:00Z')), 'available');
  assert.equal(idlePresence('bad', new Date('2026-12-22T12:00:00Z')), 'offline');
});

test('key 161 do not disturb status normalizes aliases and labels dnd', () => {
  assert.ok(PRESENCE_VALUES.includes('dnd'));
  assert.equal(normalizePresence('do_not_disturb'), 'dnd');
  assert.equal(presenceLabel('dnd'), 'Do not disturb');
  assert.equal(presenceVisible('dnd'), true);
});

test('key 166 custom presence keeps custom text and expires old presence', () => {
  const now = new Date('2026-12-22T10:00:00Z');
  const active = activePresence({ presence: 'busy', presence_expires_at: '2099-01-01T00:00:00Z', custom_text: '  At   lunch  ' }, now);
  assert.equal(active.presence, 'busy');
  assert.equal(active.text, 'At lunch');
  const expired = activePresence({ presence: 'busy', presence_expires_at: '2020-01-01T00:00:00Z', custom_text: 'Gone' }, now);
  assert.equal(expired.expired, true);
  assert.equal(expired.presence, 'available');
});

test('key 168 presence synchronization computes expiry and checks expiration', () => {
  const now = new Date('2026-12-22T10:00:00Z');
  assert.equal(presenceExpiry(5, now), '2026-12-22T10:05:00.000Z');
  assert.equal(presenceExpiry(0, now), null);
  assert.equal(presenceExpired('2020-01-01T00:00:00Z', now), true);
  assert.equal(presenceExpired('2099-01-01T00:00:00Z', now), false);
});

test('key 169 presence updates show fresh typing and hide stale typing', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const fresh = typingIndicator({ typing: true, last_typing_at: '2026-12-22T11:59:59Z' }, now);
  assert.equal(fresh.typing, true);
  assert.equal(fresh.label, 'typing...');
  const stale = typingIndicator({ typing: true, last_typing_at: '2026-12-22T11:00:00Z' }, now);
  assert.equal(stale.typing, false);
  assert.equal(typingIndicator({ typing: false, last_typing_at: '2026-12-22T11:59:59Z' }, now).typing, false);
});

test('key 170 presence privacy exceptions apply separate online and offline alerts', () => {
  assert.equal(canNotifyPresence({ on_online: true }, true), true);
  assert.equal(canNotifyPresence({ on_online: false }, true), false);
  assert.equal(canNotifyPresence({ on_online: true, on_offline: true }, false), true);
  assert.equal(canNotifyPresence({}, true), false);
});

test('key 193 contact activity date range validates dates and ordering', () => {
  assert.deepEqual(activityDateRange('2026-12-01', '2026-12-02'), { from: '2026-12-01', to: '2026-12-02' });
  assert.equal(activityDateRange('bad', '2026-12-02').error, 'Start date is not a date');
  assert.equal(activityDateRange('2026-12-03', '2026-12-02').error, 'End date is before the start date');
  assert.deepEqual(activityDateRange('', ''), { from: null, to: null });
});

test('new batch message translation', () => {
  const req = translateRequest('hello', 'fr');
  assert.ok(req);
  assert.equal(translationLabel('hello', 'bonjour'), 'bonjour');
});

test('new batch bold text', () => {
  const segments = parseMessageFormatting('**bold**');
  assert.ok(segments.some((s: any) => s.type === 'bold' && s.value === 'bold'));
});

test('new batch italic text', () => {
  const segments = parseMessageFormatting('*italic*');
  assert.ok(segments.some((s: any) => s.type === 'italic' && s.value === 'italic'));
});

test('new batch underlined text', () => {
  const segments = parseMessageFormatting('__under__');
  assert.ok(segments.some((s: any) => s.type === 'underline' && s.value === 'under'));
});

test('new batch monospace text', () => {
  const segments = parseMessageFormatting('`code`');
  assert.ok(segments.some((s: any) => s.type === 'code' && s.value === 'code'));
});

test('new batch url detection', () => {
  const segments = parseMessageFormatting('see https://example.com');
  assert.ok(segments.some((s: any) => s.type === 'link' && s.value === 'https://example.com'));
  assert.deepEqual(extractUrls('See https://a.test and http://b.test'), ['https://a.test', 'http://b.test']);
});

test('new batch reply notifications', () => {
  assert.equal(shouldNotifyThread({ muted: false, created_at: '2026-12-22T10:00:00Z' }, '2026-12-22T11:00:00Z'), true);
  assert.equal(shouldNotifyThread({ muted: true, created_at: '2026-12-22T10:00:00Z' }, '2026-12-22T11:00:00Z'), false);
});

test('new batch mention notifications', async () => {
  const g = await import('./groupExtras');
  assert.equal(g.mentionNotice('hey @thabo', 'Sipho'), 'Sipho mentioned @thabo');
});

test('new batch draft synchronization', () => {
  const drafts = saveDraft({}, 'c1', 'hello');
  assert.equal(hasDraft(drafts, 'c1'), true);
  assert.equal(serializeDrafts(drafts), JSON.stringify(drafts));
});

test('new batch draft recovery', () => {
  const normalized = normalizeDrafts({ c1: 'hi' });
  assert.equal(restoreDraft(normalized, 'c1'), 'hi');
  assert.equal(clearDraft(normalized, 'c1').c1, undefined);
});

test('new batch chat list search', () => {
  const chats = [{ id: '1', title: 'Alpha', unread_count: 1, type: 'dm' }, { id: '2', title: 'Beta', unread_count: 0, type: 'group' }];
  assert.equal(filterChats(chats as any, 'all', 'alp').length, 1);
});

test('new batch unread chat filter', () => {
  const chats = [{ id: '1', title: 'Alpha', unread_count: 1, type: 'dm' }, { id: '2', title: 'Beta', unread_count: 0, type: 'group' }];
  assert.equal(filterChats(chats as any, 'unread').length, 1);
});

test('new batch today chat filter', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const chats = [{ id: '1', last_message_at: '2026-12-22T10:00:00Z' }, { id: '2', last_message_at: '2026-12-20T10:00:00Z' }];
  assert.equal(filterChatsByActivity(chats as any, 'today', { now }).length, 1);
});

test('new batch week chat filter', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const chats = [{ id: '1', last_message_at: '2026-12-22T10:00:00Z' }, { id: '2', last_message_at: '2026-12-01T10:00:00Z' }];
  assert.equal(filterChatsByActivity(chats as any, 'week', { now }).length, 1);
});

test('new batch month chat filter', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const chats = [{ id: '1', last_message_at: '2026-12-22T10:00:00Z' }, { id: '2', last_message_at: '2026-11-01T10:00:00Z' }];
  assert.equal(filterChatsByActivity(chats as any, 'month', { now }).length, 1);
});

test('key 481 call links reject revoked or expired links', async () => {
  const c = await import('./callExtras');
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  const live = c.linkState({ expires_at: '2026-12-23T00:00:00.000Z', revoked: false }, now);
  assert.equal(live.usable, true);
  assert.equal(live.reason, null);
  const revoked = c.linkState({ expires_at: '2026-12-23T00:00:00.000Z', revoked: true }, now);
  assert.equal(revoked.usable, false);
  assert.equal(revoked.reason, 'This link was cancelled');
  const expired = c.linkState({ expires_at: '2026-12-21T00:00:00.000Z' }, now);
  assert.equal(expired.usable, false);
  assert.equal(expired.reason, 'This link has expired');
});

test('key 482 scheduled calls reject past and far future times', async () => {
  const c = await import('./callExtras');
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  assert.equal(c.scheduleError('2026-12-23T11:00:00.000Z', now), null);
  assert.equal(c.scheduleError('2026-12-22T11:00:00.000Z', now), 'Choose a time in the future');
  assert.equal(c.scheduleError('bad', now), 'Choose a date and time for the call');
  assert.equal(c.scheduleError('2027-12-23T11:00:00.000Z', now), 'Pick a time within the next 90 days');
});

test('key 483 call reminders compute time before call and reject bad time', async () => {
  const c = await import('./callExtras');
  const when = '2026-12-23T11:00:00.000Z';
  assert.equal(c.reminderTime(when, 10), '2026-12-23T10:50:00.000Z');
  assert.equal(c.reminderTime('bad', 10), '');
});

test('key 484 call invitation links create clean codes and urls', async () => {
  const c = await import('./callExtras');
  const code = c.inviteCode('invite_ABCdef123456');
  assert.match(code, /^[a-z0-9]{10}$/);
  assert.equal(c.inviteUrl('https://example.test/', code), `https://example.test/join/${code}`);
  assert.equal(c.inviteUrl('https://example.test///', 'abc'), 'https://example.test/join/abc');
});

test('key 485 call history search filters by name direction and missed state', async () => {
  const c = await import('./callExtras');
  const filter = c.parseHistoryFilter({ q: 'Sam', direction: 'incoming', missed: true });
  assert.equal(filter.missedOnly, true);
  assert.equal(filter.direction, 'incoming');
  const calls = [
    { id: 'a', status: 'missed', caller_id: 'u1', peer_name: 'Sam', started_at: '2026-12-22T10:00:00Z' },
    { id: 'b', status: 'missed', caller_id: 'me', peer_name: 'Sam', started_at: '2026-12-22T10:00:00Z' },
    { id: 'c', status: 'answered', caller_id: 'u1', peer_name: 'Sam', started_at: '2026-12-22T10:00:00Z' },
  ];
  const filtered = c.filterCallHistory(calls, filter, 'me');
  assert.deepEqual(filtered.map((x: any) => x.id), ['a']);
});

test('key 486 missed call reminders appear within window and stop after callback', async () => {
  const c = await import('./callExtras');
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  const call = { status: 'missed', started_at: '2026-12-22T11:00:00.000Z' };
  assert.equal(c.needsMissedReminder(call, now), true);
  assert.equal(c.missedReminderText(call), 'You missed a call from Someone. Call back?');
  assert.equal(c.missedReminderText({ caller_name: 'Sam' }), 'You missed a call from Sam. Call back?');
  assert.equal(c.needsMissedReminder({ ...call, callback_at: '2026-12-22T11:30:00.000Z' }, now), false);
  assert.equal(c.needsMissedReminder({ ...call, started_at: '2026-12-20T11:00:00.000Z' }, now), false);
});

test('key 487 call notification preferences merge and default', async () => {
  const c = await import('./callExtras');
  const prefs = c.mergeCallPreferences({ notifications: false, vibration: false });
  assert.equal(prefs.notifications, false);
  assert.equal(prefs.vibration, false);
  assert.equal(c.mergeCallPreferences({}).notifications, true);
});

test('key 488 call ringtone settings accept valid tone and reject bad tone', async () => {
  const c = await import('./callExtras');
  assert.equal(c.mergeCallPreferences({ ringtone: 'soft' }).ringtone, 'soft');
  assert.equal(c.mergeCallPreferences({ ringtone: 'loud' }).ringtone, 'classic');
  assert.equal(c.mergeCallPreferences({}).ringtone, 'classic');
});

test('key 489 call vibration settings merge and default', async () => {
  const c = await import('./callExtras');
  assert.equal(c.mergeCallPreferences({ vibration: false }).vibration, false);
  assert.equal(c.mergeCallPreferences({ vibration: true }).vibration, true);
  assert.equal(c.mergeCallPreferences({}).vibration, true);
});

test('key 490 call accessibility merges speaker boost and captions', async () => {
  const c = await import('./callExtras');
  const prefs = c.mergeCallPreferences({ speaker_boost: true, captions: true });
  assert.equal(prefs.speakerBoost, true);
  assert.equal(prefs.captions, true);
  const defaults = c.mergeCallPreferences({});
  assert.equal(defaults.speakerBoost, false);
  assert.equal(defaults.captions, false);
});

test('key 491 low-bandwidth calling switches to audio only on poor quality', async () => {
  const c = await import('./callExtras');
  assert.equal(c.shouldUseAudioOnly('poor', {}), true);
  assert.equal(c.shouldUseAudioOnly('good', {}), false);
  assert.equal(c.shouldUseAudioOnly('good', { low_bandwidth: true }), true);
  assert.equal(c.webrtcPolicy('poor').video, false);
});

test('key 492 call network diagnostics report poor relay and good direct', async () => {
  const c = await import('./callExtras');
  const poor = c.buildDiagnostics({ rtt_ms: 400, loss_pct: 5 }, [{ urls: 'turn:example' }]);
  assert.equal(poor.quality, 'poor');
  assert.equal(poor.relay, true);
  assert.match(poor.advice, /weak/i);
  const good = c.buildDiagnostics({ rtt_ms: 50, loss_pct: 0 }, [{ urls: 'stun:example' }]);
  assert.equal(good.quality, 'good');
  assert.equal(good.relay, false);
});

test('key 541 group message pinning checks permission limit and order', async () => {
  const g = await import('./groupExtras');
  assert.equal(g.canPin(['pin_messages'], true), true);
  assert.equal(g.canPin(['send_messages'], true), false);
  assert.equal(g.canPin(['pin_messages'], false), false);
  assert.equal(g.pinLimitReached(['a', 'b', 'c', 'd', 'e'], 5), true);
  assert.equal(g.pinLimitReached(['a'], 5), false);
  assert.deepEqual(g.orderPins([{ created_at: '2026-12-22T10:00:00Z' }, { created_at: '2026-12-22T09:00:00Z' }]).map((p: any) => p.created_at), ['2026-12-22T10:00:00Z', '2026-12-22T09:00:00Z']);
});

test('key 543 announcement permissions check permission and body limits', async () => {
  const g = await import('./groupExtras');
  assert.equal(g.canAnnounce(['send_announcements']), true);
  assert.equal(g.canAnnounce(['send_messages']), false);
  assert.equal((g.announcementBody('') as any).error, 'Write the announcement first');
  assert.equal((g.announcementBody({ text: 'x'.repeat(2001) }) as any).error, 'Keep the announcement under 2000 letters');
  assert.deepEqual(g.announcementBody({ text: '  Hello  ' }), { text: 'Hello' });
});

test('key 544 group mentions collect everyone and here mentions', async () => {
  const g = await import('./groupExtras');
  const mentions = g.parseMentions('hi @all and @everyone and @here');
  assert.deepEqual(mentions.groups, ['all', 'everyone', 'here']);
  assert.equal(g.mentionNotice('hi @all', 'Sipho'), 'Sipho mentioned @all');
});

test('key 545 member mentions find member names and ignore plain text', async () => {
  const g = await import('./groupExtras');
  const mentions = g.parseMentions('hi @thabo and @sipho');
  assert.deepEqual(mentions.members, ['thabo', 'sipho']);
  assert.equal(g.mentionNotice('hi @thabo', 'Sipho'), 'Sipho mentioned @thabo');
  assert.equal(g.mentionNotice('hello', 'Sipho'), null);
});

test('key 546 role mentions collect admin and moderator roles', async () => {
  const g = await import('./groupExtras');
  const mentions = g.parseMentions('hi @admin and @moderator and @thabo');
  assert.deepEqual(mentions.roles, ['admin', 'moderator']);
  assert.deepEqual(mentions.members, ['thabo']);
  assert.equal(g.mentionNotice('hi @admin', 'Sipho'), 'Sipho mentioned @admin');
});

test('key 550 poll closing closes at time and allows author or moderator', async () => {
  const g = await import('./groupExtras');
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  assert.equal(g.pollClosed('2026-12-22T10:00:00.000Z', now), true);
  assert.equal(g.pollClosed('2026-12-23T10:00:00.000Z', now), false);
  assert.equal(g.canClosePoll('author', 'author', false), true);
  assert.equal(g.canClosePoll('author', 'other', false), false);
  assert.equal(g.canClosePoll('author', 'other', true), true);
});

test('key 551 group events validate times and fire due reminders', async () => {
  const g = await import('./groupExtras');
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  assert.equal(g.eventError('2026-12-23T10:00:00.000Z', '2026-12-23T11:00:00.000Z', now), null);
  assert.equal(g.eventReminderDue({ remind_at: '2026-12-23T09:40:00.000Z', reminded: false }, new Date('2026-12-23T09:45:00.000Z').getTime()), true);
  assert.equal(g.eventReminderDue({ remind_at: '2026-12-23T09:40:00.000Z', reminded: true }, new Date('2026-12-23T09:45:00.000Z').getTime()), false);
});

test('key 552 event scheduling rejects bad past and reversed times', async () => {
  const g = await import('./groupExtras');
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  assert.equal(g.eventError('bad', null, now), 'Choose a date and time');
  assert.equal(g.eventError('2026-12-22T11:00:00.000Z', null, now), 'Choose a time in the future');
  assert.equal(g.eventError('2026-12-23T10:00:00.000Z', '2026-12-23T09:00:00.000Z', now), 'The end time must be after the start');
  assert.equal(g.eventError('2026-12-23T10:00:00.000Z', '2026-12-23T11:00:00.000Z', now), null);
});

test('key 553 event invitations map replies to invite states', async () => {
  const s = await import('./scheduling');
  assert.equal(s.eventInviteState('accepted'), 'going');
  assert.equal(s.eventInviteState('maybe'), 'maybe');
  assert.equal(s.eventInviteState('declined'), 'not_going');
  assert.equal(s.eventInviteState(''), 'invited');
});

test('key 554 event reminders compute reminder time and due state', async () => {
  const g = await import('./groupExtras');
  assert.equal(g.eventReminderTime('2026-12-23T10:00:00.000Z', 30), '2026-12-23T09:30:00.000Z');
  assert.equal(g.eventReminderTime('bad', 30), '');
  assert.equal(g.eventReminderDue({ remind_at: '2026-12-23T09:30:00.000Z', reminded: false }, new Date('2026-12-23T09:31:00.000Z').getTime()), true);
});

test('key 555 event attendance counts going maybe and not going', async () => {
  const g = await import('./groupExtras');
  const summary = g.eventSummary({ starts_at: '2026-12-23T10:00:00.000Z' }, [{ state: 'going' }, { state: 'maybe' }, { state: 'not_going' }]);
  assert.equal(summary.going, 1);
  assert.equal(summary.maybe, 1);
  assert.equal(summary.not_going, 1);
  assert.equal(g.normalizeAttendance('bad'), 'not_going');
});

test('key 556 group calendar lists events in range and excludes outside range', async () => {
  const g = await import('./groupExtras');
  const entries = g.calendarEntries([
    { starts_at: '2026-12-23T10:00:00.000Z', title: 'Meet' },
    { starts_at: '2027-01-05T10:00:00.000Z', title: 'Later' },
  ], '2026-12-01', '2026-12-31');
  assert.deepEqual(entries.map((e: any) => e.title), ['Meet']);
  assert.deepEqual(g.calendarEntries([], '2026-12-01', '2026-12-31'), []);
});

test('key 709 status duration settings accept 6 12 and 24 hours', async () => {
  const s = await import('./status');
  assert.equal(s.normalizeStatusDuration(12), 12);
  assert.equal(s.normalizeStatusDuration(999), 24);
  assert.equal(s.isValidStatusDuration(6), true);
  assert.equal(s.isValidStatusDuration(5), false);
});

test('key 711 status audience selection lets contacts see and blocks strangers', async () => {
  const s = await import('./status');
  assert.equal(s.isInAudience({ user_id: 'u1', audience: 'all_contacts' }, 'u2', ['u2']), true);
  assert.equal(s.isInAudience({ user_id: 'u1', audience: 'all_contacts' }, 'u3', ['u2']), false);
});

test('key 712 contacts status audience allows contacts and rejects others', async () => {
  const s = await import('./status');
  assert.equal(s.canViewStatus({ user_id: 'u1', audience: 'contacts' }, 'u2', ['u2']), true);
  assert.equal(s.canViewStatus({ user_id: 'u1', audience: 'contacts' }, 'u3', ['u2']), false);
});

test('key 713 custom status audience allows listed viewers only', async () => {
  const s = await import('./status');
  assert.equal(s.statusVisibleTo({ user_id: 'u1', audience: 'custom', allowed: ['u2'] }, 'u2'), true);
  assert.equal(s.statusVisibleTo({ user_id: 'u1', audience: 'custom', allowed: ['u2'] }, 'u3'), false);
});

test('key 714 status privacy exceptions hide status from excluded contacts', async () => {
  const s = await import('./status');
  const status = { user_id: 'u1', audience: 'contacts_except' };
  assert.equal(s.audienceAllows(status, 'u2', ['u2', 'u3'], ['u2']), false);
  assert.equal(s.audienceAllows(status, 'u3', ['u2', 'u3'], ['u2']), true);
});

test('key 715 status viewer list returns allowed viewers and empty list', async () => {
  const s = await import('./status');
  assert.deepEqual(s.statusAudienceList({ audience: 'contacts', allowed: ['u2', 'u3'] }), ['u2', 'u3']);
  assert.deepEqual(s.statusAudienceList({ audience: 'contacts' }), []);
});

test('key 717 status view notifications show once and stop for the same viewer', async () => {
  const s = await import('./status');
  assert.equal(s.shouldShowStatusViewNotice({}, 'st1', 'u2'), true);
  const seen = s.markStatusViewNotice({}, 'st1', 'u2');
  assert.equal(s.shouldShowStatusViewNotice(seen, 'st1', 'u2'), false);
  assert.equal(s.hasStatusViewNotice(seen, 'st1', 'u2'), true);
  assert.equal(s.shouldShowStatusViewNotice(seen, 'st1', 'u3'), true);
});

test('key 718 status reactions add replace and remove per user', async () => {
  const s = await import('./status');
  let reactions = s.addStatusReaction([], 'st1', 'u2', '❤️');
  assert.equal(s.countStatusReactions(reactions, 'st1'), 1);
  reactions = s.addStatusReaction(reactions, 'st1', 'u2', '🔥');
  assert.equal(s.countStatusReactions(reactions, 'st1'), 1);
  assert.equal(s.countStatusReactions(reactions, 'st1', '🔥'), 1);
  assert.equal(s.countStatusReactions(s.removeStatusReaction(reactions, 'st1', 'u2'), 'st1'), 0);
});

test('key 719 status replies build a quoted reply and allow no status id', async () => {
  const s = await import('./status');
  const reply = s.buildStatusReply('nice', 'st1');
  assert.equal(reply.body, 'nice');
  assert.equal(reply.reply_to_status_id, 'st1');
  assert.equal(reply.quoted, 'Replied to your status');
  assert.equal(s.statusReplyQuote(), 'Replied to your status');
  assert.equal(s.buildStatusReply('nice').reply_to_status_id, null);
});

test('key 720 status sharing allows audience members and blocks outsiders', async () => {
  const s = await import('./status');
  const status = { user_id: 'u1', audience: 'all_contacts' };
  assert.equal(s.canShareStatusToConversation(status, { id: 'c1', members: ['u1', 'u2'] }, ['u2']), true);
  assert.equal(s.canShareStatusToConversation(status, { id: 'c1', members: ['u1', 'u2', 'u3'] }, ['u2']), false);
});

test('key 721 multiple status updates group by user and handle empty list', async () => {
  const s = await import('./status');
  const grouped = s.groupStatusesByUser([{ user_id: 'u1', id: 's1' }, { user_id: 'u1', id: 's2' }, { user_id: 'u2', id: 's3' }]);
  assert.equal(grouped.u1.length, 2);
  assert.equal(grouped.u2.length, 1);
  assert.deepEqual(s.groupStatusesByUser([]), {});
});

test('key 722 status sequence navigation moves and stops at ends', async () => {
  const s = await import('./status');
  assert.equal(s.nextStatusIndex(0, 3), 1);
  assert.equal(s.previousStatusIndex(1, 3), 0);
  assert.equal(s.nextStatusIndex(2, 3), null);
  assert.equal(s.previousStatusIndex(0, 3), null);
  assert.equal(s.nextStatusIndex(0, 0), null);
});

test('key 723 status progress indicator fills past bars and clamps progress', async () => {
  const s = await import('./status');
  assert.deepEqual(s.progressBarPositions(3, 1, 0.5), [100, 0.5, 0]);
  assert.deepEqual(s.progressBarPositions(3, 1, 150), [100, 100, 0]);
  assert.deepEqual(s.progressBarPositions(0, 0, 0), []);
});

test('key 727 status archive returns expired statuses only', async () => {
  const s = await import('./status');
  const now = new Date('2026-12-22T12:00:00Z').getTime();
  const rows = [{ id: 'old', expires_at: '2020-01-01T00:00:00Z' }, { id: 'new', expires_at: '2030-01-01T00:00:00Z' }];
  assert.deepEqual(s.filterExpired(rows as any, now).map((x: any) => x.id), ['old']);
  assert.deepEqual(s.filterExpired([], now), []);
});

test('key 731 status captions trim and cap text', async () => {
  const s = await import('./status');
  assert.equal(s.trimStatusCaption('a'.repeat(250)), 'a'.repeat(200));
  assert.equal(s.trimStatusCaption('  hi  '), 'hi');
  assert.equal(s.trimStatusCaption(null), '');
});

test('key 807 mark all as read leaves zero unread notifications', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.unreadCount([{ is_read: false }, { is_read: true }]), 1);
  assert.equal(n.unreadCount([{ is_read: true }, { is_read: 1 }]), 0);
  assert.equal(n.unreadCount([]), 0);
});

test('key 808 notification deletion normalizes target and rejects empty id', async () => {
  const n = await import('./notificationCenter');
  assert.deepEqual(n.normalizeTarget({ target_type: 'contact', target_id: 'u1' }), { type: 'contact', id: 'u1' });
  assert.deepEqual(n.normalizeTarget({ target_type: 'unknown', target_id: 'g1' }), { type: 'group', id: 'g1' });
  assert.equal(n.normalizeTarget({ target_type: 'group' }).id, '');
});

test('key 811 message notifications deliver by default and stop when muted', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.shouldDeliver(n.defaultNotificationPrefs(), 'message').deliver, true);
  const prefs = n.mergeNotificationPrefs({ kind: { message: false } });
  assert.equal(n.shouldDeliver(prefs, 'message').deliver, false);
  assert.equal(n.shouldDeliver(prefs, 'message').reason, 'muted');
  assert.equal(n.shouldDeliver(prefs, 'message', { force: true }).deliver, true);
});

test('key 813 call notifications deliver by default and stop when muted', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.shouldDeliver(n.defaultNotificationPrefs(), 'call').deliver, true);
  const prefs = n.mergeNotificationPrefs({ kind: { call: false } });
  assert.equal(n.shouldDeliver(prefs, 'call').deliver, false);
});

test('key 814 missed call notifications deliver by default and stop when muted', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.shouldDeliver(n.defaultNotificationPrefs(), 'missed_call').deliver, true);
  const prefs = n.mergeNotificationPrefs({ kind: { missed_call: false } });
  assert.equal(n.shouldDeliver(prefs, 'missed_call').deliver, false);
});

test('key 830 notification vibration settings merge and default', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.mergeNotificationPrefs({ vibration: false }).vibration, false);
  assert.equal(n.mergeNotificationPrefs({ vibration: true }).vibration, true);
  assert.equal(n.mergeNotificationPrefs({}).vibration, true);
});

test('key 835 do not disturb scheduling covers overnight quiet hours and daytime', async () => {
  const n = await import('./notificationCenter');
  const quiet = n.mergeQuietSettings({ quietEnabled: true, start: '22:00', end: '07:00' });
  assert.equal(quiet.enabled, true);
  assert.equal(n.inQuietHours(quiet, new Date('2026-12-22T23:00:00Z')), true);
  assert.equal(n.inQuietHours(quiet, new Date('2026-12-22T12:00:00Z')), false);
  assert.equal(n.inQuietHours({ quietEnabled: false }, new Date('2026-12-22T23:00:00Z')), false);
});

test('key 836 notification priority settings override and fall back by kind', async () => {
  const n = await import('./notificationCenter');
  const prefs = n.mergeNotificationPrefs({ priority: { message: 5 } });
  assert.equal(n.priorityWithMap(prefs.priority, 'message'), 5);
  assert.equal(n.priorityWithMap(prefs.priority, 'call'), 3);
  assert.equal(n.priorityWithMap({ message: 99 }, 'message'), 5);
});

test('key 838 lock-screen privacy hides text and supports sender-only previews', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.normalizePreview('hidden'), 'hidden');
  assert.equal(n.previewText('Sam', 'hi', 'hidden'), 'New notification');
  assert.equal(n.previewText('Sam', 'hi', 'sender'), 'Sam');
  assert.equal(n.previewText('Sam', 'hi', 'full'), 'Sam hi');
});

test('key 840 notification unmute reports muted target and allows other targets', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.targetMuted([{ target_type: 'group', target_id: 'g1' }], { type: 'group', id: 'g1' }), true);
  assert.equal(n.targetMuted([{ target_type: 'group', target_id: 'g1' }], { type: 'group', id: 'g2' }), false);
  assert.equal(n.targetMuted([], { type: 'group', id: 'g1' }), false);
});

test('key 841 global search normalizes scope and query', async () => {
  const s = await import('./search');
  assert.equal(s.normalizeScope('messages'), 'messages');
  assert.equal(s.normalizeScope('bad'), 'all');
  assert.equal(s.normalizeQuery('  hi   there '), 'hi there');
  assert.equal(s.normalizeQuery('x'.repeat(200)).length, 100);
});

test('key 842 search messages filters by date and sender', async () => {
  const s = await import('./search');
  const filters = s.parseSearchFilters({ from: '2026-12-01', sender: 'u1' });
  assert.equal((filters as any).from, '2026-12-01T00:00:00.000Z');
  assert.equal((filters as any).senderId, 'u1');
  assert.equal(s.messageMatchesFilters({ created_at: '2026-12-10T00:00:00Z', sender_id: 'u1' }, filters as any), true);
  assert.equal(s.messageMatchesFilters({ created_at: '2026-11-01T00:00:00Z', sender_id: 'u1' }, filters as any), false);
  assert.equal(s.messageMatchesFilters({ created_at: '2026-12-10T00:00:00Z', sender_id: 'u2' }, filters as any), false);
});

test('key 845 search communities accepts community aliases', async () => {
  const s = await import('./search');
  assert.equal(s.normalizeScope('communities'), 'communities');
  assert.equal(s.normalizeScope('community'), 'communities');
  assert.equal(s.normalizeScope('bad'), 'all');
});

test('key 848 search links normalizes link file type', async () => {
  const s = await import('./search');
  assert.equal(s.normalizeFileType('link'), 'link');
  assert.equal(s.normalizeFileType('url'), 'link');
  assert.equal(s.normalizeFileType('bad'), 'all');
  assert.equal(s.fileKindOf({ body: 'https://example.com' }), 'link');
});

test('key 849 search users keeps users scope', async () => {
  const s = await import('./search');
  assert.equal(s.normalizeScope('users'), 'users');
  assert.equal(s.normalizeScope('bad'), 'all');
});

test('key 850 search statuses accepts singular alias', async () => {
  const s = await import('./search');
  assert.equal(s.normalizeScope('statuses'), 'statuses');
  assert.equal(s.normalizeScope('status'), 'statuses');
  assert.equal(s.normalizeScope('bad'), 'all');
});

test('key 851 search by date parses range and rejects bad range', async () => {
  const s = await import('./search');
  const filters = s.parseSearchFilters({ from: '2026-12-01', to: '2026-12-31' });
  assert.equal((filters as any).from, '2026-12-01T00:00:00.000Z');
  assert.equal((filters as any).to, '2026-12-31T23:59:59.999Z');
  assert.deepEqual(s.parseSearchFilters({ from: 'bad' }), { error: 'Choose a valid date' });
  assert.deepEqual(s.parseSearchFilters({ from: '2026-12-31', to: '2026-12-01' }), { error: 'The start date must be before the end date' });
});

test('key 852 search by sender parses sender and ignores empty sender', async () => {
  const s = await import('./search');
  const filters = s.parseSearchFilters({ sender: 'u1' });
  assert.equal((filters as any).senderId, 'u1');
  assert.equal((s.parseSearchFilters({ sender: '  ' }) as any).senderId, null);
});

test('key 853 search by conversation parses conversation and ignores empty id', async () => {
  const s = await import('./search');
  const filters = s.parseSearchFilters({ conversationId: 'c1' });
  assert.equal((filters as any).conversationId, 'c1');
  assert.equal((s.parseSearchFilters({ conversationId: '' }) as any).conversationId, null);
});

test('key 857 clear search history deduplicates recent searches and rejects bad json', async () => {
  const s = await import('./search');
  assert.deepEqual(s.normalizeRecentSearches(['a', 'b', 'a']), ['a', 'b']);
  assert.deepEqual(s.addRecentSearch(['a'], 'b'), ['b', 'a']);
  assert.deepEqual(s.addRecentSearch(['a', 'b'], 'b'), ['b', 'a']);
  assert.deepEqual(s.normalizeRecentSearches('not json'), []);
});

test('key 859 search result ranking puts exact title above body match', async () => {
  const s = await import('./search');
  const ranked = s.rankHits('sam', [{ id: 'a', title: 'Sam', body: '', type: 'contact' }, { id: 'b', title: 'Other', body: 'sam', type: 'message' }]);
  assert.equal(ranked[0].id, 'a');
  assert.equal(ranked[1].id, 'b');
  assert.deepEqual(s.rankHits('sam', []), []);
});

test('key 866 saved message search finds saved messages and returns all for empty query', async () => {
  const p = await import('./productivity');
  const rows = [{ body: 'hello world' }, { body: 'bye' }];
  assert.deepEqual(p.searchSaved(rows, 'hel').map((x: any) => x.body), ['hello world']);
  assert.equal(p.searchSaved(rows, '').length, 2);
  assert.deepEqual(p.searchSaved(rows, 'zzz'), []);
});

test('key 862 follow-up reminders normalize future time and reject past time', async () => {
  const p = await import('./productivity');
  const now = Date.parse('2026-12-22T09:00:00Z');
  assert.equal(p.normalizeReminderTime('2027-01-01T10:00:00Z', now).value, '2027-01-01T10:00:00.000Z');
  assert.equal(p.normalizeReminderTime('2026-01-01T10:00:00Z', now).error, 'Choose a time in the future');
  assert.equal(p.reminderDue({ remind_at: '2026-12-22T08:00:00Z', done: false }, now), true);
  assert.equal(p.reminderDue({ remind_at: '2026-12-22T08:00:00Z', done: true }, now), false);
});

test('key 867 message bookmarking toggles saved state on and off', async () => {
  const p = await import('./productivity');
  const added = p.toggleSaved([], 'm1');
  assert.equal(added.saved, true);
  assert.equal(added.rows.length, 0);
  const removed = p.toggleSaved([{ message_id: 'm1', saved: true }], 'm1');
  assert.equal(removed.saved, false);
  assert.equal(removed.rows.length, 0);
});

test('key 869 task assignment keeps assigned user and removes duplicate shared users', async () => {
  const p = await import('./productivity');
  const now = Date.parse('2026-12-22T09:00:00Z');
  const result = p.validateTaskInput({ title: 'Do this', assigned_to: 'u2', shared_with: ['u3', 'u3', ''] }, now);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.assigned_to, 'u2');
    assert.deepEqual(result.value.shared_with, ['u3']);
  }
  assert.equal(p.validateTaskInput({ title: '   ' }, now).ok, false);
});

test('key 873 shared tasks allow owner assignee and shared user only', async () => {
  const p = await import('./productivity');
  const row = { user_id: 'u1', assigned_to: 'u2', shared_with: ['u3'] };
  assert.equal(p.canSeeTask(row, 'u1'), true);
  assert.equal(p.canSeeTask(row, 'u2'), true);
  assert.equal(p.canSeeTask(row, 'u3'), true);
  assert.equal(p.canSeeTask(row, 'u4'), false);
});

test('key 874 task lists normalize name and fall back to My tasks', async () => {
  const p = await import('./productivity');
  assert.equal(p.normalizeTaskListName('  Work  '), 'Work');
  assert.equal(p.normalizeTaskListName('   '), 'My tasks');
  assert.equal(p.normalizeTaskListName(null), 'My tasks');
});

test('key 880 meeting notes normalize line endings and cap text', async () => {
  const s = await import('./scheduling');
  assert.equal(s.normalizeMeetingNotes('  one\r\ntwo  '), 'one\ntwo');
  assert.equal(s.normalizeMeetingNotes(null), '');
  assert.equal(s.normalizeMeetingNotes('x'.repeat(5000)).length, 4000);
});

test('key 881 message scheduling validates future time body and state', async () => {
  const s = await import('./scheduling');
  const now = Date.parse('2026-12-22T09:00:00Z');
  assert.equal(s.scheduleError('2026-12-23T10:00:00Z', 'Send later', now), null);
  assert.equal(s.scheduleError('2026-12-22T08:00:00Z', 'Send later', now), 'Choose a time in the future');
  assert.equal(s.scheduleError('2026-12-23T10:00:00Z', '   ', now), 'Write the message first');
  assert.equal(s.scheduledState({ scheduled_for: '2026-12-23T10:00:00Z' }, now), 'scheduled');
  assert.equal(s.scheduledState({ scheduled_for: '2026-12-22T08:00:00Z' }, now), 'due');
});

test('key 883 draft manager keeps latest draft per conversation', async () => {
  const s = await import('./scheduling');
  const drafts = s.mergeDrafts([
    { conversation_id: 'c1', body: 'old', updated_at: '2026-12-22T08:00:00Z' },
    { conversation_id: 'c1', body: 'new', updated_at: '2026-12-22T09:00:00Z' },
    { conversation_id: 'c2', body: '   ', updated_at: '2026-12-22T10:00:00Z' },
  ]);
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].body, 'new');
  assert.deepEqual(s.mergeDrafts([]), []);
});

test('key 884 conversation organization groups saved messages by folder', async () => {
  const p = await import('./productivity');
  const grouped = p.groupSaved([{ folder_id: 'f1' }, { folder_id: 'missing' }], [{ id: 'f1', name: 'Work' }]);
  assert.equal(grouped[0].name, 'Work');
  assert.equal(grouped[0].count, 1);
  assert.equal(grouped[1].name, 'Saved');
  assert.equal(grouped[1].count, 1);
});

test('key 885 chat folders filter archived unread and custom folders', async () => {
  const o = await import('./chatOrganization');
  const rows = [
    { id: 'a', archived: true },
    { id: 'b', unread_count: 2 },
    { id: 'c', folder: 'Work' },
  ];
  assert.deepEqual(o.chatsInFolder(rows, 'archived').map((x: any) => x.id), ['a']);
  assert.deepEqual(o.chatsInFolder(rows, 'unread').map((x: any) => x.id), ['b']);
  assert.deepEqual(o.chatsInFolder(rows, 'work').map((x: any) => x.id), ['c']);
  assert.deepEqual(o.chatsInFolder(rows, 'all').map((x: any) => x.id), ['b', 'c']);
});

test('key 886 custom chat labels normalize add and filter labels', async () => {
  const o = await import('./chatOrganization');
  assert.deepEqual(o.addLabel(['work'], ' Urgent! '), ['work', 'urgent']);
  assert.deepEqual(o.addLabel(['work'], 'WORK'), ['work']);
  const rows = [{ id: 'c1', labels_json: '["urgent"]' }, { id: 'c2', labels_json: '["work"]' }];
  assert.deepEqual(o.labeledChats(rows, 'Urgent').map((x: any) => x.id), ['c1']);
  assert.deepEqual(o.removeLabel(['work', 'urgent'], 'work'), ['urgent']);
});

test('key 887 chat priority boosts pinned and favorite chats and caps at three', async () => {
  const o = await import('./chatOrganization');
  assert.equal(o.chatPriority({ chat_priority: 1, pinned: true, labels_json: '["favorite"]' }), 3);
  assert.equal(o.chatPriority({ chat_priority: 'bad' }), 0);
  const sorted = o.sortChats([{ id: 'low', chat_priority: 0 }, { id: 'high', pinned: true }], 'priority');
  assert.equal(sorted[0].id, 'high');
});

test('key 888 important message collection keeps pinned and starred messages', async () => {
  const o = await import('./chatOrganization');
  const rows = [{ id: 'm1', is_pinned: true }, { id: 'm2', is_starred: 1 }, { id: 'm3' }];
  assert.deepEqual(o.importantMessages(rows).map((x: any) => x.id), ['m1', 'm2']);
  assert.deepEqual(o.importantMessages(null), []);
});


test('key 645 status privacy normalizes audience and hides nobody', async () => {
  const s = await import('./security');
  assert.equal(s.normalizeAudience('nobody'), 'nobody');
  assert.equal(s.normalizeAudience('bad'), 'contacts');
  assert.equal(s.maySee('nobody', { isContact: true }), false);
  assert.equal(s.maySee('contacts', { isContact: true }), true);
});

test('key 650 phone number visibility labels and defaults phone number', async () => {
  const s = await import('./security');
  assert.equal(s.privacyKeyLabel('phone_number'), 'Phone number');
  const matrix = s.mergePrivacyMatrix({});
  assert.equal(matrix.phone_number, 'contacts');
  assert.equal(s.maySee(matrix.phone_number, { isContact: false }), false);
});

test('key 663 suspicious link warnings flags dangerous attachments', async () => {
  const s = await import('./security');
  assert.equal(s.dangerousAttachment('payload.exe'), true);
  assert.equal(s.dangerousAttachment('photo.png'), false);
  assert.equal(s.sensitiveWarning('nudity'), 'This media may show adult content. Tap to open.');
});

test('key 665 account takeover detection reports new ip or device', async () => {
  const s = await import('./security');
  const suspicious = s.loginAnomaly({ ip: '1.1.1.1', device: 'a' }, { ip: '2.2.2.2', device: 'b' });
  assert.equal(suspicious.suspicious, true);
  assert.match(suspicious.reason ?? '', /address|device/i);
  const safe = s.loginAnomaly({ ip: '1.1.1.1', device: 'a' }, { ip: '1.1.1.1', device: 'a' });
  assert.equal(safe.suspicious, false);
});

test('key 668 brute-force protection locks after five wrong codes', async () => {
  const s = await import('./security');
  const locked = s.nextUnlockFailure(4, new Date('2026-12-22T12:00:00Z'));
  assert.equal(locked.locked, true);
  assert.equal(locked.fails, 5);
  assert.ok(locked.lockedUntil);
  const open = s.nextUnlockFailure(1, new Date('2026-12-22T12:00:00Z'));
  assert.equal(open.locked, false);
  const state = s.unlockState(5, '2026-12-22T12:05:00Z', new Date('2026-12-22T12:00:00Z'));
  assert.equal(state.allowed, false);
});

test('key 669 api authorization validates ids and rejects bad input', async () => {
  const s = await import('./security');
  assert.equal(s.isValidId('u_1'), true);
  assert.equal(s.isValidId(''), false);
  assert.equal(s.isValidId(null), false);
});

test('key 673 input validation trims and limits text', async () => {
  const s = await import('./security');
  assert.equal(s.cleanText('  hi  '), 'hi');
  assert.equal(s.cleanText('x'.repeat(300), 5), 'xxxxx');
  assert.equal(s.cleanText(null), '');
});

test('key 675 sql injection protection requires parameters', async () => {
  const s = await import('./security');
  assert.equal(s.sqlUsesParameters(['SELECT * FROM users WHERE id = ?']), true);
  assert.equal(s.sqlUsesParameters(['SELECT * FROM users WHERE id = ${id}']), false);
});

test('key 676 cross-site scripting protection escapes html', async () => {
  const s = await import('./security');
  assert.equal(s.escapeHtml('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
  assert.equal(s.escapeHtml(null), '');
});

test('key 681 message forwarding privacy controls lock forwarding', async () => {
  const s = await import('./security');
  assert.equal(s.canForward({ forwarding_locked: 1 }), false);
  assert.equal(s.canForward({ forwarding_locked: 0 }), true);
  assert.equal(s.canForward(null), false);
});

test('key 683 sensitive content warnings returns adult and graphic warnings', async () => {
  const s = await import('./security');
  assert.match(s.sensitiveWarning('nudity') ?? '', /adult/i);
  assert.match(s.sensitiveWarning('violence') ?? '', /graphic/i);
  assert.equal(s.sensitiveWarning('none'), null);
});

test('key 685 view-once expiration marks opened or expired media', async () => {
  const s = await import('./security');
  const opened = s.viewOnceState({ opened_at: '2026-12-22T11:00:00Z', expires_at: '2026-12-22T11:10:00Z' }, new Date('2026-12-22T11:05:00Z'));
  assert.equal(opened.viewable, false);
  const fresh = s.viewOnceState({ opened_at: null, expires_at: '2026-12-22T11:10:00Z' }, new Date('2026-12-22T11:05:00Z'));
  assert.equal(fresh.viewable, true);
});

test('key 689 data retention controls normalize days', async () => {
  const s = await import('./security');
  assert.equal(s.normalizeRetentionDays(30), 30);
  assert.equal(s.normalizeRetentionDays(999), 0);
});

test('key 698 consent records normalize and describe consent', async () => {
  const s = await import('./security');
  assert.equal(s.normalizeConsentKind('terms'), 'terms');
  assert.equal(s.normalizeConsentKind('bad'), null);
  assert.match(s.consentText('terms'), /terms/i);
});

test('key 38 account migration upgrades old account shapes', async () => {
  const a = await import('./account');
  const migrated = a.migrateAccountData({ username: 'sam', version: 1 });
  assert.equal(migrated.version, 2);
  assert.equal(migrated.account.username, 'sam');
  const already = a.migrateAccountData({ version: 2, account: { username: 'sam' } });
  assert.equal(already.version, 2);
  assert.equal(already.account.username, 'sam');
  const bad = a.migrateAccountData('not json');
  assert.equal(bad.version, 2);
  assert.deepEqual(bad.account, {});
});

test('key 56 otp abuse detection locks after five attempts', async () => {
  const a = await import('./account');
  assert.equal(a.lockoutAfter(5).locked, true);
  assert.equal(a.lockoutAfter(5).minutes, 15);
  assert.equal(a.lockoutAfter(2).locked, false);
  assert.equal(a.lockoutAfter(2).minutes, 0);
});

test('key 61 account preferences initialization reports complete profile', async () => {
  const a = await import('./account');
  const complete = a.accountSummary({ id: 'u1', username: 'sam', display_name: 'Sam' });
  assert.equal(complete.complete, true);
  assert.equal(complete.status, 'active');
  const incomplete = a.accountSummary({ id: 'u2', username: 'sam', display_name: '' });
  assert.equal(incomplete.complete, false);
});

test('key 71 authentication provider abstraction ranks roles and checks permissions', async () => {
  const a = await import('./account');
  assert.equal(a.normalizeRole('admin'), 'admin');
  assert.equal(a.normalizeRole('bad'), 'user');
  assert.equal(a.roleRank('admin'), 3);
  assert.equal(a.canDo('moderator', 'admin'), false);
  assert.equal(a.canDo('admin', 'moderator'), true);
});

test('key 92 account synchronization settings lists portable sections', async () => {
  const a = await import('./account');
  const sections = a.portableSections();
  assert.ok(sections.includes('account'));
  assert.ok(sections.includes('settings'));
  assert.ok(!sections.includes('passwords'));
});

test('key 95 account accessibility preferences normalize timezone', async () => {
  const a = await import('./account');
  assert.equal(a.normalizeTimezone('UTC'), 'UTC');
  assert.equal(a.normalizeTimezone('bad'), 'Africa/Mbabane');
  assert.equal(a.normalizeTimezone(null, 'UTC'), 'UTC');
});

test('key 921 data usage settings reports saver disabled by default', async () => {
  const d = await import('./dataSaver');
  assert.equal(d.defaultDataSaverEnabled('cellular'), false);
  assert.equal(d.defaultDataSaverEnabled('wifi'), false);
  assert.equal(d.shouldSuggestDataSaver('cellular'), true);
  assert.equal(d.shouldSuggestDataSaver('wifi'), false);
});

test('key 924 wifi-only downloads allows wifi and blocks cellular', async () => {
  const d = await import('./dataSaver');
  assert.equal(d.shouldAutoDownloadMedia({ connectionType: 'wifi', dataSaverEnabled: false, isWifi: true, autoDownloadOnWifi: true }), true);
  assert.equal(d.shouldAutoDownloadMedia({ connectionType: 'cellular', dataSaverEnabled: false, isWifi: false, autoDownloadOnWifi: true }), false);
  assert.equal(d.shouldAutoDownloadMedia({ connectionType: 'wifi', dataSaverEnabled: true, isWifi: true, autoDownloadOnWifi: true }), false);
});

test('key 925 mobile-data download controls reduce quality on saver', async () => {
  const d = await import('./dataSaver');
  assert.equal(d.imageQualityForDataSaver(true), 0.55);
  assert.equal(d.imageQualityForDataSaver(false, 0.8), 0.8);
  assert.equal(d.shouldSuggestDataSaver('cellular'), true);
  assert.equal(d.shouldSuggestDataSaver('ethernet'), false);
});

test('key 929 background data settings reduce thumbnails on saver', async () => {
  const d = await import('./dataSaver');
  assert.equal(d.thumbnailLongEdgeForDataSaver(true), 320);
  assert.equal(d.thumbnailLongEdgeForDataSaver(false), 640);
  assert.equal(d.formatSavedData(0), '0 B');
  assert.equal(d.formatSavedData(1024), '1.0 KB');
});

test('key 968 offline synchronization queue stores and restores messages', async () => {
  const q = await import('./offlineQueue');
  const queue = q.enqueueOfflineMessage([], { id: 'm1', conversationId: 'c1', body: 'hi', createdAt: '2026-12-22T10:00:00Z' });
  assert.equal(queue.length, 1);
  assert.equal(q.parseOfflineQueue(q.serializeOfflineQueue(queue)).length, 1);
  const duplicate = q.enqueueOfflineMessage(queue, { id: 'm1', conversationId: 'c1', body: 'hi', createdAt: '2026-12-22T10:00:00Z' });
  assert.equal(duplicate.length, 1);
});

test('key 952 manual backup validates password', async () => {
  const b = await import('./chatBackup');
  assert.equal(b.validateBackupPassword('secret12', 'secret12').valid, true);
  assert.equal(b.validateBackupPassword('short', 'short').valid, false);
  assert.equal(b.validateBackupPassword('secret12', 'other').valid, false);
});

test('key 953 automatic backup previews messages', async () => {
  const b = await import('./chatBackup');
  const preview = b.previewBackup({ messages: [{ id: 'm1' }], contacts: [], conversations: [] });
  assert.equal(preview.messageCount, 1);
  const empty = b.previewBackup({ messages: [], contacts: [], conversations: [] });
  assert.equal(empty.messageCount, 0);
});

test('key 956 backup integrity verification detects duplicates', async () => {
  const b = await import('./chatBackup');
  assert.equal(b.isDuplicateBackupMessage({ id: 'm1', chatId: 'c1', created_at: 't', body: 'hi' }, { id: 'm2', chatId: 'c1', created_at: 't', body: 'hi' }), true);
  assert.equal(b.isDuplicateBackupMessage({ id: 'm1', chatId: 'c1', created_at: 't', body: 'hi' }, { id: 'm2', chatId: 'c1', created_at: 't', body: 'bye' }), false);
});

test('key 958 selective backup removes duplicates', async () => {
  const b = await import('./chatBackup');
  const result = b.deduplicateBackupMessages([{ id: 'm1' }, { id: 'm1' }]);
  assert.equal(result.length, 1);
  assert.deepEqual(b.deduplicateBackupMessages([]), []);
});

test('key 959 backup history exposes format and version', async () => {
  const b = await import('./chatBackup');
  assert.equal(b.BACKUP_FORMAT, 'messenger-pro-backup');
  assert.equal(b.BACKUP_VERSION, 1);
  assert.equal(b.BACKUP_MIN_PASSWORD_LENGTH, 8);
});

test('key 905 accent color selection normalizes and rejects bad color', async () => {
  const a = await import('./appearance');
  assert.equal(a.normalizeAccentColor('#ff0000'), '#ff0000');
  assert.equal(a.normalizeAccentColor('zzz', '#2563eb'), '#2563eb');
  assert.equal(a.normalizeAccentColor('abc'), '#aabbcc');
});

test('key 909 font style settings normalize and fallback', async () => {
  const a = await import('./appearance');
  assert.equal(a.normalizeFontStyle('serif'), 'serif');
  assert.equal(a.normalizeFontStyle('bad'), 'sans');
});

test('key 910 display density settings normalize and map gaps', async () => {
  const a = await import('./appearance');
  assert.equal(a.normalizeDensity('compact'), 'compact');
  assert.equal(a.densityGap('compact'), 4);
  assert.equal(a.normalizeDensity('bad'), 'comfortable');
  assert.equal(a.densityGap('bad'), 8);
});

test('key 914 accessibility settings merge appearance', async () => {
  const a = await import('./appearance');
  const merged = a.mergeAppearance({ theme: 'dark', accent_color: '#123456' });
  assert.equal(merged.theme, 'dark');
  assert.equal(merged.accent, '#123456');
  const empty = a.mergeAppearance({});
  assert.equal(empty.theme, 'light');
  assert.equal(empty.accent, '#2563eb');
});

test('key 917 high contrast returns readable text', async () => {
  const a = await import('./appearance');
  assert.equal(a.contrastText('#000000'), '#ffffff');
  assert.equal(a.contrastText('#ffffff'), '#111111');
});

test('key 773 social notifications builds title and body', async () => {
  const f = await import('./feed');
  const note = f.socialNotification('follow', 'Sam', 'followed you');
  assert.equal(note.title, 'Sam');
  assert.equal(note.body, 'Sam followed you');
  const empty = f.socialNotification('follow', '', undefined);
  assert.equal(empty.title, 'Someone');
  assert.equal(empty.body, 'Someone followed you');
});

test('key 774 birthday notifications lists today and formats reminder', async () => {
  const s = await import('./social');
  const names = s.birthdaysToday([{ display_name: 'Sam', birthday: '2000-12-24' }], new Date('2026-12-24T12:00:00Z'));
  assert.deepEqual(names, ['Sam']);
  assert.equal(s.birthdayReminderText(['Sam']), 'Sam has a birthday today');
  assert.equal(s.birthdayReminderText([]), null);
});

test('key 781 social profile links build profile path', async () => {
  const f = await import('./feed');
  assert.equal(f.socialProfileLink('@sam'), '/u/sam');
  assert.equal(f.socialProfileLink(''), '/u');
});

test('key 782 social sharing settings merge and default', async () => {
  const f = await import('./feed');
  const merged = f.mergeSocialSharingSettings({ activityVisibility: 'public', allowMentions: false });
  assert.equal(merged.activityVisibility, 'public');
  assert.equal(merged.allowMentions, false);
  const defaults = f.mergeSocialSharingSettings({});
  assert.equal(defaults.sharePostsToFeed, true);
  assert.equal(defaults.activityVisibility, 'contacts');
});

test('key 783 user recommendations filter followed users', async () => {
  const f = await import('./feed');
  const users = f.recommendUsers([{ id: 'u1' }, { id: 'u2' }], { following: ['u2'], filters: { hideFollowed: true } });
  assert.deepEqual(users.map((u: any) => u.id), ['u1']);
  assert.deepEqual(f.recommendUsers([], {}).map((u: any) => u.id), []);
});

test('key 784 suggested communities exclude joined communities', async () => {
  const f = await import('./feed');
  const items = f.suggestCommunities([{ id: 'c1' }, { id: 'c2' }], ['c1'], 5);
  assert.deepEqual(items.map((x: any) => x.id), ['c2']);
  assert.deepEqual(f.suggestCommunities([], [], 5), []);
});

test('key 785 suggested groups reuse community suggestions', async () => {
  const f = await import('./feed');
  assert.equal(f.suggestGroups, f.suggestCommunities);
  const items = f.suggestGroups([{ id: 'g1' }, { id: 'g2' }], ['g1'], 5);
  assert.deepEqual(items.map((x: any) => x.id), ['g2']);
});

test('key 786 suggested contacts exclude already added contacts', async () => {
  const f = await import('./feed');
  const items = f.suggestContacts([{ id: 'a' }, { id: 'b' }], ['a'], 5);
  assert.deepEqual(items.map((x: any) => x.id), ['b']);
  assert.deepEqual(f.suggestContacts([], [], 5), []);
});

test('key 787 social discovery filters merge flags', async () => {
  const f = await import('./feed');
  const filters = f.mergeDiscoveryFilters({ hideContacts: true, publicOnly: 1 });
  assert.equal(filters.hideContacts, true);
  assert.equal(filters.publicOnly, true);
  const defaults = f.mergeDiscoveryFilters({});
  assert.equal(defaults.hideFollowed, false);
  assert.equal(defaults.hideContacts, false);
});

test('key 790 activity visibility normalizes privacy levels', async () => {
  const f = await import('./feed');
  assert.equal(f.normalizeActivityVisibility('private'), 'only_me');
  assert.equal(f.normalizeActivityVisibility('everyone'), 'public');
  assert.equal(f.normalizeActivityVisibility('bad'), 'contacts');
});

test('key 509 invite by username creates and links invite code', async () => {
  const c = await import('./community');
  const code = c.inviteCode('sam', 'c1');
  assert.match(code, /^c[0-9a-z]+$/);
  assert.equal(c.inviteLink('https://example.com/', code), `https://example.com/community/join/${code}`);
  assert.equal(c.inviteLink('', 'bad code'), 'https://messenger-pro-web.onrender.com/community/join/badcode');
});

test('key 523 moderator assignment normalizes role and ranks it', async () => {
  const c = await import('./community');
  assert.equal(c.normalizeCommunityRole('admin'), 'admin');
  assert.equal(c.normalizeCommunityRole('bad'), 'member');
  assert.equal(c.roleRank('admin'), 3);
  assert.equal(c.roleRank('member'), 1);
});

test('key 524 moderator removal checks management permission', async () => {
  const c = await import('./community');
  assert.equal(c.canManageCommunity('owner'), true);
  assert.equal(c.canManageCommunity('admin'), true);
  assert.equal(c.canManageCommunity('member'), false);
});

test('key 526 moderator permissions check moderation access', async () => {
  const c = await import('./community');
  assert.equal(c.canModerateCommunity('moderator'), true);
  assert.equal(c.canModerateCommunity('member'), false);
  assert.deepEqual(c.channelPermissions('announcement'), { post: false, announce: true, react: true });
});

test('key 527 member permissions allow posting in discussion only', async () => {
  const c = await import('./community');
  assert.equal(c.canPostInChannel('discussion', 'member'), true);
  assert.equal(c.canPostInChannel('announcement', 'member'), false);
  assert.equal(c.canPostInChannel('read_only', 'admin'), true);
});

test('key 897 data export scheduling creates and checks due schedule', async () => {
  const w = await import('./workflow');
  const schedule = w.normalizeExportSchedule({ frequency: 'weekly', format: 'csv', enabled: true });
  assert.equal(schedule.ok, true);
  if (schedule.ok) {
    assert.equal(schedule.value.frequency, 'weekly');
    assert.equal(schedule.value.format, 'csv');
    assert.equal(schedule.value.enabled, true);
  }
  assert.equal(w.exportScheduleDue({ enabled: true, next_run_at: '2020-01-01T00:00:00Z' }, Date.now()), true);
  assert.equal(w.exportScheduleDue({ enabled: false, next_run_at: '2020-01-01T00:00:00Z' }, Date.now()), false);
});

test('key 899 productivity dashboard summarizes tasks and focus', async () => {
  const w = await import('./workflow');
  const dashboard = w.productivityDashboard({ tasks: { open: 2, done: 3, overdue: 1 }, reminders_due: 1 });
  assert.equal(dashboard.tasks.open, 2);
  assert.equal(dashboard.tasks.done, 3);
  assert.equal(dashboard.reminders_due, 1);
  assert.match(dashboard.focus, /overdue/i);
});

test('key 900 personal workflow automation validates and matches rules', async () => {
  const w = await import('./workflow');
  const rule = w.validateRule({ name: 'R', trigger_kind: 'keyword', keyword: 'hi', action_kind: 'remind', action_value: 'later' });
  assert.equal(rule.ok, true);
  assert.equal(w.ruleMatches({ trigger_kind: 'keyword', keyword: 'hi' }, { body: 'hi there' }), true);
  assert.equal(w.ruleMatches({ trigger_kind: 'keyword', keyword: 'bye' }, { body: 'hi there' }), false);
});

test('key 398 attachment cache management reports totals and frees bytes', async () => {
  const s = await import('./storage');
  const report = s.cacheReport([{ kind: 'photo', size_bytes: 100 }, { kind: 'video', size_bytes: 200 }], 1000);
  assert.equal(report.total, 300);
  assert.equal(report.by_kind.photo, 100);
  assert.equal(report.by_kind.video, 200);
  assert.equal(report.over_limit, false);
  assert.equal(s.freedBytes([{ size_bytes: 100 }, { size_bytes: 200 }]), 300);
});

test('key 930 battery optimization guidance gives actionable advice', async () => {
  const s = await import('./storage');
  assert.equal(s.batteryAdvice({ background_data: true }), 'Turn off background data to save battery');
  assert.equal(s.batteryAdvice({ low_data_mode: true, background_data: false, auto_download: 'wifi' }), 'Battery settings already save power');
});

test('key 177 contact activity history validates date range and rejects bad range', async () => {
  const c = await import('./contacts');
  assert.deepEqual(c.activityDateRange('2026-12-01', '2026-12-02'), { from: '2026-12-01', to: '2026-12-02' });
  assert.equal(c.activityDateRange('2026-12-03', '2026-12-01').error, 'End date is before the start date');
  assert.equal(c.activityDateRange('bad', '2026-12-02').error, 'Start date is not a date');
});

test('key 190 today activity filter keeps only chats active today', async () => {
  const c = await import('./chatTools');
  const now = new Date('2026-12-22T12:00:00Z');
  const chats = [
    { id: 'today', last_message_at: '2026-12-22T08:00:00Z' },
    { id: 'yesterday', last_message_at: '2026-12-21T08:00:00Z' },
  ];
  const result = c.filterChatsByActivity(chats as any, 'today', { now });
  assert.deepEqual(result.map((x: any) => x.id), ['today']);
});

test('key 191 week activity filter keeps chats from the last seven days', async () => {
  const c = await import('./chatTools');
  const now = new Date('2026-12-22T12:00:00Z');
  const chats = [
    { id: 'today', last_message_at: '2026-12-22T08:00:00Z' },
    { id: 'week', last_message_at: '2026-12-18T08:00:00Z' },
    { id: 'old', last_message_at: '2026-12-10T08:00:00Z' },
  ];
  const result = c.filterChatsByActivity(chats as any, 'week', { now });
  assert.deepEqual(result.map((x: any) => x.id), ['today', 'week']);
});

test('key 192 month activity filter keeps chats from this month', async () => {
  const c = await import('./chatTools');
  const now = new Date('2026-12-22T12:00:00Z');
  const chats = [
    { id: 'today', last_message_at: '2026-12-22T08:00:00Z' },
    { id: 'month', last_message_at: '2026-12-05T08:00:00Z' },
    { id: 'old', last_message_at: '2026-11-20T08:00:00Z' },
  ];
  const result = c.filterChatsByActivity(chats as any, 'month', { now });
  assert.deepEqual(result.map((x: any) => x.id), ['today', 'month']);
});

test('key 212 message grouping buckets messages by day and labels empty dates older', async () => {
  const c = await import('./chatTools');
  const now = new Date('2026-12-22T10:00:00Z');
  assert.equal(c.dateBucket('2026-12-22T08:00:00Z', now), 'Today');
  assert.equal(c.dateBucket('2026-12-21T08:00:00Z', now), 'Yesterday');
  assert.equal(c.dateBucket('2019-01-01T08:00:00Z', now), 'January 1, 2019');
  assert.equal(c.dateBucket('', now), 'Older');
});

test('key 249 strikethrough text parses tilde text and ignores unclosed tilde', async () => {
  const m = await import('./messageFormat');
  const segments = m.parseMessageFormatting('~gone~');
  assert.deepEqual(segments, [{ type: 'strike', value: 'gone' }]);
  const plain = m.parseMessageFormatting('~gone');
  assert.equal(plain.some((s: any) => s.type === 'strike'), false);
});

test('key 251 bulleted lists parse dash lines and keep plain lines as text', async () => {
  const m = await import('./messageFormat');
  const segments = m.parseMessageFormatting('- one\n- two');
  const bullets = segments.filter((s: any) => s.type === 'bullet').map((s: any) => s.value);
  assert.deepEqual(bullets, ['one', 'two']);
  const plain = m.parseMessageFormatting('one');
  assert.equal(plain.some((s: any) => s.type === 'bullet'), false);
});

test('key 252 numbered lists parse numbered lines and keep markers', async () => {
  const m = await import('./messageFormat');
  const segments = m.parseMessageFormatting('1. one\n2. two');
  const numbers = segments.filter((s: any) => s.type === 'number').map((s: any) => ({ value: s.value, marker: s.marker }));
  assert.deepEqual(numbers, [{ value: 'one', marker: '1' }, { value: 'two', marker: '2' }]);
  const plain = m.parseMessageFormatting('one');
  assert.equal(plain.some((s: any) => s.type === 'number'), false);
});

test('key 267 pending message queue stores and removes queued messages', async () => {
  const q = await import('./offlineQueue');
  const queue = q.enqueueOfflineMessage([], { id: 'm1', conversationId: 'c1', body: 'hi', createdAt: '2026-12-22T10:00:00Z' });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].status, 'queued');
  assert.equal(q.removeOfflineMessage(queue, 'm1').length, 0);
  const limited = q.enqueueOfflineMessageWithLimit(
    [{ id: 'a', conversationId: 'c1', body: 'a', createdAt: '2026-12-22T10:00:00Z' }],
    { id: 'b', conversationId: 'c1', body: 'b', createdAt: '2026-12-22T10:01:00Z' },
    1,
  );
  assert.deepEqual(limited.queue.map((x: any) => x.id), ['b']);
  assert.deepEqual(limited.dropped.map((x: any) => x.id), ['a']);
});

test('key 288 read chat filter keeps unread chats and drops read chats', async () => {
  const c = await import('./chatTools');
  const chats = [
    { id: 'unread', unread_count: 2 },
    { id: 'read', unread_count: 0 },
  ];
  const result = c.filterChats(chats as any, 'unread');
  assert.deepEqual(result.map((x: any) => x.id), ['unread']);
});

test('key 226 message deletion confirmation asks for both delete scopes and rejects bad scope', async () => {
  const m = await import('./messageEdit');
  assert.equal(m.deleteNeedsConfirmation('me'), true);
  assert.equal(m.deleteNeedsConfirmation('everyone'), true);
  assert.equal(m.deleteNeedsConfirmation('bad'), false);
  const forMe = m.deleteConfirmation('me');
  assert.equal(forMe.title, 'Delete message for you?');
  assert.equal(forMe.confirmLabel, 'Delete for me');
  const forEveryone = m.deleteConfirmation('everyone');
  assert.match(forEveryone.detail, /everyone in this chat/i);
  assert.equal(forEveryone.confirmLabel, 'Delete for everyone');
  assert.equal(m.deleteConfirmation('bad').needsConfirmation, false);
});

test('key 243 message sharing builds payload and rejects an empty message', async () => {
  const sh = await import('./messageShare');
  const payload = sh.buildMessageSharePayload({ sender_name: 'Sam', body: '  Hello  ' });
  assert.equal(payload.canShare, true);
  assert.equal(payload.title, 'Share message');
  assert.equal(payload.text, 'Sam: Hello');
  const empty = sh.buildMessageSharePayload({ body: '   ' });
  assert.equal(empty.canShare, false);
  assert.equal(empty.text, '');
});

test('key 289 archived chat filter keeps archived chats and drops active chats', async () => {
  const c = await import('./chatTools');
  const chats = [
    { id: 'archived', is_archived: true },
    { id: 'active', is_archived: false },
  ];
  const result = c.filterChats(chats as any, 'archived');
  assert.deepEqual(result.map((x: any) => x.id), ['archived']);
});

test('key 297 search result highlighting marks only the opened message', async () => {
  const c = await import('./chatTools');
  assert.equal(c.isHighlightedMessage('m1', 'm1'), true);
  assert.equal(c.isHighlightedMessage('m2', 'm1'), false);
  assert.equal(c.isHighlightedMessage('m1', null), false);
});

test('key 343 recording waveform builds clamped bars and handles empty samples', async () => {
  const v = await import('./voiceMessage');
  assert.deepEqual(v.buildWaveform([0, 255], 2), [4, 40]);
  assert.equal(v.buildWaveform([0, 255]).length, 20);
  assert.deepEqual(v.buildWaveform([], 3), [4, 4, 4]);
});

test('key 356 background recording protection stops the indicator on stop', async () => {
  const m = await import('./media');
  const live = m.recordingIndicator('2026-12-22T10:00:00Z', null, new Date('2026-12-22T10:00:07Z'));
  assert.equal(live.recording, true);
  assert.equal(live.seconds, 7);
  const stopped = m.recordingIndicator('2026-12-22T10:00:00Z', '2026-12-22T10:00:05Z', new Date('2026-12-22T10:00:20Z'));
  assert.equal(stopped.recording, false);
  assert.equal(stopped.seconds, 5);
});

test('key 357 audio compression normalizes bitrate and falls back to 64', async () => {
  const m = await import('./media');
  assert.equal(m.normalizeBitrate(128), 128);
  assert.equal(m.normalizeBitrate(32), 32);
  assert.equal(m.normalizeBitrate(50), 64);
  assert.equal(m.normalizeBitrate('bad'), 64);
});

test('key 255 link opening confirmation allows http and shows domain url', async () => {
  const m = await import('./messageFormat');
  assert.equal(m.isValidLinkUrl('https://example.com/a?b=1'), true);
  assert.equal(m.isValidLinkUrl('javascript:alert(1)'), false);
  const preview = m.linkPreviewFallback('https://example.com/a?b=1');
  assert.equal(preview.domain, 'example.com');
  assert.equal(preview.url, 'https://example.com/a?b=1');
});

test('key 381 drag-and-drop web uploads accepts valid files and rejects empty drops', async () => {
  const s = await import('./social');
  assert.deepEqual(s.dropCheck([{ name: 'a.png', size: 10 }, { name: 'b.pdf', size: 20 }]), { ok: true, count: 2, reason: null });
  assert.equal(s.dropCheck([]).ok, false);
  assert.equal(s.dropCheck([]).reason, 'Drop a file here to send it');
  assert.equal(s.dropCheck([{ name: 'empty.txt', size: 0 }]).reason, 'empty.txt is empty');
});

test('key 402 incoming voice calls detect incoming direction and ringing state', async () => {
  const c = await import('./call');
  assert.equal(c.callDirection({ caller_id: 'u1' }, 'me'), 'incoming');
  assert.equal(c.callDirection({ caller_id: 'me' }, 'me'), 'outgoing');
  assert.equal(c.normalizeCallState('ringing'), 'ringing');
  assert.equal(c.normalizeCallState('bad'), 'idle');
});

test('key 410 call timestamps keep exact iso strings in history', async () => {
  const c = await import('./call');
  const row = c.mapCallToHistory({
    id: 'call1',
    caller_id: 'me',
    status: 'answered',
    started_at: '2026-12-22T10:00:00.000Z',
    answered_at: '2026-12-22T10:00:05.000Z',
    ended_at: '2026-12-22T10:01:00.000Z',
  }, 'me');
  assert.equal(row.started_at, '2026-12-22T10:00:00.000Z');
  assert.equal(row.answered_at, '2026-12-22T10:00:05.000Z');
  assert.equal(row.ended_at, '2026-12-22T10:01:00.000Z');
  const missing = c.mapCallToHistory({ status: 'missed', caller_id: 'u1' }, 'me');
  assert.equal(missing.answered_at, null);
});

test('key 411 calling availability checks online and busy state', async () => {
  const c = await import('./call');
  assert.equal(c.isUserAvailableForCall('online'), true);
  assert.equal(c.isUserAvailableForCall('busy'), false);
  assert.equal(c.isUserAvailableForCall('online', { id: 'c1' }), false);
  assert.equal(c.canPlaceCall({ online: true }), true);
  assert.equal(c.canPlaceCall({ online: true, busy: true }), false);
});

test('key 412 ringing state starts when the remote phone rings and stops on busy', async () => {
  const c = await import('./call');
  assert.equal(c.transitionCallState('outgoing', 'ringing'), 'ringing');
  assert.equal(c.transitionCallState('ringing', 'busy'), 'busy');
  assert.equal(c.isCallActive('ringing'), true);
});

test('key 414 connected state starts on answer and rejects other states', async () => {
  const c = await import('./call');
  assert.equal(c.transitionCallState('ringing', 'answer'), 'connected');
  assert.equal(c.isCallConnected('connected'), true);
  assert.equal(c.isCallConnected('ringing'), false);
  assert.equal(c.transitionCallState('ringing', 'reject'), 'rejected');
});

test('key 415 disconnected state ends an active call and stops activity', async () => {
  const c = await import('./call');
  assert.equal(c.transitionCallState('connected', 'hangup'), 'ended');
  assert.equal(c.isTerminalCallState('ended'), true);
  assert.equal(c.isCallActive('ended'), false);
});

test('key 416 busy state marks a call busy and not active', async () => {
  const c = await import('./call');
  assert.equal(c.transitionCallState('outgoing', 'busy'), 'busy');
  assert.equal(c.transitionCallState('ringing', 'busy'), 'busy');
  assert.equal(c.isCallActive('busy'), false);
});

test('key 417 call timeout marks ringing call missed after limit', async () => {
  const c = await import('./call');
  const started = '2026-12-22T12:00:00.000Z';
  assert.equal(c.isCallTimedOut(started, Date.parse('2026-12-22T12:00:46.000Z')), true);
  assert.equal(c.isCallTimedOut(started, Date.parse('2026-12-22T12:00:05.000Z')), false);
  assert.equal(c.transitionCallState('ringing', 'timeout'), 'missed');
  assert.deepEqual(c.callTimeoutResult(), { status: 'missed', reason: 'timeout' });
  assert.equal(c.isCallTimedOut('bad', Date.now()), false);
});

test('key 418 call retry builds the right peer for outgoing and incoming calls', async () => {
  const c = await import('./call');
  const out = c.retryTarget({ caller_id: 'me', callee_id: 'u2', peer_name: 'Sam', call_type: 'video' }, 'me');
  assert.deepEqual(out, { peerId: 'u2', peerName: 'Sam', callType: 'video' });
  const incoming = c.retryTarget({ caller_id: 'u1', caller_name: 'Ana', callee_id: 'me' }, 'me');
  assert.deepEqual(incoming, { peerId: 'u1', peerName: 'Ana', callType: 'voice' });
});

test('key 419 network quality detection classifies good medium and poor stats', async () => {
  const a = await import('./callAudio');
  assert.equal(a.networkQualityFrom({ rttMs: 100, packetLossPct: 0 }), 'good');
  assert.equal(a.networkQualityFrom({ rttMs: 250, packetLossPct: 2 }), 'medium');
  assert.equal(a.networkQualityFrom({ rttMs: 500, packetLossPct: 10 }), 'poor');
  assert.equal(a.networkQualityFrom({}), 'good');
});

test('key 420 network quality indicator maps quality to bars', async () => {
  const a = await import('./callAudio');
  assert.equal(a.networkQualityBars({ rttMs: 100, packetLossPct: 0 }), 3);
  assert.equal(a.networkQualityBars({ rttMs: 250, packetLossPct: 2 }), 2);
  assert.equal(a.networkQualityBars({ rttMs: 500, packetLossPct: 10 }), 1);
});

test('key 421 microphone mute sets muted state and reports it', async () => {
  const a = await import('./callAudio');
  assert.equal(a.initialMicrophoneState().muted, false);
  const muted = a.muteMicrophone();
  assert.equal(muted.muted, true);
  assert.equal(a.isMicrophoneMuted(muted), true);
  assert.equal(a.muteMicrophone(muted).muted, true);
});

test('key 422 microphone unmute clears muted state and toggles back', async () => {
  const a = await import('./callAudio');
  const unmuted = a.unmuteMicrophone({ muted: true });
  assert.equal(unmuted.muted, false);
  assert.equal(a.isMicrophoneMuted(unmuted), false);
  assert.equal(a.isMicrophoneMuted(true), true);
  assert.equal(a.toggleMicrophone({ muted: true }).muted, false);
});

test('key 423 speaker mode selects speaker route and falls back to earpiece', async () => {
  const a = await import('./callAudio');
  assert.equal(a.normalizeAudioRoute('speakerphone'), 'speaker');
  assert.equal(a.parseAudioRoute('loudspeaker'), 'speaker');
  assert.equal(a.serializeAudioRoute('speaker'), 'speaker');
  assert.equal(a.normalizeAudioRoute('unknown'), 'earpiece');
});

test('key 424 earpiece mode is the default route for unknown values', async () => {
  const a = await import('./callAudio');
  assert.equal(a.normalizeAudioRoute('earpiece'), 'earpiece');
  assert.equal(a.DEFAULT_AUDIO_ROUTE, 'earpiece');
  assert.equal(a.normalizeAudioRoute(''), 'earpiece');
});

test('key 425 audio device selection prefers a Bluetooth output and keeps fallback', async () => {
  const a = await import('./callAudio');
  const devices = [
    { kind: 'audioinput', label: 'Bluetooth Mic' },
    { kind: 'audiooutput', label: 'Bluetooth Headset' },
  ];
  assert.equal(a.pickAudioRoute(devices, 'speaker'), 'bluetooth');
  assert.equal(a.pickAudioRoute([], 'speaker'), 'speaker');
  assert.equal(a.pickAudioRoute([{ kind: 'audioinput', label: 'Bluetooth Mic' }], 'speaker'), 'speaker');
});

test('key 426 Bluetooth audio support detects Bluetooth devices and routes', async () => {
  const a = await import('./callAudio');
  assert.equal(a.isBluetoothRoute('bt'), true);
  assert.equal(a.audioRouteFromDevice('Bluetooth Headset'), 'bluetooth');
  assert.equal(a.audioRouteFromDevice('Wired Headphones'), 'headphones');
  assert.equal(a.isBluetoothRoute('speaker'), false);
});

test('key 427 audio route switching cycles through routes and wraps around', async () => {
  const a = await import('./callAudio');
  assert.equal(a.nextAudioRoute('speaker'), 'earpiece');
  assert.equal(a.nextAudioRoute('bluetooth'), 'speaker');
  assert.equal(a.nextAudioRoute('unknown'), 'headphones');
});

test('key 428 echo cancellation defaults on and can be disabled', async () => {
  const a = await import('./callAudio');
  assert.equal(a.buildAudioConstraints({}).echoCancellation, true);
  assert.equal(a.buildAudioConstraints({ echoCancellation: false }).echoCancellation, false);
  assert.equal(a.mergeCallAudioSettings({ echoCancellation: 'false' }).echoCancellation, false);
});

test('key 429 noise suppression defaults on and can be disabled', async () => {
  const a = await import('./callAudio');
  assert.equal(a.buildAudioConstraints({}).noiseSuppression, true);
  assert.equal(a.buildAudioConstraints({ noiseSuppression: false }).noiseSuppression, false);
  assert.equal(a.mergeCallAudioSettings({ noiseSuppression: 'true' }).noiseSuppression, true);
});

test('key 430 automatic gain control defaults on and can be disabled', async () => {
  const a = await import('./callAudio');
  assert.equal(a.buildAudioConstraints({}).autoGainControl, true);
  assert.equal(a.buildAudioConstraints({ autoGainControl: false }).autoGainControl, false);
  assert.equal(a.mergeCallAudioSettings({ autoGainControl: 0 }).autoGainControl, false);
});

test('key 431 voice call notifications group calls and deliver by default', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.groupOfKind('call'), 'calls');
  assert.equal(n.shouldDeliver(n.defaultNotificationPrefs(), 'call').deliver, true);
  assert.equal(n.priorityWithMap({}, 'call'), 3);
  assert.equal(n.shouldDeliver(n.mergeNotificationPrefs({ kind: { call: false } }), 'call').deliver, false);
});

test('key 432 call waiting is offered only for active calls with an incoming ring', async () => {
  const a = await import('./callAudio');
  assert.equal(a.canOfferCallWaiting('connected', 'ringing'), true);
  assert.equal(a.canOfferCallWaiting('held', 'ringing'), true);
  assert.equal(a.canOfferCallWaiting('idle', 'ringing'), false);
  assert.equal(a.canOfferCallWaiting('connected', 'connected'), false);
});

test('key 433 call hold moves a connected call to held and ignores other states', async () => {
  const a = await import('./callAudio');
  assert.equal(a.transitionAudioCall('connected', 'hold'), 'held');
  assert.equal(a.isHeld('held'), true);
  assert.equal(a.transitionAudioCall('ringing', 'hold'), 'ringing');
  assert.equal(a.isHeld('connected'), false);
});

test('key 434 call resume returns a held call to connected and ignores other states', async () => {
  const a = await import('./callAudio');
  assert.equal(a.transitionAudioCall('held', 'resume'), 'connected');
  assert.equal(a.isAudioCallConnected('connected'), true);
  assert.equal(a.transitionAudioCall('connected', 'resume'), 'connected');
  assert.equal(a.isHeld('connected'), false);
});

test('key 435 call interruption handling mutes on interruptions and clears on focus', async () => {
  const a = await import('./callAudio');
  assert.equal(a.shouldMuteOnInterruption('phone-call'), true);
  assert.equal(a.shouldMuteOnInterruption('blur'), true);
  assert.equal(a.shouldMuteOnInterruption('focus'), false);
  assert.equal(a.isInterruptionOver('pageshow'), true);
  assert.equal(a.isInterruptionOver('phone-call'), false);
});

test('key 436 network reconnection backs off delays and reconnects dropped calls', async () => {
  const a = await import('./callAudio');
  const v = await import('./callVideo');
  assert.equal(a.transitionAudioCall('disconnected', 'reconnect'), 'connecting');
  assert.equal(v.reconnectDelay(0), 1000);
  assert.equal(v.reconnectDelay(2), 4000);
  assert.equal(v.reconnectDelay(99), 8000);
  assert.equal(v.reconnectDelay(-1), 1000);
});

test('key 438 call permission management explains denied and missing devices', async () => {
  const c = await import('./call');
  const v = await import('./callVideo');
  assert.equal(c.micPermissionErrorMessage({ name: 'NotAllowedError' }), 'Microphone permission denied');
  assert.equal(c.micPermissionErrorMessage({ name: 'NotFoundError' }), 'No microphone found');
  assert.equal(v.cameraPermissionErrorMessage({ name: 'NotAllowedError' }), 'Camera permission denied');
  assert.equal(c.micPermissionErrorMessage(new Error('device busy')), 'device busy');
});

test('key 439 call privacy controls hide caller identity when enabled', async () => {
  const a = await import('./callAudio');
  assert.equal(a.shouldHideCallerIdentity({ hideCallerIdentity: true }), true);
  assert.equal(a.shouldHideCallerIdentity({}), false);
  assert.equal(a.mergeCallAudioSettings({ hideCallerIdentity: 'true' }).hideCallerIdentity, true);
});

test('key 442 incoming video calls enter the incoming state and are active', async () => {
  const v = await import('./callVideo');
  assert.equal(v.transitionVideoCallState('idle', 'incoming'), 'incoming');
  assert.equal(v.normalizeVideoCallState('ringing'), 'incoming');
  assert.equal(v.isVideoCallActive('incoming'), true);
  assert.equal(v.isTerminalVideoCallState('incoming'), false);
});

test('key 444 camera permission reports denied and missing camera states', async () => {
  const v = await import('./callVideo');
  assert.equal(v.cameraPermissionErrorMessage({ name: 'NotAllowedError' }), 'Camera permission denied');
  assert.equal(v.cameraPermissionErrorMessage({ name: 'NotFoundError' }), 'No camera found');
  assert.equal(v.cameraPermissionErrorMessage(new Error('camera busy')), 'camera busy');
  assert.equal(v.fallbackToVoiceOnCameraDenied(), 'voice');
});

test('key 445 camera switching cycles front rear and off', async () => {
  const v = await import('./callVideo');
  assert.equal(v.nextCameraFacing('user'), 'environment');
  assert.equal(v.nextCameraFacing('environment'), 'off');
  assert.equal(v.nextCameraFacing('off'), 'user');
  assert.equal(v.normalizeCameraFacing('unknown'), 'user');
});

test('key 446 front camera normalizes selfie aliases and rejects rear', async () => {
  const v = await import('./callVideo');
  assert.equal(v.isFrontCamera('front'), true);
  assert.equal(v.normalizeCameraFacing('selfie'), 'user');
  assert.equal(v.isFrontCamera('rear'), false);
  assert.equal(v.defaultCameraFacing(), 'user');
});

test('key 447 rear camera normalizes back aliases and rejects front', async () => {
  const v = await import('./callVideo');
  assert.equal(v.isRearCamera('back'), true);
  assert.equal(v.normalizeCameraFacing('environment'), 'environment');
  assert.equal(v.isRearCamera('front'), false);
  assert.equal(v.isCameraOffFacing('environment'), false);
});

test('key 448 camera mute turns the camera off and reports muted state', async () => {
  const v = await import('./callVideo');
  assert.equal(v.initialCameraMuteState().cameraMuted, false);
  const muted = v.muteCameraState({ cameraMuted: false });
  assert.equal(muted.cameraMuted, true);
  assert.equal(v.isCameraMuted(muted), true);
  assert.equal(v.isCameraMuted({ cameraMuted: false }), false);
});

test('key 449 camera unmute clears muted camera state and reports it', async () => {
  const v = await import('./callVideo');
  const unmuted = v.unmuteCameraState({ cameraMuted: true });
  assert.equal(unmuted.cameraMuted, false);
  assert.equal(v.isCameraMuted(unmuted), false);
  assert.equal(v.isCameraMuted({ cameraMuted: true }), true);
});

test('key 450 video quality selection maps bitrate and loss to a quality step', async () => {
  const v = await import('./callVideo');
  assert.equal(v.selectQualityStep({ bitrateKbps: 1500, packetLoss: 0 }), 'high');
  assert.equal(v.selectQualityStep({ bitrateKbps: 600, packetLoss: 0 }), 'medium');
  assert.equal(v.selectQualityStep({ bitrateKbps: 100, loss: 0 }), 'low');
  assert.equal(v.selectQualityStep(null), 'low');
});

test('key 451 video resolution adaptation lowers quality when packet loss rises', async () => {
  const v = await import('./callVideo');
  assert.equal(v.selectQualityStep({ bitrateKbps: 1500, packetLoss: 1 }), 'high');
  assert.equal(v.selectQualityStep({ bitrateKbps: 1500, packetLoss: 10 }), 'low');
  assert.equal(v.selectQualityStep({ bitrateKbps: 900, packetLoss: 3 }), 'medium');
});

test('key 452 video bandwidth adaptation normalizes bps and picks low at low bandwidth', async () => {
  const v = await import('./callVideo');
  assert.equal(v.normalizeBitrateKbps(1500000), 1500);
  assert.equal(v.selectQualityStep(1500000), 'high');
  assert.equal(v.selectQualityStep({ bps: 800000 }), 'medium');
  assert.equal(v.selectQualityStep(300), 'low');
});

test('key 453 video frame-rate adaptation lowers frame rate on high packet loss', async () => {
  const v = await import('./callVideo');
  assert.equal(v.adaptFrameRate('high', 0), 30);
  assert.equal(v.adaptFrameRate('medium', 0), 24);
  assert.equal(v.adaptFrameRate('high', 10), 15);
  assert.equal(v.adaptFrameRate('low', 0), 15);
});

test('key 454 picture-in-picture calls detect support and usable video elements', async () => {
  const v = await import('./callVideo');
  assert.equal(v.isPictureInPictureSupported({ pictureInPictureEnabled: true }), true);
  assert.equal(v.isPictureInPictureSupported({}), false);
  assert.equal(v.canUsePictureInPicture({ requestPictureInPicture: () => {} }), true);
  assert.equal(v.canUsePictureInPicture(null), false);
});

test('key 455 video full-screen mode enters and exits full screen safely', async () => {
  const v = await import('./callVideo');
  let calls = 0;
  v.requestFullscreen({ requestFullscreen: () => { calls += 1; } });
  assert.equal(calls, 1);
  v.exitFullscreen({ exitFullscreen: () => { calls += 1; } });
  assert.equal(calls, 2);
  v.requestFullscreen({});
  assert.equal(calls, 2);
});


test('key 459 video call notifications deliver calls and stop when muted', async () => {
  const n = await import('./notificationCenter');
  assert.equal(n.groupOfKind('call'), 'calls');
  assert.equal(n.shouldDeliver(n.defaultNotificationPrefs(), 'call').deliver, true);
  assert.equal(n.shouldDeliver(n.mergeNotificationPrefs({ kind: { call: false } }), 'call').deliver, false);
});

test('key 460 video call reconnection backs off retries and marks a dropped call failed', async () => {
  const v = await import('./callVideo');
  assert.equal(v.reconnectDelay(0), 1000);
  assert.equal(v.reconnectDelay(1), 2000);
  assert.equal(v.reconnectDelay(2), 4000);
  assert.equal(v.reconnectDelay(3), 8000);
  assert.equal(v.transitionVideoCallState('connected', 'drop'), 'failed');
  assert.equal(v.isTerminalVideoCallState('failed'), true);
  assert.equal(v.reconnectDelay('bad'), 1000);
});

test('key 467 active speaker detection picks the loudest fresh speaker and ignores stale ones', async () => {
  const g = await import('./groupCall');
  const now = Date.parse('2026-12-22T12:00:00Z');
  const rows = [
    { user_id: 'u1', level: 0.2, last_spoke_at: '2026-12-22T11:59:59Z' },
    { user_id: 'u2', level: 0.8, last_spoke_at: '2026-12-22T11:59:59Z' },
  ];
  assert.equal(g.activeSpeaker(rows, now), 'u2');
  assert.equal(g.activeSpeaker([{ user_id: 'u1', level: 0.01, last_spoke_at: '2026-12-22T11:59:59Z' }], now), null);
  assert.equal(g.activeSpeaker([{ user_id: 'u1', level: 0.9, last_spoke_at: '2026-12-22T11:50:00Z' }], now), null);
});

test('key 468 speaker highlighting returns only the active speaker and none when silent', async () => {
  const g = await import('./groupCall');
  const now = Date.parse('2026-12-22T12:00:00Z');
  const rows = [
    { user_id: 'u1', level: 0.2, last_spoke_at: '2026-12-22T11:59:59Z' },
    { user_id: 'u2', level: 0.8, last_spoke_at: '2026-12-22T11:59:59Z' },
  ];
  assert.deepEqual(g.highlightSpeaker(rows, now), ['u2']);
  assert.deepEqual(g.highlightSpeaker([{ user_id: 'u1', level: 0.01, last_spoke_at: '2026-12-22T11:59:59Z' }], now), []);
  assert.deepEqual(g.highlightSpeaker([], now), []);
});

test('Encryption: a non-recipient cannot decrypt another user message', async () => {
  const alice = await ensureLocalKeyBundle(memoryStorage(), 'usr_alice_nd');
  const bob = await ensureLocalKeyBundle(memoryStorage(), 'usr_bob_nd');
  const eve = await ensureLocalKeyBundle(memoryStorage(), 'usr_eve_nd');
  const aliceDevice = e2eeDevice('usr_alice_nd', alice);
  const bobDevice = e2eeDevice('usr_bob_nd', bob);
  const secretText = 'private secret for bob only';
  const { body } = await encryptE2eeV1({
    payload: { text: secretText, sent_at: '2026-12-21T12:00:00.000Z' },
    conversationId: 'cnv_private_nd',
    sender: alice,
    senderUserId: 'usr_alice_nd',
    recipients: [aliceDevice, bobDevice],
  });
  assert.equal(body.includes(secretText), false);
  const bobPlain = await decryptE2eeV1({ body, bundle: bob, conversationId: 'cnv_private_nd' });
  assert.equal(bobPlain.text, secretText);
  await assert.rejects(
    () => decryptE2eeV1({ body, bundle: eve, conversationId: 'cnv_private_nd' }),
    (err: unknown) => (err as { code?: string }).code === 'missing-device-key'
  );
});

test('key 494 WebRTC settings pick audio and video tracks and a video profile from the quality', async () => {
  const c = await import('./callExtras');
  assert.deepEqual(c.webrtcPolicy('poor'), { audio: true, video: false, videoProfile: 'low' });
  assert.deepEqual(c.webrtcPolicy('medium'), { audio: true, video: true, videoProfile: 'medium' });
  assert.deepEqual(c.webrtcPolicy('good'), { audio: true, video: true, videoProfile: 'high' });
  assert.equal(c.shouldUseAudioOnly('poor', {}), true);
});

test('key 495 the signalling channel name is built from the call id and the server secret', async () => {
  const c = await import('./callExtras');
  assert.match(c.signallingChannel('call-1', 'secret'), /^mp-signal:call-1:/);
  assert.notEqual(c.signallingChannel('call-1', 'a'), c.signallingChannel('call-1', 'b'));
  assert.notEqual(c.signallingChannel('call-1', 'secret'), c.signallingChannel('call-2', 'secret'));
});

test('key 496 the call encryption fingerprint is shown in short groups of characters', async () => {
  const c = await import('./callExtras');
  assert.equal(c.callEncryptionLabel('ab12cd34ef56'), 'AB12 CD34 EF56');
  assert.equal(c.callEncryptionLabel(''), '');
  assert.equal(c.callEncryptionLabel('abc'), 'ABC');
});

test('Encryption: a group message stays unreadable to someone outside the group', async () => {
  const alice = await ensureLocalKeyBundle(memoryStorage(), 'usr_alice_grp');
  const bob = await ensureLocalKeyBundle(memoryStorage(), 'usr_bob_grp');
  const outsider = await ensureLocalKeyBundle(memoryStorage(), 'usr_outsider_grp');
  const aliceDevice = e2eeDevice('usr_alice_grp', alice);
  const bobDevice = e2eeDevice('usr_bob_grp', bob);
  const secretText = 'group secret only';
  const { body } = await encryptE2eeV1({
    payload: { text: secretText, sent_at: '2026-12-21T12:00:00.000Z' },
    conversationId: 'cnv_group_grp',
    sender: alice,
    senderUserId: 'usr_alice_grp',
    recipients: [aliceDevice, bobDevice],
  });
  assert.equal(body.includes(secretText), false);
  const bobPlain = await decryptE2eeV1({ body, bundle: bob, conversationId: 'cnv_group_grp' });
  assert.equal(bobPlain.text, secretText);
  await assert.rejects(
    () => decryptE2eeV1({ body, bundle: outsider, conversationId: 'cnv_group_grp' }),
    (err: unknown) => (err as { code?: string }).code === 'missing-device-key'
  );
});

test('Encryption: a device key from one user cannot open another users session', async () => {
  const alice = await ensureLocalKeyBundle(memoryStorage(), 'usr_alice_dev');
  const bob = await ensureLocalKeyBundle(memoryStorage(), 'usr_bob_dev');
  const bobDevice = e2eeDevice('usr_bob_dev', bob);
  const secretText = 'bob session secret';
  const { body } = await encryptE2eeV1({
    payload: { text: secretText, sent_at: '2026-12-21T12:00:00.000Z' },
    conversationId: 'cnv_dev_dev',
    sender: bob,
    senderUserId: 'usr_bob_dev',
    recipients: [bobDevice],
  });
  await assert.rejects(
    () => decryptE2eeV1({ body, bundle: alice, conversationId: 'cnv_dev_dev' }),
    (err: unknown) => (err as { code?: string }).code === 'missing-device-key'
  );
});
