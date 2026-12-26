package com.messengerpro.app.ui.screens

import android.Manifest
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.content.pm.PackageManager
import android.os.Build
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bluetooth
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.messengerpro.app.bluetooth.NearbyChats
import com.messengerpro.app.bluetooth.NearbyPermissions
import com.messengerpro.app.bluetooth.NearbyServer
import kotlinx.coroutines.delay

private data class NearbyPhone(val name: String, val address: String)

/**
 * Finds other Messenger Pro phones near this phone and starts a Bluetooth chat.
 * No account and no internet are used here.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NearbyScreen(
    onOpenNearbyChat: (address: String, name: String) -> Unit,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val adapter = remember { BluetoothAdapter.getDefaultAdapter() }
    var bluetoothOn by remember { mutableStateOf(adapter?.isEnabled == true) }
    var missing by remember { mutableStateOf(NearbyPermissions.missing(context)) }
    var denied by remember { mutableStateOf(false) }
    var phones by remember { mutableStateOf<List<NearbyPhone>>(emptyList()) }
    var scanning by remember { mutableStateOf(false) }
    var notice by remember { mutableStateOf<String?>(null) }

    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        missing = NearbyPermissions.missing(context)
        denied = result.values.any { !it }
    }
    val enableLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        bluetoothOn = adapter?.isEnabled == true
        if (!bluetoothOn) notice = "Bluetooth is still off. Turn it on to find nearby phones."
    }
    val discoverableLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        notice = if (result.resultCode > 0) {
            "This phone can be found for about ${result.resultCode} seconds."
        } else {
            "This phone stays hidden. Other phones cannot find it."
        }
    }

    DisposableEffect(Unit) {
        val discoveryFilter = IntentFilter().apply {
            addAction(BluetoothDevice.ACTION_FOUND)
            addAction(BluetoothAdapter.ACTION_DISCOVERY_STARTED)
            addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
        }
        val discoveryReceiver = object : BroadcastReceiver() {
            override fun onReceive(receiverContext: Context?, intent: Intent?) {
                when (intent?.action) {
                    BluetoothAdapter.ACTION_DISCOVERY_STARTED -> scanning = true
                    BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> scanning = false
                    BluetoothDevice.ACTION_FOUND -> {
                        @Suppress("DEPRECATION")
                        val device = intent.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE) ?: return
                        if (ContextCompat.checkSelfPermission(context, if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Manifest.permission.BLUETOOTH_CONNECT else Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return
                        val name = runCatching { device.name }.getOrNull() ?: return
                        val address = runCatching { device.address }.getOrNull() ?: return
                        phones = (phones + NearbyPhone(name, address)).distinctBy { it.address }
                    }
                }
            }
        }
        ContextCompat.registerReceiver(context, discoveryReceiver, discoveryFilter, ContextCompat.RECEIVER_EXPORTED)

        val stateFilter = IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)
        val stateReceiver = object : BroadcastReceiver() {
            override fun onReceive(receiverContext: Context?, intent: Intent?) {
                bluetoothOn = intent?.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR) == BluetoothAdapter.STATE_ON
            }
        }
        ContextCompat.registerReceiver(context, stateReceiver, stateFilter, ContextCompat.RECEIVER_EXPORTED)

        onDispose {
            runCatching { context.unregisterReceiver(discoveryReceiver) }
            runCatching { context.unregisterReceiver(stateReceiver) }
            if (ContextCompat.checkSelfPermission(context, if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Manifest.permission.BLUETOOTH_SCAN else Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                runCatching { adapter?.cancelDiscovery() }
            }
            NearbyServer.stop()
        }
    }

    val ready = adapter != null && bluetoothOn && missing.isEmpty()
    LaunchedEffect(ready) {
        if (!ready) {
            NearbyServer.stop()
            return@LaunchedEffect
        }
        NearbyServer.start(context) { address, name -> onOpenNearbyChat(address, name) }
        while (true) {
            val started = if (ContextCompat.checkSelfPermission(context, if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Manifest.permission.BLUETOOTH_SCAN else Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                runCatching {
                    if (adapter?.isDiscovering == true) adapter.cancelDiscovery()
                    adapter?.startDiscovery() == true
                }.getOrDefault(false)
            } else false
            notice = if (started) null else "Android did not start the Bluetooth scan. Turn Bluetooth off and on, then try again."
            delay(20000)
        }
    }

    Scaffold(topBar = {
        TopAppBar(
            title = { Text("Nearby") },
            navigationIcon = { TextButton(onClick = onBack) { Text("Back") } },
        )
    }) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Chat with Bluetooth. No internet and no account.", style = MaterialTheme.typography.titleMedium)
            Text(
                "Keep both phones within about 10 metres. Open this screen on both phones. One phone finds the other.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            when {
                adapter == null -> {
                    Notice("This phone has no Bluetooth. Nearby chat needs Bluetooth. Use a normal chat instead.")
                }
                !bluetoothOn -> {
                    Notice("Bluetooth is off. Nearby chat cannot find any phone while Bluetooth is off.")
                    Button(onClick = {
                        try {
                            enableLauncher.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE))
                        } catch (e: Exception) {
                            notice = "Android did not open the Bluetooth switch. Turn Bluetooth on in Android settings."
                        }
                    }) { Text("Turn Bluetooth on") }
                }
                missing.isNotEmpty() -> {
                    Text("Messenger Pro needs these permissions for nearby chat:", style = MaterialTheme.typography.titleSmall)
                    missing.forEach { permission ->
                        Row(verticalAlignment = Alignment.Top) {
                            Text("•", modifier = Modifier.padding(end = 6.dp))
                            Text(NearbyPermissions.explain(permission), style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    if (denied) {
                        Text(
                            "You said no to a permission. You can allow it later in Android settings.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error,
                        )
                    }
                    Button(onClick = { permissionLauncher.launch(NearbyPermissions.required()) }) { Text("Allow Bluetooth permissions") }
                    OutlinedButton(onClick = { openAppSettings(context) }) { Text("Open app settings") }
                }
                else -> {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (scanning) {
                            CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                            Spacer(Modifier.width(8.dp))
                        }
                        Text(
                            if (scanning) "Looking for nearby phones…" else if (phones.isEmpty()) "No phone found yet. Keep the other phone on this screen." else "Tap a phone to chat.",
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { permissionLauncher.launch(NearbyPermissions.required()) }) { Text("Check permissions") }
                        OutlinedButton(onClick = {
                            try {
                                discoverableLauncher.launch(
                                    Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE)
                                        .putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 300),
                                )
                            } catch (e: Exception) {
                                notice = "Android did not open the visibility dialog. Try again."
                            }
                        }) { Text("Make this phone visible") }
                    }
                    Text(
                        "Other phones can only find this phone while it is visible. Android keeps that on for a short time.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )

                    if (phones.isNotEmpty()) {
                        Text("Phones found", style = MaterialTheme.typography.titleSmall)
                        phones.forEach { phone ->
                            Card(Modifier.fillMaxWidth().clickable { onOpenNearbyChat(phone.address, phone.name) }) {
                                Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Box(
                                        Modifier.size(40.dp).clip(CircleShape),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(Icons.Filled.Bluetooth, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                    }
                                    Spacer(Modifier.width(12.dp))
                                    Column(Modifier.weight(1f)) {
                                        Text(phone.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                                        Text("Tap to connect", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    Text("Chat", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                                }
                            }
                        }
                    }

                    Text(
                        "The other phone must run Messenger Pro with its Nearby screen open. If it does not, the chat shows a clear message and sends nothing.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            notice?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun Notice(text: String) {
    Card(Modifier.fillMaxWidth()) {
        Text(text, modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodyMedium)
    }
}

private fun openAppSettings(context: Context) {
    val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { context.startActivity(intent) }
}
