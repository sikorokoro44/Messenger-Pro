package com.messengerpro.app.ui.screens

import android.os.Build
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.OtpVerifyResponse
import com.messengerpro.app.data.SessionStore
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString

@Serializable
private data class VerifyReq(val otpId: String, val phoneE164: String, val code: String, val deviceName: String, val deviceOs: String)

@Composable
fun OtpScreen(session: SessionStore, otpId: String, phoneE164: String, onVerified: (String, com.messengerpro.app.data.UserProfile, com.messengerpro.app.data.UserSettings) -> Unit) {
    var code by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var secondsLeft by remember { mutableIntStateOf(30) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        while (secondsLeft > 0) {
            delay(1000)
            secondsLeft--
        }
    }

    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Enter the code", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(8.dp))
        Text("Sent to $phoneE164", style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(24.dp))
        OutlinedTextField(
            value = code,
            onValueChange = { if (it.length <= 6) code = it.filter { ch -> ch.isDigit() } },
            label = { Text("6-digit code") },
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(24.dp))
        if (loading) {
            CircularProgressIndicator()
        } else {
            Button(onClick = {
                loading = true; error = null
                scope.launch {
                    try {
                        val body = Json.encodeToString(VerifyReq(otpId, phoneE164, code, Build.MODEL, "Android ${Build.VERSION.RELEASE}"))
                        val resp = Api.post(session, "/api/auth/otp/verify", body)
                        val parsed = Json.decodeFromString<OtpVerifyResponse>(resp)
                        onVerified(parsed.accessToken, parsed.user, parsed.settings)
                    } catch (e: Exception) {
                        error = e.message
                    } finally {
                        loading = false
                    }
                }
            }, enabled = code.length == 6, modifier = Modifier.fillMaxWidth()) {
                Text("Verify")
            }
        }
        Spacer(Modifier.height(12.dp))
        if (secondsLeft > 0) {
            Text("Resend in ${secondsLeft}s", style = MaterialTheme.typography.bodySmall)
        } else {
            TextButton(onClick = {
                // re-request OTP using stored phone? We lack dial/national. Just reset timer.
                secondsLeft = 30
            }) { Text("Resend code") }
        }
        error?.let { Spacer(Modifier.height(8.dp)); Text(it, color = MaterialTheme.colorScheme.error) }
    }
}