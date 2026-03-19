package com.fitnessplanner.health

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.*
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.fitnessplanner.data.local.db.MetricEntity
import com.fitnessplanner.data.local.prefs.TokenStore
import dagger.hilt.android.qualifiers.ApplicationContext
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class HealthConnectReader @Inject constructor(
    @ApplicationContext private val context: Context,
    private val tokenStore: TokenStore,
) {
    companion object {
        val PERMISSIONS = setOf(
            HealthPermission.getReadPermission(StepsRecord::class),
            HealthPermission.getReadPermission(HeartRateRecord::class),
            HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
            HealthPermission.getReadPermission(DistanceRecord::class),
            HealthPermission.getReadPermission(ExerciseSessionRecord::class),
            HealthPermission.getReadPermission(FloorsClimbedRecord::class),
            HealthPermission.getReadPermission(OxygenSaturationRecord::class),
        )

        private const val FIVE_MINUTES_MS = 5 * 60 * 1000L
    }

    private val client: HealthConnectClient by lazy {
        HealthConnectClient.getOrCreate(context)
    }

    fun isAvailable(): Boolean =
        HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE

    suspend fun hasPermissions(): Boolean {
        val granted = client.permissionController.getGrantedPermissions()
        return PERMISSIONS.all { it in granted }
    }

    suspend fun readMetricsSinceLastSync(): List<MetricEntity> {
        val lastTimestamp = tokenStore.getLastReadTimestamp()
        val startTime = if (lastTimestamp > 0) {
            Instant.ofEpochMilli(lastTimestamp)
        } else {
            Instant.now().minusSeconds(3600) // Default: last 1 hour
        }
        val endTime = Instant.now()
        val timeRange = TimeRangeFilter.between(startTime, endTime)

        // Read all metric types
        val steps = readSteps(timeRange)
        val heartRates = readHeartRate(timeRange)
        val calories = readCalories(timeRange)
        val distance = readDistance(timeRange)
        val floors = readFloors(timeRange)
        val spo2 = readSpo2(timeRange)

        // Bucket into 5-minute intervals
        val metrics = bucketIntoIntervals(startTime, endTime, steps, heartRates, calories, distance, floors, spo2)

        // Update last read timestamp
        tokenStore.saveLastReadTimestamp(endTime.toEpochMilli())

        return metrics
    }

    private suspend fun readSteps(timeRange: TimeRangeFilter): List<StepsRecord> =
        try {
            client.readRecords(ReadRecordsRequest(StepsRecord::class, timeRange)).records
        } catch (e: Exception) { emptyList() }

    private suspend fun readHeartRate(timeRange: TimeRangeFilter): List<HeartRateRecord> =
        try {
            client.readRecords(ReadRecordsRequest(HeartRateRecord::class, timeRange)).records
        } catch (e: Exception) { emptyList() }

    private suspend fun readCalories(timeRange: TimeRangeFilter): List<ActiveCaloriesBurnedRecord> =
        try {
            client.readRecords(ReadRecordsRequest(ActiveCaloriesBurnedRecord::class, timeRange)).records
        } catch (e: Exception) { emptyList() }

    private suspend fun readDistance(timeRange: TimeRangeFilter): List<DistanceRecord> =
        try {
            client.readRecords(ReadRecordsRequest(DistanceRecord::class, timeRange)).records
        } catch (e: Exception) { emptyList() }

    private suspend fun readFloors(timeRange: TimeRangeFilter): List<FloorsClimbedRecord> =
        try {
            client.readRecords(ReadRecordsRequest(FloorsClimbedRecord::class, timeRange)).records
        } catch (e: Exception) { emptyList() }

    private suspend fun readSpo2(timeRange: TimeRangeFilter): List<OxygenSaturationRecord> =
        try {
            client.readRecords(ReadRecordsRequest(OxygenSaturationRecord::class, timeRange)).records
        } catch (e: Exception) { emptyList() }

    private fun bucketIntoIntervals(
        startTime: Instant,
        endTime: Instant,
        steps: List<StepsRecord>,
        heartRates: List<HeartRateRecord>,
        calories: List<ActiveCaloriesBurnedRecord>,
        distance: List<DistanceRecord>,
        floors: List<FloorsClimbedRecord>,
        spo2: List<OxygenSaturationRecord>,
    ): List<MetricEntity> {
        val formatter = DateTimeFormatter.ISO_INSTANT
        val metrics = mutableListOf<MetricEntity>()

        var bucketStart = startTime
        while (bucketStart.isBefore(endTime)) {
            val bucketEnd = bucketStart.plusMillis(FIVE_MINUTES_MS)

            val bucketSteps = steps
                .filter { it.startTime >= bucketStart && it.startTime < bucketEnd }
                .sumOf { it.count.toInt() }

            val bucketHr = heartRates
                .flatMap { record ->
                    record.samples.filter { it.time >= bucketStart && it.time < bucketEnd }
                }
                .map { it.beatsPerMinute.toInt() }
                .let { if (it.isNotEmpty()) it.average().toInt() else null }

            val bucketCalories = calories
                .filter { it.startTime >= bucketStart && it.startTime < bucketEnd }
                .sumOf { it.energy.inKilocalories }

            val bucketDistance = distance
                .filter { it.startTime >= bucketStart && it.startTime < bucketEnd }
                .sumOf { it.distance.inMeters }

            val bucketFloors = floors
                .filter { it.startTime >= bucketStart && it.startTime < bucketEnd }
                .sumOf { it.floors.toInt() }

            val bucketSpo2 = spo2
                .filter { it.time >= bucketStart && it.time < bucketEnd }
                .map { it.percentage.value }
                .let { if (it.isNotEmpty()) it.average() else null }

            // Only create a metric if there's actual data
            if (bucketSteps > 0 || bucketHr != null || bucketCalories > 0) {
                metrics.add(
                    MetricEntity(
                        timestamp = formatter.format(bucketStart.atOffset(ZoneOffset.UTC)),
                        steps = bucketSteps,
                        heartRate = bucketHr,
                        calories = bucketCalories,
                        distanceM = bucketDistance,
                        floorsClimbed = bucketFloors,
                        spo2 = bucketSpo2,
                    )
                )
            }

            bucketStart = bucketEnd
        }

        return metrics
    }
}
