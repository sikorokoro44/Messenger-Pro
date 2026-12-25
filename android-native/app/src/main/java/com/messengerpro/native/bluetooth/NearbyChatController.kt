package com.messengerpro.app.bluetooth

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothServerSocket
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.UserProfile
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.IOException
import java.io.OutputStream
import java.time.Instant
import java.util.Timer
import java.util.TimerTask
import java.util.UUID

/** One text bubble in a nearby chat. */
data class NearbyChatMessage(
    val id: String,
    val body: String,
    val mine: Boolean,
    val at: String,
    val status: String? = null,
)

/**
 * One to one Bluetooth Classic (RFCOMM/SPP) chat with another Messenger Pro phone.
 * It never touches the server. Messages sent while the link is down stay in [outbox]
 * and go out again on the next connection.
 */
class NearbyChatController(
    private val context: Context,
    val peerAddress: String,
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val writeLock = Mutex()

    private val _messages = MutableStateFlow<List<NearbyChatMessage>>(emptyList())
    val messages: StateFlow<List<NearbyChatMessage>> = _messages.asStateFlow()

    private val _state = MutableStateFlow(NearbyLinkState.idle())
    val state: StateFlow<NearbyLinkState> = _state.asStateFlow()

    private val tracker = NearbyLinkTracker { _state.value = it }
    val outbox = NearbyOutbox()

    private var socket: BluetoothSocket? = null
    private var output: OutputStream? = null
    private var readerJob: Job? = null
    private var running = false
    private var peerName: String = "The other phone"
    private val sentOnThisLink = mutableSetOf<String>()
    private val seenIncoming = mutableSetOf<String>()

    fun start(name: String?) {
        if (!name.isNullOrBlank()) peerName = name
        if (running) return
        running = true
        tracker.idle()
        readerJob = scope.launch { connectLoop() }
    }

    fun stop() {
        running = false
        readerJob?.cancel()
        readerJob = null
        closeSocket()
        tracker.idle()
    }

    fun release() {
        stop()
        scope.cancel()
    }

    /** Queues a text message. Returns false when the queue is full. */
    fun send(text: String): Boolean {
        val body = text.trim()
        if (body.isEmpty()) return false
        if (body.length > MAX_TEXT_LENGTH) return false
        val id = UUID.randomUUID().toString()
        val at = Instant.now().toString()
        if (outbox.add(id, body, at) == null) return false
        val status = if (_state.value.isConnected) "Sending" else "Waiting"
        _messages.update { it + NearbyChatMessage(id = id, body = body, mine = true, at = at, status = status) }
        scope.launch { flush() }
        return true
    }

    fun hasQueuedMessages(): Boolean = outbox.pending().isNotEmpty()

    fun retry() {
        if (running) return
        start(peerName)
    }

    @SuppressLint("MissingPermission")
    private suspend fun connectLoop() {
        while (running) {
            val adapter = BluetoothAdapter.getDefaultAdapter()
            if (adapter == null) {
                tracker.noBluetooth()
                return
            }
            if (!adapter.isEnabled) {
                tracker.bluetoothOff()
                delay(RETRY_MS)
                continue
            }
            if (!NearbyPermissions.canConnect(context)) {
                tracker.permissionDenied(NearbyPermissions.missing(context))
                return
            }
            val device = try {
                adapter.getRemoteDevice(peerAddress)
            } catch (e: IllegalArgumentException) {
                tracker.failed("The address of the other phone is not valid.")
                return
            }
            if (_state.value.status != NearbyStatus.Connected) tracker.connecting(peerName)
            val fresh = try {
                runCatching { adapter.cancelDiscovery() }
                device.createRfcommSocketToServiceRecord(NearbyProtocol.SPP_UUID).apply { connect() }
            } catch (e: Exception) {
                tracker.outOfRange(peerName)
                delay(RETRY_MS)
                continue
            }
            val name = greet(fresh)
            if (name == null) {
                runCatching { fresh.close() }
                tracker.incompatible(peerName)
                return
            }
            peerName = name
            attach(fresh)
            awaitLinkEnd(fresh)
            if (!running) return
            delay(RETRY_MS)
        }
    }

    /** Sends our hello and expects the other phone's hello. Null means "not Messenger Pro". */
    private fun greet(s: BluetoothSocket): String? {
        return try {
            NearbyProtocol.write(s.outputStream, NearbyFrame.Hello(name = myName()))
            val first = readHelloWithTimeout(s, HELLO_TIMEOUT_MS.toLong())
            if (first != null && first.app == NearbyProtocol.APP_TAG) {
                first.name.ifBlank { "The other phone" }
            } else {
                null
            }
        } catch (e: Exception) {
            null
        }
    }

    private fun attach(s: BluetoothSocket) {
        synchronized(sentOnThisLink) { sentOnThisLink.clear() }
        socket = s
        output = runCatching { s.outputStream }.getOrNull()
        tracker.connected(peerName)
        scope.launch { flush() }
    }

    private suspend fun awaitLinkEnd(s: BluetoothSocket) {
        val input = runCatching { s.inputStream }.getOrNull()
        try {
            if (input != null) {
                while (running) {
                    val frame = try {
                        NearbyProtocol.read(input)
                    } catch (e: NearbyProtocolException) {
                        null
                    }
                    if (frame == null) break
                    handleFrame(frame)
                }
            } else {
                delay(1000)
            }
        } finally {
            closeSocket()
            if (running) tracker.outOfRange(peerName)
        }
    }

    private suspend fun handleFrame(frame: NearbyFrame) {
        when (frame) {
            is NearbyFrame.TextMessage -> {
                val fresh = synchronized(seenIncoming) { seenIncoming.add(frame.id) }
                if (fresh) {
                    _messages.update {
                        it + NearbyChatMessage(id = frame.id, body = frame.body, mine = false, at = frame.at)
                    }
                }
                sendFrame(NearbyFrame.Ack(frame.id))
            }
            is NearbyFrame.Ack -> {
                outbox.markSent(frame.id)
                setStatus(frame.id, "Sent")
            }
            is NearbyFrame.Hello -> Unit
        }
    }

    private suspend fun sendFrame(frame: NearbyFrame) {
        writeLock.withLock {
            val out = output ?: return
            try {
                NearbyProtocol.write(out, frame)
            } catch (e: IOException) {
                closeSocket()
            }
        }
    }

    private suspend fun flush() {
        writeLock.withLock {
            val out = output ?: return
            for (item in outbox.pending()) {
                val alreadySent = synchronized(sentOnThisLink) { item.id in sentOnThisLink }
                if (alreadySent) continue
                try {
                    NearbyProtocol.write(out, NearbyFrame.TextMessage(item.id, item.body, item.at))
                    synchronized(sentOnThisLink) { sentOnThisLink.add(item.id) }
                    setStatus(item.id, "Sending")
                } catch (e: Exception) {
                    outbox.markFailed(item.id)
                    closeSocket()
                    return
                }
            }
        }
    }

    private fun setStatus(id: String, status: String) {
        _messages.update { list ->
            list.map { if (it.id == id && it.mine) it.copy(status = status) else it }
        }
    }

    private fun closeSocket() {
        val s = socket
        socket = null
        output = null
        synchronized(sentOnThisLink) { sentOnThisLink.clear() }
        runCatching { s?.close() }
    }

    /** Called when this phone accepted the other phone's connection. */
    fun attachIncoming(s: BluetoothSocket, name: String) {
        peerName = NearbyLinkTracker.displayName(name)
        readerJob?.cancel()
        closeSocket()
        running = true
        socket = s
        output = runCatching { s.outputStream }.getOrNull()
        tracker.connected(peerName)
        readerJob = scope.launch {
            runCatching { NearbyProtocol.write(s.outputStream, NearbyFrame.Hello(name = myName())) }
            flush()
            awaitLinkEnd(s)
        }
    }

    private fun myName(): String {
        val fallback = "Messenger Pro phone"
        return runCatching {
            val session = SessionStore(context)
            val json = session.userProfileJson ?: return@runCatching fallback
            val profile = Api.json.decodeFromString<UserProfile>(json)
            profile.display_name.ifBlank { fallback }
        }.getOrDefault(fallback)
    }

    companion object {
        private const val RETRY_MS = 5000L
        private const val HELLO_TIMEOUT_MS = 8000

        /** One text message must fit in one Bluetooth frame. */
        const val MAX_TEXT_LENGTH = 4000
    }
}

/** Keeps one controller per phone address for the whole app. */
object NearbyChats {
    private val controllers = mutableMapOf<String, NearbyChatController>()

    @Synchronized
    fun forPeer(context: Context, address: String): NearbyChatController =
        controllers.getOrPut(address) {
            NearbyChatController(context.applicationContext, address)
        }

    @Synchronized
    fun attachIncoming(
        context: Context,
        address: String,
        socket: BluetoothSocket,
        name: String,
    ): NearbyChatController {
        val controller = controllers.getOrPut(address) {
            NearbyChatController(context.applicationContext, address)
        }
        controller.attachIncoming(socket, name)
        return controller
    }
}

/**
 * Reads the first frame with a time limit. BluetoothSocket has no public read timeout,
 * so a timer closes the socket when the other phone says nothing.
 */
private fun readHelloWithTimeout(socket: BluetoothSocket, timeoutMs: Long): NearbyFrame.Hello? {
    val timer = Timer("nearby-hello", true)
    timer.schedule(object : TimerTask() {
        override fun run() {
            runCatching { socket.close() }
        }
    }, timeoutMs)
    return try {
        NearbyProtocol.read(socket.inputStream) as? NearbyFrame.Hello
    } catch (e: Exception) {
        null
    } finally {
        timer.cancel()
    }
}

/**
 * Listens for other Messenger Pro phones while the Nearby screen is open.
 * The other phone starts the connection; this side accepts it.
 */
object NearbyServer {
    private const val NAME = "Messenger Pro Nearby"
    private const val HELLO_TIMEOUT_MS = 8000

    @Volatile
    private var running = false
    private var serverSocket: BluetoothServerSocket? = null
    private var thread: Thread? = null

    @SuppressLint("MissingPermission")
    fun start(context: Context, onIncoming: (address: String, name: String) -> Unit) {
        if (running) return
        val adapter = BluetoothAdapter.getDefaultAdapter() ?: return
        if (!adapter.isEnabled) return
        if (!NearbyPermissions.canConnect(context) || !NearbyPermissions.canAdvertise(context)) return
        running = true
        thread = Thread {
            try {
                serverSocket = adapter.listenUsingRfcommWithServiceRecord(NAME, NearbyProtocol.SPP_UUID)
                while (running) {
                    val accepted = try {
                        serverSocket?.accept()
                    } catch (e: IOException) {
                        null
                    } ?: break
                    val hello = readHelloWithTimeout(accepted, HELLO_TIMEOUT_MS.toLong())
                    if (hello == null || hello.app != NearbyProtocol.APP_TAG) {
                        runCatching { accepted.close() }
                        continue
                    }
                    val address = runCatching { accepted.remoteDevice.address }.getOrNull()
                    if (address.isNullOrBlank()) {
                        runCatching { accepted.close() }
                        continue
                    }
                    val name = hello.name.ifBlank { "The other phone" }
                    NearbyChats.attachIncoming(context, address, accepted, name)
                    Handler(Looper.getMainLooper()).post { onIncoming(address, name) }
                }
            } catch (e: Exception) {
                Log.w("NearbyServer", "Nearby server stopped: ${e.message}")
            } finally {
                stop()
            }
        }.apply { isDaemon = true; start() }
    }

    fun stop() {
        running = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        thread = null
    }
}
