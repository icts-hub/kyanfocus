package com.kyanfocus.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.widget.RemoteViews
import com.kyanfocus.MainActivity
import com.kyanfocus.R
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel

/**
 * Apple-Style Home Screen Widget (Module D):
 * - Left: High-DPI Apple Fitness 3-Ring Bitmap (Unified Cool-Blue Tonal Ramp #007AFF -> #5B9DF9 -> #A8CCFF)
 *         + exact days remaining until 2027-12-20 exam.
 * - Right: Quick 3 Due Ebbinghaus Mistake Flashcards with 1-tap `忘记 / 模糊 / 掌握` grading
 *          directly from the home screen!
 */
class KyanFocusWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val repo = KyanRepository(context)
        for (widgetId in appWidgetIds) {
            appWidgetManager.updateAppWidget(widgetId, buildRemoteViews(context, repo))
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        val repo = KyanRepository(context)
        when (intent.action) {
            ACTION_GRADE_MISTAKE -> {
                val cardId = intent.getStringExtra(EXTRA_CARD_ID)
                val masteryCode = intent.getStringExtra(EXTRA_MASTERY)
                val mastery = MasteryLevel.entries.firstOrNull { it.code == masteryCode }
                if (cardId != null && mastery != null) {
                    repo.gradeMistake(cardId, mastery)
                    refreshAll(context)
                }
            }
            ACTION_NEXT_CARD -> {
                repo.cycleWidgetCard()
            }
            ACTION_REFRESH -> {
                refreshAll(context)
            }
        }
    }

    private fun buildRemoteViews(context: Context, repo: KyanRepository): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_kyanfocus)
        val (outerMath, middleMech, innerEng) = repo.ringProgress.value

        // Render unified Apple Cool-Blue 3-Ring bitmap
        views.setImageViewBitmap(
            R.id.widget_rings_image,
            renderThreeRingsBitmap(outerMath, middleMech, innerEng)
        )
        val activePlan = repo.activePlan.value
        views.setTextViewText(
            R.id.widget_countdown_label,
            "距初试 ${KaoyanCalendar.daysUntilExam(examDateIso = activePlan.examDate)} 天"
        )

        // Tap left rings area -> open main app
        val openAppPending = PendingIntent.getActivity(
            context,
            100,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_rings_area, openAppPending)

        // Pick top 3 due mistake cards for instant micro-review
        val duePool = repo.dueMistakes().take(3)
        if (duePool.isEmpty()) {
            views.setTextViewText(R.id.widget_card_badge, "今日到期错题已清零")
            views.setTextViewText(R.id.widget_card_title, "艾宾浩斯队列全部过关")
            views.setTextViewText(R.id.widget_card_insight, "点击左侧三环进入今日主看板，开启下一轮专注。")
            views.setOnClickPendingIntent(R.id.widget_next_btn, openAppPending)
            views.setOnClickPendingIntent(R.id.widget_btn_forgot, openAppPending)
            views.setOnClickPendingIntent(R.id.widget_btn_fuzzy, openAppPending)
            views.setOnClickPendingIntent(R.id.widget_btn_mastered, openAppPending)
        } else {
            val idx = repo.widgetCardIndex.value % duePool.size
            val card = duePool[idx]
            val loc = buildString {
                append(card.bookRef)
                if (card.pageNo.isNotBlank()) append(" P${card.pageNo}")
                if (card.questionNo.isNotBlank()) append(" #${card.questionNo}")
            }
            views.setTextViewText(
                R.id.widget_card_badge,
                "${activePlan.subjectName(card.subject)} · 速刷 ${idx + 1}/${duePool.size}"
            )
            views.setTextViewText(R.id.widget_card_title, loc)
            views.setTextViewText(R.id.widget_card_insight, card.coreInsight)

            val nextPending = PendingIntent.getBroadcast(
                context,
                101,
                Intent(context, KyanFocusWidgetProvider::class.java).setAction(ACTION_NEXT_CARD),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_next_btn, nextPending)

            views.setOnClickPendingIntent(
                R.id.widget_btn_forgot,
                gradePendingIntent(context, 201, card.id, MasteryLevel.FORGOT)
            )
            views.setOnClickPendingIntent(
                R.id.widget_btn_fuzzy,
                gradePendingIntent(context, 202, card.id, MasteryLevel.FUZZY)
            )
            views.setOnClickPendingIntent(
                R.id.widget_btn_mastered,
                gradePendingIntent(context, 203, card.id, MasteryLevel.MASTERED)
            )
        }

        return views
    }

    private fun gradePendingIntent(
        context: Context,
        requestCode: Int,
        cardId: String,
        mastery: MasteryLevel
    ): PendingIntent {
        val intent = Intent(context, KyanFocusWidgetProvider::class.java).apply {
            action = ACTION_GRADE_MISTAKE
            putExtra(EXTRA_CARD_ID, cardId)
            putExtra(EXTRA_MASTERY, mastery.code)
        }
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun renderThreeRingsBitmap(outer: Float, middle: Float, inner: Float): Bitmap {
        val size = 240
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val cx = size / 2f
        val cy = size / 2f
        val stroke = 20f

        val rings = listOf(
            Triple(96f, outer.coerceIn(0f, 1f), 0xFF007AFF.toInt()),
            Triple(68f, middle.coerceIn(0f, 1f), 0xFF5B9DF9.toInt()),
            Triple(40f, inner.coerceIn(0f, 1f), 0xFFA8CCFF.toInt())
        )

        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = stroke
            color = 0x14000000
        }

        val arcPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = stroke
            strokeCap = Paint.Cap.ROUND
        }

        for ((radius, pct, colorInt) in rings) {
            val rect = RectF(cx - radius, cy - radius, cx + radius, cy + radius)
            canvas.drawCircle(cx, cy, radius, trackPaint)
            if (pct > 0.01f) {
                arcPaint.color = colorInt
                canvas.drawArc(rect, -90f, 360f * pct, false, arcPaint)
            }
        }

        return bmp
    }

    companion object {
        const val ACTION_GRADE_MISTAKE = "com.kyanfocus.widget.ACTION_GRADE_MISTAKE"
        const val ACTION_NEXT_CARD = "com.kyanfocus.widget.ACTION_NEXT_CARD"
        const val ACTION_REFRESH = "com.kyanfocus.widget.ACTION_REFRESH"
        private const val EXTRA_CARD_ID = "extra_card_id"
        private const val EXTRA_MASTERY = "extra_mastery"

        fun refreshAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(
                ComponentName(context, KyanFocusWidgetProvider::class.java)
            )
            if (ids.isNotEmpty()) {
                val repo = KyanRepository(context)
                val provider = KyanFocusWidgetProvider()
                for (id in ids) {
                    manager.updateAppWidget(id, provider.buildRemoteViews(context, repo))
                }
            }
        }
    }
}
