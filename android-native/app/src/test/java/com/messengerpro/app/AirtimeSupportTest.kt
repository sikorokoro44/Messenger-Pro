package com.messengerpro.app

import com.messengerpro.app.airtime.AirtimeSupport
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AirtimeSupportTest {
    @Test
    fun eswatiniPhoneIsNormalised() {
        assertEquals("+26876123456", AirtimeSupport.normalizePhone("7612 3456"))
        assertEquals("+26876123456", AirtimeSupport.normalizePhone("+268 7612 3456"))
        assertEquals("+26876123456", AirtimeSupport.normalizePhone("0026876123456"))
    }

    @Test
    fun shortOrLongPhoneIsRejected() {
        assertEquals("", AirtimeSupport.normalizePhone("7612345"))
        assertEquals("", AirtimeSupport.normalizePhone("761234567"))
        assertEquals("", AirtimeSupport.normalizePhone(""))
        assertFalse(AirtimeSupport.isValidPhone("abc"))
    }

    @Test
    fun amountBelowMinimumIsRejected() {
        val check = AirtimeSupport.validateAmount("0.50")
        assertFalse(check.error == null)
        assertEquals("The minimum amount is SZL 1.00.", check.error)
    }

    @Test
    fun amountAboveMaximumIsRejected() {
        val check = AirtimeSupport.validateAmount("1000.01")
        assertEquals("The maximum amount is SZL 1000.00.", check.error)
    }

    @Test
    fun validAmountIsRoundedToCents() {
        val check = AirtimeSupport.validateAmount("12.345")
        assertNull(check.error)
        assertEquals(12.35, check.amount, 0.0001)
    }

    @Test
    fun emptyAmountGivesPlainError() {
        assertNotNull(AirtimeSupport.validateAmount("").error)
        assertNotNull(AirtimeSupport.validateAmount("abc").error)
    }

    @Test
    fun moneyUsesSzlWithTwoDecimals() {
        assertEquals("SZL 25.00", AirtimeSupport.money(25.0))
    }

    @Test
    fun airtimeCodeUsesMtnPrefix() {
        val res = AirtimeSupport.buildAirtimeUssd("mtn", "76123456", 10.0)
        assertEquals("*136*76123456*10#", res.code)
    }

    @Test
    fun airtimeCodeUsesEswatiniMobilePrefix() {
        val res = AirtimeSupport.buildAirtimeUssd("eswatini-mobile", "+26876123456", 5.0)
        assertEquals("*123*76123456*5#", res.code)
    }

    @Test
    fun dialerUriEscapesStarsAndHash() {
        val uri = AirtimeSupport.dialerUri("*136*76123456*10#")
        assertEquals("tel:%2A136%2A76123456%2A10%23", uri)
    }

    @Test
    fun summarySaysNetworkAndNumber() {
        val text = AirtimeSupport.summary("mtn", 10.0, "+26876123456", "lunch")
        assertTrue(text.contains("SZL 10.00"))
        assertTrue(text.contains("+26876123456"))
        assertTrue(text.contains("MTN Eswatini"))
        assertTrue(text.contains("Reason: lunch."))
    }

    @Test
    fun dataBundlesNotAvailable() {
        assertFalse(AirtimeSupport.DATA_BUNDLES_AVAILABLE)
        assertTrue(AirtimeSupport.dataBundlesMessage().contains("not set up"))
    }
}
