package com.fitnessplanner.data.repository

import com.fitnessplanner.data.local.prefs.TokenStore
import com.fitnessplanner.data.remote.api.AuthApi
import com.fitnessplanner.data.remote.dto.LoginRequest
import com.fitnessplanner.data.remote.dto.RegisterRequest
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthRepository @Inject constructor(
    private val authApi: AuthApi,
    private val tokenStore: TokenStore,
) {
    suspend fun login(email: String, password: String): Result<Unit> {
        return try {
            val response = authApi.login(LoginRequest(email, password))
            if (response.isSuccessful) {
                val body = response.body()!!
                tokenStore.saveTokens(body.accessToken, body.refreshToken)
                tokenStore.saveUser(body.user.id, body.user.email, body.user.name)
                Result.success(Unit)
            } else {
                Result.failure(Exception("Login failed: ${response.code()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun register(
        email: String,
        password: String,
        name: String?,
        age: Int?,
        weightKg: Double?,
        heightCm: Int?,
        fitnessGoal: String?,
        activityLevel: String?,
    ): Result<Unit> {
        return try {
            val response = authApi.register(
                RegisterRequest(email, password, name, age, weightKg, heightCm, fitnessGoal, activityLevel)
            )
            if (response.isSuccessful) {
                val body = response.body()!!
                tokenStore.saveTokens(body.accessToken, body.refreshToken)
                tokenStore.saveUser(body.user.id, body.user.email, body.user.name)
                Result.success(Unit)
            } else {
                Result.failure(Exception("Registration failed: ${response.code()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun logout() {
        tokenStore.clearAll()
    }
}
