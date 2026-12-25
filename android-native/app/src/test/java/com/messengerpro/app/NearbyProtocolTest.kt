package com.messengerpro.app

import com.messengerpro.app.bluetooth.NearbyFrame
import com.messengerpro.app.bluetooth.NearbyProtocol
import com.messengerpro.app.bluetooth.NearbyProtocolException
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class NearbyProtocolTest {
    private fun hello(name: String = "Ana"): NearbyFrame = NearbyFrame.Hello(name = name)

    @Test
    fun helloRoundTrip() {
        val bytes = NearbyProtocol.encode(hello())
        val back = NearbyProtocol.read(ByteArrayInputStream(bytes))
        assertTrue(back is NearbyFrame.Hello)
        back as NearbyFrame.Hello
        assertEquals("Ana", back.name)
        assertEquals(NearbyProtocol.APP_TAG, back.app)
        assertEquals(NearbyProtocol.VERSION, back.version)
    }

    @Test
    fun textRoundTrip() {
        val frame = NearbyFrame.TextMessage(id = "m1", body = "Hello from the road", at = "2026-12-25T10:00:00Z")
        val bytes = NearbyProtocol.encode(frame)
        val back = NearbyProtocol.read(ByteArrayInputStream(bytes))
        assertEquals(frame, back)
    }

    @Test
    fun twoFramesInOneStream() {
        val out = ByteArrayOutputStream()
        NearbyProtocol.write(out, hello("Ana"))
        NearbyProtocol.write(out, NearbyFrame.TextMessage("m2", "Second", "2026-12-25T10:01:00Z"))
        val input = ByteArrayInputStream(out.toByteArray())
        val first = NearbyProtocol.read(input)
        val second = NearbyProtocol.read(input)
        assertTrue(first is NearbyFrame.Hello)
        assertEquals("Second", (second as NearbyFrame.TextMessage).body)
    }

    @Test
    fun cleanCloseReturnsNull() {
        assertNull(NearbyProtocol.read(ByteArrayInputStream(ByteArray(0))))
    }

    @Test
    fun frameHasLengthHeader() {
        val bytes = NearbyProtocol.encode(hello())
        val length = ((bytes[0].toInt() and 0xFF) shl 24) or
            ((bytes[1].toInt() and 0xFF) shl 16) or
            ((bytes[2].toInt() and 0xFF) shl 8) or
            (bytes[3].toInt() and 0xFF)
        assertEquals(bytes.size - 4, length)
    }

    @Test(expected = NearbyProtocolException::class)
    fun hugeLengthIsRejected() {
        val header = byteArrayOf(0x7F, 0xFF.toByte(), 0xFF.toByte(), 0xFF.toByte())
        NearbyProtocol.read(ByteArrayInputStream(header))
    }

    @Test(expected = NearbyProtocolException::class)
    fun zeroLengthIsRejected() {
        val header = byteArrayOf(0, 0, 0, 0)
        NearbyProtocol.read(ByteArrayInputStream(header))
    }

    @Test(expected = NearbyProtocolException::class)
    fun unknownFrameTypeIsRejected() {
        val payload = "{\"type\":\"picture\",\"id\":\"x\"}".toByteArray(Charsets.UTF_8)
        val stream = ByteArrayOutputStream()
        stream.write(byteArrayOf(0, 0, (payload.size ushr 8).toByte(), payload.size.toByte()))
        stream.write(payload)
        NearbyProtocol.read(ByteArrayInputStream(stream.toByteArray()))
    }

    @Test(expected = NearbyProtocolException::class)
    fun cutFrameIsRejected() {
        val bytes = NearbyProtocol.encode(NearbyFrame.TextMessage("m1", "cut me", "2026-12-25T10:00:00Z"))
        NearbyProtocol.read(ByteArrayInputStream(bytes.copyOf(bytes.size - 4)))
    }

    @Test(expected = NearbyProtocolException::class)
    fun tooLongMessageIsNotEncoded() {
        NearbyProtocol.encode(NearbyFrame.TextMessage("m1", "x".repeat(NearbyProtocol.MAX_FRAME_BYTES), "2026-12-25T10:00:00Z"))
    }

    @Test
    fun appTagIsStable() {
        assertEquals("messenger-pro-nearby", NearbyProtocol.APP_TAG)
        assertFalse(NearbyProtocol.SPP_UUID.toString().isBlank())
    }
}
