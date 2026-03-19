package com.fitnessplanner.data.local.db

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "pending_metrics")
data class MetricEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val timestamp: String, // ISO 8601
    val steps: Int = 0,
    val heartRate: Int? = null,
    val calories: Double = 0.0,
    val distanceM: Double = 0.0,
    val activeMinutes: Double = 0.0,
    val floorsClimbed: Int = 0,
    val stressScore: Double? = null,
    val spo2: Double? = null,
    val skinTemperature: Double? = null,
    val batteryLevel: Int? = null,
    val syncStatus: String = SyncStatus.PENDING,
    val retryCount: Int = 0,
    val createdAt: Long = System.currentTimeMillis(),
)

object SyncStatus {
    const val PENDING = "PENDING"
    const val SYNCED = "SYNCED"
    const val FAILED = "FAILED"
}
