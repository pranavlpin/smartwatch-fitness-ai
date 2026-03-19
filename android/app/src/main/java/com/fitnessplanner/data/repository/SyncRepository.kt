package com.fitnessplanner.data.repository

import android.content.Context
import android.os.Build
import com.fitnessplanner.data.local.db.MetricDao
import com.fitnessplanner.data.local.prefs.TokenStore
import com.fitnessplanner.data.remote.api.HealthApi
import com.fitnessplanner.data.remote.dto.DeviceRequest
import com.fitnessplanner.worker.ReminderWorker
import com.fitnessplanner.worker.SyncWorker
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class SyncRepository @Inject constructor(
    @ApplicationContext private val context: Context,
    private val tokenStore: TokenStore,
    private val healthApi: HealthApi,
    private val metricDao: MetricDao,
) {
    suspend fun registerDevice(): Result<String> {
        return try {
            val request = DeviceRequest(
                deviceType = "SMARTWATCH",
                manufacturer = Build.MANUFACTURER,
                model = Build.MODEL,
                osVersion = "Android ${Build.VERSION.RELEASE}",
            )
            val response = healthApi.registerDevice(request)
            if (response.isSuccessful) {
                val deviceId = response.body()!!.device.id
                tokenStore.saveDeviceId(deviceId)
                Result.success(deviceId)
            } else {
                Result.failure(Exception("Device registration failed: ${response.code()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun startSync() {
        val interval = tokenStore.getSyncIntervalMinutes()
        SyncWorker.enqueue(context, interval)
        ReminderWorker.enqueue(context)
    }

    suspend fun stopSync() {
        SyncWorker.cancel(context)
    }

    suspend fun updateSyncInterval(minutes: Long) {
        tokenStore.saveSyncInterval(minutes)
        // Re-enqueue with new interval
        SyncWorker.enqueue(context, minutes)
    }

    suspend fun getPendingCount(): Int = metricDao.getPendingCount()

    suspend fun clearQueue() = metricDao.clearAll()
}
