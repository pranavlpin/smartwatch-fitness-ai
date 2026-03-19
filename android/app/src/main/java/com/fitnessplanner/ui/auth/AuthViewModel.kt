package com.fitnessplanner.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.fitnessplanner.data.local.prefs.TokenStore
import com.fitnessplanner.data.repository.AuthRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class AuthUiState(
    val isLoading: Boolean = false,
    val error: String? = null,
)

@HiltViewModel
class AuthViewModel @Inject constructor(
    private val authRepository: AuthRepository,
    tokenStore: TokenStore,
) : ViewModel() {

    val isLoggedIn: Flow<Boolean> = tokenStore.isLoggedIn

    private val _uiState = MutableStateFlow(AuthUiState())
    val uiState: StateFlow<AuthUiState> = _uiState

    fun login(email: String, password: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _uiState.value = AuthUiState(isLoading = true)
            val result = authRepository.login(email, password)
            result.onSuccess {
                _uiState.value = AuthUiState()
                onSuccess()
            }.onFailure { e ->
                _uiState.value = AuthUiState(error = e.message ?: "Login failed")
            }
        }
    }

    fun register(
        email: String,
        password: String,
        name: String?,
        age: Int?,
        weightKg: Double?,
        heightCm: Int?,
        fitnessGoal: String?,
        activityLevel: String?,
        onSuccess: () -> Unit,
    ) {
        viewModelScope.launch {
            _uiState.value = AuthUiState(isLoading = true)
            val result = authRepository.register(
                email, password, name, age, weightKg, heightCm, fitnessGoal, activityLevel,
            )
            result.onSuccess {
                _uiState.value = AuthUiState()
                onSuccess()
            }.onFailure { e ->
                _uiState.value = AuthUiState(error = e.message ?: "Registration failed")
            }
        }
    }

    fun clearError() {
        _uiState.value = _uiState.value.copy(error = null)
    }
}
