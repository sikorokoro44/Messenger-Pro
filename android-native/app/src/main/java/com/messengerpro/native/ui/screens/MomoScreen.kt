package com.messengerpro.app.ui.screens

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
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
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
import com.messengerpro.app.data.MomoConfigResponse
import com.messengerpro.app.data.MomoCreateBody
import com.messengerpro.app.data.MomoCreateResponse
import com.messengerpro.app.data.MomoPayment
import com.messengerpro.app.data.MomoPaymentsResponse
import com.messengerpro.app.data.MomoRefreshResponse
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.momo.MomoSupport
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString

/**
 * MTN MoMo screen. Sends money, asks for money and shows recent activity.
 * The same confirmation pattern as the web app: amount, who, a plain summary,
 * then Confirm. A payment is only called paid when the server says MTN confirmed it.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MomoScreen(
    session: SessionStore,
    conversationId: String? = null,
    chatTitle: String? = null,
    onBack: () -> Unit,
) {
    val signedIn = !session.accessToken.isNullOrBlank()
    var config by remember { mutableStateOf<MomoConfigResponse?>(null) }
    var configError by remember { mutableStateOf<String?>(null) }
    var loadingConfig by remember { mutableStateOf(true) }
    var payments by remember { mutableStateOf<List<MomoPayment>>(emptyList()) }
    var kind by remember { mutableStateOf("send") }
    var phone by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    var reviewing by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var resultTitle by remember { mutableStateOf<String?>(null) }
    var resultBody by remember { mutableStateOf("") }
    var lastPayment by remember { mutableStateOf<MomoPayment?>(null) }
    val scope = rememberCoroutineScope()

    fun loadConfig() {
        if (!signedIn) {
            loadingConfig = false
            return
        }
        scope.launch {
            loadingConfig = true
            try {
                config = Api.json.decodeFromString<MomoConfigResponse>(Api.get(session, "/api/momo/config"))
                configError = null
            } catch (e: Exception) {
                configError = MomoSupport.friendlyError(e.message)
            } finally {
                loadingConfig = false
            }
        }
    }

    fun loadPayments() {
        if (!signedIn) return
        scope.launch {
            try {
                payments = Api.json.decodeFromString<MomoPaymentsResponse>(Api.get(session, "/api/momo/payments")).payments
            } catch (_: Exception) {
                // The activity list is not critical; the form still works.
            }
        }
    }

    LaunchedEffect(Unit) {
        loadConfig()
        loadPayments()
    }

    fun submit() {
        val check = MomoSupport.validateAmount(amount)
        val normalized = MomoSupport.normalizePhone(phone)
        if (normalized.isEmpty() || check.error != null || check.amount <= 0.0) return
        busy = true
        scope.launch {
            try {
                val body = Api.json.encodeToString(
                    MomoCreateBody(
                        kind = kind,
                        phone = normalized,
                        amount = check.amount,
                        reason = reason.trim(),
                        conversationId = conversationId,
                    )
                )
                val resp = Api.json.decodeFromString<MomoCreateResponse>(Api.post(session, "/api/momo/payments", body))
                val payment = resp.payment
                lastPayment = payment
                if (kind == "request") {
                    resultTitle = "Request sent"
                    resultBody = if (conversationId != null) {
                        "Your request for ${MomoSupport.money(check.amount)} is in this chat and waits for the payer."
                    } else {
                        "Your request for ${MomoSupport.money(check.amount)} waits for the payer."
                    }
                } else {
                    resultTitle = "Payment started"
                    resultBody = "The server asked MTN to charge ${MomoSupport.money(check.amount)}. It shows as paid only after MTN confirms it."
                }
                reviewing = false
                loadPayments()
            } catch (e: Exception) {
                resultTitle = "Not sent"
                resultBody = MomoSupport.friendlyError(e.message)
                reviewing = false
            } finally {
                busy = false
            }
        }
    }

    fun refresh(p: MomoPayment) {
        busy = true
        scope.launch {
            try {
                val resp = Api.json.decodeFromString<MomoRefreshResponse>(
                    Api.post(session, "/api/momo/payments/${p.id}/refresh", "{}")
                )
                lastPayment = resp.payment ?: p
                val status = resp.payment?.status ?: p.status
                resultTitle = if (MomoSupport.isPaid(status)) "Paid" else "Status: ${MomoSupport.statusLabel(status)}"
                resultBody = when {
                    MomoSupport.isPaid(status) -> "The server says MTN confirmed this payment."
                    status == "failed" -> "This payment failed. No money moved."
                    resp.configured.not() -> "MTN MoMo is not set up on this server. No money moved."
                    else -> resp.message ?: "This payment is not confirmed yet. Check again later."
                }
                loadPayments()
            } catch (e: Exception) {
                resultTitle = "Could not check"
                resultBody = MomoSupport.friendlyError(e.message)
            } finally {
                busy = false
            }
        }
    }

    val phoneError = if (phone.isBlank()) null else if (!MomoSupport.isValidPhone(phone)) "Enter a valid Eswatini number, for example 7612 3456." else null
    val amountCheck = MomoSupport.validateAmount(amount)
    val amountError = if (amount.isBlank()) null else amountCheck.error
    val canContinue = MomoSupport.isValidPhone(phone) && amountCheck.error == null && amountCheck.amount > 0.0

    Scaffold(topBar = {
        TopAppBar(
            title = { Text("MoMo") },
            navigationIcon = { TextButton(onClick = onBack) { Text("Back") } },
            actions = { TextButton(onClick = { loadConfig(); loadPayments() }) { Text("Refresh") } },
        )
    }) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).padding(16.dp).verticalScroll(rememberScrollState())
        ) {
            if (!signedIn) {
                Text("You are not signed in. Sign in to send or ask for money.", style = MaterialTheme.typography.bodyLarge)
                Spacer(Modifier.height(12.dp))
                Button(onClick = onBack) { Text("Go back") }
                return@Column
            }

            Text("MTN MoMo", style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.height(4.dp))
            Text(
                if (conversationId != null) "In chat: ${chatTitle ?: "this chat"}" else "Mobile money in Eswatini",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(12.dp))

            when {
                loadingConfig -> Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                    CircularProgressIndicator(Modifier.height(24.dp)); Spacer(Modifier.height(8.dp)); Text("  Checking MoMo on the server...")
                }
                configError != null -> {
                    Text(configError!!, color = MaterialTheme.colorScheme.error)
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { loadConfig() }) { Text("Try again") }
                }
                else -> {
                    val cfg = config
                    if (cfg != null && !cfg.configured) {
                        Card(Modifier.fillMaxWidth()) {
                            Text(
                                "MTN MoMo is not set up on this server yet. You can ask for money, but no money can move until the owner adds the MTN MoMo details.",
                                modifier = Modifier.padding(12.dp),
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                        Spacer(Modifier.height(12.dp))
                    }

                    resultTitle?.let { titleText ->
                        Card(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(12.dp)) {
                                Text(titleText, style = MaterialTheme.typography.titleMedium)
                                Spacer(Modifier.height(4.dp))
                                Text(resultBody, style = MaterialTheme.typography.bodySmall)
                                if (lastPayment?.status == "pending" || lastPayment?.status == "awaiting_payment") {
                                    Spacer(Modifier.height(8.dp))
                                    TextButton(onClick = { lastPayment?.let { refresh(it) } }, enabled = !busy) { Text("Check status") }
                                }
                                TextButton(onClick = { resultTitle = null; resultBody = ""; lastPayment = null }) { Text("New payment") }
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
                                Text(MomoSupport.summary(kind, amountValue, MomoSupport.normalizePhone(phone), reason), style = MaterialTheme.typography.bodyMedium)
                                Spacer(Modifier.height(8.dp))
                                Text("Amount: ${MomoSupport.money(amountValue)}", style = MaterialTheme.typography.bodySmall)
                                Text("To: ${MomoSupport.normalizePhone(phone)}", style = MaterialTheme.typography.bodySmall)
                                if (reason.isNotBlank()) Text("Reason: ${reason.trim()}", style = MaterialTheme.typography.bodySmall)
                                Spacer(Modifier.height(12.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(onClick = { submit() }, enabled = !busy) { Text(if (busy) "Working..." else "Confirm") }
                                    TextButton(onClick = { reviewing = false }, enabled = !busy) { Text("Edit") }
                                }
                                if (kind == "send") {
                                    Spacer(Modifier.height(8.dp))
                                    Text(
                                        "No money moves until MTN accepts this payment. If MTN refuses, nothing is charged.",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }
                        Spacer(Modifier.height(16.dp))
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(selected = kind == "send", onClick = { kind = "send" }, label = { Text("Send money") })
                            FilterChip(selected = kind == "request", onClick = { kind = "request" }, label = { Text("Request money") })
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
                        OutlinedTextField(
                            value = amount,
                            onValueChange = { amount = it },
                            label = { Text("Amount (SZL)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        amountError?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                        Spacer(Modifier.height(8.dp))
                        OutlinedTextField(
                            value = reason,
                            onValueChange = { reason = it },
                            label = { Text("Reason (optional)") },
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Spacer(Modifier.height(12.dp))
                        Button(onClick = { reviewing = true }, enabled = canContinue) { Text("Review") }
                    }

                    Spacer(Modifier.height(24.dp))
                    Text("Recent activity", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    if (payments.isEmpty()) {
                        Text("No MoMo payments yet.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    } else {
                        payments.forEach { p ->
                            Card(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                                Column(Modifier.padding(12.dp)) {
                                    Text(
                                        (if (p.kind == "send") "Sent " else "Asked ") + MomoSupport.money(p.amount) + " - " + p.phone_e164,
                                        style = MaterialTheme.typography.titleSmall,
                                    )
                                    if (p.reason.isNotBlank()) Text(p.reason, style = MaterialTheme.typography.bodySmall)
                                    Text(MomoSupport.statusLabel(p.status), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                                    if (p.status == "pending") {
                                        TextButton(onClick = { refresh(p) }, enabled = !busy) { Text("Check status") }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
