package com.messengerpro.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.StatusRecord
import com.messengerpro.app.data.StatusesResponse
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString

@Serializable
private data class StatusCreateRequest(val body: String, val kind: String = "text", val media_type: String = "text")

@Composable
fun StatusScreen(session: SessionStore, onBack: () -> Unit) {
    var statuses by remember { mutableStateOf<List<StatusRecord>>(emptyList()) }
    var text by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    fun load() {
        scope.launch {
            loading = true
            try {
                val resp = Api.get(session, "/api/statuses")
                statuses = Api.json.decodeFromString<StatusesResponse>(resp).statuses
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
        Text("Status", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = text, onValueChange = { text = it }, label = { Text("Write a status") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        Button(onClick = {
            if (text.isBlank()) return@Button
            scope.launch {
                try {
                    val body = Api.json.encodeToString(StatusCreateRequest(text.trim()))
                    Api.post(session, "/api/statuses", body)
                    text = ""
                    load()
                } catch (e: Exception) {
                    error = e.message
                }
            }
        }) { Text("Post status") }
        Spacer(Modifier.height(8.dp))
        if (loading && statuses.isEmpty()) CircularProgressIndicator() else {
            LazyColumn(Modifier.weight(1f)) {
                items(statuses) { s ->
                    Column(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                        Text(s.author_name ?: "Unknown", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary)
                        Text(s.content ?: s.body ?: "", style = MaterialTheme.typography.bodyMedium)
                        s.created_at?.let { Text(it, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    }
                }
            }
        }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}
