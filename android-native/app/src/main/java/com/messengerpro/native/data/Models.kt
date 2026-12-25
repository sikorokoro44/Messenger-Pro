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
    val id: String? = null,
    val title: String? = null,
    val name: String? = null,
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