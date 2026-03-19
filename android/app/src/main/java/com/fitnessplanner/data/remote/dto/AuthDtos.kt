package com.fitnessplanner.data.remote.dto

import com.squareup.moshi.JsonClass

@JsonClass(generateAdapter = true)
data class LoginRequest(
    val email: String,
    val password: String,
)

@JsonClass(generateAdapter = true)
data class RegisterRequest(
    val email: String,
    val password: String,
    val name: String? = null,
    val age: Int? = null,
    val weightKg: Double? = null,
    val heightCm: Int? = null,
    val fitnessGoal: String? = null,
    val activityLevel: String? = null,
)

@JsonClass(generateAdapter = true)
data class AuthResponse(
    val user: UserDto,
    val accessToken: String,
    val refreshToken: String,
)

@JsonClass(generateAdapter = true)
data class UserDto(
    val id: String,
    val email: String,
    val name: String? = null,
    val createdAt: String? = null,
)

@JsonClass(generateAdapter = true)
data class RefreshRequest(
    val refreshToken: String,
)

@JsonClass(generateAdapter = true)
data class RefreshResponse(
    val accessToken: String,
    val refreshToken: String,
)
