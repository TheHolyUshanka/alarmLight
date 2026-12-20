package com.anonymous.alarmLight

import android.net.Uri
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.math.roundToInt

object RampLights {
    private const val TAG = "LightRamp"
    private val temperatures = ConcurrentHashMap<String, Int>()
    private val io = Executors.newSingleThreadExecutor()

    /** Serialized with the brightness writes, so a tick cannot overlap a finished fade's last command. */
    fun enqueue(block: () -> Unit) {
        io.execute {
            try {
                block()
            } catch (error: Exception) {
                Log.e(TAG, "Light fade step failed", error)
            }
        }
    }

    fun send(plan: RampPlan, percent: Int, transitionSeconds: Int) {
        writeNow(plan, percent, transitionSeconds)
    }

    private fun writeNow(plan: RampPlan, percent: Int, transitionSeconds: Int) {
        val brightness = percent.coerceIn(1, 100)
        for (target in plan.targets) {
            try {
                when (target.kind) {
                    "elgato" -> writeElgato(target, brightness)
                    "hue-room" -> {
                        if (target.groupId.isNotBlank() && target.username.isNotBlank()) {
                            writeHue(target, "groups/${target.groupId}/action", brightness, transitionSeconds)
                        }
                    }
                    "hue-selection" -> {
                        if (target.username.isBlank()) continue
                        for (id in target.lightIds) {
                            writeHue(target, "lights/$id/state", brightness, transitionSeconds)
                        }
                    }
                }
            } catch (error: Exception) {
                Log.w(TAG, "Could not reach ${target.kind} at ${target.ip}", error)
            }
        }
    }

    private fun writeElgato(target: RampTarget, brightness: Int) {
        val key = "${target.ip}:${target.port}"
        val temperature = temperatures[key] ?: readElgatoTemperature(target).also { temperatures[key] = it }
        val light = JSONObject()
            .put("on", 1)
            .put("brightness", brightness)
            .put("temperature", temperature)
        val body = JSONObject()
            .put("numberOfLights", 1)
            .put("lights", JSONArray().put(light))
        request("PUT", "http://${target.ip}:${target.port}/elgato/lights", body.toString())
    }

    private fun readElgatoTemperature(target: RampTarget): Int {
        val body = request("GET", "http://${target.ip}:${target.port}/elgato/lights", null)
        val light = JSONObject(body).getJSONArray("lights").getJSONObject(0)
        val temperature = light.optInt("temperature", -1)
        if (temperature < 0) throw IllegalStateException("The light did not report a color temperature")
        return temperature
    }

    private fun writeHue(target: RampTarget, path: String, brightness: Int, transitionSeconds: Int) {
        val port = if (target.port == 0 || target.port == 443) 80 else target.port
        val user = Uri.encode(target.username)
        val url = "http://${target.ip}:$port/api/$user/$path"
        val body = JSONObject()
            .put("on", true)
            .put("bri", hueBrightness(brightness))
            .put("transitiontime", (transitionSeconds * 10).coerceIn(0, 65535))
        request("PUT", url, body.toString())
    }

    private fun hueBrightness(percent: Int): Int {
        return ((percent / 100.0) * 254).roundToInt().coerceIn(1, 254)
    }

    private fun request(method: String, url: String, body: String?): String {
        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 4000
            readTimeout = 4000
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
            if (code !in 200..299) Log.w(TAG, "Light request failed ($code) for $url")
            return text
        } finally {
            connection.disconnect()
        }
    }
}
