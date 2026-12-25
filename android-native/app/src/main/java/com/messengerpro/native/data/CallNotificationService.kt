package com.messengerpro.app.data

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.messengerpro.app.MainActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

class CallNotificationService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var ws: WebSocketClient? = null

    override fun onCreate() {
        super.onCreate()
        createChannels()
        startForeground(FOREGROUND_ID, foregroundNotification())
        val session = SessionStore(applicationContext)
        val token = session.accessToken ?: ""
        if (token.isNotBlank()) {
            val client = WebSocketClient(session.baseUrl, token) { event, payload ->
                if (event == "call:incoming") {
                    try {
                        val obj = Api.json.parseToJsonElement(payload).jsonObject
                        val callId = obj["callId"]?.jsonPrimitive?.content ?: return@WebSocketClient
                        val callerId = obj["callerId"]?.jsonPrimitive?.content ?: ""
                        val callerName = obj["callerName"]?.jsonPrimitive?.content ?: "Caller"
                        val callType = obj["callType"]?.jsonPrimitive?.content ?: "voice"
                        postIncomingCall(callId, callerId, callerName, callType)
                    } catch (_: Exception) { }
                }
            }
            ws = client
            client.connect()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_DECLINE) {
            val callId = intent.getStringExtra(EXTRA_CALL_ID)
            if (!callId.isNullOrBlank()) {
                scope.launch {
                    try {
                        val session = SessionStore(applicationContext)
                        Api.patch(session, "/api/calls/$callId", "{\"status\":\"rejected\"}")
                    } catch (_: Exception) { }
                }
                NotificationManagerCompat.from(this).cancel(callId.hashCode())
            }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        ws?.close()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(NotificationChannel(CHANNEL_ID, "Incoming calls", NotificationManager.IMPORTANCE_HIGH).apply {
                enableVibration(true)
                setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), null)
            })
            manager.createNotificationChannel(NotificationChannel(FOREGROUND_CHANNEL, "Messenger Pro service", NotificationManager.IMPORTANCE_LOW))
        }
    }

    private fun foregroundNotification() = NotificationCompat.Builder(this, FOREGROUND_CHANNEL)
        .setContentTitle("Messenger Pro")
        .setContentText("Listening for calls")
        .setSmallIcon(android.R.drawable.ic_menu_call)
        .setOngoing(true)
        .build()

    private fun postIncomingCall(callId: String, callerId: String, callerName: String, callType: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            androidx.core.content.ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED
        ) return

        val acceptIntent = Intent(this, MainActivity::class.java).apply {
            putExtra("incomingCallId", callId)
            putExtra("incomingCallerId", callerId)
            putExtra("incomingCallerName", callerName)
            putExtra("incomingCallType", callType)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val acceptPending = PendingIntent.getActivity(this, callId.hashCode(), acceptIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

        val declineIntent = Intent(this, CallNotificationService::class.java).apply {
            action = ACTION_DECLINE
            putExtra(EXTRA_CALL_ID, callId)
        }
        val declinePending = PendingIntent.getService(this, callId.hashCode() + 1, declineIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Incoming $callType call")
            .setContentText(callerName)
            .setSmallIcon(android.R.drawable.ic_menu_call)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setFullScreenIntent(acceptPending, true)
            .setContentIntent(acceptPending)
            .addAction(android.R.drawable.ic_menu_call, "Accept", acceptPending)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Decline", declinePending)
            .setOngoing(true)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
            .setVibrate(longArrayOf(0, 1000, 500, 1000))
            .build()

        NotificationManagerCompat.from(this).notify(callId.hashCode(), notification)
    }

    companion object {
        const val CHANNEL_ID = "mp_incoming_calls"
        const val FOREGROUND_CHANNEL = "mp_call_service"
        const val FOREGROUND_ID = 2001
        const val ACTION_DECLINE = "com.messengerpro.app.DECLINE_CALL"
        const val EXTRA_CALL_ID = "callId"
    }
}
