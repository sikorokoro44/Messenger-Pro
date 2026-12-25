package com.messengerpro.app

import com.messengerpro.app.bluetooth.NearbyLinkState
import com.messengerpro.app.bluetooth.NearbyLinkTracker
import com.messengerpro.app.bluetooth.NearbyStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NearbyLinkStateTest {
    @Test
    fun startsIdle() {
        val tracker = NearbyLinkTracker()
        assertEquals(NearbyStatus.Idle, tracker.state.status)
        assertFalse(tracker.state.isConnected)
        assertTrue(tracker.state.headline.isNotBlank())
    }

    @Test
    fun connectingThenConnected() {
        val seen = mutableListOf<NearbyStatus>()
        val tracker = NearbyLinkTracker { seen.add(it.status) }
        tracker.connecting("Ana")
        tracker.connected("Ana")
        assertEquals(listOf(NearbyStatus.Connecting, NearbyStatus.Connected), seen)
        assertTrue(tracker.state.isConnected)
        assertEquals("Connected to Ana", tracker.state.headline)
        assertTrue(tracker.state.detail.contains("no internet"))
    }

    @Test
    fun droppedLinkSaysOutOfRange() {
        val tracker = NearbyLinkTracker()
        tracker.connected("Ana")
        tracker.outOfRange("Ana")
        assertEquals(NearbyStatus.OutOfRange, tracker.state.status)
        assertFalse(tracker.state.isConnected)
        assertTrue(tracker.state.headline.contains("Ana"))
        assertTrue(tracker.state.detail.contains("wait"))
    }

    @Test
    fun linkCanComeBackAfterOutOfRange() {
        val tracker = NearbyLinkTracker()
        tracker.connected("Ana")
        tracker.outOfRange("Ana")
        tracker.connecting("Ana")
        tracker.connected("Ana")
        assertEquals(NearbyStatus.Connected, tracker.state.status)
    }

    @Test
    fun bluetoothOffHasPlainText() {
        val state = NearbyLinkState.bluetoothOff()
        assertEquals(NearbyStatus.BluetoothOff, state.status)
        assertTrue(state.headline.contains("Bluetooth"))
        assertTrue(state.detail.isNotBlank())
    }

    @Test
    fun deniedPermissionExplainsWhy() {
        val state = NearbyLinkState.permissionDenied(listOf("BLUETOOTH_SCAN", "BLUETOOTH_CONNECT"))
        assertEquals(NearbyStatus.PermissionDenied, state.status)
        assertTrue(state.headline.isNotBlank())
        assertTrue(state.detail.isNotBlank())
    }

    @Test
    fun phoneWithoutTheAppIsExplained() {
        val state = NearbyLinkState.incompatible("Ana")
        assertEquals(NearbyStatus.Incompatible, state.status)
        assertTrue(state.detail.contains("Messenger Pro"))
    }

    @Test
    fun phoneWithoutBluetoothIsExplained() {
        val state = NearbyLinkState.noBluetooth()
        assertEquals(NearbyStatus.Failed, state.status)
        assertTrue(state.headline.contains("no Bluetooth"))
    }

    @Test
    fun blankPeerNameGetsAFriendlyLabel() {
        val tracker = NearbyLinkTracker()
        tracker.connected("")
        assertEquals("Connected to The other phone", tracker.state.headline)
    }

    @Test
    fun scanningStateIsNotConnected() {
        val tracker = NearbyLinkTracker()
        tracker.scanning()
        assertEquals(NearbyStatus.Scanning, tracker.state.status)
        assertFalse(tracker.state.isConnected)
    }
}
