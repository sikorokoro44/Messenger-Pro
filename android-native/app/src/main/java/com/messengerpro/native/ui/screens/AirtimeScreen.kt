package com.messengerpro.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.messengerpro.app.airtime.AirtimeSupport

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AirtimeScreen(
    session: com.messengerpro.app.data.SessionStore,
    conversationId: String? = null,
    chatTitle: String? = null,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    var mode by remember { mutableStateOf("airtime") } // airtime or data
    var network by remember { mutableStateOf(AirtimeSupport.NETWORK_MTN) }
    var phone by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    var reviewing by remember { mutableStateOf(false) }
    var resultTitle by remember { mutableStateOf<String?>(null) }
    var resultBody by remember { mutableStateOf("") }
    var lastCode by remember { mutableStateOf("") }
    val activity = remember { mutableStateListOf<String>() }

    val phoneError = if (phone.isBlank()) null else if (!AirtimeSupport.isValidPhone(phone)) "Enter a valid Eswatini number, for example 7612 3456." else null
    val amountCheck = AirtimeSupport.validateAmount(amount)
    val amountError = if (amount.isBlank() || mode != "airtime") null else amountCheck.error
    val canContinue = AirtimeSupport.isValidPhone(phone) && (mode != "airtime" || amountCheck.error == null) && (mode != "airtime" || amountCheck.amount > 0.0)

    fun openDialer() {
        val normalized = AirtimeSupport.normalizePhone(phone)
        if (normalized.isEmpty()) return
        val code = if (mode == "airtime") {
            AirtimeSupport.buildAirtimeUssd(network, normalized, amountCheck.amount).code
        } else {
            return
        }
        val uri = Uri.parse(AirtimeSupport.dialerUri(code))
        try {
            context.startActivity(Intent(Intent.ACTION_DIAL, uri))
            lastCode = code
            resultTitle = "Dialer opened"
            resultBody = AirtimeSupport.statusLabel(true) + " Code: $code"
            activity.add(0, "${AirtimeSupport.networkName(network)} airtime ${AirtimeSupport.money(amountCheck.amount)} for $normalized")
            reviewing = false
        } catch (e: Exception) {
            resultTitle = "Not opened"
            resultBody = AirtimeSupport.statusLabel(false)
        }
    }

    Scaffold(topBar = {
        TopAppBar(
            title = { Text("Airtime") },
            navigationIcon = { TextButton(onClick = onBack) { Text("Back") } },
        )
    }) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).padding(16.dp).verticalScroll(rememberScrollState())
        ) {
            Text("Airtime and data top-up", style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.height(4.dp))
            Text(
                if (conversationId != null) "In chat: ${chatTitle ?: "this chat"}" else "Top up a phone in Eswatini",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(8.dp))
            Text(
                "Android does not let an app send a USSD code by itself. This app builds the code and opens your phone dialer with it filled in. You tap call to finish. No money is moved by the app.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(12.dp))

            if (mode == "data") {
                Card(Modifier.fillMaxWidth()) {
                    Text(AirtimeSupport.dataBundlesMessage(), modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                }
                Spacer(Modifier.height(12.dp))
            }

            resultTitle?.let { titleText ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Text(titleText, style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(4.dp))
                        Text(resultBody, style = MaterialTheme.typography.bodySmall)
                        TextButton(onClick = { resultTitle = null; resultBody = ""; lastCode = "" }) { Text("New top-up") }
                    }
                }
                Spacer(Modifier.height(12.dp))
            }

            if (reviewing) {
                val amountValue = amountCheck.amount
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Text("Check before you confirm", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(8.dp))
                        Text(AirtimeSupport.summary(network, amountValue, AirtimeSupport.normalizePhone(phone), reason), style = MaterialTheme.typography.bodyMedium)
                        Spacer(Modifier.height(8.dp))
                        Text("Network: ${AirtimeSupport.networkName(network)}", style = MaterialTheme.typography.bodySmall)
                        Text("Number: ${AirtimeSupport.normalizePhone(phone)}", style = MaterialTheme.typography.bodySmall)
                        if (mode == "airtime") Text("Amount: ${AirtimeSupport.money(amountValue)}", style = MaterialTheme.typography.bodySmall)
                        if (reason.isNotBlank()) Text("Reason: ${reason.trim()}", style = MaterialTheme.typography.bodySmall)
                        Spacer(Modifier.height(12.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { openDialer() }, enabled = canContinue) { Text("Confirm") }
                            TextButton(onClick = { reviewing = false }) { Text("Edit") }
                        }
                    }
                }
                Spacer(Modifier.height(16.dp))
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = mode == "airtime", onClick = { mode = "airtime" }, label = { Text("Airtime") })
                    FilterChip(selected = mode == "data", onClick = { mode = "data" }, label = { Text("Data bundle") })
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = network == AirtimeSupport.NETWORK_MTN, onClick = { network = AirtimeSupport.NETWORK_MTN }, label = { Text("MTN Eswatini") })
                    FilterChip(selected = network == AirtimeSupport.NETWORK_ESWATINI_MOBILE, onClick = { network = AirtimeSupport.NETWORK_ESWATINI_MOBILE }, label = { Text("Eswatini Mobile") })
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Phone (+268)") },
                    placeholder = { Text("7612 3456") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                phoneError?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                Spacer(Modifier.height(8.dp))
                if (mode == "airtime") {
                    OutlinedTextField(
                        value = amount,
                        onValueChange = { amount = it },
                        label = { Text("Amount (SZL)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    amountError?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                    Spacer(Modifier.height(8.dp))
                } else {
                    OutlinedTextField(
                        value = "",
                        onValueChange = {},
                        label = { Text("Bundle code") },
                        enabled = false,
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(8.dp))
                }
                OutlinedTextField(
                    value = reason,
                    onValueChange = { reason = it },
                    label = { Text("Reason (optional)") },
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(12.dp))
                Button(onClick = { reviewing = true }, enabled = canContinue && mode == "airtime") { Text("Review") }
            }

            Spacer(Modifier.height(24.dp))
            Text("Recent activity", style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(8.dp))
            if (activity.isEmpty()) {
                Text("No top-ups yet.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            } else {
                activity.forEach { entry ->
                    Card(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                        Text(entry, modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}
