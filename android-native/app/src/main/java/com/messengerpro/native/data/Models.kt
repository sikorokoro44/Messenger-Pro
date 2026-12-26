package com.messengerpro.app.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class UserProfile(
    val id: String,
    val display_name: String = "",
    val avatar_url: String? = null,
    val phone_e164: String = "",
    val username: String? = null,
    val bio: String? = null,
    val status_text: String? = null,
    val presence_status: String? = null,
    val role: String? = null,
    val verified: Boolean = false,
    val phone_verified: Boolean = false,
)

@Serializable
data class UserSettings(
    val theme: String = "system",
    val accent_color: String = "#2563eb",
    val font_size: String = "md",
    val density: String = "comfortable",
    val language: String = "en",
    val rtl_enabled: Boolean = false,
    val high_contrast: Boolean = false,
    val reduced_motion: Boolean = false,
    val low_data_mode: Boolean = false,
    val auto_download: String = "wifi",
    val chat_wallpaper: String = "default",
    val contacts_permission_granted: Boolean = false,
    val privacy: Map<String, JsonElement> = emptyMap(),
    val notifications: Map<String, JsonElement> = emptyMap(),
)

@Serializable
data class OtpRequest(
    val dialCode: String,
    val nationalNumber: String,
    val displayName: String? = null,
    val testMode: Boolean = false,
    val purpose: String? = null,
)

@Serializable
data class OtpVerifyRequest(
    val otpId: String,
    val phoneE164: String,
    val code: String,
    val deviceName: String,
    val deviceOs: String,
)

@Serializable
data class OtpRequestResponse(
    val ok: Boolean = false,
    val otpId: String,
    val phoneE164: String,
    val maskedPhone: String,
    val expiresAt: String,
    val resendAvailableAt: String,
    val deliveredVia: String,
    val attemptsAllowed: Int = 0,
    val testCode: String? = null,
)

@Serializable
data class OtpVerifyResponse(
    val accessToken: String,
    val user: UserProfile,
    val settings: UserSettings,
    val phoneVerified: Boolean = false,
    val passkeyEnrollmentRequired: Boolean = false,
    val enrollmentUrl: String? = null,
)

@Serializable
data class ConversationSummary(
    val id: String,
    val title: String = "",
    val type: String = "direct",
    val last_message_body: String? = null,
    val last_message_at: String? = null,
    val unread_count: Int = 0,
    val peer_user_id: String? = null,
)

@Serializable
data class AttachmentRecord(
    val id: String = "",
    val filename: String = "",
    val mime_type: String = "",
    val size_bytes: Int = 0,
    val sha256: String? = null,
    val download_url: String? = null,
)

@Serializable
data class MessageRecord(
    val id: String,
    val conversation_id: String,
    val sender_id: String,
    val sender_name: String = "",
    val sender_avatar: String? = null,
    val body: String = "",
    val msg_type: String = "text",
    val created_at: String,
    val receipt_status: String? = null,
    val attachment: AttachmentRecord? = null,
    val attachment_id: String? = null,
    val metadata: Map<String, JsonElement> = emptyMap(),
)

@Serializable
data class ConversationsResponse(val conversations: List<ConversationSummary> = emptyList())

@Serializable
data class MessagesResponse(val messages: List<MessageRecord> = emptyList(), val hasMore: Boolean? = null)

@Serializable
data class RefreshResponse(val accessToken: String, val user: UserProfile, val settings: UserSettings)

@Serializable
data class SendMessageBody(
    val body: String,
    val msg_type: String = "text",
    val reply_to_id: String? = null,
    val attachment_id: String? = null,
    val metadata: Map<String, JsonElement> = emptyMap(),
)

@Serializable
data class DirectConversationResponse(val conversationId: String)

@Serializable
data class GroupConversationResponse(val conversationId: String)

@Serializable
data class ProfileUpdateResponse(val user: UserProfile)

@Serializable
data class ContactRecord(
    val id: String? = null,
    val contact_user_id: String? = null,
    val display_name: String = "",
    val username: String? = null,
    val avatar_url: String? = null,
    val bio: String? = null,
    val status_text: String? = null,
    val phone_e164: String? = null,
    val is_favorite: Boolean = false,
    val is_pinned: Boolean = false,
    val is_blocked: Boolean = false,
) {
    fun userId(): String = contact_user_id ?: id ?: ""
}

@Serializable
data class ContactsResponse(val contacts: List<ContactRecord> = emptyList())

@Serializable
data class StatusRecord(
    val id: String,
    val user_id: String? = null,
    val author_name: String? = null,
    val author_avatar: String? = null,
    val kind: String? = null,
    val body: String? = null,
    val content: String? = null,
    val media_path: String? = null,
    val background: String? = null,
    val created_at: String? = null,
    val expires_at: String? = null,
    val viewed_by_me: Boolean = false,
)

@Serializable
data class StatusesResponse(val statuses: List<StatusRecord> = emptyList())

@Serializable
data class UploadResponse(val attachment: AttachmentRecord)

@Serializable
data class SearchMessage(
    val id: String = "",
    val conversation_id: String = "",
    val body: String = "",
    val sender_name: String = "",
    val conversation_title: String? = null,
    val created_at: String? = null,
)

@Serializable
data class SearchContact(
    val id: String = "",
    val display_name: String = "",
    val username: String? = null,
    val avatar_url: String? = null,
)

@Serializable
data class SearchGroup(
    val id: String = "",
    val name: String? = null,
    val title: String? = null,
    val description: String? = null,
    val avatar_url: String? = null,
)

@Serializable
data class SearchResponse(
    val messages: List<SearchMessage> = emptyList(),
    val contacts: List<SearchContact> = emptyList(),
    val groups: List<SearchGroup> = emptyList(),
    val statuses: List<StatusRecord> = emptyList(),
)

@Serializable
data class CallRecord(
    val id: String,
    val caller_id: String? = null,
    val peer_id: String? = null,
    val caller_name: String? = null,
    val peer_name: String? = null,
    val call_type: String? = null,
    val kind: String? = null,
    val status: String? = null,
    val conversation_id: String? = null,
    val started_at: String? = null,
    val ended_at: String? = null,
    val duration_sec: Int = 0,
    val failure_reason: String? = null,
    val held: Boolean = false,
)

@Serializable
data class CallsResponse(val calls: List<CallRecord> = emptyList())

@Serializable
data class VoiceRoomParticipant(
    val id: String = "",
    val name: String = "",
    val muted: Boolean = false,
    val handRaised: Boolean = false,
)

@Serializable
data class VoiceRoom(
    val id: String = "",
    val code: String = "",
    val title: String = "",
    val hostId: String? = null,
    val capacity: Int = 6,
    val participants: List<VoiceRoomParticipant> = emptyList(),
    val joinLink: String? = null,
)

@Serializable
data class VoiceRoomResponse(val room: VoiceRoom, val code: String? = null, val joined: Boolean = false, val handRaised: Boolean = false)

@Serializable
data class CommunityRecord(
    val id: String = "",
    val name: String? = null,
    val description: String? = null,
    val is_public: Boolean = true,
    val member_count: Int = 0,
    val is_member: Boolean = false,
    val my_role: String? = null,
)

@Serializable
data class CommunitiesResponse(val communities: List<CommunityRecord> = emptyList())

@Serializable
data class TaskRecord(
    val id: String = "",
    val title: String? = null,
    val description: String? = null,
    val completed: Boolean = false,
    val priority: String? = null,
    val due_at: String? = null,
    val assigned_name: String? = null,
)

@Serializable
data class TasksResponse(val tasks: List<TaskRecord> = emptyList())

@Serializable
data class CallRoomSummary(
    val id: String = "",
    val hostId: String? = null,
    val participantCount: Int = 0,
    val callType: String = "video",
)

@Serializable
data class CallRoomsResponse(val rooms: List<CallRoomSummary> = emptyList())

@Serializable
data class SettingsResponse(val settings: UserSettings)

@Serializable
data class MomoConfigResponse(
    val configured: Boolean = false,
    val network: String = "MTN MoMo",
    val currency: String = "SZL",
    val min_amount: Double = 1.0,
    val max_amount: Double = 10000.0,
    val message: String = "",
)

@Serializable
data class MomoPayment(
    val id: String = "",
    val kind: String = "request",
    val status: String = "awaiting_payment",
    val phone_e164: String = "",
    val amount: Double = 0.0,
    val currency: String = "SZL",
    val reason: String = "",
    val conversation_id: String? = null,
    val note: String? = null,
    val created_at: String = "",
)

@Serializable
data class MomoPaymentsResponse(
    val payments: List<MomoPayment> = emptyList(),
    val configured: Boolean = false,
)

@Serializable
data class MomoCreateBody(
    val kind: String,
    val phone: String,
    val amount: Double,
    val reason: String = "",
    val conversationId: String? = null,
)

@Serializable
data class MomoCreateResponse(val payment: MomoPayment? = null)

@Serializable
data class MomoRefreshResponse(val payment: MomoPayment? = null, val configured: Boolean = true, val message: String? = null)