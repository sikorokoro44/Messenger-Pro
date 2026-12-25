package com.messengerpro.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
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
import com.messengerpro.app.data.UserProfile
import com.messengerpro.app.data.UserSettings
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(session: SessionStore, user: UserProfile?, settings: UserSettings?, onDarkChange: (Boolean) -> Unit, onSignOut: () -> Unit, onBack: () -> Unit) {
    val systemDark = androidx.compose.foundation.isSystemInDarkTheme()
    val initialDark = when (session.darkMode) {
        "dark" -> true
        "light" -> false
        else -> systemDark
    }
    var dark by remember { mutableStateOf(initialDark) }
    var loaded by remember { mutableStateOf(settings) }
    var readReceipts by remember { mutableStateOf(true) }
    var lastSeen by remember { mutableStateOf("contacts") }
    var notificationSound by remember { mutableStateOf(true) }
    var autoDownload by remember { mutableStateOf("wifi") }
    var dataSaver by remember { mutableStateOf(false) }
    var notificationsEnabled by remember { mutableStateOf(session.notificationsEnabled) }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        try {
            val resp = Api.get(session, "/api/settings")
            val s = Api.json.decodeFromString<com.messengerpro.app.data.SettingsResponse>(resp).settings
            loaded = s
            readReceipts = (s.privacy["read_receipts"] as? kotlinx.serialization.json.JsonPrimitive)?.content?.toBooleanStrictOrNull() ?: true
            lastSeen = (s.privacy["last_seen"] as? kotlinx.serialization.json.JsonPrimitive)?.content ?: "contacts"
            notificationSound = (s.notifications["sound"] as? kotlinx.serialization.json.JsonPrimitive)?.content?.toBooleanStrictOrNull() ?: true
            autoDownload = s.auto_download
            dataSaver = s.low_data_mode
            error = null
        } catch (e: Exception) { error = e.message }
    }

    fun save() {
        saving = true
        scope.launch {
            try {
                val body = buildString {
                    append("{")
                    append("\"theme\":\"${if (dark) "dark" else "light"}\",")
                    append("\"privacy\":{\"read_receipts\":$readReceipts,\"last_seen\":\"$lastSeen\"},")
                    append("\"notifications\":{\"sound\":$notificationSound},")
                    append("\"auto_download\":\"$autoDownload\",")
                    append("\"low_data_mode\":$dataSaver")
                    append("}")
                }
                val resp = Api.patch(session, "/api/settings", body)
                loaded = Api.json.decodeFromString<com.messengerpro.app.data.SettingsResponse>(resp).settings
                error = null
            } catch (e: Exception) { error = e.message }
            finally { saving = false }
        }
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Settings", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(16.dp))
        Text("Account: ${user?.display_name ?: ""}")
        Text("Phone: ${user?.phone_e164 ?: ""}")
        Spacer(Modifier.height(16.dp))
        RowSwitch("Dark theme", dark) { dark = it; session.darkMode = if (it) "dark" else "light"; onDarkChange(it) }
        Spacer(Modifier.height(8.dp))
        RowSwitch("Read receipts", readReceipts) { readReceipts = it }
        Spacer(Modifier.height(8.dp))
        RowSwitch("Notification sound", notificationSound) { notificationSound = it }
        Spacer(Modifier.height(8.dp))
        RowSwitch("Data saver", dataSaver) { dataSaver = it }
        Spacer(Modifier.height(8.dp))
        RowSwitch("Notifications", notificationsEnabled) { notificationsEnabled = it; session.notificationsEnabled = it }
        Spacer(Modifier.height(8.dp))
        Text("Last seen", style = MaterialTheme.typography.bodySmall)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
            listOf("everyone", "contacts", "nobody").forEach { opt ->
                Button(onClick = { lastSeen = opt }) { Text(if (lastSeen == opt) opt.uppercase() else opt) }
            }
        }
        Spacer(Modifier.height(8.dp))
        Text("Media download", style = MaterialTheme.typography.bodySmall)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
            listOf("wifi", "always", "never").forEach { opt ->
                Button(onClick = { autoDownload = opt }) { Text(if (autoDownload == opt) opt.uppercase() else opt) }
            }
        }
        Spacer(Modifier.height(16.dp))
        Button(onClick = { save() }, enabled = !saving, modifier = Modifier.fillMaxWidth()) { Text(if (saving) "Saving..." else "Save settings") }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        Text("Server: ${session.baseUrl}", style = MaterialTheme.typography.bodySmall)
        Spacer(Modifier.height(24.dp))
        Button(onClick = onSignOut) { Text("Sign out") }
        Spacer(Modifier.height(8.dp))
        Button(onClick = onBack) { Text("Back") }
    }
}

@Composable
private fun RowSwitch(label: String, value: Boolean, onChange: (Boolean) -> Unit) {
    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
        Text(label, modifier = Modifier.weight(1f))
        Switch(checked = value, onCheckedChange = onChange)
    }
}
