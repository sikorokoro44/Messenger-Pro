package com.messengerpro.native.data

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
    private val onEvent: (type: String, payload: String) -> Unit,
) {
    private val client = OkHttpClient()
    private var socket: WebSocket? = null
    private val running = AtomicBoolean(true)

    fun connect() {
        val wsUrl = baseUrl.replace("https://", "wss://").replace("http://", "ws://") + "/ws"
        val req = Request.Builder().url(wsUrl).build()
        socket = client.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: okhttp3.Response) {
                webSocket.send("""{"type":"auth:hello","token":"$token"}""")
            }
            override fun onMessage(webSocket: WebSocket, text: String) {
                try {
                    val obj = Json.parseToJsonElement(text).jsonObject
                    val type = obj["type"]?.jsonPrimitive?.content ?: obj["event"]?.jsonPrimitive?.content ?: ""
                    onEvent(type, text)
                } catch (_: Exception) { }
            }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: okhttp3.Response?) {
                if (running.get()) reconnect()
            }
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (running.get()) reconnect()
            }
        })
    }

    private fun reconnect() {
        try { Thread.sleep(3000) } catch (_: InterruptedException) { }
        if (running.get()) connect()
    }

    fun close() {
        running.set(false)
        socket?.close(1000, "bye")
    }
}
