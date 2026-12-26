package com.messengerpro.app

import com.messengerpro.app.voiceroom.VoiceRoomSupport
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VoiceRoomSupportTest {
    @Test
    fun addedAndRemovedParticipants() {
        val prev = setOf("a", "b")
        val curr = setOf("b", "c")
        assertEquals(listOf("c"), VoiceRoomSupport.added(prev, curr))
        assertEquals(listOf("a"), VoiceRoomSupport.removed(prev, curr))
    }

    @Test
    fun offersGoToNewcomersOnly() {
        val prev = setOf("a")
        val curr = setOf("a", "b")
        // a is existing; b is newcomer. a offers to b; b offers to nobody.
        assertEquals(listOf("b"), VoiceRoomSupport.offersToSend("a", prev, curr))
        assertEquals(emptyList<String>(), VoiceRoomSupport.offersToSend("b", prev, curr))
    }

    @Test
    fun noOfferWhenNobodyNew() {
        val s = setOf("a", "b")
        assertEquals(emptyList<String>(), VoiceRoomSupport.offersToSend("a", s, s))
    }

    @Test
    fun peersInRoomExcludesSelf() {
        val s = setOf("a", "b", "c")
        assertEquals(listOf("b", "c"), VoiceRoomSupport.peersInRoom("a", s))
    }

    @Test
    fun capAtSix() {
        assertFalse(VoiceRoomSupport.isOverCap(6))
        assertTrue(VoiceRoomSupport.isOverCap(7))
        assertTrue(VoiceRoomSupport.capMessage().contains("6"))
    }

    @Test
    fun stateWording() {
        assertEquals("Connecting...", VoiceRoomSupport.connectingText())
        assertEquals("Connected with 3 people", VoiceRoomSupport.connectedText(3))
        assertEquals("Mic off", VoiceRoomSupport.micOffText())
        assertEquals("The other person's audio failed to connect", VoiceRoomSupport.audioFailedText())
        assertEquals("Left the room", VoiceRoomSupport.leftText())
        assertEquals("Connected with 2 people", VoiceRoomSupport.statusLabel("connected", 2))
    }
}
