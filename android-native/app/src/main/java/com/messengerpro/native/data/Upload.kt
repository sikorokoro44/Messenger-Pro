package com.messengerpro.app.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import java.io.ByteArrayOutputStream

@Serializable
private data class UploadBody(
    val filename: String,
    val mimeType: String,
    val base64Data: String,
)

object Upload {
    suspend fun uploadBytes(session: SessionStore, filename: String, mimeType: String, bytes: ByteArray): AttachmentRecord {
        val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
        val body = Api.json.encodeToString(UploadBody(filename, mimeType, b64))
        val resp = Api.post(session, "/api/attachments/upload", body)
        return Api.json.decodeFromString<UploadResponse>(resp).attachment
    }

    fun readBytes(context: Context, uri: Uri): ByteArray {
        context.contentResolver.openInputStream(uri)?.use { return it.readBytes() }
        error("Cannot read file")
    }

    fun compressImage(context: Context, uri: Uri, maxDim: Int = 1280, quality: Int = 75): ByteArray {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) }
        val (w, h) = (opts.outWidth.coerceAtLeast(1)) to (opts.outHeight.coerceAtLeast(1))
        var sample = 1
        while (w / sample > maxDim || h / sample > maxDim) sample *= 2
        val opts2 = BitmapFactory.Options().apply { inSampleSize = sample }
        val bmp = context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts2) }
            ?: error("Cannot decode image")
        val scaled = scaleBitmap(bmp, maxDim)
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, quality, out)
        if (scaled != bmp) bmp.recycle()
        scaled.recycle()
        return out.toByteArray()
    }

    private fun scaleBitmap(src: Bitmap, maxDim: Int): Bitmap {
        val w = src.width
        val h = src.height
        val maxSide = maxOf(w, h)
        if (maxSide <= maxDim) return src
        val ratio = maxDim.toFloat() / maxSide.toFloat()
        val nw = (w * ratio).toInt().coerceAtLeast(1)
        val nh = (h * ratio).toInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(src, nw, nh, true)
    }

    fun guessName(context: Context, uri: Uri, fallback: String): String {
        val cursor = context.contentResolver.query(uri, null, null, null, null)
        cursor?.use {
            val idx = it.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
            if (it.moveToFirst() && idx >= 0) return it.getString(idx) ?: fallback
        }
        return fallback
    }

    fun guessMime(context: Context, uri: Uri, fallback: String = "application/octet-stream"): String {
        return context.contentResolver.getType(uri) ?: fallback
    }
}
