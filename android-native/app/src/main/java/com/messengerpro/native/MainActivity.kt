package com.messengerpro.native

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.messengerpro.native.data.SessionStore
import com.messengerpro.native.data.UserProfile
import com.messengerpro.native.data.UserSettings
import com.messengerpro.native.ui.screens.ChatListScreen
import com.messengerpro.native.ui.screens.ConversationScreen
import com.messengerpro.native.ui.screens.OtpScreen
import com.messengerpro.native.ui.screens.PhoneScreen
import com.messengerpro.native.ui.screens.SettingsScreen
import com.messengerpro.native.ui.theme.MessengerTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val session = SessionStore(applicationContext)
        setContent {
            var dark by remember { mutableStateOf(false) }
            MessengerTheme(darkTheme = dark) {
                Surface {
                    AppNav(session, onDarkChange = { dark = it })
                }
            }
        }
    }
}

@Composable
fun AppNav(session: SessionStore, onDarkChange: (Boolean) -> Unit) {
    val nav = rememberNavController()
    var user by remember { mutableStateOf<UserProfile?>(null) }
    var settings by remember { mutableStateOf<UserSettings?>(null) }
    var token by remember { mutableStateOf(session.accessToken) }

    // Determine start destination
    val start = "phone"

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
                nav.navigate("chats") { popUpTo("phone") { inclusive = true } }
            })
        }
        composable("chats") {
            if (user == null) {
                // Should not happen; fallback
            }
            ChatListScreen(
                session = session,
                user = user!!,
                onOpenConversation = { convId, title -> nav.navigate("conv/${android.net.Uri.encode(convId)}/${android.net.Uri.encode(title)}") },
                onOpenSettings = { nav.navigate("settings") },
            )
        }
        composable("conv/{convId}/{title}", arguments = listOf(
            navArgument("convId") { type = NavType.StringType },
            navArgument("title") { type = NavType.StringType },
        )) { back ->
            val convId = android.net.Uri.decode(back.arguments?.getString("convId") ?: "")
            val title = android.net.Uri.decode(back.arguments?.getString("title") ?: "")
            ConversationScreen(session = session, conversationId = convId, title = title, onBack = { nav.popBackStack() })
        }
        composable("settings") {
            SettingsScreen(session = session, user = user, settings = settings, onDarkChange = onDarkChange, onSignOut = {
                session.clear(); token = null; user = null
                nav.navigate("phone") { popUpTo(0) { inclusive = true } }
            }, onBack = { nav.popBackStack() })
        }
    }
}
