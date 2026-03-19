package com.fitnessplanner.data.remote.dto

import com.squareup.moshi.JsonClass

@JsonClass(generateAdapter = true)
data class ReminderResponse(
    val reminders: List<ReminderDto>,
)

@JsonClass(generateAdapter = true)
data class ReminderDto(
    val id: String,
    val reminderTime: String,
    val type: String, // WORKOUT_START, WARMUP, COOLDOWN
    val enabled: Boolean,
    val sent: Boolean,
    val planWorkout: PlanWorkoutDto,
)

@JsonClass(generateAdapter = true)
data class PlanWorkoutDto(
    val id: String,
    val durationMinutes: Int,
    val intensity: String,
    val workoutType: WorkoutTypeDto? = null,
    val planDay: PlanDayDto? = null,
)

@JsonClass(generateAdapter = true)
data class WorkoutTypeDto(
    val id: String,
    val name: String,
    val category: String,
)

@JsonClass(generateAdapter = true)
data class PlanDayDto(
    val date: String,
)
