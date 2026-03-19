-- CreateEnum
CREATE TYPE "ActivityLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "WorkoutCategory" AS ENUM ('CARDIO', 'STRENGTH', 'FLEXIBILITY', 'BALANCE');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WorkoutIntensity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('WORKOUT_START', 'WARMUP', 'COOLDOWN');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT,
    "age" INTEGER,
    "weight_kg" DOUBLE PRECISION,
    "height_cm" INTEGER,
    "gender" TEXT,
    "fitness_goal" TEXT,
    "activity_level" "ActivityLevel" NOT NULL DEFAULT 'BEGINNER',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devices" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "device_type" TEXT NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "os_version" TEXT,
    "last_sync_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_health_metrics" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "device_id" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "steps" INTEGER NOT NULL DEFAULT 0,
    "heart_rate" INTEGER,
    "calories" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "distance_m" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "active_minutes" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "floors_climbed" INTEGER NOT NULL DEFAULT 0,
    "stress_score" DOUBLE PRECISION,
    "spo2" DOUBLE PRECISION,
    "skin_temperature" DOUBLE PRECISION,
    "battery_level" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "raw_health_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sleep_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "sleep_stage_light" INTEGER NOT NULL DEFAULT 0,
    "sleep_stage_deep" INTEGER NOT NULL DEFAULT 0,
    "sleep_stage_rem" INTEGER NOT NULL DEFAULT 0,
    "sleep_score" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sleep_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_types" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "WorkoutCategory" NOT NULL,

    CONSTRAINT "workout_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "workout_type_id" TEXT,
    "workout_type_name" TEXT,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "calories_burned" DOUBLE PRECISION,
    "avg_heart_rate" INTEGER,
    "max_heart_rate" INTEGER,
    "distance" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workout_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fitness_plans" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_name" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "ai_prompt" TEXT,
    "plan_json" JSONB,
    "status" "PlanStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fitness_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_days" (
    "id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "step_target" INTEGER NOT NULL DEFAULT 0,
    "sleep_target_hours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "calorie_target" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "recovery_score_target" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_workouts" (
    "id" TEXT NOT NULL,
    "plan_day_id" TEXT NOT NULL,
    "workout_type_id" TEXT,
    "duration_minutes" INTEGER NOT NULL,
    "intensity" "WorkoutIntensity" NOT NULL DEFAULT 'MEDIUM',
    "target_hr_zone" TEXT,
    "sets" INTEGER,
    "reps" INTEGER,
    "notes" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_workouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_aggregates" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "total_steps" INTEGER NOT NULL DEFAULT 0,
    "avg_hr" INTEGER,
    "max_hr" INTEGER,
    "min_hr" INTEGER,
    "sleep_hours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "active_minutes" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "calories" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_aggregates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goal_completion" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "step_goal_met" BOOLEAN NOT NULL DEFAULT false,
    "sleep_goal_met" BOOLEAN NOT NULL DEFAULT false,
    "workout_goal_met" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goal_completion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_daily_summary" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "recovery_score" DOUBLE PRECISION,
    "fatigue_score" DOUBLE PRECISION,
    "ai_summary" TEXT NOT NULL,
    "recommendations" JSONB,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_daily_summary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_plan_adjustments" (
    "id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "adjustment_reason" TEXT NOT NULL,
    "old_plan_json" JSONB,
    "new_plan_json" JSONB,
    "accepted" BOOLEAN NOT NULL DEFAULT false,
    "responded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_plan_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_reminders" (
    "id" TEXT NOT NULL,
    "plan_workout_id" TEXT NOT NULL,
    "reminder_time" TIMESTAMP(3) NOT NULL,
    "type" "ReminderType" NOT NULL DEFAULT 'WORKOUT_START',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sent" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_adherence_scores" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "step_adherence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sleep_adherence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "calorie_adherence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "workout_adherence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overall_adherence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deviations" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_adherence_scores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "raw_health_metrics_user_id_timestamp_idx" ON "raw_health_metrics"("user_id", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "raw_health_metrics_user_id_timestamp_key" ON "raw_health_metrics"("user_id", "timestamp");

-- CreateIndex
CREATE INDEX "sleep_sessions_user_id_start_time_idx" ON "sleep_sessions"("user_id", "start_time");

-- CreateIndex
CREATE UNIQUE INDEX "workout_types_name_key" ON "workout_types"("name");

-- CreateIndex
CREATE INDEX "workout_sessions_user_id_start_time_idx" ON "workout_sessions"("user_id", "start_time");

-- CreateIndex
CREATE INDEX "fitness_plans_user_id_status_idx" ON "fitness_plans"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "plan_days_plan_id_date_key" ON "plan_days"("plan_id", "date");

-- CreateIndex
CREATE INDEX "daily_aggregates_user_id_date_idx" ON "daily_aggregates"("user_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "daily_aggregates_user_id_date_key" ON "daily_aggregates"("user_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "goal_completion_user_id_date_key" ON "goal_completion"("user_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ai_daily_summary_user_id_date_key" ON "ai_daily_summary"("user_id", "date");

-- CreateIndex
CREATE INDEX "plan_reminders_reminder_time_enabled_sent_idx" ON "plan_reminders"("reminder_time", "enabled", "sent");

-- CreateIndex
CREATE INDEX "plan_adherence_scores_user_id_date_idx" ON "plan_adherence_scores"("user_id", "date");

-- CreateIndex
CREATE INDEX "plan_adherence_scores_plan_id_date_idx" ON "plan_adherence_scores"("plan_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "plan_adherence_scores_user_id_plan_id_date_key" ON "plan_adherence_scores"("user_id", "plan_id", "date");

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_health_metrics" ADD CONSTRAINT "raw_health_metrics_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_health_metrics" ADD CONSTRAINT "raw_health_metrics_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sleep_sessions" ADD CONSTRAINT "sleep_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_sessions" ADD CONSTRAINT "workout_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_sessions" ADD CONSTRAINT "workout_sessions_workout_type_id_fkey" FOREIGN KEY ("workout_type_id") REFERENCES "workout_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fitness_plans" ADD CONSTRAINT "fitness_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_days" ADD CONSTRAINT "plan_days_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "fitness_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_workouts" ADD CONSTRAINT "plan_workouts_plan_day_id_fkey" FOREIGN KEY ("plan_day_id") REFERENCES "plan_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_workouts" ADD CONSTRAINT "plan_workouts_workout_type_id_fkey" FOREIGN KEY ("workout_type_id") REFERENCES "workout_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_aggregates" ADD CONSTRAINT "daily_aggregates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goal_completion" ADD CONSTRAINT "goal_completion_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_daily_summary" ADD CONSTRAINT "ai_daily_summary_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_plan_adjustments" ADD CONSTRAINT "ai_plan_adjustments_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "fitness_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_reminders" ADD CONSTRAINT "plan_reminders_plan_workout_id_fkey" FOREIGN KEY ("plan_workout_id") REFERENCES "plan_workouts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_adherence_scores" ADD CONSTRAINT "plan_adherence_scores_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_adherence_scores" ADD CONSTRAINT "plan_adherence_scores_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "fitness_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
