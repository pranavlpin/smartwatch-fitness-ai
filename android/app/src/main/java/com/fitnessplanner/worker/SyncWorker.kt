package com.fitnessplanner.worker

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.BatteryManager
import androidx.core.app.NotificationCompat
import androidx.hilt.work.HiltWorker
import androidx.work.*
import com.fitnessplanner.R
import com.fitnessplanner.data.local.db.MetricDao
import com.fitnessplanner.data.local.prefs.TokenStore
import com.fitnessplanner.data.remote.api.HealthApi
import com.fitnessplanner.data.remote.dto.HealthSyncRequest
import com.fitnessplanner.data.remote.dto.MetricDto
import com.fitnessplanner.health.HealthConnectReader
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import java.util.concurrent.TimeUnit

@HiltWorker
class SyncWorker @AssistedInject constructor(
    @Assisted context: Context,
    @Assisted params: WorkerParameters,
    private val healthConnectReader: HealthConnectReader,
    private val metricDao: MetricDao,
    private val healthApi: HealthApi,
    private val tokenStore: TokenStore,
) : CoroutineWorker(context, params) {

    companion object {
        const val WORK_NAME = "health_sync_worker"
        private const val CHANNEL_ID = "sync_notifications"
        private const val NOTIFICATION_ID = 1001

        fun buildWorkRequest(intervalMinutes: Long): PeriodicWorkRequest {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            return PeriodicWorkRequestBuilder<SyncWorker>(
                intervalMinutes, TimeUnit.MINUTES,
                (intervalMinutes / 4).coerceAtLeast(5), TimeUnit.MINUTES, // flex interval
            )
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.HOURS)
                .build()
        }

        fun enqueue(context: Context, intervalMinutes: Long) {
            val request = buildWorkRequest(intervalMinutes)
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.UPDATE,
                request,
            )
        }

        fun cancel(context: Context) {
            WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME)
        }
    }

    override suspend fun doWork(): Result {
        return try {
            // Step 1: Read new metrics from Health Connect
            if (healthConnectReader.isAvailable() && healthConnectReader.hasPermissions()) {
                val newMetrics = healthConnectReader.readMetricsSinceLastSync()
                if (newMetrics.isNotEmpty()) {
                    metricDao.insertAll(newMetrics)
                }
            }

            // Step 2: Get pending metrics from queue
            val pending = metricDao.getPendingBatch(500)
            if (pending.isEmpty()) return Result.success()

            // Step 3: Get battery level
            val batteryManager = applicationContext.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
            val batteryLevel = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)

            // Step 4: Build and send sync request
            val deviceId = tokenStore.getDeviceId()
            val request = HealthSyncRequest(
                deviceId = deviceId,
                metrics = pending.map { metric ->
                    MetricDto(
                        timestamp = metric.timestamp,
                        steps = metric.steps,
                        heartRate = metric.heartRate,
                        calories = metric.calories,
                        distanceM = metric.distanceM,
                        activeMinutes = metric.activeMinutes,
                        floorsClimbed = metric.floorsClimbed,
                        stressScore = metric.stressScore,
                        spo2 = metric.spo2,
                        skinTemperature = metric.skinTemperature,
                        batteryLevel = batteryLevel,
                    )
                },
            )

            val response = healthApi.syncMetrics(request)

            if (response.isSuccessful) {
                val body = response.body()
                if (body != null) {
                    // Mark metrics as synced
                    val syncedIds = pending.map { it.id }
                    metricDao.markSynced(syncedIds)

                    // Step 5: Show motivational notification if available
                    body.planStatus?.let { status ->
                        showMotivationalNotification(status.motivationalMessage, status.messageType)
                    }

                    // Cleanup old synced records (older than 7 days)
                    val sevenDaysAgo = System.currentTimeMillis() - (7 * 24 * 60 * 60 * 1000L)
                    metricDao.deleteOlderThan(sevenDaysAgo)
                }
                Result.success()
            } else if (response.code() == 401) {
                // Auth failed — will be retried after interceptor refreshes token
                Result.retry()
            } else {
                metricDao.markFailed(pending.map { it.id })
                Result.retry()
            }
        } catch (e: Exception) {
            Result.retry()
        }
    }

    private fun showMotivationalNotification(message: String, messageType: String) {
        val notificationManager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        // Create channel
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Fitness Motivation",
            NotificationManager.IMPORTANCE_DEFAULT,
        ).apply {
            description = "Motivational messages from your fitness plan"
        }
        notificationManager.createNotificationChannel(channel)

        val icon = when (messageType) {
            "celebration" -> android.R.drawable.star_on
            "encouragement" -> android.R.drawable.ic_media_play
            "rest_reminder" -> android.R.drawable.ic_lock_idle_low_battery
            else -> android.R.drawable.ic_dialog_info
        }

        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
            .setSmallIcon(icon)
            .setContentTitle("Fitness Planner")
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .build()

        notificationManager.notify(NOTIFICATION_ID, notification)
    }
}
