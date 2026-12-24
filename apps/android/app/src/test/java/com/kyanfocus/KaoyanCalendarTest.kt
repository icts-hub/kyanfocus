package com.kyanfocus

import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.MistakeCard
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.ota.AndroidOtaUpdater
import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate

class KaoyanCalendarTest {

    @Test
    fun timelineCountdownAndPhasesMatch361DaySpec() {
        val day1 = LocalDate.of(2026, 12, 24)
        assertEquals(361L, KaoyanCalendar.daysUntilExam(day1))
        assertEquals(1, KaoyanCalendar.studyDayIndex(day1))
        assertEquals("基础期", KaoyanCalendar.currentPhaseName(day1))

        val intensive = LocalDate.of(2027, 7, 15)
        assertEquals("强化期", KaoyanCalendar.currentPhaseName(intensive))

        val pastPapers = LocalDate.of(2027, 10, 10)
        assertEquals("真题期", KaoyanCalendar.currentPhaseName(pastPapers))

        val sprint = LocalDate.of(2027, 12, 19)
        assertEquals(1L, KaoyanCalendar.daysUntilExam(sprint))
        assertEquals(361, KaoyanCalendar.studyDayIndex(sprint))
        assertEquals("冲刺期", KaoyanCalendar.currentPhaseName(sprint))
    }

    @Test
    fun ebbinghausReviewProgressesAndResetsOnForgot() {
        val base = MistakeCard(
            id = "m1",
            subject = SubjectCode.MATH1,
            bookRef = "张宇1000题",
            coreInsight = "洛必达前提",
            mastery = MasteryLevel.FUZZY,
            intervalStep = 1,
            intervalDays = 3,
            nextReviewDate = "2026-12-24"
        )
        val mastered = KaoyanCalendar.nextMistakeSchedule(
            base,
            MasteryLevel.MASTERED,
            LocalDate.of(2026, 12, 24)
        )
        assertEquals(7, mastered.intervalDays)
        assertEquals("2026-12-31", mastered.nextReviewDate)

        val forgot = KaoyanCalendar.nextMistakeSchedule(
            mastered,
            MasteryLevel.FORGOT,
            LocalDate.of(2026, 12, 31)
        )
        assertEquals(0, forgot.intervalStep)
        assertEquals(1, forgot.intervalDays)
        assertEquals("2027-01-01", forgot.nextReviewDate)
    }

    @Test
    fun otaMirrorPrefixNormalizesSlashesCleanly() {
        val raw = "https://github.com/kyanfocus/kyanfocus/releases/latest/download/android-latest.json"
        assertEquals(raw, AndroidOtaUpdater.applyMirrorPrefix(raw, ""))
        assertEquals(
            "https://ghfast.top/$raw",
            AndroidOtaUpdater.applyMirrorPrefix(raw, "https://ghfast.top")
        )
        assertEquals(
            "https://ghfast.top/$raw",
            AndroidOtaUpdater.applyMirrorPrefix(raw, "https://ghfast.top/")
        )
    }
}
