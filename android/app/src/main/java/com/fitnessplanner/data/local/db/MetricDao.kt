package com.fitnessplanner.data.local.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query

@Dao
interface MetricDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAll(metrics: List<MetricEntity>)

    @Query("SELECT * FROM pending_metrics WHERE syncStatus = 'PENDING' ORDER BY createdAt ASC LIMIT :limit")
    suspend fun getPendingBatch(limit: Int = 500): List<MetricEntity>

    @Query("UPDATE pending_metrics SET syncStatus = 'SYNCED' WHERE id IN (:ids)")
    suspend fun markSynced(ids: List<Long>)

    @Query("UPDATE pending_metrics SET syncStatus = 'FAILED', retryCount = retryCount + 1 WHERE id IN (:ids)")
    suspend fun markFailed(ids: List<Long>)

    @Query("SELECT COUNT(*) FROM pending_metrics WHERE syncStatus = 'PENDING'")
    suspend fun getPendingCount(): Int

    @Query("DELETE FROM pending_metrics WHERE syncStatus = 'SYNCED' AND createdAt < :beforeTimestamp")
    suspend fun deleteOlderThan(beforeTimestamp: Long)

    @Query("DELETE FROM pending_metrics WHERE syncStatus = 'FAILED' AND retryCount >= 5")
    suspend fun deletePermanentlyFailed()

    @Query("DELETE FROM pending_metrics")
    suspend fun clearAll()
}
