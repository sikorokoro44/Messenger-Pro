package com.messengerpro.app.momo

// Pure helpers for the MTN MoMo screen: phone and amount checks, the plain
// summary shown before money moves, and plain English for every state.
// No network calls and no money logic live here, so these are unit tested.

object MomoSupport {
    const val CURRENCY = "SZL"
    const val MIN_AMOUNT = 1.0
    const val MAX_AMOUNT = 10000.0

    /** Returns +268XXXXXXXX, or an empty string when the number is not valid. */
    fun normalizePhone(value: String?): String {
        var digits = (value ?: "").replace(Regex("[\\s\\-()]"), "").removePrefix("+")
        if (digits.startsWith("00")) digits = digits.drop(2)
        if (digits.startsWith("268")) digits = digits.drop(3)
        return if (Regex("^\\d{8}$").matches(digits)) "+268$digits" else ""
    }

    fun isValidPhone(value: String?): Boolean = normalizePhone(value).isNotEmpty()

    fun validateAmount(value: String?): MomoAmount {
        val n = (value ?: "").trim().toDoubleOrNull()
            ?: return MomoAmount(0.0, "Enter an amount in SZL.")
        val amount = Math.round(n * 100.0) / 100.0
        if (amount < MIN_AMOUNT) return MomoAmount(amount, "The minimum amount is SZL 1.00.")
        if (amount > MAX_AMOUNT) return MomoAmount(amount, "The maximum amount is SZL 10000.00.")
        return MomoAmount(amount, null)
    }

    fun money(amount: Double): String = "SZL " + String.format(java.util.Locale.US, "%.2f", amount)

    fun summary(kind: String, amount: Double, phone: String, reason: String): String {
        val who = phone.ifBlank { "this number" }
        val base = if (kind == "send") {
            "You send ${money(amount)} to $who with MTN MoMo."
        } else {
            "You ask $who for ${money(amount)} with MTN MoMo."
        }
        val why = reason.trim()
        return if (why.isEmpty()) base else "$base Reason: $why."
    }

    /** The chat message the server posts for a money request. Same words as the web app. */
    fun requestMessage(amount: Double, phone: String, reason: String, requester: String): String {
        val parts = mutableListOf("MoMo request: ${money(amount)} to $phone.")
        if (reason.trim().isNotEmpty()) parts.add("Reason: ${reason.trim()}.")
        parts.add("From ${requester.trim().ifEmpty { "me" }}. Open MoMo to pay.")
        return parts.joinToString(" ")
    }

    /** USSD entry that the web app uses for "Send money" (MTN Eswatini). */
    fun ussdCode(phone: String, amount: Double): String {
        val local = normalizePhone(phone).removePrefix("+268")
        return "*123*$local*${amount.toInt()}#"
    }

    fun statusLabel(status: String?): String = when (status) {
        "pending" -> "Waiting for MTN to confirm"
        "awaiting_payment" -> "Waiting for the payer"
        "paid" -> "Paid"
        "failed" -> "Failed. No money moved."
        "cancelled" -> "Cancelled"
        else -> "Waiting for the server"
    }

    /**
     * Turns a raw failure into one plain sentence. Raw codes and stack text never
     * reach the screen.
     */
    fun friendlyError(message: String?): String {
        val raw = (message ?: "").lowercase()
        return when {
            raw.contains("401") || raw.contains("403") ->
                "You are not signed in, or this chat is not open to you. Sign in again and try."
            raw.contains("momo_not_configured") || raw.contains("not set up") ->
                "MTN MoMo is not set up on this server. No money moved."
            raw.contains("provider_refused") || raw.contains("did not accept") ->
                "MTN MoMo did not accept this payment. No money moved. Check the number and try again."
            raw.contains("400") || raw.contains("valid eswatini") || raw.contains("amount") ->
                "Check the number and the amount, then try again. No money moved."
            raw.contains("timeout") || raw.contains("failed to connect") || raw.contains("unable to resolve") ||
                raw.contains("connect") || raw.contains("econn") ->
                "The server did not answer. It may be asleep. Check your internet and try again."
            raw.contains("500") || raw.contains("502") || raw.contains("503") || raw.contains("504") ->
                "The server could not finish this just now. No money moved. Try again soon."
            else -> "Something went wrong. No money moved. Try again."
        }
    }

    /** True only when the server says MTN confirmed the money moved. */
    fun isPaid(status: String?): Boolean = status == "paid"
}

data class MomoAmount(val amount: Double, val error: String?)
