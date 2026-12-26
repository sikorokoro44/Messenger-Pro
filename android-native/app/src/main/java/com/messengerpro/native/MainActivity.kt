package com.messengerpro.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.messengerpro.app.data.Api
import com.messengerpro.app.data.RefreshResponse
import com.messengerpro.app.data.SessionStore
import com.messengerpro.app.data.UserProfile
import com.messengerpro.app.data.UserSettings
import com.messengerpro.app.ui.screens.CallsScreen
import com.messengerpro.app.ui.screens.ChatListScreen
import com.messengerpro.app.ui.screens.CommunitiesScreen
import com.messengerpro.app.ui.screens.ContactsScreen
import com.messengerpro.app.ui.screens.TasksScreen
import com.messengerpro.app.ui.screens.VoiceRoomsScreen
import com.messengerpro.app.ui.screens.ConversationScreen
import com.messengerpro.app.ui.screens.CreateGroupScreen
import com.messengerpro.app.ui.screens.AirtimeScreen
import com.messengerpro.app.ui.screens.MomoScreen
import com.messengerpro.app.ui.screens.NearbyScreen
import com.messengerpro.app.ui.screens.OtpScreen
import com.messengerpro.app.ui.screens.PhoneScreen
import com.messengerpro.app.ui.screens.ProfileScreen
import com.messengerpro.app.ui.screens.SearchScreen
import com.messengerpro.app.ui.screens.SettingsScreen
import com.messengerpro.app.ui.screens.StatusScreen
import com.messengerpro.app.ui.theme.MessengerTheme
import androidx.compose.runtime.rememberCoroutineScope
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString

class MainActivity : ComponentActivity() {
    companion object {
        var pendingConversationId: String? = null
        var pendingConversationTitle: String? = null
        var pendingIncomingCallId: String? = null
        var pendingIncomingCallerId: String? = null
        var pendingIncomingCallerName: String? = null
        var pendingIncomingCallType: String? = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleIntent(intent)
        val session = SessionStore(applicationContext)
        if (session.notificationsEnabled) {
            startForegroundService(Intent(this, com.messengerpro.app.data.MessageNotificationService::class.java))
            startForegroundService(Intent(this, com.messengerpro.app.data.CallNotificationService::class.java))
        }
        setContent {
            val systemDark = isSystemInDarkTheme()
            val initialDark = when (session.darkMode) {
                "dark" -> true
                "light" -> false
                else -> systemDark
            }
            var dark by remember { mutableStateOf(initialDark) }
            MessengerTheme(darkTheme = dark) {
                Surface {
                    AppNav(session, onDarkChange = { dark = it })
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        val convId = intent?.getStringExtra("convId")
        if (!convId.isNullOrBlank()) {
            pendingConversationId = convId
            pendingConversationTitle = intent.getStringExtra("title") ?: "Chat"
        }
        val callId = intent?.getStringExtra("incomingCallId")
        if (!callId.isNullOrBlank()) {
            pendingIncomingCallId = callId
            pendingIncomingCallerId = intent.getStringExtra("incomingCallerId") ?: ""
            pendingIncomingCallerName = intent.getStringExtra("incomingCallerName") ?: "Caller"
            pendingIncomingCallType = intent.getStringExtra("incomingCallType") ?: "voice"
        }
    }
}

@Composable
fun AppNav(session: SessionStore, onDarkChange: (Boolean) -> Unit) {
    val nav = rememberNavController()
    var user by remember { mutableStateOf<UserProfile?>(loadUser(session)) }
    var settings by remember { mutableStateOf<UserSettings?>(loadSettings(session)) }
    var token by remember { mutableStateOf(session.accessToken) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        val pid = MainActivity.pendingConversationId
        if (!pid.isNullOrBlank()) {
            val title = MainActivity.pendingConversationTitle ?: "Chat"
            MainActivity.pendingConversationId = null
            MainActivity.pendingConversationTitle = null
            nav.navigate("conv/${android.net.Uri.encode(pid)}/${android.net.Uri.encode(title)}")
        }
        val callId = MainActivity.pendingIncomingCallId
        if (!callId.isNullOrBlank()) {
            MainActivity.pendingIncomingCallId = null
            nav.navigate("calls")
        }
    }

    val start = if (token.isNullOrBlank()) "phone" else "chats"

    LaunchedEffect(token) {
        if (!token.isNullOrBlank() && user == null) {
            scope.launch {
                try {
                    val resp = Api.post(session, "/api/auth/refresh", "{}")
                    val parsed = Api.json.decodeFromString<RefreshResponse>(resp)
                    token = parsed.accessToken
                    user = parsed.user
                    settings = parsed.settings
                    session.accessToken = parsed.accessToken
                    session.currentUserId = parsed.user.id
                    session.userProfileJson = Api.json.encodeToString(parsed.user)
                    session.userSettingsJson = Api.json.encodeToString(parsed.settings)
                } catch (e: Exception) {
                    session.clear()
                    token = null
                    user = null
                    settings = null
                    nav.navigate("phone") { popUpTo(0) { inclusive = true } }
                }
            }
        }
    }

    NavHost(navController = nav, startDestination = start) {
        composable("phone") {
            PhoneScreen(session, onOtpSent = { otpId, phone ->
                nav.navigate("otp/${android.net.Uri.encode(otpId)}/${android.net.Uri.encode(phone)}")
            })
        }
        composable("otp/{otpId}/{phoneE164}", arguments = listOf(
            navArgument("otpId") { type = NavType.StringType },
            navArgument("phoneE164") { type = NavType.StringType },
        )) { back ->
            val otpId = android.net.Uri.decode(back.arguments?.getString("otpId") ?: "")
            val phone = android.net.Uri.decode(back.arguments?.getString("phoneE164") ?: "")
            OtpScreen(session, otpId, phone, onVerified = { t, u, s ->
                token = t; user = u; settings = s
                session.accessToken = t
                session.currentUserId = u.id
                session.userProfileJson = Api.json.encodeToString(u)
                session.userSettingsJson = Api.json.encodeToString(s)
                nav.navigate("chats") { popUpTo("phone") { inclusive = true } }
            })
        }
        composable("chats") {
            val u = user
            if (u == null) {
                // Fallback: shouldn't happen with restored session
            } else {
                ChatListScreen(
                    session = session,
                    user = u,
                    onOpenConversation = { convId, title -> nav.navigate("conv/${android.net.Uri.encode(convId)}/${android.net.Uri.encode(title)}") },
                    onOpenSettings = { nav.navigate("settings") },
                    onOpenCalls = { nav.navigate("calls") },
                    onOpenSearch = { nav.navigate("search") },
                    onOpenContacts = { nav.navigate("contacts") },
                    onOpenStatus = { nav.navigate("status") },
                    onOpenProfile = { nav.navigate("profile") },
                    onOpenCreateGroup = { nav.navigate("createGroup") },
                    onOpenVoiceRooms = { nav.navigate("voiceRooms") },
                    onOpenCommunities = { nav.navigate("communities") },
                    onOpenTasks = { nav.navigate("tasks") },
                    onOpenNearby = { nav.navigate("nearby") },
                    onOpenMoney = { nav.navigate("momo") },
                    onOpenAirtime = { nav.navigate("airtime") },
                )
            }
        }
        composable("conv/{convId}/{title}", arguments = listOf(
            navArgument("convId") { type = NavType.StringType },
            navArgument("title") { type = NavType.StringType },
        )) { back ->
            val convId = android.net.Uri.decode(back.arguments?.getString("convId") ?: "")
            val title = android.net.Uri.decode(back.arguments?.getString("title") ?: "")
            ConversationScreen(
                session = session,
                conversationId = convId,
                title = title,
                onBack = { nav.popBackStack() },
                onOpenMomo = { nav.navigate("momoChat/${android.net.Uri.encode(convId)}/${android.net.Uri.encode(title)}") },
                onOpenAirtime = { nav.navigate("airtimeChat/${android.net.Uri.encode(convId)}/${android.net.Uri.encode(title)}") },
            )
        }
        composable("momo") {
            MomoScreen(session = session, onBack = { nav.popBackStack() })
        }
        composable("momoChat/{convId}/{title}", arguments = listOf(
            navArgument("convId") { type = NavType.StringType },
            navArgument("title") { type = NavType.StringType },
        )) { back ->
            val convId = android.net.Uri.decode(back.arguments?.getString("convId") ?: "")
            val title = android.net.Uri.decode(back.arguments?.getString("title") ?: "")
            MomoScreen(
                session = session,
                conversationId = convId,
                chatTitle = title,
                onBack = { nav.popBackStack() },
            )
        }
        composable("airtime") {
            AirtimeScreen(session = session, onBack = { nav.popBackStack() })
        }
        composable("airtimeChat/{convId}/{title}", arguments = listOf(
            navArgument("convId") { type = NavType.StringType },
            navArgument("title") { type = NavType.StringType },
        )) { back ->
            val convId = android.net.Uri.decode(back.arguments?.getString("convId") ?: "")
            val title = android.net.Uri.decode(back.arguments?.getString("title") ?: "")
            AirtimeScreen(
                session = session,
                conversationId = convId,
                chatTitle = title,
                onBack = { nav.popBackStack() },
            )
        }
        composable("nearby") {
            NearbyScreen(
                onOpenNearbyChat = { address, name ->
                    nav.navigate("nearbyChat/${android.net.Uri.encode(address)}/${android.net.Uri.encode(name)}")
                },
                onBack = { nav.popBackStack() },
            )
        }
        composable("nearbyChat/{address}/{title}", arguments = listOf(
            navArgument("address") { type = NavType.StringType },
            navArgument("title") { type = NavType.StringType },
        )) { back ->
            val address = android.net.Uri.decode(back.arguments?.getString("address") ?: "")
            val title = android.net.Uri.decode(back.arguments?.getString("title") ?: "Nearby phone")
            ConversationScreen(
                session = session,
                conversationId = "nearby:$address",
                title = title,
                onBack = { nav.popBackStack() },
                nearbyAddress = address,
            )
        }
        composable("settings") {
            SettingsScreen(session = session, user = user, settings = settings, onDarkChange = onDarkChange, onSignOut = {
                session.clear(); token = null; user = null; settings = null
                nav.navigate("phone") { popUpTo(0) { inclusive = true } }
            }, onBack = { nav.popBackStack() })
        }
        composable("profile") {
            val u = user
            if (u != null) {
                ProfileScreen(session = session, user = u, onBack = { nav.popBackStack() }, onUserUpdated = { updated -> user = updated })
            }
        }
        composable("contacts") {
            ContactsScreen(session = session, onOpenConversation = { convId, title -> nav.navigate("conv/${android.net.Uri.encode(convId)}/${android.net.Uri.encode(title)}") }, onBack = { nav.popBackStack() })
        }
        composable("search") {
            SearchScreen(session = session, onOpenConversation = { convId, title -> nav.navigate("conv/${android.net.Uri.encode(convId)}/${android.net.Uri.encode(title)}") }, onBack = { nav.popBackStack() })
        }
        composable("status") {
            StatusScreen(session = session, onBack = { nav.popBackStack() })
        }
        composable("createGroup") {
            CreateGroupScreen(session = session, onCreated = { convId, title -> nav.navigate("conv/${android.net.Uri.encode(convId)}/${android.net.Uri.encode(title)}") { popUpTo("chats") } }, onBack = { nav.popBackStack() })
        }
        composable("calls") { CallsScreen(session = session, onBack = { nav.popBackStack() }) }
        composable("voiceRooms") { VoiceRoomsScreen(session = session, onBack = { nav.popBackStack() }) }
        composable("communities") { CommunitiesScreen(session = session, onBack = { nav.popBackStack() }) }
        composable("tasks") { TasksScreen(session = session, onBack = { nav.popBackStack() }) }
    }
}

private fun loadUser(session: SessionStore): UserProfile? {
    val json = session.userProfileJson ?: return null
    return try { Api.json.decodeFromString<UserProfile>(json) } catch (_: Exception) { null }
}

private fun loadSettings(session: SessionStore): UserSettings? {
    val json = session.userSettingsJson ?: return null
    return try { Api.json.decodeFromString<UserSettings>(json) } catch (_: Exception) { null }
}