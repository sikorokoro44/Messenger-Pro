package com.messengerpro.app.data

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.util.concurrent.atomic.AtomicBoolean

class WebSocketClient(
    private val baseUrl: String,
    private val token: String,
    private val onEvent: (event: String, payload: String) -> Unit,
) {
    private val client = OkHttpClient.Builder()
        .pingInterval(20, java.util.concurrent.TimeUnit.SECONDS)
        .readTimeout(0, java.util.concurrent.TimeUnit.MILLISECONDS)
        .connectTimeout(20, java.util.concurrent.TimeUnit.SECONDS)
        .build()
    private var socket: WebSocket? = null
    private val running = AtomicBoolean(true)
    private val backoff = longArrayOf(3000L, 6000L, 12000L, 30000L)
    private var attempt = 0

    fun connect() {
        val wsUrl = baseUrl.replace("https://", "wss://").replace("http://", "ws://") + "/ws"
        val req = Request.Builder().url(wsUrl).build()
        socket = client.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: okhttp3.Response) {
                attempt = 0
                webSocket.send("""{"event":"auth:hello","payload":{"token":"$token"}}""")
            }
            override fun onMessage(webSocket: WebSocket, text: String) {
                try {
                    val obj = Json.parseToJsonElement(text).jsonObject
                    val event = (obj["event"] ?: obj["type"])?.jsonPrimitive?.content ?: ""
                    val payload = obj["payload"]?.toString() ?: text
                    onEvent(event, payload)
                } catch (_: Exception) {
                    onEvent("", text)
                }
            }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: okhttp3.Response?) {
                if (running.get()) scheduleReconnect()
            }
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (running.get()) scheduleReconnect()
            }
        })
    }

    private fun scheduleReconnect() {
        val delay = backoff.getOrElse(attempt) { backoff.last() }
        attempt = (attempt + 1).coerceAtMost(backoff.size - 1)
        Thread {
            try { Thread.sleep(delay) } catch (_: InterruptedException) { }
            if (running.get()) connect()
        }.start()
    }

    fun close() {
        running.set(false)
        socket?.close(1000, "bye")
        socket = null
    }
}