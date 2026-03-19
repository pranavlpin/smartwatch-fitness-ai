package com.fitnessplanner.worker

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.hilt.work.HiltWorker
import androidx.work.*
import com.fitnessplanner.data.remote.api.HealthApi
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import java.time.Instant
import java.util.concurrent.TimeUnit

@HiltWorker
class ReminderWorker @AssistedInject constructor(
    @Assisted context: Context,
    @Assisted params: WorkerParameters,
    private val healthApi: HealthApi,
) : CoroutineWorker(context, params) {

    companion object {
        const val WORK_NAME = "reminder_sync_worker"
        private const val CHANNEL_ID = "workout_reminders"
        private const val REMINDER_BASE_ID = 2000

        fun enqueue(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = PeriodicWorkRequestBuilder<ReminderWorker>(
                1, TimeUnit.HOURS,
                15, TimeUnit.MINUTES,
            )
                .setConstraints(constraints)
                .build()

            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request,
            )
        }
    }

    override suspend fun doWork(): Result {
        return try {
            val response = healthApi.getReminders()

            if (response.isSuccessful) {
                val reminders = response.body()?.reminders ?: emptyList()
                val alarmManager = applicationContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
                val notificationManager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

                // Create notification channel
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Workout Reminders",
                    NotificationManager.IMPORTANCE_HIGH,
                ).apply {
                    description = "Reminders for upcoming workouts"
                    enableVibration(true)
                }
                notificationManager.createNotificationChannel(channel)

                // Schedule alarms for each reminder
                reminders.forEachIndexed { index, reminder ->
                    val reminderTime = Instant.parse(reminder.reminderTime).toEpochMilli()
                    val now = System.currentTimeMillis()

                    // Only schedule future reminders
                    if (reminderTime > now) {
                        val workoutName = reminder.planWorkout.workoutType?.name ?: "Workout"
                        val duration = reminder.planWorkout.durationMinutes
                        val intensity = reminder.planWorkout.intensity

                        val intent = Intent(applicationContext, ReminderReceiver::class.java).apply {
                            putExtra("title", "${reminder.type.replace("_", " ")} - $workoutName")
                            putExtra("message", "$workoutName ($duration min, $intensity intensity)")
                            putExtra("notification_id", REMINDER_BASE_ID + index)
                        }

                        val pendingIntent = PendingIntent.getBroadcast(
                            applicationContext,
                            REMINDER_BASE_ID + index,
                            intent,
                            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                        )

                        try {
                            alarmManager.setExactAndAllowWhileIdle(
                                AlarmManager.RTC_WAKEUP,
                                reminderTime,
                                pendingIntent,
                            )
                        } catch (e: SecurityException) {
                            // Exact alarm permission not granted, use inexact
                            alarmManager.set(AlarmManager.RTC_WAKEUP, reminderTime, pendingIntent)
                        }
                    }
                }

                Result.success()
            } else {
                Result.retry()
            }
        } catch (e: Exception) {
            Result.retry()
        }
    }
}
