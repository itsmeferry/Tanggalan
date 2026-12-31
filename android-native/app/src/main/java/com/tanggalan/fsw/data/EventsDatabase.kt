package com.tanggalan.fsw.data

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase

@Entity(tableName = "events")
data class LocalEventEntity(
    @PrimaryKey val id: String,
    val title: String,
    val dateKey: String,
    val timeText: String?,
    val category: String,
    val repeatRule: String, // "none", "weekly", "monthly", "selapan", "yearly"
    val emoji: String?,
    val notes: String?
)

@Dao
interface LocalEventDao {
    @Query("SELECT * FROM events ORDER BY dateKey ASC, timeText ASC")
    suspend fun getAll(): List<LocalEventEntity>

    @Query("SELECT * FROM events WHERE dateKey = :dateKey ORDER BY timeText ASC")
    suspend fun getByDate(dateKey: String): List<LocalEventEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(event: LocalEventEntity)

    @Query("DELETE FROM events WHERE id = :id")
    suspend fun deleteById(id: String)
}

@Database(entities = [LocalEventEntity::class], version = 1, exportSchema = false)
abstract class TanggalanDatabase : RoomDatabase() {
    abstract fun eventDao(): LocalEventDao
}
