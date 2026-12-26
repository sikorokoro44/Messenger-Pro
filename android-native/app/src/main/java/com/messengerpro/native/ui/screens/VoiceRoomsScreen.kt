package com.messengerpro.app.ui.screens

import android.Manifest
import android.content.Context
import android.media.AudioManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.messengerpro.app.call.RoomMeshAudio
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.CallRoomSummary
import com.messengerpro.app.data.CallRoomsResponse
import com.messengerpro.app.data.VoiceRoom
import com.messengerpro.app.data.VoiceRoomParticipant
import com.messengerpro.app.data.VoiceRoomResponse
import com.messengerpro.app.voiceroom.VoiceRoomSupport
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

@Composable
fun VoiceRoomsScreen(session: SessionStore, onBack: () -> Unit) {
    val context = LocalContext.current
    val audioManager = remember { context.getSystemService(Context.AUDIO_SERVICE) as AudioManager }
    var title by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var room by remember { mutableStateOf<VoiceRoom?>(null) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var handRaised by remember { mutableStateOf(false) }
    var activeRooms by remember { mutableStateOf<List<CallRoomSummary>>(emptyList()) }
    val scope = rememberCoroutineScope()

    // Audio state
    var mesh by remember { mutableStateOf(RoomMeshAudio(context)) }
    var factoryReady by remember { mutableStateOf(false) }
    var activeRoomId by remember { mutableStateOf<String?>(null) }
    var wsParticipants by remember { mutableStateOf<List<VoiceRoomParticipant>>(emptyList()) }
    var prevIds by remember { mutableStateOf<Set<String>>(emptySet()) }
    var audioState by remember { mutableStateOf("connecting") }
    var micOn by remember { mutableStateOf(true) }
    var speakerOn by remember { mutableStateOf(true) }
    var audioError by remember { mutableStateOf<String?>(null) }
    var wsClient by remember { mutableStateOf<com.messengerpro.app.data.WebSocketClient?>(null) }

    fun attachMesh(m: RoomMeshAudio) {
        m.onIceCandidate = { target, cand ->
            val rid = activeRoomId
            val p = buildJsonObject {
                if (rid != null) put("roomId", rid)
                put("targetUserId", target)
                put("signalType", "ice")
                put("candidate", cand.sdp)
                put("sdpMid", cand.sdpMid ?: "")
                put("sdpMLineIndex", cand.sdpMLineIndex)
            }
            wsClient?.send("call:signal", p.toString())
        }
        m.onConnectionState = { _, state ->
            if (state.contains("FAILED")) {
                audioState = "audio_failed"
            }
        }
    }

    fun parseIceServers(text: String): List<org.webrtc.PeerConnection.IceServer> {
        val list = mutableListOf<org.webrtc.PeerConnection.IceServer>()
        try {
            val arr = Api.json.parseToJsonElement(text).jsonObject["iceServers"] as? JsonArray
            val jsonArray = arr ?: JsonArray(emptyList())
            for (el in jsonArray) {
                val o = el.jsonObject
                val urls = o["urls"]
                val urlList = when (urls) {
                    is JsonArray -> urls.map { it.jsonPrimitive.content }
                    else -> listOf(urls?.jsonPrimitive?.content ?: "")
                }
                val username = o["username"]?.jsonPrimitive?.content
                val credential = o["credential"]?.jsonPrimitive?.content
                val b = org.webrtc.PeerConnection.IceServer.builder(urlList)
                if (username != null) b.setUsername(username)
                if (credential != null) b.setPassword(credential)
                list.add(b.createIceServer())
            }
        } catch (_: Exception) { }
        if (list.isEmpty()) {
            list.add(org.webrtc.PeerConnection.IceServer.builder(listOf("stun:stun.l.google.com:19302")).createIceServer())
        }
        return list
    }

    val audioPermLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted) {
            audioError = "Microphone permission is needed for room audio. Without it you can view the room but not speak."
        }
    }

    fun hasPermission(perm: String): Boolean =
        context.checkSelfPermission(perm) == android.content.pm.PackageManager.PERMISSION_GRANTED

    DisposableEffect(Unit) {
        attachMesh(mesh)
        val token = session.accessToken ?: ""
        val ws = com.messengerpro.app.data.WebSocketClient(session.baseUrl, token) { event, payload ->
            if (event == "call:room-state") {
                try {
                    val obj = Api.json.parseToJsonElement(payload).jsonObject
                    val rid = obj["roomId"]?.jsonPrimitive?.content ?: ""
                    if (rid.isBlank() || rid != activeRoomId) return@WebSocketClient
                    val arr = obj["participants"] as? JsonArray ?: JsonArray(emptyList())
                    val peers = arr.map { e ->
                        val o = e.jsonObject
                        VoiceRoomParticipant(
                            id = o["userId"]?.jsonPrimitive?.content ?: "",
                            name = o["displayName"]?.jsonPrimitive?.content ?: "",
                            handRaised = o["handRaised"]?.jsonPrimitive?.content?.toBoolean() ?: false,
                        )
                    }
                    val currIds = peers.map { it.id }.toSet()
                    val removed = VoiceRoomSupport.removed(prevIds, currIds)
                    for (u in removed) mesh.removePeer(u)
                    val selfId = session.currentUserId ?: ""
                    val newcomers = VoiceRoomSupport.offersToSend(selfId, prevIds, currIds)
                    for (u in newcomers) {
                        mesh.ensurePeer(u, true) { sdp ->
                            val p = buildJsonObject {
                                put("roomId", rid)
                                put("targetUserId", u)
                                put("signalType", "offer")
                                put("sdp", sdp.description)
                            }
                            wsClient?.send("call:signal", p.toString())
                        }
                    }
                    prevIds = currIds
                    wsParticipants = peers
                    audioState = if (peers.size >= 2) "connected" else "connecting"
                    if (VoiceRoomSupport.isOverCap(peers.size)) {
                        audioError = VoiceRoomSupport.capMessage()
                    }
                } catch (_: Exception) { }
            } else if (event == "call:signal") {
                try {
                    val obj = Api.json.parseToJsonElement(payload).jsonObject
                    val rid = obj["roomId"]?.jsonPrimitive?.content
                    if (rid != null && rid != activeRoomId) return@WebSocketClient
                    val signalType = obj["signalType"]?.jsonPrimitive?.content ?: ""
                    val fromUserId = obj["fromUserId"]?.jsonPrimitive?.content ?: ""
                    when (signalType) {
                        "offer" -> {
                            val sdp = obj["sdp"]?.jsonPrimitive?.content
                            if (sdp != null) {
                                mesh.handleOffer(fromUserId, sdp) { ans ->
                                    val p = buildJsonObject {
                                        if (activeRoomId != null) put("roomId", activeRoomId!!)
                                        put("targetUserId", fromUserId)
                                        put("signalType", "answer")
                                        put("sdp", ans.description)
                                    }
                                    wsClient?.send("call:signal", p.toString())
                                }
                            }
                        }
                        "answer" -> {
                            val sdp = obj["sdp"]?.jsonPrimitive?.content
                            if (sdp != null) mesh.handleAnswer(fromUserId, sdp)
                        }
                        "ice" -> {
                            val cand = obj["candidate"]?.jsonPrimitive?.content
                            val sdpMid = obj["sdpMid"]?.jsonPrimitive?.content
                            val idx = obj["sdpMLineIndex"]?.jsonPrimitive?.content?.toIntOrNull() ?: 0
                            if (cand != null) mesh.handleIce(fromUserId, sdpMid, idx, cand)
                        }
                    }
                } catch (_: Exception) { }
            }
        }
        ws.connect()
        wsClient = ws
        onDispose {
            ws.close()
            wsClient = null
            mesh.closeAll()
        }
    }

    fun loadActiveRooms() {
        scope.launch {
            try {
                val resp = Api.get(session, "/api/calls/rooms")
                activeRooms = Api.json.decodeFromString<CallRoomsResponse>(resp).rooms
            } catch (_: Exception) { }
        }
    }

    LaunchedEffect(Unit) { loadActiveRooms() }

    fun load(codeValue: String) {
        scope.launch {
            loading = true
            try {
                val resp = Api.get(session, "/api/voice-rooms/${codeValue.trim().uppercase()}")
                room = Api.json.decodeFromString<VoiceRoomResponse>(resp).room
                error = null
            } catch (e: Exception) { error = e.message }
            finally { loading = false }
        }
    }

    fun startAudio(roomId: String) {
        if (!hasPermission(Manifest.permission.RECORD_AUDIO)) {
            audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
            audioError = "Microphone permission is needed for room audio. Without it you can view the room but not speak."
            return
        }
        scope.launch {
            audioState = "connecting"
            audioError = null
            if (!factoryReady) {
                try { mesh.initFactory() } catch (_: Exception) { }
                factoryReady = true
            }
            try {
                val iceText = try { Api.get(session, "/api/calls/ice-config") } catch (_: Exception) { "{}" }
                mesh.setIceServers(parseIceServers(iceText))
            } catch (_: Exception) { }
            mesh.startLocalAudio()
            audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
            audioManager.isSpeakerphoneOn = true
            speakerOn = true
            micOn = true
            mesh.setMicEnabled(true)
            activeRoomId = roomId
            wsClient?.send("call:room-join", buildJsonObject { put("roomId", roomId) }.toString())
        }
    }

    fun leaveAudio(roomId: String) {
        wsClient?.send("call:room-leave", buildJsonObject { put("roomId", roomId) }.toString())
        mesh.closeAll()
        factoryReady = false
        val newMesh = RoomMeshAudio(context)
        attachMesh(newMesh)
        mesh = newMesh
        activeRoomId = null
        wsParticipants = emptyList()
        prevIds = emptySet()
        audioState = "left"
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Voice rooms", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text(VoiceRoomSupport.capMessage(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(12.dp))
        Text("Active call rooms", style = MaterialTheme.typography.titleSmall)
        activeRooms.forEach { r -> Text("${r.id} - ${r.callType} - ${r.participantCount} participants", style = MaterialTheme.typography.bodySmall) }
        Spacer(Modifier.height(8.dp))

        OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("New room title") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            if (title.isBlank()) { error = "Title required"; return@Button }
            scope.launch {
                loading = true
                try {
                    val body = "{\"title\":\"${title.trim()}\"}"
                    val resp = Api.post(session, "/api/voice-rooms", body)
                    val parsed = Api.json.decodeFromString<VoiceRoomResponse>(resp)
                    room = parsed.room
                    code = parsed.room.code
                    title = ""
                    error = null
                } catch (e: Exception) { error = e.message }
                finally { loading = false }
            }
        }, modifier = Modifier.fillMaxWidth()) { Text("Create room") }

        Spacer(Modifier.height(12.dp))
        OutlinedTextField(value = code, onValueChange = { code = it }, label = { Text("Room code") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { if (code.isNotBlank()) load(code) }) { Text("View") }
            Button(onClick = {
                if (code.isBlank()) { error = "Code required"; return@Button }
                if (!hasPermission(Manifest.permission.RECORD_AUDIO)) {
                    audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    audioError = "Microphone permission is needed for room audio. Without it you can view the room but not speak."
                }
                scope.launch {
                    loading = true
                    try {
                        val resp = Api.post(session, "/api/voice-rooms/${code.trim().uppercase()}/join", "{}")
                        val parsed = Api.json.decodeFromString<VoiceRoomResponse>(resp)
                        room = parsed.room
                        error = null
                        startAudio(parsed.room.code)
                    } catch (e: Exception) { error = e.message }
                    finally { loading = false }
                }
            }) { Text("Join") }
            Button(onClick = {
                if (code.isBlank()) { error = "Code required"; return@Button }
                scope.launch {
                    try {
                        Api.post(session, "/api/voice-rooms/${code.trim().uppercase()}/leave", "{}")
                        if (activeRoomId != null) leaveAudio(activeRoomId!!)
                        room = null
                        error = null
                    } catch (e: Exception) { error = e.message }
                }
            }) { Text("Leave") }
        }

        // Audio panel
        activeRoomId?.let { rid ->
            Spacer(Modifier.height(12.dp))
            Text("Audio: ${VoiceRoomSupport.statusLabel(audioState, wsParticipants.size)}", style = MaterialTheme.typography.titleSmall)
            if (audioError != null) {
                Text(audioError!!, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
            Spacer(Modifier.height(8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    micOn = !micOn
                    mesh.setMicEnabled(micOn)
                    if (!micOn) audioState = "mic_off" else audioState = "connected"
                }) { Text(if (micOn) "Mute" else "Unmute") }
                Button(onClick = {
                    speakerOn = !speakerOn
                    audioManager.isSpeakerphoneOn = speakerOn
                }) { Text(if (speakerOn) "Speaker on" else "Speaker off") }
                Button(onClick = { leaveAudio(rid) }) { Text("Leave audio") }
            }
            Spacer(Modifier.height(8.dp))
            Text("Participants", style = MaterialTheme.typography.titleSmall)
            wsParticipants.forEach { p ->
                Text("${p.name}${if (p.muted) " (muted)" else ""}${if (p.handRaised) " (hand up)" else ""}", style = MaterialTheme.typography.bodyMedium)
            }
        }

        room?.let { r ->
            Spacer(Modifier.height(12.dp))
            Text(r.title, style = MaterialTheme.typography.titleSmall)
            Text("Code: ${r.code}  Host: ${r.hostId ?: ""}", style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(8.dp))
            Text("Participants", style = MaterialTheme.typography.titleSmall)
            r.participants.forEach { p ->
                Text("${p.name}${if (p.muted) " (muted)" else ""}${if (p.handRaised) " (hand up)" else ""}", style = MaterialTheme.typography.bodyMedium)
            }
            Spacer(Modifier.height(8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    scope.launch {
                        try {
                            val selfId = session.currentUserId ?: ""
                            val nextMuted = r.participants.firstOrNull { it.id == selfId }?.muted != true
                            val resp = Api.patch(session, "/api/voice-rooms/${r.code}/participants/$selfId", "{\"muted\":$nextMuted}")
                            room = Api.json.decodeFromString<VoiceRoomResponse>(resp).room
                        } catch (e: Exception) { error = e.message }
                    }
                }) { Text("Toggle mute") }
                Button(onClick = {
                    scope.launch {
                        try {
                            val resp = Api.post(session, "/api/voice-rooms/${r.code}/hand-raise", "{}")
                            val parsed = Api.json.decodeFromString<VoiceRoomResponse>(resp)
                            room = parsed.room
                            handRaised = parsed.handRaised
                        } catch (e: Exception) { error = e.message }
                    }
                }) { Text(if (handRaised) "Lower hand" else "Raise hand") }
            }
        }

        if (loading) Spacer(Modifier.height(8.dp))
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}
