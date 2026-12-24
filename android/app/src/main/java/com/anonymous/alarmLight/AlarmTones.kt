package com.anonymous.alarmLight

import android.content.ContentUris
import android.content.Context
import android.media.RingtoneManager
import android.net.Uri
import android.provider.MediaStore
import com.facebook.react.bridge.Arguments

/**
 * Expose installed system tones as URI references. Keep the symbolic default separate so it
 * follows changes to the Android alarm setting.
 */
object AlarmTones {
    const val VIOLET = "violet"
    const val DEFAULT = "default"
    private val internal = MediaStore.Audio.Media.INTERNAL_CONTENT_URI

    // Samsung exposes its Clock sounds as built-in ringtones on some devices.
    // Only read the system collection, never the user's external music library.
    fun list(context: Context) = Arguments.createArray().apply {
        fun add(id: String, title: String) {
            pushMap(Arguments.createMap().apply {
                putString("id", id)
                putString("title", title)
            })
        }
        add(DEFAULT, "System default")
        context.contentResolver.query(
            internal, arrayOf("_id", "title"), "is_alarm=1 OR is_ringtone=1", null, "title ASC"
        )?.use { cursor ->
            while (cursor.moveToNext()) {
                val uri = ContentUris.withAppendedId(internal, cursor.getLong(0))
                val title = cursor.getString(1)?.trim().orEmpty()
                if (title.isNotEmpty()) add(uri.toString(), title)
            }
        }
    }

    fun uri(id: String): Uri {
        if (id == DEFAULT) return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        val uri = Uri.parse(id)
        require(ContentUris.withAppendedId(internal, ContentUris.parseId(uri)) == uri)
        return uri
    }
}
