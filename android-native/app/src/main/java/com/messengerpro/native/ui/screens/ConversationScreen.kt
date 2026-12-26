package com.messengerpro.app.ui.screens

import android.content.Context
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.AttachmentRecord
import com.messengerpro.app.data.MessageRecord
import com.messengerpro.app.data.MessagesResponse
import com.messengerpro.app.data.SendMessageBody
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.Upload
import com.messengerpro.app.data.WebSocketClient
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ConversationScreen(
    session: SessionStore,
    conversationId: String,
    title: String,
    onBack: () -> Unit,
    nearbyAddress: String? = null,
    onOpenMomo: (() -> Unit)? = null,
    onOpenAirtime: (() -> Unit)? = null,
) {
    if (nearbyAddress != null) {
        NearbyChatScreen(address = nearbyAddress, title = title, onBack = onBack)
        return
    }
    val context = LocalContext.current
    var messages by remember { mutableStateOf<List<MessageRecord>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var input by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var pendingAttachment by remember { mutableStateOf<AttachmentRecord?>(null) }
    var pendingMime by remember { mutableStateOf("") }
    var mediaLoading by remember { mutableStateOf(false) }
    var recording by remember { mutableStateOf(false) }
    var recorder by remember { mutableStateOf<MediaRecorder?>(null) }
    var recordingFile by remember { mutableStateOf<java.io.File?>(null) }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()

    fun load() {
        scope.launch {
            try {
                val resp = Api.get(session, "/api/conversations/$conversationId/messages?limit=40")
                messages = Api.json.decodeFromString<MessagesResponse>(resp).messages
                error = null
            } catch (e: Exception) {
                error = e.message
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) {
        load()
        while (true) {
            delay(60000)
            load()
        }
    }

    DisposableEffect(Unit) {
        val token = session.accessToken ?: ""
        val ws = WebSocketClient(session.baseUrl, token) { event, _ ->
            if (event.contains("message") || event.contains("conversation") || event.contains("auth")) load()
        }
        ws.connect()
        onDispose { ws.close() }
    }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                mediaLoading = true
                try {
                    val bytes = Upload.compressImage(context, uri)
                    val name = Upload.guessName(context, uri, "photo.jpg")
                    val att = Upload.uploadBytes(session, name, "image/jpeg", bytes)
                    pendingAttachment = att
                    pendingMime = "image/jpeg"
                } catch (e: Exception) {
                    error = e.message
                } finally {
                    mediaLoading = false
                }
            }
        }
    }

    val filePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                mediaLoading = true
                try {
                    val bytes = Upload.readBytes(context, uri)
                    val name = Upload.guessName(context, uri, "file")
                    val mime = Upload.guessMime(context, uri)
                    val att = Upload.uploadBytes(session, name, mime, bytes)
                    pendingAttachment = att
                    pendingMime = mime
                } catch (e: Exception) {
                    error = e.message
                } finally {
                    mediaLoading = false
                }
            }
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            // caller handles start after permission? We'll start directly if granted
        }
    }

    fun startRecording() {
        try {
            val f = java.io.File(context.cacheDir, "voice_${System.currentTimeMillis()}.m4a")
            recordingFile = f
            val mr = MediaRecorder().apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setOutputFile(f.absolutePath)
                prepare()
                start()
            }
            recorder = mr
            recording = true
        } catch (e: Exception) {
            error = e.message
        }
    }

    fun stopRecording() {
        try {
            recorder?.stop()
        } catch (_: Exception) { }
        recorder?.release()
        recorder = null
        recording = false
        val f = recordingFile ?: return
        recordingFile = null
        scope.launch {
            mediaLoading = true
            try {
                val bytes = f.readBytes()
                val att = Upload.uploadBytes(session, f.name, "audio/mp4", bytes)
                pendingAttachment = att
                pendingMime = "audio/mp4"
            } catch (e: Exception) {
                error = e.message
            } finally {
                mediaLoading = false
                f.delete()
            }
        }
    }

    Scaffold(topBar = {
        TopAppBar(
            title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            navigationIcon = { TextButton(onClick = onBack) { Text("Back") } },
            actions = {
                onOpenMomo?.let { TextButton(onClick = it) { Text("MoMo") } }
                onOpenAirtime?.let { TextButton(onClick = it) { Text("Airtime") } }
            },
        )
    }) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            if (loading && messages.isEmpty()) {
                Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                    CircularProgressIndicator()
                }
            } else {
                LazyColumn(state = listState, modifier = Modifier.weight(1f).fillMaxWidth().padding(horizontal = 8.dp)) {
                    items(messages, key = { it.id }) { m ->
                        BubbleRow(m, m.sender_id == session.currentUserId, session.baseUrl)
                    }
                }
            }
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(8.dp)) }
            if (mediaLoading) Text("Uploading...", style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(horizontal = 8.dp))
            pendingAttachment?.let { att ->
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (pendingMime.startsWith("image")) {
                        AsyncImage(model = fullUrl(session.baseUrl, att.download_url), contentDescription = "Pending", modifier = Modifier.size(48.dp))
                    } else {
                        Text(att.filename, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    }
                    Spacer(Modifier.width(8.dp))
                    TextButton(onClick = { pendingAttachment = null; pendingMime = "" }) { Text("Remove") }
                }
            }
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = {
                    imagePicker.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                }) { Text("Photo") }
                TextButton(onClick = { filePicker.launch("*/*") }) { Text("File") }
                TextButton(onClick = {
                    if (recording) stopRecording() else {
                        if (androidx.core.content.ContextCompat.checkSelfPermission(context, android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                            startRecording()
                        } else {
                            permissionLauncher.launch(android.Manifest.permission.RECORD_AUDIO)
                        }
                    }
                }) { Text(if (recording) "Stop rec" else "Voice") }
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    modifier = Modifier.weight(1f),
                    placeholder = { Text("Message") },
                    shape = RoundedCornerShape(24.dp),
                )
                Spacer(Modifier.width(8.dp))
                Button(onClick = {
                    if (pendingAttachment == null && input.isBlank()) return@Button
                    sending = true
                    scope.launch {
                        try {
                            if (pendingAttachment != null) {
                                val msgType = when {
                                    pendingMime.startsWith("image") -> "image"
                                    pendingMime.startsWith("audio") -> "audio"
                                    else -> "file"
                                }
                                val body = Api.json.encodeToString(SendMessageBody(body = input.trim(), msg_type = msgType, attachment_id = pendingAttachment!!.id))
                                Api.post(session, "/api/conversations/$conversationId/messages", body)
                                input = ""
                                pendingAttachment = null
                                pendingMime = ""
                                load()
                            } else {
                                val body = Api.json.encodeToString(SendMessageBody(body = input.trim()))
                                Api.post(session, "/api/conversations/$conversationId/messages", body)
                                input = ""
                                load()
                            }
                        } catch (e: Exception) {
                            error = e.message
                        } finally {
                            sending = false
                        }
                    }
                }, enabled = !sending, shape = RoundedCornerShape(24.dp)) { Text("Send") }
            }
        }
    }
}

@Composable
private fun BubbleRow(m: MessageRecord, isMine: Boolean, baseUrl: String) {
    val bg = if (isMine) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant
    val fg = if (isMine) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
    val align = if (isMine) Arrangement.End else Arrangement.Start
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), horizontalArrangement = align) {
        Box(
            Modifier
                .clip(RoundedCornerShape(16.dp))
                .background(bg)
                .padding(horizontal = 12.dp, vertical = 8.dp)
                .fillMaxWidth(0.78f),
        ) {
            Column {
                if (!isMine) Text(m.sender_name, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold)
                m.attachment?.let { att ->
                    val url = fullUrl(baseUrl, att.download_url)
                    when {
                        att.mime_type.startsWith("image") -> {
                            if (url != null) AsyncImage(model = url, contentDescription = att.filename, modifier = Modifier.fillMaxWidth().height(180.dp))
                        }
                        att.mime_type.startsWith("audio") -> {
                            var playing by remember { mutableStateOf(false) }
                            var player by remember { mutableStateOf<MediaPlayer?>(null) }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Voice note", color = fg, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                                Button(onClick = {
                                    if (playing) {
                                        player?.stop()
                                        player?.release()
                                        player = null
                                        playing = false
                                    } else if (url != null) {
                                        val mp = MediaPlayer()
                                        player = mp
                                        mp.setDataSource(url)
                                        mp.setOnPreparedListener { it.start(); playing = true }
                                        mp.setOnCompletionListener { playing = false; it.release(); player = null }
                                        mp.prepareAsync()
                                    }
                                }) { Text(if (playing) "Stop" else "Play") }
                            }
                        }
                        else -> {
                            Text(att.filename, color = fg, style = MaterialTheme.typography.bodyMedium)
                            att.size_bytes.takeIf { it > 0 }?.let { Text("${it / 1024} KB", color = fg, style = MaterialTheme.typography.labelSmall) }
                        }
                    }
                    Spacer(Modifier.height(4.dp))
                }
                if (m.body.isNotBlank()) Text(m.body, color = fg, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

private fun fullUrl(base: String, path: String?): String? {
    if (path.isNullOrBlank()) return null
    return if (path.startsWith("http")) path else base.trimEnd('/') + path
}
