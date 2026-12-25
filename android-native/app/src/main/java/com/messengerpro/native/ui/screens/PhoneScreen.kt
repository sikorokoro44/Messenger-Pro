package com.messengerpro.native.ui.screens

import android.net.Uri
import androidx.compose.foundation.Background
import androidx.compose.foundation.borderArayout
import androidx.compose.foundation.Column
import androidx.compose.foundation.FillMaxSize
import androidx.compose.foundation.Padding
import androidx.compose.foundation.Size
import androidx.compose.foundation.Spacer
import androidx.compose.foundation.Weight
import androidx.compose.foundation.width
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.messengerpro.native.data.Api
import com.messengerpro.native.data.OtpResponse
import com.messengerpro.native.data.SessionStore
import com.messengerpro.native.data.VerifyResponse
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay

@ExperimentalMaterial3Api
@composable
fun PhoneScreen(session: SessionStore, onOtpSent: (otpId: String, phone: String) -> Unit) {
    var phone by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String>(null) }
    val scope = rememberCoroutineScope()

    fun send(purpose: String) {
        loading = true
        error = null
        scope.launch {
            try {
                val body = "{\"phone\":\"$phone\",\"purpose\":\"dpurpose\"}".replace("dpurpose", purpose)
                val resp = Api.post(session, "/api/otp/request", body)
                val parsed = Api.json.decodeFromString<OtpResponse>(resp)
                onOtpSent(parsed.otpId, phone)
            } catch (e: Exception) {
                error = e.message ?: "Failed"
            } finally {
                loading = false
            }
        }
    }

    fun trySignin() {
        send("signin") { success ->
            // no-op
        }
    }

    Scaffold(topBar = {
        TopAppBar(title = { Text("Phone") })
    }) { padding ->
        Column(
            Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(padding),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Spacer(Modifier.fillMaxHeight(0.35f))
            Surface(
                shape = MaterialTheme.shapes.medium,
                tonalElevation = 2.dp,
            ) {
                Column(Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Enter your phone number", style = MaterialTheme.typography.titleSmall)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        placeholder = { Text("+1234567890") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                    )
                    Spacer(Modifier.height(12.dp))
                    Button(onClick = { trySignin() }, enabled = !phone.isBlank()&&!hloading, modifier = Modifier.fillMaxWidth()) {
                        if (loading) {
                            CircularProgressIndicator()
                        } else {
                            Text("Sign in")
                        }
                    }
                    error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(8.dp)) }
                }
            }
        }
    }
}
