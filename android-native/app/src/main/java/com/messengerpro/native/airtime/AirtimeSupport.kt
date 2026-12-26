package com.messengerpro.app.airtime

// Pure helpers for the airtime and data top-up screen. The code builders live
// here so they can be unit tested. No network calls, no money, no USSD is sent
// by the app; the app only builds the code and opens the phone dialer.

object AirtimeSupport {
    const val COUNTRY_CODE = "+268"
    const val LOCAL_DIGITS = 8
    const val MIN_AMOUNT = 1.0
    const val MAX_AMOUNT = 1000.0

    const val NETWORK_MTN = "mtn"
    const val NETWORK_ESWATINI_MOBILE = "eswatini-mobile"

    /** True when this app can build a USSD code for data bundles. */
    const val DATA_BUNDLES_AVAILABLE = false

    fun networkName(network: String): String = when (network) {
        NETWORK_MTN -> "MTN Eswatini"
        NETWORK_ESWATINI_MOBILE -> "Eswatini Mobile"
        else -> "Unknown network"
    }

    /** Returns +268XXXXXXXX, or an empty string when the number is not valid. */
    fun normalizePhone(value: String?): String {
        var digits = (value ?: "").replace(Regex("[\\s\\-()]"), "").removePrefix("+")
        if (digits.startsWith("00")) digits = digits.drop(2)
        if (digits.startsWith("268")) digits = digits.drop(3)
        return if (Regex("^\\d{8}$").matches(digits)) "$COUNTRY_CODE$digits" else ""
    }

    fun isValidPhone(value: String?): Boolean = normalizePhone(value).isNotEmpty()

    fun validateAmount(value: String?): AirtimeAmount {
        val n = (value ?: "").trim().toDoubleOrNull()
            ?: return AirtimeAmount(0.0, "Enter an amount in SZL.")
        val amount = Math.round(n * 100.0) / 100.0
        if (amount < MIN_AMOUNT) return AirtimeAmount(amount, "The minimum amount is SZL 1.00.")
        if (amount > MAX_AMOUNT) return AirtimeAmount(amount, "The maximum amount is SZL 1000.00.")
        return AirtimeAmount(amount, null)
    }

    fun money(amount: Double): String = "SZL " + String.format(java.util.Locale.US, "%.2f", amount)

    fun summary(network: String, amount: Double, phone: String, reason: String): String {
        val who = phone.ifBlank { "this number" }
        val base = "You buy ${money(amount)} airtime for $who on ${networkName(network)}."
        val why = reason.trim()
        return if (why.isEmpty()) base else "$base Reason: $why."
    }

    /**
     * Airtime USSD code verified from the web app (src/lib/momo.ts buildAirtimeUssd):
     * MTN Eswatini uses *136*, Eswatini Mobile uses *123*. The code is only built;
     * the app never sends it. The person taps call in the dialer.
     */
    fun buildAirtimeUssd(network: String, phone: String?, amount: Double): UssdResult {
        val local = normalizePhone(phone).removePrefix(COUNTRY_CODE)
        val amt = if (amount == kotlin.math.floor(amount) && !amount.isNaN()) {
            amount.toLong().toString()
        } else {
            amount.toString()
        }
        val code = when (network) {
            NETWORK_MTN -> "*136*$local*$amt#"
            else -> "*123*$local*$amt#"
        }
        return UssdResult(code, dialerUri(code))
    }

    /**
     * Data bundles are not set up yet: no verified USSD code exists for them in this
     * app, so we do not build one. The screen tells the person this plainly.
     */
    fun dataBundlesMessage(): String = "Data bundles are not set up yet. Only airtime top-up is available."

    /** Tel: URI with * and # escaped, for ACTION_DIAL. Never ACTION_CALL. */
    fun dialerUri(code: String): String =
        "tel:" + code.replace("*", "%2A").replace("#", "%23")

    fun statusLabel(opened: Boolean): String =
        if (opened) "Opened the dialer. Tap call to finish." else "Could not open the dialer."
}

data class AirtimeAmount(val amount: Double, val error: String?)

data class UssdResult(val code: String, val tel: String)
