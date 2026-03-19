package com.fitnessplanner.data.remote.interceptor

import com.fitnessplanner.data.local.prefs.TokenStore
import com.fitnessplanner.data.remote.api.AuthApi
import com.fitnessplanner.data.remote.dto.RefreshRequest
import kotlinx.coroutines.runBlocking
import okhttp3.Interceptor
import okhttp3.Response
import javax.inject.Inject
import javax.inject.Provider
import javax.inject.Singleton

@Singleton
class AuthInterceptor @Inject constructor(
    private val tokenStore: TokenStore,
    private val authApiProvider: Provider<AuthApi>,
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val originalRequest = chain.request()

        // Skip auth for login/register/refresh endpoints
        val path = originalRequest.url.encodedPath
        if (path.contains("/auth/login") || path.contains("/auth/register") || path.contains("/auth/refresh")) {
            return chain.proceed(originalRequest)
        }

        val accessToken = runBlocking { tokenStore.getAccessToken() }
            ?: return chain.proceed(originalRequest)

        val authenticatedRequest = originalRequest.newBuilder()
            .header("Authorization", "Bearer $accessToken")
            .build()

        val response = chain.proceed(authenticatedRequest)

        // If 401, try to refresh the token
        if (response.code == 401) {
            response.close()

            val refreshToken = runBlocking { tokenStore.getRefreshToken() }
                ?: return response

            val refreshResponse = runBlocking {
                try {
                    val authApi = authApiProvider.get()
                    val result = authApi.refresh(RefreshRequest(refreshToken))
                    if (result.isSuccessful) {
                        result.body()?.let { body ->
                            tokenStore.saveTokens(body.accessToken, body.refreshToken)
                            body.accessToken
                        }
                    } else {
                        tokenStore.clearAll()
                        null
                    }
                } catch (e: Exception) {
                    tokenStore.clearAll()
                    null
                }
            }

            return if (refreshResponse != null) {
                val retryRequest = originalRequest.newBuilder()
                    .header("Authorization", "Bearer $refreshResponse")
                    .build()
                chain.proceed(retryRequest)
            } else {
                response
            }
        }

        return response
    }
}
