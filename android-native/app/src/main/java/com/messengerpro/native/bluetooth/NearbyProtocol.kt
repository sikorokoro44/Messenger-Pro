package com.messengerpro.app.bluetooth

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.UUID

/** A message on the Bluetooth wire. Both phones must run the same version. */
@Serializable
sealed interface NearbyFrame {
    @Serializable
    @SerialName("hello")
    data class Hello(
        val name: String,
        val app: String = NearbyProtocol.APP_TAG,
        val version: Int = NearbyProtocol.VERSION,
    ) : NearbyFrame

    @Serializable
    @SerialName("text")
    data class TextMessage(
        val id: String,
        val body: String,
        val at: String,
    ) : NearbyFrame

    @Serializable
    @SerialName("ack")
    data class Ack(val id: String) : NearbyFrame
}

class NearbyProtocolException(message: String) : Exception(message)

/**
 * Framing for the nearby link: a 4 byte big-endian length, then one UTF-8 JSON frame.
 * A frame is never larger than [MAX_FRAME_BYTES], so a broken stream cannot make the app
 * allocate a huge buffer.
 */
object NearbyProtocol {
    const val APP_TAG = "messenger-pro-nearby"
    const val VERSION = 1
    const val MAX_FRAME_BYTES = 64 * 1024

    /** The standard Bluetooth Classic serial port profile (SPP) UUID. */
    val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    val json: Json = Json {
        classDiscriminator = "type"
        ignoreUnknownKeys = true
        encodeDefaults = true
        explicitNulls = false
    }

    fun encode(frame: NearbyFrame): ByteArray {
        val payload = json.encodeToString(NearbyFrame.serializer(), frame).toByteArray(Charsets.UTF_8)
        if (payload.size > MAX_FRAME_BYTES) throw NearbyProtocolException("The message is too long for Bluetooth.")
        val out = ByteArray(4 + payload.size)
        out[0] = (payload.size ushr 24).toByte()
        out[1] = (payload.size ushr 16).toByte()
        out[2] = (payload.size ushr 8).toByte()
        out[3] = payload.size.toByte()
        System.arraycopy(payload, 0, out, 4, payload.size)
        return out
    }

    fun write(out: OutputStream, frame: NearbyFrame) {
        out.write(encode(frame))
        out.flush()
    }

    /** Reads one frame. Returns null when the other side closed the link cleanly. */
    fun read(input: InputStream): NearbyFrame? {
        val header = readFully(input, 4, allowEmpty = true) ?: return null
        val length = ((header[0].toInt() and 0xFF) shl 24) or
            ((header[1].toInt() and 0xFF) shl 16) or
            ((header[2].toInt() and 0xFF) shl 8) or
            (header[3].toInt() and 0xFF)
        if (length <= 0 || length > MAX_FRAME_BYTES) {
            throw NearbyProtocolException("The other phone sent a message with a bad size.")
        }
        val payload = readFully(input, length, allowEmpty = false)
            ?: throw NearbyProtocolException("The connection closed in the middle of a message.")
        val text = String(payload, Charsets.UTF_8)
        return try {
            json.decodeFromString(NearbyFrame.serializer(), text)
        } catch (e: Exception) {
            throw NearbyProtocolException("The other phone sent something Messenger Pro does not know.")
        }
    }

    private fun readFully(input: InputStream, size: Int, allowEmpty: Boolean): ByteArray? {
        val buf = ByteArray(size)
        var read = 0
        while (read < size) {
            val n = try {
                input.read(buf, read, size - read)
            } catch (e: IOException) {
                throw NearbyProtocolException("The Bluetooth link closed.")
            }
            if (n < 0) {
                if (read == 0 && allowEmpty) return null
                throw NearbyProtocolException("The connection closed in the middle of a message.")
            }
            read += n
        }
        return buf
    }
}
