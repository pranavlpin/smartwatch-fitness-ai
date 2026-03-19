package com.fitnessplanner.ui.dashboard

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.fitnessplanner.data.local.prefs.TokenStore
import com.fitnessplanner.data.repository.SyncRepository
import com.fitnessplanner.health.HealthConnectReader
import com.fitnessplanner.worker.SyncWorker
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class DashboardUiState(
    val isSyncing: Boolean = false,
    val lastSyncTime: String? = null,
    val pendingCount: Int = 0,
    val syncIntervalLabel: String = "1 hour",
    val healthConnectAvailable: Boolean = false,
    val hasPermissions: Boolean = false,
    val motivationalMessage: String? = null,
    val messageType: String? = null,
    val adherenceScore: Int? = null,
)

@HiltViewModel
class DashboardViewModel @Inject constructor(
    private val syncRepository: SyncRepository,
    private val tokenStore: TokenStore,
    private val healthConnectReader: HealthConnectReader,
) : ViewModel() {

    private val _uiState = MutableStateFlow(DashboardUiState())
    val uiState: StateFlow<DashboardUiState> = _uiState

    fun initialize() {
        viewModelScope.launch {
            val pendingCount = syncRepository.getPendingCount()
            val interval = tokenStore.getSyncIntervalMinutes()
            val intervalLabel = when (interval) {
                30L -> "30 minutes"
                60L -> "1 hour"
                120L -> "2 hours"
                240L -> "4 hours"
                else -> "$interval minutes"
            }

            val available = healthConnectReader.isAvailable()
            val hasPerms = if (available) healthConnectReader.hasPermissions() else false

            _uiState.update {
                it.copy(
                    pendingCount = pendingCount,
                    syncIntervalLabel = intervalLabel,
                    healthConnectAvailable = available,
                    hasPermissions = hasPerms,
                )
            }

            // Start sync if auto-sync is enabled
            if (tokenStore.isAutoSyncEnabled()) {
                syncRepository.startSync()
            }
        }
    }

    fun triggerManualSync() {
        viewModelScope.launch {
            _uiState.update { it.copy(isSyncing = true) }
            try {
                syncRepository.startSync()
                val pendingCount = syncRepository.getPendingCount()
                _uiState.update {
                    it.copy(
                        isSyncing = false,
                        pendingCount = pendingCount,
                        lastSyncTime = java.text.SimpleDateFormat("HH:mm", java.util.Locale.getDefault())
                            .format(java.util.Date()),
                    )
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(isSyncing = false) }
            }
        }
    }

    fun requestPermissions() {
        // In a real app, this would launch the Health Connect permission flow
        // For now, just refresh the state
        viewModelScope.launch {
            val hasPerms = healthConnectReader.hasPermissions()
            _uiState.update { it.copy(hasPermissions = hasPerms) }
        }
    }
}
