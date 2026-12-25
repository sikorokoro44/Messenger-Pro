package com.messengerpro.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.OtpRequest
import com.messengerpro.app.data.OtpRequestResponse
import com.messengerpro.app.data.SessionStore
import kotlinx.coroutines.delay
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.coroutines.launch
import java.io.IOException

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PhoneScreen(session: SessionStore, onOtpSent: (String, String) -> Unit) {
    var dialCode by remember { mutableStateOf("+268") }
    var national by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var waking by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var expanded by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val codes = listOf("+268", "+27", "+254", "+255", "+256", "+234", "+1", "+44")

    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Messenger Pro", style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary)
        Spacer(Modifier.height(4.dp))
        Text("Chat freely. Stay connected.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(8.dp))
        Text("Enter your phone number", style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(24.dp))

        ExposedDropdownMenuBox(expanded = expanded, onExpandedChange = { expanded = it }) {
            OutlinedTextField(
                value = dialCode,
                onValueChange = {},
                readOnly = true,
                label = { Text("Country code") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded) },
                modifier = Modifier.menuAnchor().fillMaxWidth(),
            )
            DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
                codes.forEach { c ->
                    DropdownMenuItem(text = { Text(c) }, onClick = { dialCode = c; expanded = false })
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = national,
            onValueChange = { national = it.filter { ch -> ch.isDigit() } },
            label = { Text("Phone number") },
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Phone),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = name,
            onValueChange = { name = it },
            label = { Text("Your name (optional)") },
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(24.dp))
        if (loading) {
            CircularProgressIndicator()
            if (waking) {
                Spacer(Modifier.height(8.dp))
                Text("Waking the server, please wait...", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        } else {
            Button(onClick = {
                loading = true; error = null; waking = false
                scope.launch {
                    try {
                        val signInBody = Api.json.encodeToString(OtpRequest(dialCode, national, name.takeIf { it.isNotBlank() }, purpose = "signin"))
                        val resp = postWithRetry(session, "/api/auth/otp/request", signInBody, onWaking = { waking = true })
                        val parsed = Api.json.decodeFromString<OtpRequestResponse>(resp)
                        onOtpSent(parsed.otpId, parsed.phoneE164)
                    } catch (e: Exception) {
                        val message = e.message ?: "Request failed"
                        if (message.contains("account_not_found", ignoreCase = true)) {
                            try {
                                val registerBody = Api.json.encodeToString(OtpRequest(dialCode, national, name.takeIf { it.isNotBlank() }))
                                val resp = postWithRetry(session, "/api/auth/otp/request", registerBody, onWaking = { waking = true })
                                val parsed = Api.json.decodeFromString<OtpRequestResponse>(resp)
                                onOtpSent(parsed.otpId, parsed.phoneE164)
                            } catch (e2: Exception) {
                                error = e2.message ?: "Request failed"
                            }
                        } else {
                            error = message
                        }
                    } finally {
                        loading = false
                        waking = false
                    }
                }
            }, modifier = Modifier.fillMaxWidth()) {
                Text("Send code")
            }
        }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
    }
}

private suspend fun postWithRetry(
    session: SessionStore,
    path: String,
    body: String,
    onWaking: () -> Unit,
): String {
    var last: Exception? = null
    for (attempt in 0..1) {
        try {
            if (attempt > 0) {
                onWaking()
                kotlinx.coroutines.delay(1000)
            }
            return Api.post(session, path, body)
        } catch (e: Exception) {
            last = e
            val isTimeoutOrConnect = e is IOException ||
                e is java.net.SocketTimeoutException ||
                e is java.net.ConnectException ||
                (e.message?.contains("timeout", ignoreCase = true) == true) ||
                (e.message?.contains("failed to connect", ignoreCase = true) == true)
            if (!isTimeoutOrConnect || attempt == 1) throw e
        }
    }
    throw last ?: IOException("Request failed")
}
