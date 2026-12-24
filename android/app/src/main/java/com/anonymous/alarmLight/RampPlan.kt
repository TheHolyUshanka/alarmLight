package com.anonymous.alarmLight

import org.json.JSONObject
import com.anonymous.alarmLight.RampMath.MINUTES_PER_DAY
import com.anonymous.alarmLight.RampMath.wrapMinutes

data class RampTarget(
    val kind: String,
    val ip: String,
    val port: Int,
    val username: String,
    val groupId: String,
    val lightIds: List<String>,
)

/** Snapshot persisted for reboot, alarm delivery and light checkpoints. Keep field names
 * aligned with NativeLightPlan in src/native/types.ts. Accept partial pre-upgrade plans. */
data class RampPlan(
    val enabled: Boolean,
    val lightsEnabled: Boolean,
    val alarmVolume: Int,
    val alarmTone: String,
    val bedtime: Int,
    val wakeUp: Int,
    val dimDuration: Int,
    val brightenDuration: Int,
    val dimStartBrightness: Int,
    val dimEndBrightness: Int,
    val brightenStartBrightness: Int,
    val brightenEndBrightness: Int,
    val targets: List<RampTarget>,
) {
    companion object {
        fun parse(raw: String): RampPlan? {
            return try {
                val json = JSONObject(raw)
                val targetsJson = json.optJSONArray("targets")
                val targets = mutableListOf<RampTarget>()
                if (targetsJson != null) {
                    for (index in 0 until targetsJson.length()) {
                        val item = targetsJson.optJSONObject(index) ?: continue
                        val kind = item.optString("kind")
                        val ip = item.optString("ip")
                        if (ip.isBlank() || (kind != "elgato" && kind != "hue-room" && kind != "hue-selection")) continue
                        val lightIds = mutableListOf<String>()
                        val ids = item.optJSONArray("lightIds")
                        if (ids != null) {
                            for (idIndex in 0 until ids.length()) {
                                val id = ids.optString(idIndex)
                                if (id.isNotBlank()) lightIds.add(id)
                            }
                        }
                        targets.add(
                            RampTarget(
                                kind = kind,
                                ip = ip,
                                port = item.optInt("port", if (kind == "elgato") 9123 else 80),
                                username = item.optString("username"),
                                groupId = item.optString("groupId"),
                                lightIds = lightIds,
                            ),
                        )
                    }
                }
                RampPlan(
                    enabled = json.optBoolean("enabled", false),
                    lightsEnabled = json.optBoolean("lightsEnabled", true),
                    alarmTone = json.optString("alarmTone", AlarmTones.VIOLET),
                    alarmVolume = json.optInt("alarmVolume", BuildConfig.DEFAULT_ALARM_VOLUME).coerceIn(0, 100),
                    bedtime = wrapMinutes(json.optInt("bedtime")),
                    wakeUp = wrapMinutes(json.optInt("wakeUp")),
                    dimDuration = json.optInt("dimDuration").coerceIn(0, MINUTES_PER_DAY),
                    brightenDuration = json.optInt("brightenDuration").coerceIn(0, MINUTES_PER_DAY),
                    dimStartBrightness = json.optInt("dimStartBrightness", BuildConfig.DIM_START_BRIGHTNESS).coerceIn(BuildConfig.MIN_BRIGHTNESS, BuildConfig.MAX_BRIGHTNESS),
                    dimEndBrightness = json.optInt("dimEndBrightness", BuildConfig.DIM_END_BRIGHTNESS).coerceIn(BuildConfig.MIN_BRIGHTNESS, BuildConfig.MAX_BRIGHTNESS),
                    brightenStartBrightness = json.optInt("brightenStartBrightness", BuildConfig.BRIGHTEN_START_BRIGHTNESS).coerceIn(BuildConfig.MIN_BRIGHTNESS, BuildConfig.MAX_BRIGHTNESS),
                    brightenEndBrightness = json.optInt("brightenEndBrightness", BuildConfig.BRIGHTEN_END_BRIGHTNESS).coerceIn(BuildConfig.MIN_BRIGHTNESS, BuildConfig.MAX_BRIGHTNESS),
                    targets = targets,
                )
            } catch (_: Exception) {
                null
            }
        }
    }
}
