package com.anonymous.alarmLight

import android.net.Uri
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import android.os.SystemClock
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.math.roundToInt

/**
 * Serializes complete frames and parallelizes independent network destinations within each frame.
 * Grouping by host preserves ordering when rooms share a bridge.
 */
object RampLights {
    private const val TAG = "LightRamp"
    private val workers = Executors.newFixedThreadPool(4)
    private val retryAfter = ConcurrentHashMap<String, Long>()
    // The outer queue serializes complete frames. Devices on the same bridge
    // stay ordered, while separate bridges and Elgatos can progress together.
    private fun forDevices(plan: RampPlan, urgent: Boolean, action: (Int, RampTarget) -> Unit) {
        val groups = plan.targets.withIndex().groupBy { "${it.value.ip}:${it.value.port}" }
        val tasks = groups.map { (address, items) ->
            Callable {
                for ((index, target) in items) {
                    if (!urgent && (retryAfter[address] ?: 0) > SystemClock.elapsedRealtime()) break
                    try {
                        action(index, target)
                        retryAfter.remove(address)
                    } catch (_: Exception) {
                        retryAfter[address] = SystemClock.elapsedRealtime() + 15_000
                        Log.w(TAG, "Light unavailable at target $index")
                        break
                    }
                }
            }
        }
        if (tasks.size == 1) tasks.single().call()
        else if (tasks.isNotEmpty()) workers.invokeAll(tasks).forEach { it.get() }
    }

    private val io = Executors.newSingleThreadExecutor()

    /** Serialized with the brightness writes, so a tick cannot overlap a finished fade's last command. */
    fun enqueue(block: () -> Unit) {
        io.execute {
            try {
                block()
            } catch (error: Exception) {
                Log.e(TAG, "Light fade step failed")
            }
        }
    }

    fun send(plan: RampPlan, percent: Int, transitionSeconds: Int) {
        writeNow(plan, percent, transitionSeconds)
    }

    fun power(plan: RampPlan, on: Boolean) = writeNow(plan, null, 0, on)

    /** Capture bulbs individually so mixed brightness in a Hue room survives a nap. */
    fun snapshot(plan: RampPlan): JSONObject {
        val levels = JSONObject()
        val bridges = ConcurrentHashMap<String, JSONObject>()
        forDevices(plan, true) { index, target ->
            if (target.kind == "elgato") {
                val url = "http://${target.ip}:${target.port}/elgato/lights"
                val light = JSONObject(request("GET", url, null)).getJSONArray("lights").getJSONObject(0)
                synchronized(levels) { levels.put(index.toString(), light.getInt("brightness")) }
            } else {
                val base = hueUrl(target)
                val lights = bridges.getOrPut(base) { JSONObject(request("GET", base + "lights", null)) }
                val ids = if (target.kind == "hue-room") {
                    val group = JSONObject(request("GET", base + "groups/" + target.groupId, null))
                    val members = group.getJSONArray("lights")
                    List(members.length()) { members.getString(it) }
                } else target.lightIds
                val bulbs = JSONObject()
                for (id in ids) {
                    val bri = lights.optJSONObject(id)?.optJSONObject("state")?.optInt("bri") ?: 0
                    if (bri > 0) bulbs.put(id, bri)
                }
                if (bulbs.length() > 0) synchronized(levels) { levels.put(index.toString(), bulbs) }
            }
        }
        return levels
    }

    fun restoreLevels(plan: RampPlan, levels: JSONObject, fraction: Double, seconds: Int,
                      start: Int = plan.brightenEndBrightness, hueFraction: Double = fraction) {
        forDevices(plan, seconds == 0) { index, target ->
            val key = index.toString()
            val bulbs = levels.optJSONObject(key)
            if (bulbs != null) {
                for (id in bulbs.keys()) {
                    val bri = NapAlarm.interpolate(hueBrightness(start), bulbs.getInt(id), hueFraction)
                    val body = JSONObject().put("on", true).put("bri", bri).put("transitiontime", seconds * 10)
                    request("PUT", hueUrl(target) + "lights/$id/state", body.toString())
                }
            } else {
                val original = levels.optInt(key, plan.brightenEndBrightness).coerceIn(1, 100)
                send(plan.copy(targets = listOf(target)), NapAlarm.interpolate(start, original, fraction), seconds)
            }
        }
    }

    private fun writeNow(plan: RampPlan, percent: Int?, transitionSeconds: Int, on: Boolean = true) {
        val brightness = percent?.coerceIn(1, 100)
        forDevices(plan, transitionSeconds <= 1) { _, target ->
            when (target.kind) {
                "elgato" -> writeElgato(target, brightness, on)
                "hue-room" -> {
                    if (target.groupId.isNotBlank() && target.username.isNotBlank()) {
                        writeHue(target, "groups/${target.groupId}/action", brightness, transitionSeconds, on)
                    }
                }
                "hue-selection" -> {
                    if (target.username.isBlank()) return@forDevices
                    for (id in target.lightIds) {
                        writeHue(target, "lights/$id/state", brightness, transitionSeconds, on)
                    }
                }
            }
        }
    }

    private fun writeElgato(target: RampTarget, brightness: Int?, on: Boolean) {
        val light = JSONObject().put("on", if (on) 1 else 0)
        if (brightness != null) {
            light.put("brightness", brightness)
        }
        val body = JSONObject()
            .put("numberOfLights", 1)
            .put("lights", JSONArray().put(light))
        request("PUT", "http://${target.ip}:${target.port}/elgato/lights", body.toString())
    }

    fun stopHueFade(plan: RampPlan) {
        forDevices(plan, true) { _, target ->
            val paths = when (target.kind) {
                "hue-room" -> listOf("groups/${target.groupId}/action")
                "hue-selection" -> target.lightIds.map { "lights/$it/state" }
                else -> emptyList()
            }
            for (path in paths) request("PUT", hueUrl(target) + path, """{"bri_inc":0}""")
        }
    }

    private fun hueUrl(target: RampTarget): String {
        val port = if (target.port == 0 || target.port == 443) 80 else target.port
        val user = Uri.encode(HueCredentials.open(target.username))
        return "http://${target.ip}:$port/api/$user/"
    }

    private fun writeHue(target: RampTarget, path: String, brightness: Int?, transitionSeconds: Int, on: Boolean) {
        val url = hueUrl(target) + path
        val body = JSONObject()
            .put("on", on)
            .put("transitiontime", (transitionSeconds * 10).coerceIn(0, 65535))
        if (brightness != null) body.put("bri", hueBrightness(brightness))
        request("PUT", url, body.toString())
    }

    private fun hueBrightness(percent: Int): Int {
        return ((percent / 100.0) * 254).roundToInt().coerceIn(1, 254)
    }

    private fun request(method: String, url: String, body: String?): String {
        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 1800
            readTimeout = 1800
            setRequestProperty("Accept", "application/json")
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
        }
        try {
            if (body != null) {
                connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (code !in 200..299) throw java.io.IOException("Light request failed ($code)")
            return text
        } finally {
            connection.disconnect()
        }
    }
}
