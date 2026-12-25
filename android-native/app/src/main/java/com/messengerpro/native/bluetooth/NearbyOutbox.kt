package com.messengerpro.app.bluetooth

/** One text message that waits for the Bluetooth link. */
data class NearbyOutgoing(
    val id: String,
    val body: String,
    val at: String,
    val attempts: Int = 0,
)

/**
 * Holds messages in order until the other phone confirms them.
 * Messages survive a dropped link and go out again on the next connection.
 * The queue has a limit so a phone that never comes back cannot fill memory.
 */
class NearbyOutbox(limit: Int = 200) {
    private val limit: Int = if (limit < 1) 1 else limit
    private val items = ArrayList<NearbyOutgoing>()

    @Synchronized
    fun add(id: String, body: String, at: String): NearbyOutgoing? {
        if (items.size >= limit) return null
        val item = NearbyOutgoing(id = id, body = body, at = at)
        items.add(item)
        return item
    }

    /** Everything still waiting, oldest first. */
    @Synchronized
    fun pending(): List<NearbyOutgoing> = items.toList()

    @Synchronized
    fun markSent(id: String) {
        items.removeAll { it.id == id }
    }

    @Synchronized
    fun markFailed(id: String) {
        val index = items.indexOfFirst { it.id == id }
        if (index >= 0) items[index] = items[index].copy(attempts = items[index].attempts + 1)
    }

    @Synchronized
    fun size(): Int = items.size

    @Synchronized
    fun isFull(): Boolean = items.size >= limit

    @Synchronized
    fun clear() {
        items.clear()
    }
}
