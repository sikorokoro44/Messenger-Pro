package com.messengerpro.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.MessageRecord
import com.messengerpro.app.data.MessagesResponse
import com.messengerpro.app.data.SendMessageBody
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.WebSocketClient
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ConversationScreen(session: SessionStore, conversationId: String, title: String, onBack: () -> Unit) {
    var messages by remember { mutableStateOf<List<MessageRecord>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var input by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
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

    Scaffold(topBar = {
        TopAppBar(title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) }, navigationIcon = { TextButton(onClick = onBack) { Text("Back") } })
    }) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            if (loading && messages.isEmpty()) {
                Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                    CircularProgressIndicator()
                }
            } else {
                LazyColumn(state = listState, modifier = Modifier.weight(1f).fillMaxWidth().padding(horizontal = 8.dp)) {
                    items(messages, key = { it.id }) { m ->
                        val isMine = m.sender_id == session.currentUserId
                        BubbleRow(m, isMine)
                    }
                }
            }
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(8.dp)) }
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    modifier = Modifier.weight(1f),
                    placeholder = { Text("Message") },
                    shape = RoundedCornerShape(24.dp),
                )
                Spacer(Modifier.width(8.dp))
                Button(onClick = {
                    if (input.isBlank()) return@Button
                    sending = true
                    scope.launch {
                        try {
                            val body = Api.json.encodeToString(SendMessageBody(body = input.trim()))
                            Api.post(session, "/api/conversations/$conversationId/messages", body)
                            input = ""
                            load()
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
private fun BubbleRow(m: MessageRecord, isMine: Boolean) {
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
                Text(m.body, color = fg, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
