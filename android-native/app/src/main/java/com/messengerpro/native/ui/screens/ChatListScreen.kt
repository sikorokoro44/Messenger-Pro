package com.messengerpro.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.ConversationSummary
import com.messengerpro.app.data.ConversationsResponse
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.UserProfile
import com.messengerpro.app.data.WebSocketClient
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatListScreen(
    session: SessionStore,
    user: UserProfile,
    onOpenConversation: (String, String) -> Unit,
    onOpenSettings: () -> Unit,
    onOpenCalls: () -> Unit,
    onOpenSearch: () -> Unit,
    onOpenContacts: () -> Unit,
    onOpenStatus: () -> Unit,
    onOpenProfile: () -> Unit,
    onOpenCreateGroup: () -> Unit,
    onOpenVoiceRooms: () -> Unit,
    onOpenCommunities: () -> Unit,
    onOpenTasks: () -> Unit,
    onOpenNearby: () -> Unit,
    onOpenMoney: () -> Unit,
    onOpenAirtime: () -> Unit,
) {
    var convs by remember { mutableStateOf<List<ConversationSummary>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var selectedTab by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()
    val context = androidx.compose.ui.platform.LocalContext.current
    val permissionLauncher = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU && session.notificationsEnabled) {
            permissionLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
        }
        if (session.notificationsEnabled) {
            context.startForegroundService(android.content.Intent(context, com.messengerpro.app.data.MessageNotificationService::class.java))
        }
    }

    fun load() {
        scope.launch {
            try {
                val resp = Api.get(session, "/api/conversations")
                convs = Api.json.decodeFromString<ConversationsResponse>(resp).conversations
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
        val ws = WebSocketClient(session.baseUrl, token) { _, _ -> load() }
        ws.connect()
        onDispose { ws.close() }
    }

    Scaffold(
        topBar = {
            TopAppBar(title = { Text("Chats") }, actions = {
                TextButton(onClick = onOpenNearby) { Text("Nearby") }
                TextButton(onClick = onOpenMoney) { Text("Money") }
                TextButton(onClick = onOpenAirtime) { Text("Airtime") }
                TextButton(onClick = onOpenSearch) { Text("Search") }
                TextButton(onClick = onOpenContacts) { Text("Contacts") }
                TextButton(onClick = onOpenStatus) { Text("Status") }
                TextButton(onClick = onOpenVoiceRooms) { Text("Voice rooms") }
                TextButton(onClick = onOpenCommunities) { Text("Communities") }
                TextButton(onClick = onOpenTasks) { Text("Tasks") }
                TextButton(onClick = onOpenCreateGroup) { Text("New group") }
                TextButton(onClick = onOpenProfile) { Text("Profile") }
                TextButton(onClick = { load() }) { Text("Refresh") }
            })
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(selected = selectedTab == 0, onClick = { selectedTab = 0 }, icon = { Icon(Icons.Filled.Chat, contentDescription = "Chats") }, label = { Text("Chats") })
                NavigationBarItem(selected = false, onClick = onOpenCalls, icon = { Icon(Icons.Filled.Call, contentDescription = "Calls") }, label = { Text("Calls") })
                NavigationBarItem(selected = selectedTab == 2, onClick = { onOpenSettings() }, icon = { Icon(Icons.Filled.Settings, contentDescription = "Settings") }, label = { Text("Settings") })
            }
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            Text("Hi ${user.display_name}", modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.titleSmall)
            if (loading && convs.isEmpty()) {
                Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                    CircularProgressIndicator()
                }
            } else {
                LazyColumn(Modifier.fillMaxSize()) {
                    items(convs, key = { it.id }) { c ->
                        Row(
                            Modifier.fillMaxWidth().clickable { onOpenConversation(c.id, c.title) }.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                Modifier.size(48.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(initials(c.title), color = MaterialTheme.colorScheme.onPrimaryContainer, fontWeight = FontWeight.Bold)
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                    Text(c.title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    c.last_message_at?.let { Text(formatTime(it), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                                }
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                    Text(c.last_message_body ?: "", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    if (c.unread_count > 0) {
                                        Spacer(Modifier.width(8.dp))
                                        Box(Modifier.clip(CircleShape).background(MaterialTheme.colorScheme.primary).padding(horizontal = 8.dp, vertical = 2.dp)) {
                                            Text("${c.unread_count}", color = Color.White, style = MaterialTheme.typography.labelSmall)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(12.dp)) }
        }
    }
}

private fun initials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    if (parts.isEmpty()) return "?"
    if (parts.size == 1) return parts[0].take(2).uppercase()
    return (parts[0].take(1) + parts.last().take(1)).uppercase()
}

private fun formatTime(iso: String): String {
    return try {
        val d = java.time.Instant.parse(iso).atZone(java.time.ZoneId.systemDefault()).toLocalTime()
        String.format("%02d:%02d", d.hour, d.minute)
    } catch (e: Exception) {
        ""
    }
}
