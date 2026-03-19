package com.fitnessplanner.data.remote.api

import com.fitnessplanner.data.remote.dto.*
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST

interface HealthApi {
    @POST("api/health/sync")
    suspend fun syncMetrics(@Body request: HealthSyncRequest): Response<HealthSyncResponse>

    @POST("api/devices")
    suspend fun registerDevice(@Body request: DeviceRequest): Response<DeviceResponse>

    @GET("api/devices")
    suspend fun listDevices(): Response<DeviceListResponse>

    @GET("api/plan/reminders")
    suspend fun getReminders(): Response<ReminderResponse>
}
