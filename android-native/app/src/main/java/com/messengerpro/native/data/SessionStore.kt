package com.messengerpro.app.data

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.serialization.encodeToString
import com.messengerpro.app.data.UserProfile
import com.messengerpro.app.data.UserSettings

class SessionStore(context: Context) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()

    private val prefs = EncryptedSharedPreferences.create(
        context,
        "mp_session",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    var accessToken: String?
        get() = prefs.getString("access_token", null)
        set(value) {
            prefs.edit().apply {
                if (value == null) remove("access_token") else putString("access_token", value)
            }.apply()
        }

    var currentUserId: String?
        get() = prefs.getString("current_user_id", null)
        set(value) {
            prefs.edit().apply {
                if (value == null) remove("current_user_id") else putString("current_user_id", value)
            }.apply()
        }

    var baseUrl: String
        get() = prefs.getString("base_url", "https://messenger-pro-web.onrender.com") ?: "https://messenger-pro-web.onrender.com"
        set(value) = prefs.edit().putString("base_url", value).apply()

    var userProfileJson: String?
        get() = prefs.getString("user_profile", null)
        set(value) {
            prefs.edit().apply {
                if (value == null) remove("user_profile") else putString("user_profile", value)
            }.apply()
        }

    var userSettingsJson: String?
        get() = prefs.getString("user_settings", null)
        set(value) {
            prefs.edit().apply {
                if (value == null) remove("user_settings") else putString("user_settings", value)
            }.apply()
        }

    var darkMode: String?
        get() = prefs.getString("dark_mode", null)
        set(value) {
            prefs.edit().apply {
                if (value == null) remove("dark_mode") else putString("dark_mode", value)
            }.apply()
        }

    var notificationsEnabled: Boolean
        get() = prefs.getBoolean("notifications_enabled", true)
        set(value) = prefs.edit().putBoolean("notifications_enabled", value).apply()

    fun clear() {
        prefs.edit().clear().apply()
    }
}
