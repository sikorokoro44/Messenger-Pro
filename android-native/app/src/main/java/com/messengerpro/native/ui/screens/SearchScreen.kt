package com.messengerpro.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.SearchResponse
import com.messengerpro.app.data.SessionStore
import kotlinx.coroutines.launch

@Composable
fun SearchScreen(session: SessionStore, onOpenConversation: (String, String) -> Unit, onBack: () -> Unit) {
    var q by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<SearchResponse?>(null) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    fun run() {
        if (q.isBlank()) return
        scope.launch {
            loading = true
            try {
                val enc = java.net.URLEncoder.encode(q.trim(), "UTF-8")
                val resp = Api.get(session, "/api/search?q=$enc")
                result = Api.json.decodeFromString<SearchResponse>(resp)
                error = null
            } catch (e: Exception) {
                error = e.message
            } finally {
                loading = false
            }
        }
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Search", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        RowSearch(q, { q = it }, ::run)
        Spacer(Modifier.height(8.dp))
        if (loading) Text("Searching...")
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        val r = result
        if (r != null) {
            LazyColumn(Modifier.weight(1f)) {
                if (r.messages.isNotEmpty()) {
                    item { Text("Messages", style = MaterialTheme.typography.titleSmall) }
                    items(r.messages) { m ->
                        Column(Modifier.fillMaxWidth().clickable {
                            if (m.conversation_id.isNotBlank()) onOpenConversation(m.conversation_id, m.conversation_title ?: "Chat")
                        }.padding(vertical = 6.dp)) {
                            Text(m.sender_name, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            Text(m.body, style = MaterialTheme.typography.bodyMedium)
                            m.conversation_title?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                        }
                    }
                }
                if (r.contacts.isNotEmpty()) {
                    item { Spacer(Modifier.height(8.dp)); Text("Contacts", style = MaterialTheme.typography.titleSmall) }
                    items(r.contacts) { c ->
                        Text(c.display_name, modifier = Modifier.padding(vertical = 4.dp))
                    }
                }
                if (r.groups.isNotEmpty()) {
                    item { Spacer(Modifier.height(8.dp)); Text("Groups", style = MaterialTheme.typography.titleSmall) }
                    items(r.groups) { g ->
                        Text(g.title ?: g.name ?: "Group", modifier = Modifier.padding(vertical = 4.dp))
                    }
                }
                if (r.statuses.isNotEmpty()) {
                    item { Spacer(Modifier.height(8.dp)); Text("Statuses", style = MaterialTheme.typography.titleSmall) }
                    items(r.statuses) { s ->
                        Text(s.content ?: s.body ?: "Status", modifier = Modifier.padding(vertical = 4.dp))
                    }
                }
            }
        } else {
            Spacer(Modifier.weight(1f))
        }
        TextButton(onClick = onBack) { Text("Back") }
    }
}

@Composable
private fun RowSearch(value: String, onChange: (String) -> Unit, onSearch: () -> Unit) {
    androidx.compose.foundation.layout.Row(Modifier.fillMaxWidth(), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
        OutlinedTextField(value = value, onValueChange = onChange, label = { Text("Query") }, modifier = androidx.compose.ui.Modifier.weight(1f))
        Spacer(Modifier.size(8.dp))
        androidx.compose.material3.Button(onClick = onSearch) { Text("Search") }
    }
}
