package com.messengerpro.app.data

import com.messengerpro.app.MainActivity
import com.messengerpro.app.data.ConversationsResponse

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class MessageNotificationService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var pollJob: Job? = null
    private val lastUnread = mutableMapOf<String, Int>()
    private var baselineReady = false

    override fun onCreate() {
        super.onCreate()
        createChannels()
        startForeground(FOREGROUND_ID, foregroundNotification())
        pollJob = scope.launch {
            while (isActive) {
                if (SessionStore(applicationContext).notificationsEnabled) {
                    poll()
                }
                delay(60000)
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_STICKY

    override fun onDestroy() {
        pollJob?.cancel()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(NotificationChannel(CHANNEL_ID, "Messages", NotificationManager.IMPORTANCE_DEFAULT))
            manager.createNotificationChannel(NotificationChannel(FOREGROUND_CHANNEL, "Messenger Pro service", NotificationManager.IMPORTANCE_LOW))
        }
    }

    private fun foregroundNotification() = NotificationCompat.Builder(this, FOREGROUND_CHANNEL)
        .setContentTitle("Messenger Pro")
        .setContentText("Checking for new messages")
        .setSmallIcon(android.R.drawable.stat_notify_chat)
        .setOngoing(true)
        .build()

    private suspend fun poll() {
        val session = SessionStore(applicationContext)
        if (session.accessToken.isNullOrBlank()) return
        try {
            val resp = Api.get(session, "/api/conversations")
            val convs = Api.json.decodeFromString<ConversationsResponse>(resp).conversations
            if (!baselineReady) {
                convs.forEach { lastUnread[it.id] = it.unread_count }
                baselineReady = true
                return
            }
            convs.forEach { c ->
                val previous = lastUnread[c.id] ?: 0
                if (c.unread_count > previous) {
                    postMessageNotification(c.id, c.title, c.unread_count)
                }
                lastUnread[c.id] = c.unread_count
            }
        } catch (_: Exception) { }
    }

    private fun postMessageNotification(convId: String, title: String, unread: Int) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            androidx.core.content.ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED
        ) return
        val intent = Intent(this, MainActivity::class.java).apply {
            putExtra("convId", convId)
            putExtra("title", title)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pending = PendingIntent.getActivity(this, convId.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("New message in $title")
            .setContentText("You have $unread unread message(s)")
            .setSmallIcon(android.R.drawable.stat_notify_chat)
            .setContentIntent(pending)
            .setAutoCancel(true)
            .build()
        NotificationManagerCompat.from(this).notify(convId.hashCode(), notification)
    }

    companion object {
        const val CHANNEL_ID = "mp_messages"
        const val FOREGROUND_CHANNEL = "mp_service"
        const val FOREGROUND_ID = 1001
    }
}
