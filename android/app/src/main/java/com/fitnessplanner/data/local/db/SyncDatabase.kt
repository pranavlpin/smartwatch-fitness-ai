package com.fitnessplanner.data.local.db

import androidx.room.Database
import androidx.room.RoomDatabase

@Database(
    entities = [MetricEntity::class],
    version = 1,
    exportSchema = false,
)
abstract class SyncDatabase : RoomDatabase() {
    abstract fun metricDao(): MetricDao
}
