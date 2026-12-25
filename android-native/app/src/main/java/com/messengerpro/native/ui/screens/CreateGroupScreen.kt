package com.messengerpro.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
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
import com.messengerpro.app.data.GroupConversationResponse
import com.messengerpro.app.data.SessionStore
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString

@Composable
fun CreateGroupScreen(
    session: SessionStore,
    onCreated: (String, String) -> Unit,
    onBack: () -> Unit,
) {
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    @Serializable
    data class GroupCreateRequest(val title: String, val description: String = "", val memberIds: List<String> = emptyList())

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("New group", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Group name") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text("Description") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(16.dp))
        if (loading) CircularProgressIndicator() else Button(onClick = {
            if (title.isBlank()) { error = "Group name required"; return@Button }
            loading = true; error = null
            scope.launch {
                try {
                    val body = Api.json.encodeToString(GroupCreateRequest(title.trim(), description.trim()))
                    val resp = Api.post(session, "/api/conversations/group", body)
                    val convId = Api.json.decodeFromString<GroupConversationResponse>(resp).conversationId
                    onCreated(convId, title.trim())
                } catch (e: Exception) {
                    error = e.message
                } finally {
                    loading = false
                }
            }
        }, modifier = Modifier.fillMaxWidth()) { Text("Create group") }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}
