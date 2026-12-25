package com.messengerpro.app.bluetooth

import android.Manifest
import android.bluetooth.BluetoothAdapter
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat

/** The Bluetooth permissions this screen needs, and a plain text reason for each one. */
object NearbyPermissions {
    private const val S = Build.VERSION_CODES.S

    fun required(): Array<String> =
        if (Build.VERSION.SDK_INT >= S) {
            arrayOf(
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_ADVERTISE,
            )
        } else {
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
        }

    fun missing(context: Context): List<String> =
        required().filter { !granted(context, it) }

    fun granted(context: Context, permission: String): Boolean =
        ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

    fun canScan(context: Context): Boolean =
        if (Build.VERSION.SDK_INT >= S) granted(context, Manifest.permission.BLUETOOTH_SCAN)
        else granted(context, Manifest.permission.ACCESS_FINE_LOCATION)

    fun canConnect(context: Context): Boolean =
        if (Build.VERSION.SDK_INT >= S) granted(context, Manifest.permission.BLUETOOTH_CONNECT) else true

    fun canAdvertise(context: Context): Boolean =
        if (Build.VERSION.SDK_INT >= S) granted(context, Manifest.permission.BLUETOOTH_ADVERTISE) else true

    fun explain(permission: String): String = when (permission) {
        Manifest.permission.BLUETOOTH_SCAN ->
            "Find nearby phones that run Messenger Pro. The app does not use this to learn where you are."
        Manifest.permission.BLUETOOTH_CONNECT ->
            "Connect to the phone you pick and send your messages to it."
        Manifest.permission.BLUETOOTH_ADVERTISE ->
            "Let other Messenger Pro phones find this phone."
        Manifest.permission.ACCESS_FINE_LOCATION ->
            "Android 11 and older need this to find Bluetooth phones. The app does not store your location."
        else -> "Nearby chat needs this permission."
    }

    fun explainMissing(context: Context): List<String> = missing(context).map { explain(it) }

    fun isBluetoothOn(): Boolean = BluetoothAdapter.getDefaultAdapter()?.isEnabled == true

    fun hasBluetooth(): Boolean = BluetoothAdapter.getDefaultAdapter() != null
}
