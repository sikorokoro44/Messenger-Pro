package com.messengerpro.app.ui.screens

import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.ProfileUpdateResponse
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.Upload
import com.messengerpro.app.data.UserProfile
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString

@Serializable
private data class ProfileUpdateRequest(
    val display_name: String,
    val username: String,
    val bio: String,
    val status_text: String,
    val avatar_url: String? = null,
)

@Composable
fun ProfileScreen(
    session: SessionStore,
    user: UserProfile?,
    onBack: () -> Unit,
    onUserUpdated: (UserProfile) -> Unit,
) {
    val context = LocalContext.current
    var displayName by remember { mutableStateOf(user?.display_name ?: "") }
    var username by remember { mutableStateOf(user?.username ?: "") }
    var bio by remember { mutableStateOf(user?.bio ?: "") }
    var statusText by remember { mutableStateOf(user?.status_text ?: "") }
    var avatarUrl by remember { mutableStateOf(user?.avatar_url) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                loading = true
                try {
                    val bytes = Upload.compressImage(context, uri)
                    val att = Upload.uploadBytes(session, "avatar.jpg", "image/jpeg", bytes)
                    avatarUrl = "/api/avatars/${att.id}"
                } catch (e: Exception) {
                    error = e.message
                } finally {
                    loading = false
                }
            }
        }
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Profile", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (avatarUrl != null) {
                AsyncImage(model = fullUrl(session.baseUrl, avatarUrl), contentDescription = "Avatar", modifier = Modifier.size(72.dp))
            } else {
                Text("No photo", style = MaterialTheme.typography.bodySmall)
            }
            Spacer(Modifier.size(12.dp))
            TextButton(onClick = {
                picker.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            }) { Text("Change photo") }
        }
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(value = displayName, onValueChange = { displayName = it }, label = { Text("Display name") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = username, onValueChange = { username = it }, label = { Text("Username") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = bio, onValueChange = { bio = it }, label = { Text("Bio") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = statusText, onValueChange = { statusText = it }, label = { Text("Status text") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(16.dp))
        if (loading) CircularProgressIndicator() else Button(onClick = {
            loading = true; error = null
            scope.launch {
                try {
                    val body = Api.json.encodeToString(ProfileUpdateRequest(displayName.trim(), username.trim(), bio, statusText, avatarUrl))
                    val resp = Api.post(session, "/api/auth/profile", body)
                    val parsed = Api.json.decodeFromString<ProfileUpdateResponse>(resp)
                    session.userProfileJson = Api.json.encodeToString(parsed.user)
                    onUserUpdated(parsed.user)
                } catch (e: Exception) {
                    error = e.message
                } finally {
                    loading = false
                }
            }
        }, modifier = Modifier.fillMaxWidth()) { Text("Save") }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = onBack) { Text("Back") }
    }
}

private fun fullUrl(base: String, path: String?): String? {
    if (path.isNullOrBlank()) return null
    return if (path.startsWith("http")) path else base.trimEnd('/') + path
}
