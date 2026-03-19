package com.fitnessplanner.data.local.prefs

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

private val Context.dataStore by preferencesDataStore(name = "auth_prefs")

@Singleton
class TokenStore @Inject constructor(
    @ApplicationContext private val context: Context,
) {
    companion object {
        private val ACCESS_TOKEN = stringPreferencesKey("access_token")
        private val REFRESH_TOKEN = stringPreferencesKey("refresh_token")
        private val USER_ID = stringPreferencesKey("user_id")
        private val USER_EMAIL = stringPreferencesKey("user_email")
        private val USER_NAME = stringPreferencesKey("user_name")
        private val DEVICE_ID = stringPreferencesKey("device_id")
        private val SERVER_URL = stringPreferencesKey("server_url")
        private val SYNC_INTERVAL_MINUTES = longPreferencesKey("sync_interval_minutes")
        private val LAST_READ_TIMESTAMP = longPreferencesKey("last_read_timestamp")
        private val AUTO_SYNC_ENABLED = stringPreferencesKey("auto_sync_enabled")
    }

    val isLoggedIn: Flow<Boolean> = context.dataStore.data.map { prefs ->
        prefs[ACCESS_TOKEN] != null
    }

    suspend fun getAccessToken(): String? =
        context.dataStore.data.first()[ACCESS_TOKEN]

    suspend fun getRefreshToken(): String? =
        context.dataStore.data.first()[REFRESH_TOKEN]

    suspend fun getUserId(): String? =
        context.dataStore.data.first()[USER_ID]

    suspend fun getDeviceId(): String? =
        context.dataStore.data.first()[DEVICE_ID]

    suspend fun getServerUrl(): String =
        context.dataStore.data.first()[SERVER_URL] ?: "http://10.0.2.2:3000"

    suspend fun getSyncIntervalMinutes(): Long =
        context.dataStore.data.first()[SYNC_INTERVAL_MINUTES] ?: 60L

    val syncIntervalFlow: Flow<Long> = context.dataStore.data.map { prefs ->
        prefs[SYNC_INTERVAL_MINUTES] ?: 60L
    }

    suspend fun getLastReadTimestamp(): Long =
        context.dataStore.data.first()[LAST_READ_TIMESTAMP] ?: 0L

    suspend fun isAutoSyncEnabled(): Boolean =
        context.dataStore.data.first()[AUTO_SYNC_ENABLED] != "false"

    suspend fun saveTokens(accessToken: String, refreshToken: String) {
        context.dataStore.edit { prefs ->
            prefs[ACCESS_TOKEN] = accessToken
            prefs[REFRESH_TOKEN] = refreshToken
        }
    }

    suspend fun saveUser(userId: String, email: String, name: String?) {
        context.dataStore.edit { prefs ->
            prefs[USER_ID] = userId
            prefs[USER_EMAIL] = email
            name?.let { prefs[USER_NAME] = it }
        }
    }

    suspend fun saveDeviceId(deviceId: String) {
        context.dataStore.edit { prefs ->
            prefs[DEVICE_ID] = deviceId
        }
    }

    suspend fun saveServerUrl(url: String) {
        context.dataStore.edit { prefs ->
            prefs[SERVER_URL] = url
        }
    }

    suspend fun saveSyncInterval(minutes: Long) {
        context.dataStore.edit { prefs ->
            prefs[SYNC_INTERVAL_MINUTES] = minutes
        }
    }

    suspend fun saveLastReadTimestamp(timestamp: Long) {
        context.dataStore.edit { prefs ->
            prefs[LAST_READ_TIMESTAMP] = timestamp
        }
    }

    suspend fun saveAutoSyncEnabled(enabled: Boolean) {
        context.dataStore.edit { prefs ->
            prefs[AUTO_SYNC_ENABLED] = if (enabled) "true" else "false"
        }
    }

    suspend fun clearAll() {
        context.dataStore.edit { it.clear() }
    }
}
