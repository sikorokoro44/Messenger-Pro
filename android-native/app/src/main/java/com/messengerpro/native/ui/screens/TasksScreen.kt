package com.messengerpro.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import com.messengerpro.app.data.TasksResponse
import kotlinx.coroutines.launch

@Composable
fun TasksScreen(session: SessionStore, onBack: () -> Unit) {
    var tasks by remember { mutableStateOf(emptyList<com.messengerpro.app.data.TaskRecord>()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var title by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    fun load() {
        scope.launch {
            loading = true
            try {
                val resp = Api.get(session, "/api/tasks")
                tasks = Api.json.decodeFromString<TasksResponse>(resp).tasks
                error = null
            } catch (e: Exception) { error = e.message }
            finally { loading = false }
        }
    }

    LaunchedEffect(Unit) { load() }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Tasks", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("New task") }, modifier = Modifier.weight(1f))
            Button(onClick = {
                if (title.isBlank()) { error = "Title required"; return@Button }
                scope.launch {
                    try {
                        Api.post(session, "/api/tasks", "{\"title\":\"${title.trim()}\"}")
                        title = ""
                        load()
                    } catch (e: Exception) { error = e.message }
                }
            }) { Text("Add") }
        }
        Spacer(Modifier.height(8.dp))
        if (loading && tasks.isEmpty()) Text("Loading...")
        LazyColumn(Modifier.weight(1f)) {
            items(tasks, key = { it.id }) { t ->
                Column(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                    Text(t.title ?: "Task", style = MaterialTheme.typography.titleSmall)
                    Text("${if (t.completed) "Done" else "Open"}${t.priority?.let { " - $it" } ?: ""}${t.due_at?.let { " - $it" } ?: ""}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    t.description?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                    Spacer(Modifier.height(4.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            scope.launch {
                                try {
                                    Api.patch(session, "/api/tasks/${t.id}", "{\"completed\":${!t.completed}}")
                                    load()
                                } catch (e: Exception) { error = e.message }
                            }
                        }) { Text(if (t.completed) "Reopen" else "Complete") }
                        Button(onClick = {
                            scope.launch {
                                try {
                                    Api.delete(session, "/api/tasks/${t.id}")
                                    load()
                                } catch (e: Exception) { error = e.message }
                            }
                        }) { Text("Delete") }
                    }
                }
            }
        }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}
