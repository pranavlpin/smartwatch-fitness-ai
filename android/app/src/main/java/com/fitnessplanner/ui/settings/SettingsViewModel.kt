package com.fitnessplanner.ui.settings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.fitnessplanner.data.local.prefs.TokenStore
import com.fitnessplanner.data.repository.AuthRepository
import com.fitnessplanner.data.repository.SyncRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SettingsUiState(
    val serverUrl: String = "http://10.0.2.2:3000",
    val syncIntervalMinutes: Long = 60,
    val autoSyncEnabled: Boolean = true,
    val pendingCount: Int = 0,
)

@HiltViewModel
class SettingsViewModel @Inject constructor(
    private val tokenStore: TokenStore,
    private val syncRepository: SyncRepository,
    private val authRepository: AuthRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow(SettingsUiState())
    val uiState: StateFlow<SettingsUiState> = _uiState

    fun load() {
        viewModelScope.launch {
            val serverUrl = tokenStore.getServerUrl()
            val interval = tokenStore.getSyncIntervalMinutes()
            val autoSync = tokenStore.isAutoSyncEnabled()
            val pending = syncRepository.getPendingCount()

            _uiState.value = SettingsUiState(
                serverUrl = serverUrl,
                syncIntervalMinutes = interval,
                autoSyncEnabled = autoSync,
                pendingCount = pending,
            )
        }
    }

    fun updateServerUrl(url: String) {
        _uiState.update { it.copy(serverUrl = url) }
        viewModelScope.launch { tokenStore.saveServerUrl(url) }
    }

    fun updateSyncInterval(minutes: Long) {
        _uiState.update { it.copy(syncIntervalMinutes = minutes) }
        viewModelScope.launch { syncRepository.updateSyncInterval(minutes) }
    }

    fun toggleAutoSync(enabled: Boolean) {
        _uiState.update { it.copy(autoSyncEnabled = enabled) }
        viewModelScope.launch {
            tokenStore.saveAutoSyncEnabled(enabled)
            if (enabled) {
                syncRepository.startSync()
            } else {
                syncRepository.stopSync()
            }
        }
    }

    fun clearQueue() {
        viewModelScope.launch {
            syncRepository.clearQueue()
            _uiState.update { it.copy(pendingCount = 0) }
        }
    }

    fun logout() {
        viewModelScope.launch {
            syncRepository.stopSync()
            authRepository.logout()
        }
    }
}
