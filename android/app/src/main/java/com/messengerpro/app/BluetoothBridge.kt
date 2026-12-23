package com.messengerpro.app

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.os.Build
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.UUID

class BluetoothBridge(private val context: Context, private val webView: WebView) {

    companion object {
        val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
    }

    private var adapter: BluetoothAdapter? = null
    private var socket: BluetoothSocket? = null
    private var readerThread: Thread? = null
    @Volatile private var running = false

    init {
        try {
            val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
            adapter = manager?.adapter ?: BluetoothAdapter.getDefaultAdapter()
        } catch (e: Exception) {
            adapter = null
        }
    }

    private fun hasConnectPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            context.checkSelfPermission(android.Manifest.permission.BLUETOOTH_CONNECT) == android.content.pm.PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    @JavascriptInterface
    fun isAvailable(): Boolean = adapter != null

    @JavascriptInterface
    fun isEnabled(): Boolean {
        return try {
            adapter?.isEnabled == true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun startDiscovery(): Boolean {
        return try {
            if (adapter == null || !isEnabled()) return false
            if (!hasConnectPermission()) return false
            adapter?.startDiscovery() == true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun stopDiscovery(): Boolean {
        return try {
            adapter?.cancelDiscovery() == true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun getDevices(): String {
        val arr = JSONArray()
        if (adapter == null || !hasConnectPermission()) return arr.toString()
        try {
            for (d in adapter!!.bondedDevices) {
                val o = JSONObject()
                o.put("address", d.address ?: "")
                o.put("name", d.name ?: "Unknown device")
                arr.put(o)
            }
        } catch (e: Exception) {
            // ignore
        }
        return arr.toString()
    }

    @JavascriptInterface
    fun connect(address: String): Boolean {
        return try {
            if (adapter == null || !isEnabled() || !hasConnectPermission()) return false
            adapter?.cancelDiscovery()
            val device: BluetoothDevice? = adapter!!.getRemoteDevice(address)
            val s = device?.createRfcommSocketToServiceRecord(SPP_UUID)
            s?.connect()
            socket = s
            running = true
            readerThread = Thread {
                val input = s?.inputStream
                val buf = ByteArray(1024)
                while (running) {
                    try {
                        val n = input?.read(buf) ?: -1
                        if (n <= 0) break
                        val text = String(buf, 0, n)
                        val safe = text.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n")
                        webView.post {
                            webView.evaluateJavascript("window.onBtMessage && window.onBtMessage('{\"id\":\"rx\",\"from\":\"peer\",\"text\":\"$safe\",\"ts\":${System.currentTimeMillis()}}')", null)
                        }
                    } catch (e: IOException) {
                        break
                    }
                }
            }
            readerThread?.start()
            webView.post { webView.evaluateJavascript("window.onBtStatus && window.onBtStatus('connected')", null) }
            true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun send(text: String): Boolean {
        return try {
            val out = socket?.outputStream ?: return false
            out.write((text + "\n").toByteArray())
            out.flush()
            true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun disconnect() {
        running = false
        try { socket?.close() } catch (e: Exception) { }
        socket = null
        try { readerThread?.interrupt() } catch (e: Exception) { }
        readerThread = null
        webView.post { webView.evaluateJavascript("window.onBtStatus && window.onBtStatus('disconnected')", null) }
    }
}
