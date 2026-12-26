package com.messengerpro.app.voiceroom

/**
 * Pure helpers for live voice room audio. The signalling decisions live here so
 * they can be unit tested without a network or a device. The app still needs a
 * real phone to actually move audio.
 */
object VoiceRoomSupport {
    /** Mesh audio gets heavy fast; keep the room small in this free build. */
    const val MAX_PARTICIPANTS = 6

    fun capMessage(): String =
        "Capped at $MAX_PARTICIPANTS people in this mesh build; a bigger room needs a paid media server."

    fun isOverCap(count: Int): Boolean = count > MAX_PARTICIPANTS

    /** Participants present now but not before. */
    fun added(prev: Set<String>, curr: Set<String>): List<String> = (curr - prev).sorted()

    /** Participants present before but not now. */
    fun removed(prev: Set<String>, curr: Set<String>): List<String> = (prev - curr).sorted()

    /**
     * Offers go only to newcomers. The person who just joined waits for the
     * others to offer; this avoids two offers for the same pair.
     */
    fun offersToSend(selfId: String, prev: Set<String>, curr: Set<String>): List<String> =
        added(prev, curr).filter { it != selfId }

    /** Everyone else currently in the room should have a peer connection. */
    fun peersInRoom(selfId: String, curr: Set<String>): List<String> =
        (curr - setOf(selfId)).sorted()

    fun connectingText(): String = "Connecting..."

    fun connectedText(count: Int): String = "Connected with $count people"

    fun micOffText(): String = "Mic off"

    fun audioFailedText(): String = "The other person's audio failed to connect"

    fun leftText(): String = "Left the room"

    fun statusLabel(state: String, count: Int = 0): String = when (state) {
        "connecting" -> connectingText()
        "connected" -> connectedText(count)
        "mic_off" -> micOffText()
        "audio_failed" -> audioFailedText()
        "left" -> leftText()
        else -> state
    }
}
