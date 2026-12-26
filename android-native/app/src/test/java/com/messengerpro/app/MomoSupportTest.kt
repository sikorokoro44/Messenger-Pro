package com.messengerpro.app

import com.messengerpro.app.momo.MomoSupport
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class MomoSupportTest {
    @Test
    fun eswatiniPhoneIsNormalised() {
        assertEquals("+26876123456", MomoSupport.normalizePhone("7612 3456"))
        assertEquals("+26876123456", MomoSupport.normalizePhone("+268 7612 3456"))
        assertEquals("+26876123456", MomoSupport.normalizePhone("0026876123456"))
    }

    @Test
    fun shortOrLongPhoneIsRejected() {
        assertEquals("", MomoSupport.normalizePhone("7612345"))
        assertEquals("", MomoSupport.normalizePhone("761234567"))
        assertEquals("", MomoSupport.normalizePhone(""))
        assertFalse(MomoSupport.isValidPhone("abc"))
    }

    @Test
    fun amountBelowMinimumIsRejected() {
        val check = MomoSupport.validateAmount("0.50")
        assertFalse(check.error == null)
        assertEquals("The minimum amount is SZL 1.00.", check.error)
    }

    @Test
    fun amountAboveMaximumIsRejected() {
        val check = MomoSupport.validateAmount("10000.01")
        assertEquals("The maximum amount is SZL 10000.00.", check.error)
    }

    @Test
    fun validAmountIsRoundedToCents() {
        val check = MomoSupport.validateAmount("12.345")
        assertNull(check.error)
        assertEquals(12.35, check.amount, 0.0001)
    }

    @Test
    fun emptyAmountGivesPlainError() {
        assertNotNull(MomoSupport.validateAmount("").error)
        assertNotNull(MomoSupport.validateAmount("abc").error)
    }

    @Test
    fun moneyUsesSzlWithTwoDecimals() {
        assertEquals("SZL 25.00", MomoSupport.money(25.0))
        assertEquals("SZL 0.50", MomoSupport.money(0.5))
    }

    @Test
    fun sendSummarySaysWhoAndHowMuch() {
        val text = MomoSupport.summary("send", 25.0, "+26876123456", "lunch")
        assertTrue(text.contains("You send SZL 25.00"))
        assertTrue(text.contains("+26876123456"))
        assertTrue(text.contains("Reason: lunch."))
    }

    @Test
    fun requestSummarySaysAsk() {
        val text = MomoSupport.summary("request", 50.0, "+26876123456", "")
        assertTrue(text.startsWith("You ask +26876123456 for SZL 50.00"))
        assertFalse(text.contains("Reason:"))
    }

    @Test
    fun requestMessageMatchesWebWording() {
        assertEquals(
            "MoMo request: SZL 50.00 to +26876123456. Reason: lunch. From Sam. Open MoMo to pay.",
            MomoSupport.requestMessage(50.0, "+26876123456", "lunch", "Sam"),
        )
    }

    @Test
    fun ussdCodeUsesLocalDigits() {
        assertEquals("*123*76123456*25#", MomoSupport.ussdCode("+26876123456", 25.0))
    }

    @Test
    fun paidOnlyWhenServerSaysPaid() {
        assertTrue(MomoSupport.isPaid("paid"))
        assertFalse(MomoSupport.isPaid("pending"))
        assertFalse(MomoSupport.isPaid("awaiting_payment"))
        assertFalse(MomoSupport.isPaid(null))
    }

    @Test
    fun everyStatusHasPlainWords() {
        listOf("pending", "awaiting_payment", "paid", "failed", "cancelled", "other").forEach {
            val label = MomoSupport.statusLabel(it)
            assertTrue(label.isNotBlank())
            assertFalse(label.contains("_"))
        }
    }

    @Test
    fun rawCodesBecomePlainWords() {
        val notConfigured = MomoSupport.friendlyError("HTTP 503: {\"code\":\"momo_not_configured\"}")
        assertTrue(notConfigured.contains("No money moved"))
        assertEquals("You are not signed in, or this chat is not open to you. Sign in again and try.", MomoSupport.friendlyError("HTTP 401: nope"))
        assertTrue(MomoSupport.friendlyError("timeout").contains("asleep"))
        assertFalse(MomoSupport.friendlyError("HTTP 502").contains("HTTP"))
        assertFalse(MomoSupport.friendlyError(null).contains("HTTP"))
    }
}
