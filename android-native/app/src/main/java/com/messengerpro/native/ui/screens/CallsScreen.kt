package com.messengerpro.app.ui.screens

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.view.ViewGroup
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
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.messengerpro.app.call.CallMediaEngine
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.WebSocketClient
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.SessionDescription
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoTrack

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
    val context = LocalContext.current
    val audioManager = remember { context.getSystemService(Context.AUDIO_SERVICE) as AudioManager }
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
    var speaker by remember { mutableStateOf(false) }
    var cameraOn by remember { mutableStateOf(true) }
    var frontCamera by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var wsClient by remember { mutableStateOf<WebSocketClient?>(null) }
    var remoteVideoTrack by remember { mutableStateOf<VideoTrack?>(null) }
    val scope = rememberCoroutineScope()
    val eglBase = remember { EglBase.create() }
    var localRenderer by remember { mutableStateOf<SurfaceViewRenderer?>(null) }
    var remoteRenderer by remember { mutableStateOf<SurfaceViewRenderer?>(null) }
    val engine = remember {
        CallMediaEngine(
            context = context,
            eglBase = eglBase,
            onIceCandidate = { cand ->
                val call = activeCall
                if (call != null) {
                    val payload = buildJsonObject {
                        put("callId", call.callId)
                        put("targetUserId", call.peerId)
                        put("signalType", "ice")
                        put("candidate", cand.sdp)
                        put("sdpMid", cand.sdpMid)
                        put("sdpMLineIndex", cand.sdpMLineIndex)
                    }
                    wsClient?.send("call:signal", payload.toString())
                }
            },
            onRemoteVideoTrack = { track -> remoteVideoTrack = track },
            onConnectionState = { }
        )
    }

    fun hasPermission(perm: String): Boolean =
        context.checkSelfPermission(perm) == android.content.pm.PackageManager.PERMISSION_GRANTED

    val audioPermLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted) error = "Microphone permission is needed before a call."
    }
    val cameraPermLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted) error = "Camera permission is needed before a video call."
    }

    fun sendSignal(type: String, sdp: SessionDescription?, targetUserId: String, callId: String) {
        val payload = buildJsonObject {
            put("callId", callId)
            put("targetUserId", targetUserId)
            put("signalType", type)
            if (sdp != null) put("sdp", sdp.description)
        }
        wsClient?.send("call:signal", payload.toString())
    }

    DisposableEffect(Unit) {
        engine.initFactory()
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
            } else if (event == "call:signal") {
                try {
                    val obj = Api.json.parseToJsonElement(payload).jsonObject
                    val signalType = obj["signalType"]?.jsonPrimitive?.content ?: ""
                    val fromUserId = obj["fromUserId"]?.jsonPrimitive?.content ?: ""
                    when (signalType) {
                        "offer" -> {
                            val sdp = obj["sdp"]?.jsonPrimitive?.content
                            if (sdp != null) {
                                engine.setRemoteDescription(sdp, "offer")
                                val cid = activeCall?.callId ?: ""
                                val target = if (fromUserId.isNotBlank()) fromUserId else (activeCall?.peerId ?: "")
                                engine.createAnswer { ans -> sendSignal("answer", ans, target, cid) }
                            }
                        }
                        "answer" -> {
                            val sdp = obj["sdp"]?.jsonPrimitive?.content
                            if (sdp != null) engine.setRemoteDescription(sdp, "answer")
                        }
                        "ice" -> {
                            val cand = obj["candidate"]?.jsonPrimitive?.content
                            val sdpMid = obj["sdpMid"]?.jsonPrimitive?.content
                            val idx = obj["sdpMLineIndex"]?.jsonPrimitive?.content?.toIntOrNull() ?: 0
                            if (cand != null) engine.addIceCandidate(sdpMid, idx, cand)
                        }
                    }
                } catch (_: Exception) { }
            }
        }
        ws.connect()
        wsClient = ws

        val headsetReceiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                if (intent?.action == AudioManager.ACTION_HEADSET_PLUG) {
                    val state = intent.getIntExtra("state", 0)
                    if (state == 0) {
                        audioManager.isSpeakerphoneOn = speaker
                    } else {
                        audioManager.isSpeakerphoneOn = false
                    }
                }
            }
        }
        context.registerReceiver(headsetReceiver, IntentFilter(AudioManager.ACTION_HEADSET_PLUG))

        onDispose {
            ws.close()
            wsClient = null
            try { context.unregisterReceiver(headsetReceiver) } catch (_: Exception) { }
            engine.close()
            try { eglBase.release() } catch (_: Exception) { }
        }
    }

    LaunchedEffect(activeCall?.callId, activeCall?.status, activeCall?.callType, activeCall?.isInitiator, localRenderer) {
        val call = activeCall ?: return@LaunchedEffect
        if (call.status != "connected" && !call.isInitiator) return@LaunchedEffect
        if (call.isInitiator && call.status == "ringing") {
            // initiator starts media immediately
        } else if (!call.isInitiator && call.status != "connected") {
            return@LaunchedEffect
        }
        audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
        val focusReq = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            android.media.AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).build()
        } else null
        if (focusReq != null) audioManager.requestAudioFocus(focusReq)

        val iceText = try { Api.get(session, "/api/calls/ice-config") } catch (_: Exception) { "{}" }
        val iceServers = try {
            val arr = Api.json.parseToJsonElement(iceText).jsonObject["iceServers"]
            // build PeerConnection.IceServer list from JSON array
            val list = mutableListOf<org.webrtc.PeerConnection.IceServer>()
            val jsonArray = arr?.let { (it as? kotlinx.serialization.json.JsonArray) } ?: kotlinx.serialization.json.JsonArray(emptyList())
            for (el in jsonArray) {
                val o = el.jsonObject
                val urls = o["urls"]
                val urlList = when (urls) {
                    is kotlinx.serialization.json.JsonArray -> urls.map { it.jsonPrimitive.content }
                    else -> listOf(urls?.jsonPrimitive?.content ?: "")
                }
                val username = o["username"]?.jsonPrimitive?.content
                val credential = o["credential"]?.jsonPrimitive?.content
                val b = org.webrtc.PeerConnection.IceServer.builder(urlList)
                if (username != null) b.setUsername(username)
                if (credential != null) b.setPassword(credential)
                list.add(b.createIceServer())
            }
            list
        } catch (_: Exception) { emptyList() }

        engine.createPeerConnection(iceServers)
        engine.startLocalMedia(call.callType, cameraOn, localRenderer)
        audioManager.isSpeakerphoneOn = speaker

        if (call.isInitiator) {
            engine.createOffer(call.callType) { sdp ->
                sendSignal("offer", sdp, call.peerId, call.callId)
            }
        }
    }

    LaunchedEffect(Unit) {
        val cid = com.messengerpro.app.MainActivity.pendingIncomingCallId
        if (!cid.isNullOrBlank()) {
            incomingCallId = cid
            incomingCallerId = com.messengerpro.app.MainActivity.pendingIncomingCallerId ?: ""
            incomingCallerName = com.messengerpro.app.MainActivity.pendingIncomingCallerName ?: "Caller"
            incomingCallType = com.messengerpro.app.MainActivity.pendingIncomingCallType ?: "voice"
            com.messengerpro.app.MainActivity.pendingIncomingCallId = null
        }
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

    LaunchedEffect(speaker) {
        audioManager.isSpeakerphoneOn = speaker && (context.getSystemService(Context.AUDIO_SERVICE) as AudioManager).isWiredHeadsetOn.not()
    }

    LaunchedEffect(muted) {
        engine.setAudioEnabled(!muted)
    }

    LaunchedEffect(cameraOn) {
        engine.setVideoEnabled(cameraOn)
    }

    LaunchedEffect(remoteVideoTrack) {
        val track = remoteVideoTrack
        val renderer = remoteRenderer
        if (track != null && renderer != null) track.addSink(renderer)
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Calls", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text("Voice and video now use WebRTC over server signalling.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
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
            if (call.callType == "video") {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AndroidView(factory = { ctx ->
                        SurfaceViewRenderer(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 240)
                            init(eglBase.eglBaseContext, null)
                            localRenderer = this
                        }
                    }, modifier = Modifier.weight(1f).height(160.dp))
                    AndroidView(factory = { ctx ->
                        SurfaceViewRenderer(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 240)
                            init(eglBase.eglBaseContext, null)
                            remoteRenderer = this
                        }
                    }, modifier = Modifier.weight(1f).height(160.dp))
                }
                Spacer(Modifier.height(8.dp))
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { muted = !muted }) { Text(if (muted) "Unmute" else "Mute") }
                Button(onClick = { speaker = !speaker }) { Text(if (speaker) "Speaker on" else "Speaker off") }
                if (call.callType == "video") {
                    Button(onClick = { cameraOn = !cameraOn }) { Text(if (cameraOn) "Camera off" else "Camera on") }
                    Button(onClick = { frontCamera = !frontCamera; engine.switchCamera() }) { Text("Switch cam") }
                }
                Button(onClick = {
                    scope.launch {
                        try {
                            Api.patch(session, "/api/calls/${call.callId}", "{\"status\":\"ended\",\"duration_sec\":$elapsed}")
                            activeCall = null
                            elapsed = 0
                            remoteVideoTrack = null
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
            if (!hasPermission(Manifest.permission.RECORD_AUDIO)) {
                audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
                return@Button
            }
            if (callType == "video" && !hasPermission(Manifest.permission.CAMERA)) {
                cameraPermLauncher.launch(Manifest.permission.CAMERA)
                return@Button
            }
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
