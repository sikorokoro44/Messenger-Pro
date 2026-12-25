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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.CallRoomSummary
import com.messengerpro.app.data.CallRoomsResponse
import com.messengerpro.app.data.VoiceRoom
import com.messengerpro.app.data.VoiceRoomResponse
import kotlinx.coroutines.launch

@Composable
fun VoiceRoomsScreen(session: SessionStore, onBack: () -> Unit) {
    var title by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var room by remember { mutableStateOf<VoiceRoom?>(null) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var handRaised by remember { mutableStateOf(false) }
    var activeRooms by remember { mutableStateOf<List<CallRoomSummary>>(emptyList()) }
    val scope = rememberCoroutineScope()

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

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Voice rooms", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text("Audio transport is not wired in this build yet; participant state is live.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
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
                scope.launch {
                    loading = true
                    try {
                        val resp = Api.post(session, "/api/voice-rooms/${code.trim().uppercase()}/join", "{}")
                        val parsed = Api.json.decodeFromString<VoiceRoomResponse>(resp)
                        room = parsed.room
                        error = null
                    } catch (e: Exception) { error = e.message }
                    finally { loading = false }
                }
            }) { Text("Join") }
            Button(onClick = {
                if (code.isBlank()) { error = "Code required"; return@Button }
                scope.launch {
                    try {
                        Api.post(session, "/api/voice-rooms/${code.trim().uppercase()}/leave", "{}")
                        room = null
                        error = null
                    } catch (e: Exception) { error = e.message }
                }
            }) { Text("Leave") }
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
