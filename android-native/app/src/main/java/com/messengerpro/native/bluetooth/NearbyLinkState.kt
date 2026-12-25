package com.messengerpro.app.bluetooth

/** What the nearby link is doing right now. */
enum class NearbyStatus {
    Idle,
    BluetoothOff,
    PermissionDenied,
    Preparing,
    Scanning,
    Connecting,
    Connected,
    OutOfRange,
    Incompatible,
    Failed,
}

/**
 * Plain text state of one nearby link. The app shows [headline] and [detail] as they are,
 * so the user always gets a full sentence and never a raw error code.
 */
data class NearbyLinkState(
    val status: NearbyStatus,
    val headline: String,
    val detail: String = "",
) {
    val isConnected: Boolean get() = status == NearbyStatus.Connected

    companion object {
        fun idle() = NearbyLinkState(
            NearbyStatus.Idle,
            "Not connected",
            "Pick a phone below to start a nearby chat.",
        )

        fun bluetoothOff() = NearbyLinkState(
            NearbyStatus.BluetoothOff,
            "Bluetooth is off",
            "Turn Bluetooth on to find nearby phones. Nearby chat does not use the internet.",
        )

        fun permissionDenied(missing: List<String>) = NearbyLinkState(
            NearbyStatus.PermissionDenied,
            "Messenger Pro needs Bluetooth permission",
            "Allow Bluetooth permissions to find and connect to nearby phones. Without them this app cannot see any phone.",
        )

        fun preparing() = NearbyLinkState(
            NearbyStatus.Preparing,
            "Getting Bluetooth ready",
            "This takes a moment.",
        )

        fun scanning() = NearbyLinkState(
            NearbyStatus.Scanning,
            "Looking for nearby phones",
            "Keep Messenger Pro open on the other phone, with its Nearby screen open.",
        )

        fun connecting(name: String) = NearbyLinkState(
            NearbyStatus.Connecting,
            "Connecting to $name",
            "Keep both phones close to each other.",
        )

        fun connected(name: String) = NearbyLinkState(
            NearbyStatus.Connected,
            "Connected to $name",
            "This chat uses Bluetooth only. It works with no internet.",
        )

        fun outOfRange(name: String) = NearbyLinkState(
            NearbyStatus.OutOfRange,
            "$name is out of range",
            "Your messages wait here and send when the phone is back in range.",
        )

        fun incompatible(name: String) = NearbyLinkState(
            NearbyStatus.Incompatible,
            "No answer from $name",
            "That phone did not answer as a Messenger Pro phone. Ask the other person to open Messenger Pro and the Nearby screen, then try again.",
        )

        fun noBluetooth() = NearbyLinkState(
            NearbyStatus.Failed,
            "This phone has no Bluetooth",
            "Nearby chat needs Bluetooth. Use a normal chat instead.",
        )

        fun failed(reason: String) = NearbyLinkState(
            NearbyStatus.Failed,
            "Nearby chat stopped",
            reason.ifBlank { "Try again." },
        )
    }
}

/**
 * Holds the current link state and moves it on every event. No Android and no socket code,
 * so the unit tests can drive every state by hand.
 */
class NearbyLinkTracker(private val onChange: (NearbyLinkState) -> Unit = {}) {
    var state: NearbyLinkState = NearbyLinkState.idle()
        private set

    private fun move(next: NearbyLinkState): NearbyLinkState {
        state = next
        onChange(next)
        return next
    }

    fun idle() = move(NearbyLinkState.idle())
    fun bluetoothOff() = move(NearbyLinkState.bluetoothOff())
    fun permissionDenied(missing: List<String>) = move(NearbyLinkState.permissionDenied(missing))
    fun preparing() = move(NearbyLinkState.preparing())
    fun scanning() = move(NearbyLinkState.scanning())
    fun connecting(name: String) = move(NearbyLinkState.connecting(displayName(name)))
    fun connected(name: String) = move(NearbyLinkState.connected(displayName(name)))
    fun outOfRange(name: String) = move(NearbyLinkState.outOfRange(displayName(name)))
    fun incompatible(name: String) = move(NearbyLinkState.incompatible(displayName(name)))
    fun noBluetooth() = move(NearbyLinkState.noBluetooth())
    fun failed(reason: String) = move(NearbyLinkState.failed(reason))

    companion object {
        fun displayName(name: String?): String = if (name.isNullOrBlank()) "The other phone" else name
    }
}
