package com.messengerpro.app

import com.messengerpro.app.data.Api
import com.messengerpro.app.data.CallRoomsResponse
import com.messengerpro.app.data.CallsResponse
import com.messengerpro.app.data.CommunitiesResponse
import com.messengerpro.app.data.SettingsResponse
import com.messengerpro.app.data.TasksResponse
import com.messengerpro.app.data.VoiceRoomResponse
import com.messengerpro.app.data.ConversationSummary
import com.messengerpro.app.data.ConversationsResponse
import com.messengerpro.app.data.MessageRecord
import com.messengerpro.app.data.MessagesResponse
import com.messengerpro.app.data.OtpRequest
import com.messengerpro.app.data.OtpRequestResponse
import com.messengerpro.app.data.OtpVerifyRequest
import com.messengerpro.app.data.OtpVerifyResponse
import com.messengerpro.app.data.RefreshResponse
import com.messengerpro.app.data.SendMessageBody
import com.messengerpro.app.data.UserProfile
import com.messengerpro.app.data.UserSettings
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class JsonModelsTest {
    @Test
    fun otpRequestDecodesWithExtraFields() {
        val json = """{"ok":true,"otpId":"otp_1","phoneE164":"+26878601720","maskedPhone":"+268 *** 720","expiresAt":"2026-12-25T12:00:00Z","resendAvailableAt":"2026-12-25T12:01:00Z","deliveredVia":"sms","attemptsAllowed":3,"extra":"value"}"""
        val parsed = Api.json.decodeFromString<OtpRequestResponse>(json)
        assertEquals("otp_1", parsed.otpId)
        assertEquals("+26878601720", parsed.phoneE164)
        assertEquals(3, parsed.attemptsAllowed)
    }

    @Test
    fun otpVerifyDecodesWithExtraFields() {
        val json = """{"accessToken":"token","sessionId":"session","user":{"id":"u1","display_name":"Name","avatar_url":null,"phone_e164":"+26878601720","username":"name","bio":"bio","status_text":"hi","presence_status":"available","role":"user","extra":1},"settings":{"theme":"dark","privacy":{"discoverable_by_phone":"all"},"extra":2},"phoneVerified":true,"passkeyEnrollmentRequired":true,"enrollmentUrl":"/api/auth/webauthn/register-options","extra":3}"""
        val parsed = Api.json.decodeFromString<OtpVerifyResponse>(json)
        assertEquals("token", parsed.accessToken)
        assertEquals("u1", parsed.user.id)
        assertEquals("dark", parsed.settings.theme)
    }

    @Test
    fun refreshDecodesWithExtraFields() {
        val json = """{"accessToken":"token","user":{"id":"u1","display_name":"Name","avatar_url":null,"phone_e164":"+26878601720","username":"name","bio":"bio","status_text":"hi","presence_status":"available"},"settings":{"theme":"system","notifications":{"sound":true}}}"""
        val parsed = Api.json.decodeFromString<RefreshResponse>(json)
        assertEquals("token", parsed.accessToken)
        assertEquals("u1", parsed.user.id)
    }

    @Test
    fun conversationsDecodeWithExtraFields() {
        val json = """{"conversations":[{"id":"c1","title":"Chat","type":"direct","last_message_body":"hi","last_message_at":"2026-12-25T12:00:00Z","unread_count":2,"peer_user_id":"u2","extra":true}]}"""
        val parsed = Api.json.decodeFromString<ConversationsResponse>(json)
        assertEquals(1, parsed.conversations.size)
        assertEquals("c1", parsed.conversations[0].id)
    }

    @Test
    fun messagesDecodeWithExtraFields() {
        val json = """{"messages":[{"id":"m1","conversation_id":"c1","sender_id":"u1","sender_name":"Me","sender_avatar":null,"body":"hello","msg_type":"text","created_at":"2026-12-25T12:00:00Z","receipt_status":"sent","attachment":{"id":"a1","filename":"x.png","mime_type":"image/png","size_bytes":10,"download_url":"/api/attachments/a1?token=t","extra":1},"attachment_id":"a1","metadata":{"k":"v"},"reply_preview":{"sender_name":"x","body":"y"},"extra":"z"}]}"""
        val parsed = Api.json.decodeFromString<MessagesResponse>(json)
        assertEquals(1, parsed.messages.size)
        assertEquals("m1", parsed.messages[0].id)
        assertEquals("a1", parsed.messages[0].attachment?.id)
    }

    @Test
    fun profileDecodesWithExtraFields() {
        val json = """{"id":"u1","display_name":"Name","avatar_url":"/api/avatars/a1","phone_e164":"+26878601720","username":"name","bio":"bio","status_text":"hi","presence_status":"available","role":"user","verified":true,"extra":"z"}"""
        val parsed = Api.json.decodeFromString<UserProfile>(json)
        assertEquals("u1", parsed.id)
        assertEquals("name", parsed.username)
    }

    @Test
    fun settingsDecodeWithExtraFields() {
        val json = """{"theme":"dark","privacy":{"discoverable_by_phone":"all"},"notifications":{"sound":true}}"""
        val parsed = Api.json.decodeFromString<UserSettings>(json)
        assertEquals("dark", parsed.theme)
    }

    @Test
    fun otpRequestEncodes() {
        val body = Api.json.encodeToString(OtpRequest("+268", "78601720", "Name", purpose = "signin"))
        assertTrue(body.contains("\"purpose\":\"signin\""))
        assertTrue(body.contains("\"dialCode\":\"+268\""))
    }

    @Test
    fun otpVerifyEncodes() {
        val body = Api.json.encodeToString(OtpVerifyRequest("otp_1", "+26878601720", "123456", "Model", "Android 14"))
        assertTrue(body.contains("\"otpId\":\"otp_1\""))
        assertTrue(body.contains("\"code\":\"123456\""))
    }

    @Test
    fun sendMessageEncodes() {
        val body = Api.json.encodeToString(SendMessageBody(body = "hi", msg_type = "image", attachment_id = "a1"))
        assertTrue(body.contains("\"msg_type\":\"image\""))
        assertTrue(body.contains("\"attachment_id\":\"a1\""))
    }

    @Test
    fun callsDecodeWithExtraFields() {
        val json = """{"calls":[{"id":"call_1","caller_id":"u1","peer_id":"u2","caller_name":"A","peer_name":"B","call_type":"voice","status":"ringing","started_at":"2026-12-25T12:00:00Z","extra":true}]}"""
        val parsed = Api.json.decodeFromString<CallsResponse>(json)
        assertEquals(1, parsed.calls.size)
        assertEquals("call_1", parsed.calls[0].id)
    }

    @Test
    fun voiceRoomDecodeWithExtraFields() {
        val json = """{"room":{"id":"r1","code":"ABC123","title":"Room","hostId":"u1","capacity":6,"participants":[{"id":"u1","name":"Host","muted":false,"handRaised":false,"extra":1}],"joinLink":"/voice-rooms/ABC123","extra":2},"code":"ABC123","joined":true,"handRaised":false,"extra":3}"""
        val parsed = Api.json.decodeFromString<VoiceRoomResponse>(json)
        assertEquals("ABC123", parsed.room.code)
        assertEquals(1, parsed.room.participants.size)
    }

    @Test
    fun communitiesDecodeWithExtraFields() {
        val json = """{"communities":[{"id":"c1","name":"Community","description":"desc","is_public":true,"member_count":2,"is_member":true,"my_role":"owner","extra":1}]}"""
        val parsed = Api.json.decodeFromString<CommunitiesResponse>(json)
        assertEquals(1, parsed.communities.size)
        assertEquals("c1", parsed.communities[0].id)
    }

    @Test
    fun tasksDecodeWithExtraFields() {
        val json = """{"tasks":[{"id":"t1","title":"Task","description":"desc","completed":false,"priority":"high","due_at":"2026-12-25T12:00:00Z","assigned_name":"Me","extra":1}],"stats":{"open":1}}"""
        val parsed = Api.json.decodeFromString<TasksResponse>(json)
        assertEquals(1, parsed.tasks.size)
        assertEquals("t1", parsed.tasks[0].id)
    }

    @Test
    fun callRoomsDecodeWithExtraFields() {
        val json = """{"rooms":[{"id":"room_1","hostId":"u1","participantCount":2,"callType":"video","extra":1}],"extra":2}"""
        val parsed = Api.json.decodeFromString<CallRoomsResponse>(json)
        assertEquals(1, parsed.rooms.size)
        assertEquals("room_1", parsed.rooms[0].id)
    }

    @Test
    fun settingsResponseDecodeWithExtraFields() {
        val json = """{"settings":{"theme":"dark","accent_color":"#2563eb","font_size":"md","density":"comfortable","language":"en","rtl_enabled":false,"high_contrast":false,"reduced_motion":false,"low_data_mode":false,"auto_download":"wifi","chat_wallpaper":"default","contacts_permission_granted":false,"privacy":{"read_receipts":true,"last_seen":"contacts","extra":1},"notifications":{"sound":true,"extra":2},"extra":3}}"""
        val parsed = Api.json.decodeFromString<SettingsResponse>(json)
        assertEquals("dark", parsed.settings.theme)
        assertEquals("wifi", parsed.settings.auto_download)
    }
}
