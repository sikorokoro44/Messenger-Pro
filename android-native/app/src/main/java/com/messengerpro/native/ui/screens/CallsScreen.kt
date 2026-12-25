package com.messengerpro.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.WebSocketClient
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

data class NativeCallState(
    val callId: String,
    val peerId: String,
    val peerName: String,
    val callType: String,
    val status: String,
    val isInitiator: Boolean,
    val startedAt: Long,
)

@Composable
fun CallsScreen(session: SessionStore, onBack: () -> Unit) {
    var peerId by remember { mutableStateOf("") }
    var callType by remember { mutableStateOf("voice") }
    var conversationId by remember { mutableStateOf("") }
    var activeCall by remember { mutableStateOf<NativeCallState?>(null) }
    var incomingCallId by remember { mutableStateOf<String?>(null) }
    var incomingCallerId by remember { mutableStateOf("") }
    var incomingCallerName by remember { mutableStateOf("") }
    var incomingCallType by remember { mutableStateOf("voice") }
    var elapsed by remember { mutableLongStateOf(0L) }
    var muted by remember { mutableStateOf(false) }
    var speaker by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    DisposableEffect(Unit) {
        val token = session.accessToken ?: ""
        val ws = WebSocketClient(session.baseUrl, token) { event, payload ->
            if (event == "call:incoming") {
                try {
                    val obj = Api.json.parseToJsonElement(payload).jsonObject
                    incomingCallId = obj["callId"]?.jsonPrimitive?.content
                    incomingCallerId = obj["callerId"]?.jsonPrimitive?.content ?: ""
                    incomingCallerName = obj["callerName"]?.jsonPrimitive?.content ?: "Caller"
                    incomingCallType = obj["callType"]?.jsonPrimitive?.content ?: "voice"
                } catch (_: Exception) { }
            } else if (event == "call:status") {
                try {
                    val obj = Api.json.parseToJsonElement(payload).jsonObject
                    val status = obj["status"]?.jsonPrimitive?.content ?: ""
                    val cid = obj["callId"]?.jsonPrimitive?.content ?: ""
                    if (status == "ended" || status == "rejected") {
                        if (activeCall?.callId == cid) activeCall = null
                        if (incomingCallId == cid) {
                            incomingCallId = null
                            incomingCallerId = ""
                            incomingCallerName = ""
                        }
                    } else if (status == "connected" && activeCall?.callId == cid) {
                        activeCall = activeCall?.copy(status = "connected")
                    }
                } catch (_: Exception) { }
            }
        }
        ws.connect()
        onDispose { ws.close() }
    }

    LaunchedEffect(activeCall?.callId, activeCall?.status) {
        val call = activeCall ?: return@LaunchedEffect
        if (call.status != "connected") return@LaunchedEffect
        elapsed = 0L
        while (activeCall?.callId == call.callId && activeCall?.status == "connected") {
            delay(1000)
            elapsed += 1
        }
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Calls", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text("Audio and video use server signalling. Media transport is not wired in this build yet.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(12.dp))

        incomingCallId?.let { cid ->
            Text("Incoming ${incomingCallType} call from $incomingCallerName", style = MaterialTheme.typography.titleSmall)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    scope.launch {
                        try {
                            Api.patch(session, "/api/calls/$cid", "{\"status\":\"connected\"}")
                            activeCall = NativeCallState(cid, incomingCallerId, incomingCallerName, incomingCallType, "connected", false, System.currentTimeMillis())
                            incomingCallId = null
                            incomingCallerId = ""
                            incomingCallerName = ""
                        } catch (e: Exception) { error = e.message }
                    }
                }) { Text("Accept") }
                Button(onClick = {
                    scope.launch {
                        try {
                            Api.patch(session, "/api/calls/$cid", "{\"status\":\"rejected\"}")
                            incomingCallId = null
                            incomingCallerId = ""
                            incomingCallerName = ""
                        } catch (e: Exception) { error = e.message }
                    }
                }) { Text("Decline") }
            }
            Spacer(Modifier.height(12.dp))
        }

        activeCall?.let { call ->
            Text("${call.peerName} - ${call.callType}", style = MaterialTheme.typography.titleSmall)
            Text("Status: ${call.status}", style = MaterialTheme.typography.bodySmall)
            if (call.status == "connected") Text("Duration: ${elapsed}s", style = MaterialTheme.typography.bodySmall)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { muted = !muted }) { Text(if (muted) "Unmute" else "Mute") }
                Button(onClick = { speaker = !speaker }) { Text(if (speaker) "Speaker on" else "Speaker off") }
                Button(onClick = {
                    scope.launch {
                        try {
                            Api.patch(session, "/api/calls/${call.callId}", "{\"status\":\"ended\",\"duration_sec\":$elapsed}")
                            activeCall = null
                            elapsed = 0
                        } catch (e: Exception) { error = e.message }
                    }
                }) { Text("End call") }
            }
            Spacer(Modifier.height(12.dp))
        }

        Text("Start a call", style = MaterialTheme.typography.titleSmall)
        OutlinedTextField(value = peerId, onValueChange = { peerId = it }, label = { Text("Peer user id") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = conversationId, onValueChange = { conversationId = it }, label = { Text("Conversation id (optional)") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { callType = "voice" }) { Text(if (callType == "voice") "Voice selected" else "Voice") }
            Button(onClick = { callType = "video" }) { Text(if (callType == "video") "Video selected" else "Video") }
        }
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            if (peerId.isBlank()) { error = "Peer user id required"; return@Button }
            scope.launch {
                try {
                    val body = "{\"peerId\":\"$peerId\",\"conversationId\":${if (conversationId.isBlank()) "null" else "\"$conversationId\""},\"callType\":\"$callType\"}"
                    val resp = Api.post(session, "/api/calls", body)
                    val callId = Api.json.parseToJsonElement(resp).jsonObject["callId"]?.jsonPrimitive?.content ?: ""
                    activeCall = NativeCallState(callId, peerId, peerId, callType, "ringing", true, System.currentTimeMillis())
                    error = null
                } catch (e: Exception) { error = e.message }
            }
        }, modifier = Modifier.fillMaxWidth()) { Text("Call") }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}
