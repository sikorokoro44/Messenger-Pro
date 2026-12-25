package com.messengerpro.app

import com.messengerpro.app.bluetooth.NearbyOutbox
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class NearbyOutboxTest {
    @Test
    fun messageWaitsWhileTheLinkIsDown() {
        val outbox = NearbyOutbox()
        outbox.add("m1", "Hello", "2026-12-25T10:00:00Z")
        outbox.add("m2", "Are you there?", "2026-12-25T10:00:10Z")
        assertEquals(2, outbox.size())
        assertEquals(listOf("m1", "m2"), outbox.pending().map { it.id })
    }

    @Test
    fun queueKeepsOrderAfterReconnect() {
        val outbox = NearbyOutbox()
        outbox.add("m1", "One", "t1")
        outbox.add("m2", "Two", "t2")
        outbox.add("m3", "Three", "t3")
        outbox.markFailed("m1")
        outbox.markFailed("m2")
        assertEquals(listOf("m1", "m2", "m3"), outbox.pending().map { it.id })
        assertEquals(1, outbox.pending().first().attempts)
    }

    @Test
    fun ackRemovesOnlyThatMessage() {
        val outbox = NearbyOutbox()
        outbox.add("m1", "One", "t1")
        outbox.add("m2", "Two", "t2")
        outbox.markSent("m1")
        assertEquals(listOf("m2"), outbox.pending().map { it.id })
    }

    @Test
    fun failedSendStaysInQueue() {
        val outbox = NearbyOutbox()
        outbox.add("m1", "One", "t1")
        outbox.markFailed("m1")
        assertEquals(1, outbox.size())
        assertEquals(1, outbox.pending()[0].attempts)
    }

    @Test
    fun queueHasALimit() {
        val outbox = NearbyOutbox(limit = 2)
        assertNotNull(outbox.add("m1", "One", "t1"))
        assertNotNull(outbox.add("m2", "Two", "t2"))
        assertTrue(outbox.isFull())
        assertNull(outbox.add("m3", "Three", "t3"))
        assertEquals(2, outbox.size())
    }

    @Test
    fun clearDropsEverything() {
        val outbox = NearbyOutbox()
        outbox.add("m1", "One", "t1")
        outbox.clear()
        assertTrue(outbox.pending().isEmpty())
        assertFalse(outbox.isFull())
    }
}
