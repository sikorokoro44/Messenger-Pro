package com.messengerpro.app.data

import kotlinx.serialization.json.Json
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine

object Api {
    val json = Json { ignoreUnknownKeys = true; isLenient = true; explicitNulls = false }
    private val jsonMedia = "application/json".toMediaType()

    private val cookieJar = object : CookieJar {
        private val store = mutableMapOf<String, MutableList<Cookie>>()
        override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
            store.getOrPut(url.host) { mutableListOf() }.apply {
                cookies.forEach { c ->
                    removeAll { it.name == c.name }
                    add(c)
                }
            }
        }
        override fun loadForRequest(url: HttpUrl): List<Cookie> =
            store[url.host]?.filter { it.expiresAt > System.currentTimeMillis() } ?: emptyList()
    }

    val client: OkHttpClient = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .callTimeout(120, TimeUnit.SECONDS)
        .build()

    suspend fun get(session: SessionStore, path: String): String {
        return call(session, "GET", path, null)
    }

    suspend fun post(session: SessionStore, path: String, body: String? = null): String {
        return call(session, "POST", path, body)
    }

    suspend fun put(session: SessionStore, path: String, body: String? = null): String {
        return call(session, "PUT", path, body)
    }

    suspend fun patch(session: SessionStore, path: String, body: String? = null): String {
        return call(session, "PATCH", path, body)
    }

    suspend fun delete(session: SessionStore, path: String): String {
        return call(session, "DELETE", path, null)
    }

    private suspend fun call(session: SessionStore, method: String, path: String, body: String?): String {
        val url = "${session.baseUrl}$path"
        val rb = body?.toRequestBody(jsonMedia)
        val reqBuilder = Request.Builder().url(url)
        reqBuilder.header("X-Requested-With", "MessengerPro")
        if (session.accessToken != null) reqBuilder.header("Authorization", "Bearer ${session.accessToken}")
        if (rb != null) reqBuilder.method(method, rb) else reqBuilder.method(method, null)
        val req = reqBuilder.build()
        val resp = client.newCall(req).await()
        val text = resp.body?.string() ?: ""
        if (!resp.isSuccessful) throw IOException("HTTP ${resp.code}: $text")
        return text
    }

    // extension for OkHttp Call
    private suspend fun okhttp3.Call.await(): Response {
        return suspendCancellableCoroutine { cont ->
            enqueue(object : okhttp3.Callback {
                override fun onFailure(call: okhttp3.Call, e: IOException) {
                    if (cont.isActive) cont.resumeWithException(e)
                }
                override fun onResponse(call: okhttp3.Call, response: Response) {
                    if (cont.isActive) cont.resume(response)
                }
            })
            cont.invokeOnCancellation { cancel() }
        }
    }
}
