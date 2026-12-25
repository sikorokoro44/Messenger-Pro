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
import com.messengerpro.app.data.OtpRequestResponse
import com.messengerpro.app.data.SessionStore
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString
import kotlinx.serialization.Serializable

@Serializable
private data class OtpReq(val dialCode: String, val nationalNumber: String, val displayName: String? = null, val testMode: Boolean = false, val purpose: String? = null)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PhoneScreen(session: SessionStore, onOtpSent: (String, String) -> Unit) {
    var dialCode by remember { mutableStateOf("+268") }
    var national by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var status by remember { mutableStateOf<String?>(null) }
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
        } else {
            Button(onClick = {
                loading = true; error = null; status = null
                scope.launch {
                    try {
                        suspend fun requestOtp(): String {
                            val body = Api.json.encodeToString(OtpReq(dialCode, national, name.takeIf { it.isNotBlank() }, purpose = "signin"))
                            return try {
                                Api.post(session, "/api/auth/otp/request", body)
                            } catch (e: Exception) {
                                if (e.message?.contains("account_not_found", ignoreCase = true) == true) {
                                    val body2 = Api.json.encodeToString(OtpReq(dialCode, national, name.takeIf { it.isNotBlank() }))
                                    Api.post(session, "/api/auth/otp/request", body2)
                                } else {
                                    throw e
                                }
                            }
                        }
                        val resp = try {
                            requestOtp()
                        } catch (e: Exception) {
                            val msg = e.message.orEmpty()
                            if (!msg.startsWith("HTTP")) {
                                status = "Waking the server, please wait..."
                                kotlinx.coroutines.delay(1000)
                                requestOtp()
                            } else {
                                throw e
                            }
                        }
                        val parsed = Api.json.decodeFromString<OtpRequestResponse>(resp)
                        onOtpSent(parsed.otpId, parsed.phoneE164)
                    } catch (e: Exception) {
                        error = e.message
                    } finally {
                        loading = false
                        status = null
                    }
                }
            }, modifier = Modifier.fillMaxWidth()) {
                Text("Send code")
            }
        }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
        status?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}
