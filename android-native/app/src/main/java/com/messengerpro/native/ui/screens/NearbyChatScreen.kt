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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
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
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.messengerpro.app.bluetooth.NearbyChatMessage
import com.messengerpro.app.bluetooth.NearbyChats
import com.messengerpro.app.bluetooth.NearbyLinkState
import com.messengerpro.app.bluetooth.NearbyStatus

/**
 * The nearby conversation. It looks like the normal conversation screen, with a "Nearby" mark
 * on every bubble and on the title, so the user can tell this chat did not come from the server.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NearbyChatScreen(address: String, title: String, onBack: () -> Unit) {
    val context = LocalContext.current
    val controller = remember(address) { NearbyChats.forPeer(context, address) }
    val messages by controller.messages.collectAsState()
    val link by controller.state.collectAsState()
    var input by remember { mutableStateOf("") }
    var note by remember { mutableStateOf<String?>(null) }
    val listState = rememberLazyListState()

    LaunchedEffect(address) { controller.start(title) }
    DisposableEffect(address) {
        onDispose { controller.stop() }
    }
    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.lastIndex)
    }

    Scaffold(topBar = {
        TopAppBar(
            title = {
                Column {
                    Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(
                        "Nearby · no internet",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            },
            navigationIcon = { TextButton(onClick = onBack) { Text("Back") } },
        )
    }) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            LinkBanner(link)
            if (messages.isEmpty()) {
                Column(
                    Modifier.weight(1f).fillMaxWidth().padding(24.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        "No messages yet. Text only. These messages stay on the two phones.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.weight(1f).fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    items(messages, key = { it.id }) { message -> NearbyBubble(message) }
                }
            }
            note?.let {
                Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(horizontal = 12.dp))
            }
            if (!link.isConnected) {
                Text(
                    if (link.status == NearbyStatus.OutOfRange) {
                        "The other phone is out of range. Your messages wait and send by themselves when it comes back."
                    } else {
                        "Not connected. Messages you send now wait in the queue."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
                )
            }
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    modifier = Modifier.weight(1f),
                    placeholder = { Text("Message") },
                    shape = RoundedCornerShape(24.dp),
                )
                Spacer(Modifier.width(8.dp))
                Button(
                    onClick = {
                        val text = input
                        if (text.isBlank()) return@Button
                        val ok = controller.send(text)
                        if (ok) {
                            input = ""
                            note = null
                        } else {
                            note = "Too many messages are waiting. Connect the phones to send them first."
                        }
                    },
                    shape = RoundedCornerShape(24.dp),
                ) { Text("Send") }
            }
        }
    }
}

@Composable
private fun LinkBanner(link: NearbyLinkState) {
    val background = when (link.status) {
        NearbyStatus.Connected -> MaterialTheme.colorScheme.primaryContainer
        NearbyStatus.OutOfRange, NearbyStatus.Incompatible, NearbyStatus.Failed -> MaterialTheme.colorScheme.errorContainer
        else -> MaterialTheme.colorScheme.surfaceVariant
    }
    val foreground = when (link.status) {
        NearbyStatus.Connected -> MaterialTheme.colorScheme.onPrimaryContainer
        NearbyStatus.OutOfRange, NearbyStatus.Incompatible, NearbyStatus.Failed -> MaterialTheme.colorScheme.onErrorContainer
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }
    Card(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp),
        colors = CardDefaults.cardColors(containerColor = background),
    ) {
        Column(Modifier.padding(10.dp)) {
            Text(link.headline, style = MaterialTheme.typography.titleSmall, color = foreground, fontWeight = FontWeight.SemiBold)
            if (link.detail.isNotBlank()) {
                Text(link.detail, style = MaterialTheme.typography.bodySmall, color = foreground)
            }
        }
    }
}

@Composable
private fun NearbyBubble(message: NearbyChatMessage) {
    val bubbleColor = if (message.mine) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant
    val textColor = if (message.mine) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
    Row(
        Modifier.fillMaxWidth().padding(vertical = 2.dp),
        horizontalArrangement = if (message.mine) Arrangement.End else Arrangement.Start,
    ) {
        Box(
            Modifier
                .clip(RoundedCornerShape(16.dp))
                .background(bubbleColor)
                .padding(horizontal = 12.dp, vertical = 8.dp)
                .fillMaxWidth(0.78f),
        ) {
            Column {
                Text(
                    "Nearby",
                    style = MaterialTheme.typography.labelSmall,
                    color = textColor,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(message.body, color = textColor, style = MaterialTheme.typography.bodyMedium)
                if (message.mine && message.status != null) {
                    Text(message.status, style = MaterialTheme.typography.labelSmall, color = textColor)
                }
            }
        }
    }
}
