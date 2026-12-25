package com.messengerpro.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.ContactRecord
import com.messengerpro.app.data.ContactsResponse
import com.messengerpro.app.data.DirectConversationResponse
import com.messengerpro.app.data.SessionStore
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString

@Composable
fun ContactsScreen(
    session: SessionStore,
    onOpenConversation: (String, String) -> Unit,
    onBack: () -> Unit,
) {
    var contacts by remember { mutableStateOf<List<ContactRecord>>(emptyList()) }
    var query by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    fun load() {
        scope.launch {
            loading = true
            try {
                val resp = Api.get(session, "/api/contacts")
                contacts = Api.json.decodeFromString<ContactsResponse>(resp).contacts
                error = null
            } catch (e: Exception) {
                error = e.message
            } finally {
                loading = false
            }
        }
    }

    androidx.compose.runtime.LaunchedEffect(Unit) { load() }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Contacts", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(value = query, onValueChange = { query = it }, label = { Text("Add by username or phone") }, modifier = Modifier.weight(1f))
            Spacer(Modifier.size(8.dp))
            Button(onClick = {
                if (query.isBlank()) return@Button
                scope.launch {
                    try {
                        val body = Api.json.encodeToString(mapOf("query" to query.trim()))
                        Api.post(session, "/api/contacts", body)
                        query = ""
                        load()
                    } catch (e: Exception) {
                        error = e.message
                    }
                }
            }) { Text("Add") }
        }
        Spacer(Modifier.height(8.dp))
        if (loading && contacts.isEmpty()) CircularProgressIndicator() else {
            LazyColumn(Modifier.weight(1f)) {
                items(contacts, key = { it.userId() }) { c ->
                    Row(
                        Modifier.fillMaxWidth().clickable {
                            scope.launch {
                                try {
                                    val body = Api.json.encodeToString(mapOf("peerUserId" to c.userId()))
                                    val resp = Api.post(session, "/api/conversations/direct", body)
                                    val convId = Api.json.decodeFromString<DirectConversationResponse>(resp).conversationId
                                    onOpenConversation(convId, c.display_name.ifBlank { "Chat" })
                                } catch (e: Exception) {
                                    error = e.message
                                }
                            }
                        }.padding(vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (c.avatar_url != null) {
                            AsyncImage(model = fullUrl(session.baseUrl, c.avatar_url), contentDescription = null, modifier = Modifier.size(40.dp))
                        }
                        Spacer(Modifier.size(8.dp))
                        Column(Modifier.weight(1f)) {
                            Text(c.display_name.ifBlank { c.username ?: "Contact" }, style = MaterialTheme.typography.titleSmall)
                            c.status_text?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                        }
                        TextButton(onClick = {
                            scope.launch {
                                try {
                                    Api.delete(session, "/api/contacts/${c.userId()}")
                                    load()
                                } catch (e: Exception) {
                                    error = e.message
                                }
                            }
                        }) { Text("Remove") }
                    }
                }
            }
        }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}

private fun fullUrl(base: String, path: String?): String? {
    if (path.isNullOrBlank()) return null
    return if (path.startsWith("http")) path else base.trimEnd('/') + path
}
