package com.fitnessplanner.data.remote.dto

import com.squareup.moshi.JsonClass

@JsonClass(generateAdapter = true)
data class HealthSyncRequest(
    val deviceId: String? = null,
    val metrics: List<MetricDto>,
)

@JsonClass(generateAdapter = true)
data class MetricDto(
    val timestamp: String,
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
)

@JsonClass(generateAdapter = true)
data class SyncError(
    val index: Int,
    val error: String,
)

@JsonClass(generateAdapter = true)
data class PlanStatusDto(
    val adherenceScore: Int,
    val stepProgress: Int,
    val calorieProgress: Int,
    val activeMinutesProgress: Int,
    val workoutCompleted: Boolean,
    val isRestDay: Boolean,
    val motivationalMessage: String,
    val messageType: String,
)

@JsonClass(generateAdapter = true)
data class HealthSyncResponse(
    val synced: Int,
    val errors: List<SyncError>,
    val planStatus: PlanStatusDto? = null,
)

@JsonClass(generateAdapter = true)
data class DeviceRequest(
    val deviceType: String,
    val manufacturer: String? = null,
    val model: String? = null,
    val osVersion: String? = null,
)

@JsonClass(generateAdapter = true)
data class DeviceDto(
    val id: String,
    val deviceType: String,
    val manufacturer: String? = null,
    val model: String? = null,
)

@JsonClass(generateAdapter = true)
data class DeviceResponse(
    val device: DeviceDto,
)

@JsonClass(generateAdapter = true)
data class DeviceListResponse(
    val devices: List<DeviceDto>,
)
