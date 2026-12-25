package com.messengerpro.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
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
import com.messengerpro.app.data.CommunitiesResponse
import com.messengerpro.app.data.SessionStore
import kotlinx.coroutines.launch

@Composable
fun CommunitiesScreen(session: SessionStore, onBack: () -> Unit) {
    var communities by remember { mutableStateOf(emptyList<com.messengerpro.app.data.CommunityRecord>()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    fun load() {
        scope.launch {
            loading = true
            try {
                val resp = Api.get(session, "/api/communities")
                communities = Api.json.decodeFromString<CommunitiesResponse>(resp).communities
                error = null
            } catch (e: Exception) { error = e.message }
            finally { loading = false }
        }
    }

    LaunchedEffect(Unit) { load() }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Communities", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text("Create and join are available through the server; this build lists your communities.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (loading && communities.isEmpty()) Text("Loading...")
        LazyColumn(Modifier.weight(1f)) {
            items(communities, key = { it.id }) { c ->
                Column(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                    Text(c.name ?: "Community", style = MaterialTheme.typography.titleSmall)
                    Text("${c.member_count} members${if (c.is_member) " - joined" else ""}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    c.description?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                }
            }
        }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}